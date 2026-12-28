import { countOf, formatDate, formatMoney, toDateInput } from './format';
import { readJsonTag, readTag } from './ledger';
import { toPaise } from './orders';

/**
 * Suppliers, put together from their entries in the accounts (see services/accounting.js): bills, payments,
 * goods sent back, and one entry with their details. No React and no database calls.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** A bill that has to be paid within this many days is on the Home screen. */
const SOON_DAYS = 7;
/** GST law: the credit for a bill has to be given back when the supplier is not paid within 180 days. */
const CREDIT_DAYS = 180;
const CREDIT_WARNING_DAYS = 150;

const sumOf = (rows, getValue) => toPaise(rows.reduce((sum, row) => sum + (Number(getValue(row)) || 0), 0));
const toWords = (text) => String(text ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

/** The same supplier has the same key, however the name was typed. It is also in the address of their page. */
export const getSupplierKey = (name) => toWords(name);
export const getSupplierPath = (name) => `/admin/suppliers/${encodeURIComponent(getSupplierKey(name))}`;
export const getBillPath = (id) => `/admin/suppliers/bills/${id}`;

function toBill(entry) {
  const purchase = readJsonTag(entry, 'purchase');
  return {
    id: entry.id,
    supplier: entry.account_name,
    number: readTag(entry, 'bill'),
    date: entry.transaction_date,
    due: readTag(entry, 'due'),
    amount: Number(entry.credit_amount) || 0,
    gst: Number(readTag(entry, 'gst')) || 0,
    note: entry.description ?? '',
    lines: purchase?.lines ?? [],
    purchase, // null for a bill that was added without its products
  };
}

const toPayment = (entry) => ({
  id: entry.id,
  billId: readTag(entry, 'for'),
  date: entry.transaction_date,
  amount: toPaise((Number(entry.debit_amount) || 0) - (Number(entry.credit_amount) || 0)), // below zero: they paid back
  method: entry.tags?.[0] ?? 'not known how',
  note: entry.description ?? '',
});

const toReturn = (entry) => ({
  id: entry.id,
  billId: readTag(entry, 'for'),
  date: entry.transaction_date,
  amount: Number(entry.debit_amount) || 0,
  gst: Number(readTag(entry, 'gst')) || 0,
  note: entry.description ?? '',
  lines: readJsonTag(entry, 'return') ?? [],
});

const getDueDay = ({ due, date }) => due || toDateInput(new Date(date));

/**
 * What is left of each bill: Map of bill id to amount. Money paid for one bill counts for that bill.
 * All other money, and what was paid too much, goes to the bill that has to be paid first.
 */
function settle(bills, credits) {
  const left = new Map(bills.map(({ id, amount }) => [id, amount]));
  const settleOne = (id, amount) => {
    const used = Math.max(0, Math.min(left.get(id) ?? 0, amount));
    if (used > 0) left.set(id, toPaise(left.get(id) - used));
    return toPaise(amount - used);
  };
  let spare = credits.reduce((sum, { billId, amount }) => sum + settleOne(billId, amount), 0);
  for (const { id } of bills.toSorted((a, b) => getDueDay(a).localeCompare(getDueDay(b)))) spare = settleOne(id, spare);
  return left;
}

function toSupplier(key, entries) {
  const ofKind = (kind) => entries.filter(({ reference_type: type }) => type === kind);
  const card = ofKind('supplier').at(-1);
  const payments = ofKind('supplier_payment').map(toPayment);
  const returns = ofKind('supplier_return').map(toReturn);
  const plainBills = ofKind('supplier_bill').map(toBill);
  const left = settle(plainBills, [...payments, ...returns]);
  const today = toDateInput(new Date());
  const bills = plainBills.map((bill) => ({
    ...bill,
    left: left.get(bill.id),
    isLate: Boolean(bill.due) && bill.due < today && left.get(bill.id) > 0,
    returns: returns.filter(({ billId }) => billId === bill.id),
    payments: payments.filter(({ billId }) => billId === bill.id),
  }));
  const billed = sumOf(bills, (bill) => bill.amount);
  const paid = sumOf(payments, (payment) => payment.amount);
  const returned = sumOf(returns, (row) => row.amount);

  return {
    key,
    name: (card ?? entries.at(-1)).account_name.trim(),
    names: [...new Set(entries.map(({ account_name: name }) => name))], // every spelling, for a change of name
    cardId: card?.id,
    details: (card && readJsonTag(card, 'details')) ?? {},
    bills: bills.toReversed(), // newest first, like everything here
    payments: payments.toReversed(),
    returns: returns.toReversed(),
    billed,
    paid,
    returned,
    balance: toPaise(billed - paid - returned),
    late: sumOf(bills.filter(({ isLate }) => isLate), (bill) => bill.left),
  };
}

/** Everyone in the entries, which come oldest first. The largest debt comes first. */
export function getSuppliers(entries) {
  const groups = new Map();
  for (const entry of entries) {
    const key = getSupplierKey(entry.account_name);
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  return [...groups].map(([key, list]) => toSupplier(key, list)).sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name));
}

export const findSupplier = (suppliers, name) => suppliers.find(({ key }) => key === getSupplierKey(name));

/** The bill with this id and its supplier, or null. */
export function findBill(suppliers, id) {
  const supplier = suppliers.find(({ bills }) => bills.some((bill) => bill.id === id));
  return supplier ? { supplier, bill: supplier.bills.find((bill) => bill.id === id) } : null;
}

/** Suppliers whose name, contact, number, GST number, bill numbers or products contain the text. */
export function searchSuppliers(suppliers, text) {
  const words = toWords(text).split(' ').filter(Boolean);
  if (!words.length) return suppliers;
  const getText = ({ name, details, bills }) =>
    toWords(
      [
        name, details.person, details.phone, details.phone?.replace(/\D/g, ''), details.gstin, details.address,
        ...bills.flatMap(({ number, lines }) => [number, ...lines.flatMap((line) => [line.name, line.sku])]),
      ].join(' '),
    );
  return suppliers.filter((supplier) => {
    const known = getText(supplier);
    return words.every((word) => known.includes(word));
  });
}

/** The newest bill with products, to fill in the next one. */
export const getLastSupply = (supplier) => supplier?.bills.find(({ lines }) => lines.length > 0);

/** The bill with this number from this supplier, when it was added before. */
export const findSameBill = (supplier, number, id) =>
  toWords(number) ? supplier?.bills.find((bill) => bill.id !== id && toWords(bill.number) === toWords(number)) : undefined;

/** Bills to pay, the most urgent first. Those without a due date come after the ones with one. */
export const getUnpaidBills = ({ bills }) =>
  bills
    .filter(({ left }) => left > 0)
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || new Date(a.date) - new Date(b.date));

/** Bills that are late, or have to be paid within a week. */
export function getBillsDueSoon(suppliers) {
  const limit = toDateInput(new Date(Date.now() + SOON_DAYS * DAY_MS));
  return suppliers.flatMap(({ bills }) => bills).filter(({ due, left }) => due && due <= limit && left > 0);
}

/** "Due 5 Jan 2027" or "Was due 5 Dec 2026, 23 days ago" */
export function describeDue({ due, left, isLate }) {
  if (left <= 0) return 'Paid';
  if (!due) return 'No due date';
  if (due === toDateInput(new Date())) return 'Due today';
  if (!isLate) return `Due ${formatDate(due)}`;
  return `Was due ${formatDate(due)}, ${countOf(Math.floor((Date.now() - new Date(`${due}T00:00:00`)) / DAY_MS), 'day')} ago`;
}

/** A warning when the GST credit of an unpaid bill is about to be lost, or null. */
export function describeCreditRisk({ date, gst, left }) {
  const days = Math.floor((Date.now() - new Date(date)) / DAY_MS);
  if (left <= 0 || gst <= 0 || days < CREDIT_WARNING_DAYS) return null;
  return days > CREDIT_DAYS
    ? `Unpaid for ${days} days. After ${CREDIT_DAYS} days the ${formatMoney(gst)} GST on this bill cannot stay claimed: ask your accountant.`
    : `Unpaid for ${days} days. Pay it before ${formatDate(new Date(new Date(date).getTime() + CREDIT_DAYS * DAY_MS))} to keep the ${formatMoney(gst)} GST credit.`;
}

export function describeBalance(balance) {
  if (balance > 0) return `${formatMoney(balance)} to pay`;
  return balance < 0 ? `${formatMoney(-balance)} in your favour` : 'All paid';
}

/** Every product they brought, the latest first, with the last price and the one before it when that was different. */
export function getSupplied({ bills }) {
  const products = new Map();
  for (const { date, lines } of bills) {
    for (const line of lines) {
      const known = products.get(line.id);
      if (!known) {
        products.set(line.id, { ...line, date, lastUnits: line.units, units: line.units, times: 1 });
        continue;
      }
      known.units += line.units;
      known.times += 1;
      if (known.costBefore === undefined && line.cost !== known.cost) known.costBefore = line.cost;
    }
  }
  return [...products.values()];
}

/** Units that already went back from a bill: Map of the line's place on the bill to units. */
export function getSentBackUnits({ returns }) {
  const units = new Map();
  for (const line of returns.flatMap(({ lines }) => lines)) units.set(line.index, (units.get(line.index) ?? 0) + line.units);
  return units;
}

export const describeBill = ({ number, note }) => [number ? `Bill ${number}` : 'Bill without a number', note].filter(Boolean).join(': ');

const describePayment = ({ amount, method, note }) => [amount < 0 ? `They paid back, ${method}` : `Paid, ${method}`, note].filter(Boolean).join(': ');

/** Bills, payments and goods sent back in one list, newest first, with what was owed after each. */
export function getStatement({ bills, payments, returns }) {
  const rows = [
    ...bills.map((bill) => ({ id: bill.id, kind: 'bill', source: bill, date: bill.date, what: describeBill(bill), change: bill.amount })),
    ...payments.map((payment) => ({ id: payment.id, kind: 'payment', source: payment, date: payment.date, what: describePayment(payment), change: -payment.amount })),
    ...returns.map((row) => ({ id: row.id, kind: 'return', source: row, date: row.date, what: ['Goods sent back', row.note].filter(Boolean).join(': '), change: -row.amount })),
  ].sort((a, b) => new Date(a.date) - new Date(b.date));
  let owed = 0;
  return rows
    .map((row) => {
      owed = toPaise(owed + row.change);
      return { ...row, owed };
    })
    .toReversed();
}

export const STATEMENT_HEADERS = ['Date', 'What', 'Bill', 'Paid or sent back', 'Still owed', 'Due'];

export const toStatementCsv = (supplier) =>
  getStatement(supplier)
    .toReversed()
    .map(({ date, what, change, owed, source }) => [
      toDateInput(new Date(date)), what, change > 0 ? change : '', change > 0 ? '' : -change, owed, source.due ?? '',
    ]);
