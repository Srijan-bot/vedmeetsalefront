import { getTaxSummary, splitGst } from './bill';
import { getGstinState } from './gst';
import { getIncludedGst, toPaise } from './orders';

/**
 * The sums on a supplier's bill. No React and no database calls.
 * A purchase is { lines, discount, charges, rounding, isGstIncluded, isRegistered, supplier }, and is kept with
 * the bill in the accounts. A line is { id, name, sku, hsn, batch, expiry, units, free, cost, rate }; `id` is the size.
 * `isRegistered` says whether the shop had a GST number at the time, `supplier` holds their address and GST number.
 */

const sumOf = (rows, getValue) => toPaise(rows.reduce((sum, row) => sum + (Number(getValue(row)) || 0), 0));

/** `charges` come with their own GST inside. `free` units arrive without being on the bill's total. */
export function getPurchaseTotals({ lines, discount = 0, charges = 0, rounding = 0, isGstIncluded = false }) {
  const items = sumOf(lines, ({ units, cost }) => units * cost);
  const lessDiscount = toPaise(Math.min(Math.max(Number(discount) || 0, 0), items));
  const share = items > 0 ? (items - lessDiscount) / items : 0; // the discount lowers every line alike
  const taxed = lines.map((line) => {
    const net = toPaise(line.units * line.cost * share);
    const gst = isGstIncluded ? getIncludedGst(net, line.rate) : toPaise((net * line.rate) / 100);
    const taxable = isGstIncluded ? toPaise(net - gst) : net;
    return { ...line, taxable, gst, amount: toPaise(taxable + gst) };
  });
  const taxable = sumOf(taxed, (line) => line.taxable);
  const gst = sumOf(taxed, (line) => line.gst);
  const extra = toPaise(Math.max(Number(charges) || 0, 0));
  return {
    lines: taxed,
    items,
    discount: lessDiscount,
    charges: extra,
    rounding: toPaise(Number(rounding) || 0),
    taxable,
    gst,
    total: toPaise(taxable + gst + extra + (Number(rounding) || 0)),
  };
}

/**
 * What one unit of each line really cost, in the order of the lines: free units make it lower, delivery
 * charges make it higher. GST only counts for a shop without a GST number, which cannot claim it back.
 */
export function getUnitCosts({ lines, charges }, isRegistered) {
  const values = lines.map(({ taxable, amount }) => (isRegistered ? taxable : amount));
  const all = values.reduce((sum, value) => sum + value, 0);
  return lines.map(({ units, free }, index) => {
    const extra = all > 0 ? (charges * values[index]) / all : 0;
    return toPaise((values[index] + extra) / (units + free));
  });
}

/** What the printed purchase invoice needs besides names and dates. */
export function buildPurchaseBill(purchase, shopState) {
  const totals = getPurchaseTotals(purchase);
  const { gstin, state } = purchase.supplier ?? {};
  const supplierState = state || getGstinState(gstin);
  const isOtherState = Boolean(supplierState) && supplierState !== shopState;
  return {
    ...totals,
    isGstIncluded: Boolean(purchase.isGstIncluded),
    supplierState,
    isOtherState,
    summary: getTaxSummary(totals.lines, isOtherState),
    ...splitGst(totals.gst, isOtherState),
  };
}

/** Packs without a printed number go by the day they came. */
const getBatchNumber = (batch, day) => batch?.trim() || `ARRIVED-${day}`;

/** The lines the way services/stock.js stores them, in the same order. `day` is the date of the bill. */
export function toStockLines(purchase, day) {
  const totals = getPurchaseTotals(purchase);
  const costs = getUnitCosts(totals, purchase.isRegistered);
  return totals.lines.map(({ id, name, units, free, batch, expiry }, index) => ({
    variantId: id,
    name,
    units: units + free,
    costPrice: costs[index],
    batchNumber: getBatchNumber(batch, day),
    expiryDate: expiry,
  }));
}

/** What the supplier takes off for goods that go back. `chosen` is a Map of the line's place on the bill to units. */
export function getSentBackLines(purchase, chosen) {
  return getPurchaseTotals(purchase).lines.flatMap((line, index) => {
    const units = Math.min(chosen.get(index) ?? 0, line.units);
    if (!(units > 0)) return [];
    const share = units / line.units;
    return [{ index, id: line.id, name: line.name, units, amount: toPaise(line.amount * share), gst: toPaise(line.gst * share) }];
  });
}
