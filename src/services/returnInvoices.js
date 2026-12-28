import { buildBill } from '@/lib/bill';
import { dayToIso, shortId } from '@/lib/format';
import { jsonTag } from '@/lib/ledger';
import { getCustomerName } from '@/lib/orders';
import { getPaymentState } from '@/lib/payments';
import { getDamagedUnits, getKeptLines, toReturn } from '@/lib/returns';
import { supabase } from '@/lib/supabase';
import { getBill, getInvoiceItems, getSeries } from './invoices';
import { getOrder, updateOrderStatus } from './orders';
import { getOrderPayments, insertPayment, matchOrder, writeUnlisted } from './payments';
import { unwrap } from './query';
import { getReturn, RETURN_KIND, withReturns } from './returns';
import { getWantedUnits, returnOrderStock, undoMovements } from './stock';

const PREFIX = 'CN';
const DUPLICATE_KEY = '23505';
const NUMBER_ATTEMPTS = 4;

/** What the form for a return needs. Null when the order cannot be found. Saves nothing. */
export async function getReturnForm(orderId) {
  const saved = await getBill(orderId, { isDraft: true });
  if (!saved) return null;
  const [[order], payments] = await Promise.all([withReturns([saved.order]), getOrderPayments(orderId)]);
  // A bill of the older website does not say which line of the order each product was.
  const items = saved.items.every(({ id }) => id) ? saved.items : await getInvoiceItems(orderId);
  return { order, items, bill: buildBill({ ...saved, items }), state: getPaymentState(order, payments) };
}

/** What a return invoice prints. Null when it cannot be found. */
export async function getReturnBill(id) {
  const saved = await getReturn(id);
  const found = saved && (await getOrder(saved.orderId));
  if (!found) return null;
  const [[order], payments] = await Promise.all([withReturns([found]), getOrderPayments(found.id)]);
  return { ...saved, payments, state: getPaymentState(order, payments) };
}

// Numbers
/** The highest number of this financial year's series, or undefined. */
async function getLastNumber() {
  const result = await supabase
    .from('accounting_ledger')
    .select('account_name')
    .eq('reference_type', RETURN_KIND)
    .like('account_name', `${getSeries(PREFIX)}%`)
    .order('account_name', { ascending: false })
    .limit(1);
  return unwrap(result)[0]?.account_name;
}

async function getNextNumber() {
  const series = getSeries(PREFIX);
  const last = await getLastNumber();
  return `${series}${String((Number(last?.slice(series.length)) || 0) + 1).padStart(5, '0')}`;
}

/** Two people can save a return at the same moment. Whoever was second gets the next number. */
async function settleNumber(row) {
  for (let attempt = 1; attempt < NUMBER_ATTEMPTS; attempt += 1) {
    const same = unwrap(
      await supabase
        .from('accounting_ledger')
        .select('id')
        .eq('reference_type', RETURN_KIND)
        .eq('account_name', row.account_name)
        .order('created_at')
        .order('id'),
    );
    if (same.length < 2 || same[0].id === row.id) return row;
    const number = await getNextNumber();
    row = { ...row, account_name: number, description: describe(number, row.reference_id) };
    unwrap(await supabase.from('accounting_ledger').update({ account_name: number, description: row.description }).eq('id', row.id));
  }
  return row;
}

const describe = (number, orderId) => `Return invoice ${number} for order #${shortId(orderId)}`;

// Making one
/**
 * Saves the return invoice. The original invoice is made first if there is none yet, and never changed.
 * `id` comes from the form, so pressing Save again after a lost answer cannot make two.
 */
export async function addReturn({ id, order, state, date, lines, delivery, rounding, value, gst, reason, note }) {
  // Money that is only marked as paid gets an entry while it is still clear how much it was.
  await writeUnlisted(order, state);
  const original = await getBill(order.id);
  const { isOtherState, placeOfSupply, showsGst } = buildBill(original);
  const printed = {
    lines,
    delivery,
    rounding,
    reason,
    note,
    isOtherState,
    placeOfSupply,
    showsGst,
    invoice: { number: original.number, date: original.date },
    company: original.company,
    buyer: original.buyer,
    customer: { name: getCustomerName(order), phone: order.phone, address: order.address, city: order.city, zip: order.zip },
  };
  const number = await getNextNumber();
  const row = {
    id,
    transaction_date: dayToIso(date),
    ledger_type: 'RETURN',
    account_name: number,
    debit_amount: 0,
    credit_amount: value,
    reference_id: order.id,
    reference_type: RETURN_KIND,
    description: describe(number, order.id),
    tags: [gst > 0 && `gst:${gst}`, jsonTag('return', printed)].filter(Boolean),
  };
  const { error } = await supabase.from('accounting_ledger').insert(row);
  if (error?.code === DUPLICATE_KEY) return getReturn(id);
  if (error) throw error;
  return toReturn(await settleNumber(row));
}

/**
 * What follows from a saved return: the stock, the order's status and the money given back.
 * One step failing does not stop the others. Returns what could not be saved, in words.
 */
export async function finishReturn({ saved, order, items, refund }) {
  const changed = { ...order, returns: [...order.returns.filter(({ id }) => id !== saved.id), saved] };
  const kept = getWantedUnits(getKeptLines(items, changed.returns));
  const isAllBack = getKeptLines(items, changed.returns).every(({ quantity }) => quantity === 0);
  const steps = [
    ['the stock count did not change', () => returnOrderStock(order.id, { reason: getStockReason(saved), kept, damaged: getDamagedUnits(changed.returns) })],
    isAllBack && order.status !== 'Returned' && ['the order is not marked as returned', () => updateOrderStatus(order, 'Returned')],
    refund && [
      'the money given back was not written down',
      () => insertPayment({ ...refund, orderId: order.id, orderNumber: shortId(order.id), isRefund: true }),
    ],
    ['the payment status of the order did not change', () => matchOrder(changed)],
  ].filter(Boolean);

  const failures = [];
  for (const [text, run] of steps) {
    try {
      await run();
    } catch (error) {
      console.error(`After saving a return, ${text}:`, error);
      failures.push(text);
    }
  }
  return failures;
}

/** Starts with the number, by which removeReturn finds the movements again. */
const getStockReason = ({ number, orderId }) => `${number}: order #${shortId(orderId)} came back`;

/**
 * For a return written down by mistake. Only the latest number can go, so that the series has no gap.
 * The stock goes back to what it was before the return.
 */
export async function removeReturn(order, row) {
  if ((await getLastNumber()) !== row.number) throw new Error('Only the latest return invoice can be removed, so that no number is missing.');
  await undoMovements({ referenceId: order.id, marker: `${row.number}:`, reason: 'return removed' });
  const removed = unwrap(await supabase.from('accounting_ledger').delete().eq('id', row.id).eq('reference_type', RETURN_KIND).select('id'));
  if (!removed.length) throw new Error('This account may not remove it.');
  if (order.status === 'Returned') await updateOrderStatus(order, 'Delivered');
  await matchOrder({ ...order, returns: order.returns.filter(({ id }) => id !== row.id) });
}
