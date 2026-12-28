import { attachReturns, toReturn } from '@/lib/returns';
import { supabase } from '@/lib/supabase';
import { readAll, readByIds, readOr, unwrap } from './query';

/**
 * A return invoice is one row in accounting_ledger:
 *   reference_type  order_return            account_name   its number, such as CN/26-27/00001
 *   reference_id    the order               credit_amount  what the returned products come to
 *   tags            "gst:<amount>" and "return:<JSON>" with the products and everything the invoice prints
 * They are made and removed in services/returnInvoices.js.
 */
export const RETURN_KIND = 'order_return';
const COLUMNS = 'id, transaction_date, account_name, credit_amount, reference_id, tags';

const select = () => supabase.from('accounting_ledger').select(COLUMNS).eq('reference_type', RETURN_KIND);

/** Every return, newest first. */
export const getAllReturns = async () =>
  (await readAll(() => select().order('transaction_date', { ascending: false }).order('id'))).map(toReturn);

/** Returns of a period, oldest first. Dates are Date objects; `to` is not included. */
export const getReturnsBetween = async (from, to) =>
  (
    await readAll(() => select().gte('transaction_date', from.toISOString()).lt('transaction_date', to.toISOString()).order('transaction_date').order('id'))
  ).map(toReturn);

/** Null when there is none with this id. */
export async function getReturn(id) {
  const row = unwrap(await select().eq('id', id).maybeSingle());
  return row && toReturn(row);
}

/** The orders, each with its `returns`, oldest first. */
export async function withReturns(orders) {
  const rows = await readByIds(orders.map(({ id }) => id), (ids) => select().in('reference_id', ids).order('transaction_date'));
  return attachReturns(orders, rows.map(toReturn));
}

/** The same for someone who may not read the accounts: their orders then have no returns. */
export const withReturnsIfAllowed = (orders) => readOr(attachReturns(orders, []), 'the returns of orders', withReturns(orders));
