import { dayToIso, shortId, toDateInput } from '@/lib/format';
import { makeId } from '@/lib/id';
import { getPaymentState } from '@/lib/payments';
import { supabase } from '@/lib/supabase';
import { updateOrder } from './orders';
import { readAll, readByIds, unwrap } from './query';

/**
 * Money received for orders is kept in accounting_ledger, one row for each payment:
 *   debit_amount   received        reference_id    the order
 *   credit_amount  given back      reference_type  order_payment
 *   account_name   how it was paid
 * orders.payment_status stays in step: Paid once nothing is left to pay. The older website reads only that.
 */
const KIND = 'order_payment';
const COLUMNS = 'id, transaction_date, account_name, debit_amount, credit_amount, reference_id, description';
const DUPLICATE_KEY = '23505';
const NOT_ALLOWED = '42501';

const select = () => supabase.from('accounting_ledger').select(COLUMNS).eq('reference_type', KIND);

/** Oldest first. */
export async function getOrderPayments(orderId) {
  return unwrap(await select().eq('reference_id', orderId).order('transaction_date'));
}

export const getPaymentsOfOrders = (orderIds) => readByIds(orderIds, (ids) => select().in('reference_id', ids));

/** Payments and refunds of a period. Dates are Date objects; `to` is not included. */
export const getPaymentsBetween = (from, to) =>
  readAll(() => select().gte('transaction_date', from.toISOString()).lt('transaction_date', to.toISOString()).order('transaction_date').order('id'));

const toRow = ({ id = makeId(), orderId, orderNumber, amount, method, date, isRefund = false }) => ({
  id,
  transaction_date: dayToIso(date),
  ledger_type: 'PAYMENT',
  account_name: method,
  debit_amount: isRefund ? 0 : amount,
  credit_amount: isRefund ? amount : 0,
  reference_id: orderId,
  reference_type: KIND,
  description: `${isRefund ? 'Money returned for' : 'Payment for'} order #${orderNumber}`,
});

/** Only the entry, for a sale that is saved with the right status already. Returns the row. */
export async function insertPayment(details) {
  const row = toRow(details);
  const { error } = await supabase.from('accounting_ledger').insert(row);
  // The same payment sent twice, after a lost answer.
  if (error && error.code !== DUPLICATE_KEY) throw error;
  return row;
}

/**
 * Money that an order only counts as paid gets its own entry, before anything else changes. The order's id is
 * the entry's id too: there is one at most, however often this runs. `state` is the order's getPaymentState.
 */
export async function writeUnlisted(order, { unlisted }) {
  if (!(unlisted > 0)) return;
  await insertPayment({
    id: order.id,
    orderId: order.id,
    orderNumber: shortId(order.id),
    amount: unlisted,
    method: order.payment_method || 'Not known',
    date: toDateInput(new Date(order.created_at)),
  });
}

/**
 * Sets the order to Paid or Pending by what is written down, and what its `returns` took off.
 * `added` counts even when this account may write entries but not read them.
 */
export async function matchOrder(order, { method, added } = {}) {
  const saved = await getOrderPayments(order.id);
  const payments = added && !saved.some(({ id }) => id === added.id) ? [...saved, added] : saved;
  // Without the old status, so that only what is written down counts.
  const { due, received } = getPaymentState({ ...order, payment_status: 'Pending' }, payments);
  const isFull = received > 0 && received >= due;
  await updateOrder(order.id, { payment_status: isFull ? 'Paid' : 'Pending', ...(isFull && method && { payment_method: method }) });
}

/**
 * Writes down a payment, or money given back, and updates the order. `id` makes it safe to press Save again.
 * `state` is the order's getPaymentState: money it counts as paid without an entry gets one first.
 */
export async function savePayment({ id, order, orderNumber, state, amount, method, date, isRefund }) {
  let added;
  try {
    await writeUnlisted(order, state);
    added = await insertPayment({ id, orderId: order.id, orderNumber, amount, method, date, isRefund });
  } catch (error) {
    // This account may not write in the accounts. A payment in full can still be kept with the order.
    if (error.code !== NOT_ALLOWED || isRefund || amount < state.balance) throw error;
    await updateOrder(order.id, { payment_status: 'Paid', payment_method: method });
    return;
  }
  await matchOrder(order, { method: isRefund ? null : method, added });
}

/** For a payment written down by mistake. */
export async function removePayment(order, payment) {
  const removed = unwrap(await supabase.from('accounting_ledger').delete().eq('id', payment.id).eq('reference_type', KIND).select('id'));
  if (!removed.length) throw new Error('This account may not remove payments.');
  await matchOrder(order);
}
