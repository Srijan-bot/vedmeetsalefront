import { getTaxLines, hasNoGstRate, splitGst } from '@/lib/bill';
import { formatDate, shortId, toDateInput } from '@/lib/format';
import { getBuyer, getBuyerState, getSellerState } from '@/lib/gst';
import { readTag } from '@/lib/ledger';
import { getCustomerName, isPaid, isUndone, PAYMENT_METHODS, toPaise } from '@/lib/orders';
import { getPaymentState, groupPayments } from '@/lib/payments';
import { isSale, sumReturns } from '@/lib/returns';
import { describeBill, getBillPath, getSupplierPath } from '@/lib/suppliers';

/** The sums behind the accounts screen. No React and no database calls. Entries are rows from services/accounting.js. */

const DAY_MS = 24 * 60 * 60 * 1000;

export const EXPENSE_KINDS = ['Courier and delivery', 'Packing', 'Rent', 'Salaries', 'Electricity and phone', 'Advertising', 'Website', 'Travel', 'Fees and taxes', 'Other'];

const sumOf = (rows, getValue) => toPaise(rows.reduce((sum, row) => sum + (Number(getValue(row)) || 0), 0));

function groupBy(rows, getKey) {
  const groups = new Map();
  for (const row of rows) groups.set(getKey(row), [...(groups.get(getKey(row)) ?? []), row]);
  return groups;
}

/** Older orders say how they were paid in small letters, and "cod" for cash on delivery. */
function toMethod(method) {
  if (method?.toLowerCase() === 'cod') return 'Cash on delivery';
  return PAYMENT_METHODS.find((name) => name.toLowerCase() === method?.toLowerCase()) ?? (method || 'Not known');
}


const KINDS = {
  order_payment: (entry) => ({
    what: entry.description,
    to: `/admin/orders/${entry.reference_id}`,
    moneyIn: Number(entry.debit_amount) || 0,
    moneyOut: Number(entry.credit_amount) || 0,
    method: toMethod(entry.account_name),
  }),
  expense: (entry) => ({
    what: [entry.account_name, entry.description].filter(Boolean).join(': '),
    moneyIn: 0,
    moneyOut: Number(entry.debit_amount) || 0,
    method: toMethod(entry.tags?.[0]),
    canRemove: true,
  }),
  supplier_payment: (entry) => ({
    what: [`${entry.credit_amount > 0 ? 'Money back from' : 'Paid to'} ${entry.account_name}`, entry.description].filter(Boolean).join(': '),
    to: getSupplierPath(entry.account_name),
    moneyIn: Number(entry.credit_amount) || 0,
    moneyOut: Number(entry.debit_amount) || 0,
    method: toMethod(entry.tags?.[0]),
    canRemove: true,
  }),
};

/**
 * Money in and out, newest first. An order that is only marked as Paid, as on the older website,
 * counts as received on the day of the order.
 */
export function getMoneyRows({ entries, orders, orderPayments }) {
  const written = entries
    .filter(({ reference_type: type }) => KINDS[type])
    .map((entry) => ({ id: entry.id, date: entry.transaction_date, ...KINDS[entry.reference_type](entry) }));
  const payments = groupPayments(orderPayments);
  const unwritten = orders
    .filter((order) => isPaid(order) && !isUndone(order))
    .map((order) => ({ order, amount: getPaymentState(order, payments.get(order.id)).unlisted }))
    .filter(({ amount }) => amount > 0)
    .map(({ order, amount }) => ({
      id: `order ${order.id}`,
      date: order.created_at,
      what: `Payment for order #${shortId(order.id)}`,
      to: `/admin/orders/${order.id}`,
      moneyIn: amount,
      moneyOut: 0,
      method: toMethod(order.payment_method),
    }));
  return [...written, ...unwritten].sort((a, b) => new Date(b.date) - new Date(a.date));
}

export function getMoneyTotals(rows) {
  const methods = [...groupBy(rows, ({ method }) => method)].map(([method, list]) => ({
    method,
    moneyIn: sumOf(list, (row) => row.moneyIn),
    moneyOut: sumOf(list, (row) => row.moneyOut),
  }));
  return {
    moneyIn: sumOf(rows, (row) => row.moneyIn),
    moneyOut: sumOf(rows, (row) => row.moneyOut),
    methods: methods.sort((a, b) => b.moneyIn + b.moneyOut - a.moneyIn - a.moneyOut),
  };
}

const GOODS = 'Goods from suppliers';

/** What the shop spent in a period, newest first: expenses, and suppliers' bills less the goods that went back. */
const SPENDING = {
  expense: (entry) => ({
    kind: entry.account_name,
    what: entry.description || entry.account_name,
    note: `${entry.account_name}, ${toMethod(entry.tags?.[0])}`,
    amount: Number(entry.debit_amount) || 0,
    canRemove: true,
  }),
  supplier_bill: (entry) => ({
    kind: GOODS,
    what: entry.account_name,
    note: describeBill({ number: readTag(entry, 'bill') }),
    to: getBillPath(entry.id),
    amount: Number(entry.credit_amount) || 0,
    gst: Number(readTag(entry, 'gst')) || 0,
  }),
  supplier_return: (entry) => ({
    kind: GOODS,
    what: entry.account_name,
    note: 'Goods sent back',
    to: getSupplierPath(entry.account_name),
    amount: -entry.debit_amount,
    gst: -readTag(entry, 'gst') || 0,
  }),
};

export function getSpending(entries) {
  const rows = entries
    .filter(({ reference_type: type }) => SPENDING[type])
    .map((entry) => ({ id: entry.id, date: entry.transaction_date, gst: 0, ...SPENDING[entry.reference_type](entry) }))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const kinds = [...groupBy(rows, ({ kind }) => kind)].map(([name, list]) => ({ name, amount: sumOf(list, (row) => row.amount) }));
  return {
    rows,
    total: sumOf(rows, (row) => row.amount),
    goods: sumOf(rows.filter(({ kind }) => kind === GOODS), (row) => row.amount),
    kinds: kinds.sort((a, b) => b.amount - a.amount),
  };
}

export const SPENDING_HEADERS = ['Date', 'Kind', 'What', 'Details', 'Amount', 'GST in it'];
export const toSpendingCsv = (rows) => rows.map((row) => [toDateInput(new Date(row.date)), row.kind, row.what, row.note, row.amount, row.gst || '']);

/**
 * Profit of a period: what was sold, without GST, less what came back, what those products cost and the expenses.
 * Products are counted at the cost price they have now. `uncosted` names those without one.
 * `returns` are the return invoices of the period, `costs` a Map of size id to cost price for their products.
 */
export function getProfit({ orders, entries, returns, costs, isRegistered }) {
  const sales = orders.filter(isSale);
  const items = sales.flatMap(({ order_items: list }) => list ?? []);
  const back = sumReturns(returns, costs);
  const expenses = entries.filter(({ reference_type: type }) => type === 'expense');
  const total = sumOf(sales, (order) => order.total_amount);
  const kept = toPaise(total - back.value);
  const gst = isRegistered ? toPaise(sumOf(sales, (order) => order.tax_amount) - back.gst) : 0;
  const cost = toPaise(sumOf(items, ({ quantity, variant }) => quantity * (variant?.cost_price || 0)) - back.cost);
  const kinds = [...groupBy(expenses, ({ account_name: name }) => name)]
    .map(([name, list]) => ({ name, amount: sumOf(list, (entry) => entry.debit_amount) }))
    .sort((a, b) => b.amount - a.amount);
  const spent = sumOf(kinds, ({ amount }) => amount);
  return {
    orders: sales.length,
    total,
    returned: back.value,
    gst,
    cost,
    afterCost: toPaise(kept - gst - cost),
    expenses: kinds,
    profit: toPaise(kept - gst - cost - spent),
    uncosted: [...new Set(items.filter(({ variant }) => !(variant?.cost_price > 0)).map(({ product }) => product?.name?.trim() || 'Removed product'))],
  };
}

/** Orders with something still to pay, the longest waiting first. */
export function getOwed(orders, payments) {
  const byOrder = groupPayments(payments);
  return orders
    .filter((order) => !isPaid(order) && !isUndone(order))
    .map((order) => {
      const { received, balance } = getPaymentState(order, byOrder.get(order.id));
      return { order, received, balance, days: Math.floor((Date.now() - new Date(order.created_at)) / DAY_MS) };
    })
    .filter(({ balance }) => balance > 0)
    .sort((a, b) => b.days - a.days);
}


const TAXES = ['taxable', 'cgst', 'sgst', 'igst', 'gst'];
const sumTaxes = (rows) => Object.fromEntries(TAXES.map((tax) => [tax, sumOf(rows, (row) => row[tax])]));

/** The products on return invoices, as lines that lower the sums. */
const toNegativeLines = (returns, sellerState) =>
  returns.flatMap(({ lines, isOtherState, placeOfSupply }) =>
    lines.map((line) => {
      const [quantity, taxable, gst, amount] = [line.quantity, line.taxable, line.gst, line.amount].map((value) => -value);
      return { ...line, quantity, taxable, gst, amount, ...splitGst(gst, isOtherState), state: placeOfSupply ?? sellerState };
    }),
  );

/**
 * GST in the sales of a period less that of its return invoices, by HSN code and rate and by state, and the GST
 * in supplier bills. `lines` are the sales alone, for the list that the accountant gets.
 */
export function getGstReport({ orders, entries, returns, company }) {
  const sellerState = getSellerState(company);
  const sales = orders.filter(isSale);
  const lines = sales.flatMap((order) => {
    const buyer = getBuyer(order);
    const state = getBuyerState(order, buyer);
    const isOtherState = Boolean(state) && state !== sellerState;
    return getTaxLines(order, order.order_items ?? []).map((line) => ({
      ...line,
      ...splitGst(line.gst, isOtherState),
      order,
      buyer,
      state: state ?? sellerState,
    }));
  });
  const toRows = (groups) => [...groups.values()].map((list) => ({ ...list[0], quantity: sumOf(list, (line) => line.quantity), ...sumTaxes(list) }));
  const unrated = sales.flatMap(({ order_items: items }) => (items ?? []).filter(hasNoGstRate).map(({ product }) => product.name.trim()));
  const all = [...lines, ...toNegativeLines(returns, sellerState)];
  const totals = sumTaxes(all);
  const onSales = sumOf(lines, (line) => line.gst);
  const onBills = getSpending(entries).rows.reduce((sum, { gst }) => toPaise(sum + gst), 0);

  return {
    lines,
    totals,
    onSales,
    onReturns: toPaise(onSales - totals.gst),
    onBills,
    toPay: toPaise(totals.gst - onBills),
    byRate: toRows(groupBy(all, ({ hsn, rate }) => `${hsn} ${rate}`)).sort((a, b) => a.rate - b.rate || a.hsn.localeCompare(b.hsn)),
    byState: toRows(groupBy(all, ({ state }) => state)).sort((a, b) => b.taxable - a.taxable),
    unrated: [...new Set(unrated)],
    uncoded: [...new Set(lines.filter(({ hsn }) => !hsn).map(({ name }) => name))],
    placeless: sales.filter((order) => !getBuyerState(order)).length,
  };
}

export const GST_HEADERS = [
  'Date', 'Invoice', 'Order', 'Customer', 'Customer GST number', 'State', 'Product', 'HSN', 'Quantity', 'GST rate', 'Taxable value', 'CGST', 'SGST', 'IGST', 'Total',
];

/** One row for each product on each order. `invoices` is the Map from getInvoiceNumbers. */
export const toGstCsv = (lines, invoices) =>
  lines.map(({ order, buyer, ...line }) => [
    toDateInput(new Date(order.created_at)),
    invoices.get(order.id)?.invoice_number ?? '',
    shortId(order.id),
    buyer.businessName || getCustomerName(order),
    buyer.gstin,
    line.state,
    [line.name, line.size].filter(Boolean).join(', '),
    line.hsn,
    line.quantity,
    line.rate,
    line.taxable,
    line.cgst,
    line.sgst,
    line.igst,
    line.amount,
  ]);

export const MONEY_HEADERS = ['Date', 'What', 'Paid by', 'In', 'Out'];
export const toMoneyCsv = (rows) => rows.map((row) => [toDateInput(new Date(row.date)), row.what, row.method, row.moneyIn || '', row.moneyOut || '']);

/** "Sent on WhatsApp to a customer who still owes something." */
export function getReminder({ order, received, balance }, { money, upiId }) {
  const paid = received > 0 ? ` We have received ${money(received)}, thank you.` : '';
  return [
    `Namaste ${order.first_name?.trim() || ''}`.trim() + ',',
    `a reminder about your Vedmeet order #${shortId(order.id)} of ${formatDate(order.created_at)}.${paid} ${money(balance)} is still to be paid.`,
    upiId && `UPI: ${upiId}`,
  ].filter(Boolean).join(' ');
}
