import { supabase } from '@/lib/supabase';
import { requireUser } from './auth';
import { readAll, readByIds, unwrap, unwrapOr } from './query';

const DUPLICATE_KEY = '23505';

const WITH_ITEMS = `*,
  order_items (id, quantity, price, product_id, variant_id,
    product:products (name, image),
    variant:product_variants (name))`;

/** Every order with its lines, newest first. */
export async function getOrders() {
  return unwrap(await supabase.from('orders').select(WITH_ITEMS).order('created_at', { ascending: false }));
}

/** Who ordered and for how much, for every order, newest first. Without the products, so that it loads fast. */
export const getOrderContacts = () =>
  readAll(() =>
    supabase
      .from('orders')
      .select('id, first_name, last_name, email, phone, address, city, zip, shipping_address, total_amount, status, payment_status, created_at')
      .order('created_at', { ascending: false })
      .order('id'),
  );

/** Orders made in a period, with their lines. Dates are Date objects; `to` is not included. */
export const getOrdersBetween = (from, to) =>
  readAll(() =>
    supabase
      .from('orders')
      .select(WITH_ITEMS)
      .gte('created_at', from.toISOString())
      .lt('created_at', to.toISOString())
      .order('created_at', { ascending: false })
      .order('id'),
  );

/** Orders of a period with the cost, HSN code and GST rate of each line, however many there are. */
export const getOrdersForAccounts = (from, to) =>
  readAll(() =>
    supabase
      .from('orders')
      .select(
        `*,
        order_items (id, quantity, price, product_id, variant_id,
          product:products (name, hsn_code, gst_rate),
          variant:product_variants (name, hsn_code, gst_rate, cost_price))`,
      )
      .gte('created_at', from.toISOString())
      .lt('created_at', to.toISOString())
      .order('created_at')
      .order('id'),
  );

/** These orders, without their lines. */
export const getOrdersById = (ids) => readByIds(ids, (part) => supabase.from('orders').select('*').in('id', part));

/** Orders marked as returned, newest first. */
export const getReturnedOrders = () =>
  readAll(() => supabase.from('orders').select('id, first_name, last_name, created_at').eq('status', 'Returned').order('created_at', { ascending: false }).order('id'));

/** Orders that are not marked as paid, without cancelled and returned ones. */
export const getUnpaidOrders = () =>
  readAll(() =>
    supabase
      .from('orders')
      .select('*')
      .or('payment_status.is.null,payment_status.neq.Paid')
      .not('status', 'in', '("Cancelled","Returned")')
      .order('created_at')
      .order('id'),
  );

/** Null when the order does not exist or may not be seen. */
export async function getOrder(id) {
  return unwrapOr(null, 'order', await supabase.from('orders').select('*').eq('id', id).single());
}

/** An order's lines with each product's name and photos, and the size. */
export async function getOrderItems(orderId) {
  const result = await supabase.from('order_items').select('*, product:products(name, image, images), variant:product_variants(name)').eq('order_id', orderId);
  return unwrap(result) || [];
}

/** An order's lines with the stock, size and tax details that staff need. */
export async function getOrderLines(orderId) {
  const result = await supabase
    .from('order_items')
    .select(
      `*,
      product:products(name, image, images, weight, dimensions, volume, gst_rate),
      variant:product_variants(id, name, sku, stock_quantity, weight, dimensions, volume, gst_rate)`,
    )
    .eq('order_id', orderId);
  return unwrap(result);
}

/** A sale the shop made itself. `id` comes from the form, so sending it twice cannot make two orders. */
export async function createOrder({ id, lines, ...order }) {
  const user = await requireUser();
  // An order without a user can be read by anyone, so it is kept under the staff member who recorded it.
  const { error } = await supabase.from('orders').insert({ ...order, id, user_id: user.id });
  if (error && error.code !== DUPLICATE_KEY) throw error;

  if (error) {
    // An earlier attempt got through although its answer was lost: finish it instead of starting again.
    const savedLines = unwrap(await supabase.from('order_items').select('id').eq('order_id', id));
    if (savedLines.length) return;
    await updateOrder(id, order);
  }
  unwrap(await supabase.from('order_items').insert(lines.map((line) => ({ ...line, order_id: id }))));
  await addStatusHistory(id, null, order.status, user.id);
}

/** A record for later. The order itself does not depend on it. */
async function addStatusHistory(orderId, oldStatus, newStatus, userId) {
  const { error } = await supabase
    .from('order_status_history')
    .insert({ order_id: orderId, old_status: oldStatus, new_status: newStatus, changed_by: userId });
  if (error) console.error('Could not save the status history:', error);
}

/** Saves changes and reports when the database silently refused them. */
export async function updateOrder(id, changes) {
  const rows = unwrap(await supabase.from('orders').update(changes).eq('id', id).select('id'));
  if (!rows.length) throw new Error('This account may not change orders.');
}

/** The tracking number is kept in the delivery_code column. */
export async function updateOrderStatus(order, status, changes = {}) {
  const user = await requireUser();
  await updateOrder(order.id, { status, ...changes });
  await addStatusHistory(order.id, order.status, status, user.id);
}

/** Every change of status, oldest first. */
export async function getStatusHistory(orderId) {
  const result = await supabase.from('order_status_history').select('*').eq('order_id', orderId).order('changed_at');
  return unwrapOr([], 'status history', result);
}
