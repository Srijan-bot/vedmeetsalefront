import { countOf } from '@/lib/format';
import { daysFromNow, getMinStock } from '@/lib/inventory';
import { isUndone } from '@/lib/orders';
import { isToReorder } from './stockItems';

/** What to buy and what does not sell, from the orders of the last 90 days. Pure functions; items come from toStockItems. */

export const SALES_DAYS = 90;
const RECENT_DAYS = 30;
/** Products that run out sooner than this are on the list, so that a delivery can still arrive in time. */
const WARNING_DAYS = 14;

export const COVER_OPTIONS = [
  { value: 15, label: '2 weeks' },
  { value: 30, label: '1 month' },
  { value: 60, label: '2 months' },
];

/** Units sold of each size in an order list: Map of variant id to units. */
function getUnitsSold(orders) {
  const sold = new Map();
  for (const { order_items: lines } of orders) {
    for (const { variant_id: id, quantity } of lines ?? []) sold.set(id, (sold.get(id) ?? 0) + quantity);
  }
  return sold;
}

/** Adds to each item what was sold, and how many days the stock lasts at that pace (Infinity when nothing sells). */
export function addSales(items, orders) {
  const sales = orders.filter((order) => !isUndone(order));
  const recentStart = daysFromNow(-RECENT_DAYS);
  const all = getUnitsSold(sales);
  const recent = getUnitsSold(sales.filter(({ created_at: created }) => new Date(created) >= recentStart));

  return items.map((item) => {
    const sold = all.get(item.id) ?? 0;
    const soldRecently = recent.get(item.id) ?? 0;
    // The faster of the two, so that a product that has just become popular does not run out.
    const perDay = Math.max(sold / SALES_DAYS, soldRecently / RECENT_DAYS);
    return { ...item, sold, soldRecently, perDay, daysLeft: perDay > 0 ? Math.floor(Math.max(0, item.stock) / perDay) : Infinity };
  });
}

/** Enough for `days` of sales on top of the reorder level, but never less than the product's usual order quantity. */
export function getSuggestedUnits({ variant, stock, perDay }, days) {
  const needed = Math.ceil(perDay * days) + getMinStock(variant) - Math.max(0, stock);
  return Math.max(1, needed, parseInt(variant.reorder_quantity) || 0);
}

/** Products on sale that are low or will be soon. What runs out first, and sells most, comes first. */
export const getToOrder = (items) =>
  items
    .filter((item) => isToReorder(item) || (!item.isHidden && item.daysLeft <= WARNING_DAYS))
    .sort((a, b) => a.daysLeft - b.daysLeft || b.sold - a.sold || a.stock - b.stock);

export const getStockValue = ({ stock, variant }) => Math.max(0, stock) * (variant.cost_price || 0);

/** In stock for the whole time, and not one was sold. The most money comes first. */
export function getUnsold(items) {
  const start = daysFromNow(-SALES_DAYS);
  return items
    .filter((item) => item.stock > 0 && item.sold === 0 && new Date(item.variant.created_at) < start)
    .sort((a, b) => getStockValue(b) - getStockValue(a) || b.stock - a.stock);
}

export function describePace({ stock, soldRecently, sold, daysLeft }) {
  const pace = soldRecently > 0 ? `${countOf(soldRecently, 'unit')} sold in ${RECENT_DAYS} days` : `${sold ? countOf(sold, 'unit') : 'None'} sold in ${SALES_DAYS} days`;
  if (stock <= 0) return `Sold out. ${pace}.`;
  const end = daysLeft === Infinity ? '' : ` Lasts about ${countOf(daysLeft, 'day')}.`;
  return `${stock} left. ${pace}.${end}`;
}

/** Text to send to a supplier. Rows are { item, units }. */
export const toOrderText = (rows) => ['Vedmeet order', ...rows.map(({ item, units }) => `${item.name}: ${countOf(units, 'unit')}`)].join('\n');

export const ORDER_HEADERS = ['Product', 'Brand', 'SKU', 'In stock', 'Sold in 90 days', 'Order', 'Cost of one', 'Cost'];

export const toOrderCsv = (rows) =>
  rows.map(({ item, units }) => {
    const cost = item.variant.cost_price || 0;
    return [item.name, item.variant.products?.brand?.trim(), item.variant.sku, item.stock, item.sold, units, cost || '', cost ? cost * units : ''];
  });
