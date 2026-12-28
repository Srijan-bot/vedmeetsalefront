import { isPaid, isUndone, toPaise } from './orders';
import { getReturnedValue } from './returns';

/** What was paid for an order. No React and no database calls. Payments are rows from services/payments.js. */

const sumOf = (rows, column) => rows.reduce((sum, row) => sum + (Number(row[column]) || 0), 0);

/**
 * `order.returns`, when there are any, lower what the customer has to pay: `due`.
 * `unlisted` is money the order counts as paid without an entry for it: the older website only marks orders as Paid.
 * `toRefund` is what still has to be given back for cancelled orders and returned products.
 */
export function getPaymentState(order, payments = []) {
  const total = Number(order.total_amount) || 0;
  const returned = getReturnedValue(order);
  const isOver = isUndone(order);
  const due = isOver && !returned ? 0 : Math.max(0, toPaise(total - returned));
  const listed = toPaise(sumOf(payments, 'debit_amount'));
  const givenBack = toPaise(sumOf(payments, 'credit_amount'));
  // Saving a return writes down the money received before it, see services/returnInvoices.js. So here only `due` can be unlisted.
  const expected = returned > 0 ? due - (listed - givenBack) : total - listed;
  const unlisted = isPaid(order) ? Math.max(0, toPaise(expected)) : 0;
  const received = toPaise(listed + unlisted - givenBack);
  return {
    total,
    returned,
    due,
    unlisted,
    received,
    balance: isOver ? 0 : Math.max(0, toPaise(due - received)),
    toRefund: isOver || returned > 0 ? Math.max(0, toPaise(received - due)) : 0,
  };
}

/** Payments by order: Map of order id to its rows. */
export function groupPayments(payments) {
  const groups = new Map();
  for (const payment of payments) groups.set(payment.reference_id, [...(groups.get(payment.reference_id) ?? []), payment]);
  return groups;
}
