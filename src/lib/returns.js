import { splitGst } from './bill';
import { shortId, toDateInput } from './format';
import { readJsonTag, readTag } from './ledger';
import { isUndone, toPaise } from './orders';

/**
 * Products that customers sent back. Each return has its own return invoice (a credit note), kept as an entry
 * in the accounts, see services/returns.js. The order and its invoice stay as they were.
 * No React and no database calls.
 */

const sumOf = (rows, getValue) => toPaise(rows.reduce((sum, row) => sum + (Number(getValue(row)) || 0), 0));

/**
 * An entry of the accounts as a return: { id, number, date, orderId, value, gst, lines, delivery, rounding, reason, … }.
 * The rest is what the return invoice prints, as it was on that day.
 */
export const toReturn = (entry) => ({
  lines: [],
  delivery: 0,
  rounding: 0,
  ...readJsonTag(entry, 'return'),
  id: entry.id,
  number: entry.account_name,
  date: entry.transaction_date,
  orderId: entry.reference_id,
  value: Number(entry.credit_amount) || 0,
  gst: Number(readTag(entry, 'gst')) || 0,
});

/** Opens the printable return invoice. */
export const getReturnPath = ({ orderId, id }) => `/invoice/${orderId}?type=return&id=${id}`;

/** Gives each order its `returns`, so that sums and payments take them into account. */
export function attachReturns(orders, returns) {
  const byOrder = new Map();
  for (const row of returns) byOrder.set(row.orderId, [...(byOrder.get(row.orderId) ?? []), row]);
  return orders.map((order) => ({ ...order, returns: byOrder.get(order.id) ?? [] }));
}

/**
 * Whether an order counts as a sale. One that came back with a return invoice does: the return is
 * subtracted on the day of the return, as GST asks for. Without one it is as if it was never sold.
 */
export const isSale = (order) => !isUndone(order) || order.returns?.length > 0;

/** What the return invoices of an order come to. */
export const getReturnedValue = ({ returns = [] }) => sumOf(returns, ({ value }) => value);

/** Units of each order line that came back already: Map of line id to units. */
export function getReturnedUnits(returns = []) {
  const units = new Map();
  for (const { itemId, quantity } of returns.flatMap(({ lines }) => lines)) units.set(itemId, (units.get(itemId) ?? 0) + quantity);
  return units;
}

/** An order's lines with only the units that the customer still has. */
export function getKeptLines(lines, returns) {
  const returned = getReturnedUnits(returns);
  return lines.map((line) => ({ ...line, quantity: Math.max(0, line.quantity - (returned.get(line.id) ?? 0)) }));
}

/** Units of each size that came back but cannot be sold again: Map of variant id to units. */
export function getDamagedUnits(returns = []) {
  const units = new Map();
  for (const { variantId, quantity, isDamaged } of returns.flatMap(({ lines }) => lines)) {
    if (isDamaged && variantId) units.set(variantId, (units.get(variantId) ?? 0) + quantity);
  }
  return units;
}

/** The part of a line's amount for some of its units. Taken from the running total, so that all parts add up to the line. */
function getShare(amount, { quantity, before, units }) {
  const upTo = (count) => toPaise((amount * count) / quantity);
  return toPaise(upTo(before + units) - upTo(before));
}

/**
 * The lines of a return invoice, at the prices, discount and GST of the original invoice.
 * `billLines` come from buildBill, `chosen` is { [line id]: { units, isDamaged } }, `returned` comes from getReturnedUnits.
 */
export function getReturnLines(billLines, chosen, returned) {
  return billLines.flatMap(({ id, quantity, amount, gst, ...line }) => {
    const { units = 0, isDamaged = false } = chosen[id] ?? {};
    if (!units) return [];
    const part = { quantity, before: returned.get(id) ?? 0, units };
    const back = { amount: getShare(amount, part), gst: getShare(gst, part) };
    return [{ ...line, itemId: id, quantity: units, isDamaged, ...back, taxable: toPaise(back.amount - back.gst) }];
  });
}

/**
 * `left` is what earlier returns left of the invoice's total: more than that cannot come back. When everything
 * is back (`isAll`), the last paise go too, so that the return invoices add up to the original one.
 */
export function getReturnTotals({ lines, delivery, left, isAll }) {
  const sum = toPaise(sumOf(lines, ({ amount }) => amount) + delivery);
  const value = sum > left || (isAll && left - sum < 1) ? left : sum;
  return {
    taxable: sumOf(lines, ({ taxable }) => taxable),
    gst: sumOf(lines, ({ gst }) => gst),
    rounding: toPaise(value - sum),
    value,
  };
}

/**
 * Totals of several returns. `costs` is a Map of variant id to cost price: products that can be sold
 * again take their cost with them, damaged ones do not.
 */
export function sumReturns(returns, costs = new Map()) {
  const lines = returns.flatMap((row) => row.lines);
  return {
    count: returns.length,
    value: sumOf(returns, ({ value }) => value),
    gst: sumOf(returns, ({ gst }) => gst),
    units: lines.reduce((sum, { quantity }) => sum + quantity, 0),
    cost: sumOf(lines, ({ quantity, variantId, isDamaged }) => (isDamaged ? 0 : quantity * (costs.get(variantId) || 0))),
  };
}

export const isBetween = (date, { from, to }) => new Date(date) >= from && new Date(date) < to;

/** "2 × Triphala Juice, 1 × Neem Soap (100 g)" */
export const describeReturn = ({ lines }) => lines.map(({ quantity, name, size }) => `${quantity} × ${name}${size ? ` (${size})` : ''}`).join(', ');

export const RETURN_REASONS = ['Damaged when it arrived', 'Wrong product', 'Did not want it', 'Expired or bad quality', 'Not accepted on delivery', 'Other'];

export const RETURN_HEADERS = [
  'Date', 'Return invoice', 'Original invoice', 'Invoice date', 'Order', 'Customer', 'Customer GST number', 'State', 'Product', 'HSN', 'Quantity',
  'GST rate', 'Taxable value', 'CGST', 'SGST', 'IGST', 'Total', 'Reason',
];

/** One row for each product that came back, and one for a delivery charge that was given back. */
export const toReturnsCsv = (returns) =>
  returns.flatMap((row) => {
    const toDay = (date) => (date ? toDateInput(new Date(date)) : '');
    const toRow = ({ name, size, hsn, quantity, rate, taxable, gst, amount }) => {
      const { cgst, sgst, igst } = splitGst(gst, row.isOtherState);
      return [
        toDay(row.date), row.number, row.invoice?.number, toDay(row.invoice?.date), shortId(row.orderId),
        row.buyer?.businessName || row.customer?.name, row.buyer?.gstin, row.placeOfSupply,
        [name, size].filter(Boolean).join(', '), hsn, quantity, rate, taxable, cgst, sgst, igst, amount, row.reason,
      ];
    };
    const other = toPaise(row.delivery + row.rounding);
    return [...row.lines.map(toRow), ...(other ? [toRow({ name: 'Delivery and rounding', taxable: other, gst: 0, amount: other })] : [])];
  });
