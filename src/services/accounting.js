import { dayToIso, toDateInput } from '@/lib/format';
import { jsonTag } from '@/lib/ledger';
import { supabase } from '@/lib/supabase';
import { readAll, unwrap } from './query';

/**
 * accounting_ledger holds everything about money, one row for each event. reference_type says what a row is:
 *   order_payment     from a customer, see services/payments.js
 *   expense           debit_amount spent; account_name what for; tags[0] how it was paid
 *   order_return      a return invoice, see services/returns.js
 *   supplier          no amounts; account_name the supplier; tag "details:<JSON>" with phone, GST number and so on
 *   supplier_bill     credit_amount owed; account_name the supplier; tags "bill:<number>", "gst:<amount>", "due:<day>"
 *                     and "purchase:<JSON>" with the products, see lib/purchase.js
 *   supplier_return   debit_amount less to pay for goods sent back; tags "for:<bill id>", "gst:<amount>", "return:<JSON>"
 *   supplier_payment  debit_amount paid, credit_amount paid back by them; tags[0] how, then "for:<bill id>" if it was for one bill
 *   inward_batch      the value of stock that arrived, see receiveStock in services/stock.js
 * The older website also writes a row for each order it confirms. Those are not used: sales are counted from the orders.
 */
const MONEY_KINDS = ['order_payment', 'expense', 'supplier_payment', 'supplier_bill', 'supplier_return'];
export const SUPPLIER_KINDS = ['supplier', 'supplier_bill', 'supplier_payment', 'supplier_return'];
/**
 * What removeEntry may remove. Payments of customers are removed on their order, which has to change with them.
 * Bills with products and goods sent back also change the stock, see services/purchases.js.
 */
const REMOVABLE_KINDS = ['expense', 'supplier_payment', 'supplier_bill', 'supplier_return', 'supplier'];
const COLUMNS = 'id, transaction_date, account_name, debit_amount, credit_amount, reference_id, reference_type, description, tags';
const DUPLICATE_KEY = '23505';

const select = (kinds) => supabase.from('accounting_ledger').select(COLUMNS).in('reference_type', kinds).order('transaction_date').order('id');

/** Everything written down in a period, oldest first. Dates are Date objects; `to` is not included. */
export const getEntriesBetween = (from, to) =>
  readAll(() => select(MONEY_KINDS).gte('transaction_date', from.toISOString()).lt('transaction_date', to.toISOString()));

/** Everything about every supplier, oldest first. */
export const getSupplierEntries = () => readAll(() => select(SUPPLIER_KINDS));

const toRow = ({ date, ...row }) => ({ transaction_date: dayToIso(date), debit_amount: 0, credit_amount: 0, ...row, tags: row.tags.filter(Boolean) });

/** `id` comes from the form, so sending it twice cannot store it twice. */
async function insertEntry(details) {
  const { error } = await supabase.from('accounting_ledger').insert(toRow(details));
  if (error && error.code !== DUPLICATE_KEY) throw error;
}

/** The same, but a second time with other details changes what is stored. */
const upsertEntry = async (details) => unwrap(await supabase.from('accounting_ledger').upsert(toRow(details)));

export const addExpense = ({ id, date, amount, kind, method, note }) =>
  insertEntry({ id, date, ledger_type: 'EXPENSE', reference_type: 'expense', account_name: kind, debit_amount: amount, description: note, tags: [method] });

/** `billId` when it was for one bill. `isRefund` when the supplier paid the shop. */
export const addSupplierPayment = ({ id, date, amount, supplier, method, note, billId, isRefund }) =>
  insertEntry({
    id,
    date,
    ledger_type: 'LIABILITY',
    reference_type: 'supplier_payment',
    account_name: supplier,
    [isRefund ? 'credit_amount' : 'debit_amount']: amount,
    description: note,
    tags: [method, billId && `for:${billId}`],
  });

/** `purchase` holds the products, see lib/purchase.js. Without it, it is only a sum. */
export const saveSupplierBill = ({ id, date, due, amount, gst, supplier, number, note, purchase }) =>
  upsertEntry({
    id,
    date,
    ledger_type: 'LIABILITY',
    reference_type: 'supplier_bill',
    account_name: supplier,
    credit_amount: amount,
    description: note,
    tags: [number && `bill:${number}`, gst > 0 && `gst:${gst}`, due && `due:${due}`, purchase && jsonTag('purchase', purchase)],
  });

export const saveSupplierReturn = ({ id, date, amount, gst, supplier, billId, note, lines }) =>
  upsertEntry({
    id,
    date,
    ledger_type: 'LIABILITY',
    reference_type: 'supplier_return',
    account_name: supplier,
    debit_amount: amount,
    description: note,
    tags: [`for:${billId}`, gst > 0 && `gst:${gst}`, jsonTag('return', lines)],
  });

/** Phone, GST number and so on. Bank details do not belong here. */
export const saveSupplierDetails = ({ id, name, details }) =>
  upsertEntry({
    id,
    date: toDateInput(new Date()),
    ledger_type: 'SUPPLIER',
    reference_type: 'supplier',
    account_name: name,
    description: 'Details of a supplier',
    tags: [jsonTag('details', details)],
  });

/** Puts everything that is under any of these names under one name. */
export async function renameSupplier(names, name) {
  unwrap(await supabase.from('accounting_ledger').update({ account_name: name }).in('account_name', names).in('reference_type', SUPPLIER_KINDS));
}

/** For something written down by mistake. */
export async function removeEntry(id) {
  const removed = unwrap(await supabase.from('accounting_ledger').delete().eq('id', id).in('reference_type', REMOVABLE_KINDS).select('id'));
  if (!removed.length) throw new Error('It is gone already, or this account may not remove it.');
}
