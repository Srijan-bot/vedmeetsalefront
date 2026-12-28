import { toDateInput } from '@/lib/format';
import { getSizeName } from '@/lib/inventory';
import { getCustomerName, getStatusLabel, isPaid, isUndone } from '@/lib/orders';
import { getReturnedValue, isSale, sumReturns } from '@/lib/returns';

/**
 * Pure functions behind the sales report and the figures on Home. Cancelled orders are not sales. What came back
 * is subtracted on the day of its return invoice. `orders` carry their `returns`; the argument `returns` is those of the period.
 */

const sumOf = (items, getValue) => items.reduce((sum, item) => sum + (Number(getValue(item)) || 0), 0);

/** Totals of a list of orders. `total` is what customers pay, with delivery and after discounts and returns. */
export function getSalesTotals(orders, returns = []) {
  const sales = orders.filter(isSale);
  const back = sumReturns(returns);
  const unpaid = sales.filter((order) => !isPaid(order) && !isUndone(order));
  return {
    orders: sales.length,
    units: sumOf(sales, ({ order_items: items }) => sumOf(items ?? [], ({ quantity }) => quantity)) - back.units,
    total: sumOf(sales, ({ total_amount: total }) => total) - back.value,
    gst: sumOf(sales, ({ tax_amount: gst }) => gst) - back.gst,
    unpaid: sumOf(unpaid, (order) => order.total_amount - getReturnedValue(order)),
    returned: back.value,
    returns: back.count,
    undone: orders.length - sales.length,
  };
}

/** Units and money for each product and size, best seller first. Prices as sold, before any discount on the whole order. */
export function getSalesByProduct(orders, returns = []) {
  const rows = new Map();
  function add(key, details, units, price) {
    const row = rows.get(key) ?? { key, ...details, units: 0, total: 0 };
    row.units += units;
    row.total += units * (Number(price) || 0);
    rows.set(key, row);
  }
  for (const item of orders.filter(isSale).flatMap(({ order_items: items }) => items ?? [])) {
    const details = { name: item.product?.name?.trim() || 'Removed product', size: getSizeName(item.variant), image: item.product?.image };
    add(`${item.product_id} ${item.variant_id}`, details, item.quantity, item.price);
  }
  for (const { productId, variantId, name, size, quantity, price } of returns.flatMap(({ lines }) => lines)) {
    add(`${productId} ${variantId}`, { name, size }, -quantity, price);
  }
  return [...rows.values()].filter(({ units, total }) => units !== 0 || total !== 0).sort((a, b) => b.total - a.total || b.units - a.units);
}

/** First day of the month that is `offset` months from this one. */
export const getMonthStart = (offset = 0, now = new Date()) => new Date(now.getFullYear(), now.getMonth() + offset, 1);

/** The Indian financial year begins on 1 April. */
function getFinancialYearStart(now = new Date()) {
  const year = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return new Date(year, 3, 1);
}

const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** Ready-made periods as { startDate, endDate }, both days included. */
export const PERIODS = [
  { value: 'month', label: 'This month', getRange: () => ({ startDate: toDateInput(getMonthStart()), endDate: toDateInput(new Date()) }) },
  {
    value: 'last-month',
    label: 'Last month',
    getRange: () => ({ startDate: toDateInput(getMonthStart(-1)), endDate: toDateInput(addDays(getMonthStart(), -1)) }),
  },
  {
    value: 'year',
    label: 'This financial year',
    getRange: () => ({ startDate: toDateInput(getFinancialYearStart()), endDate: toDateInput(new Date()) }),
  },
];

/** Start of the first day and end of the last, in local time. */
export function toDates({ startDate, endDate }) {
  return { from: new Date(`${startDate}T00:00:00`), to: addDays(new Date(`${endDate}T00:00:00`), 1) };
}

export const CSV_HEADERS = [
  'Date', 'Order', 'Customer', 'Phone', 'City', 'Products', 'Delivery', 'Discount', 'GST included', 'Total', 'Came back', 'Payment', 'Paid by', 'Status',
];

export function toCsvRow(order) {
  const products = (order.order_items ?? []).map(({ quantity, product, variant }) =>
    [`${quantity} x ${product?.name?.trim() ?? 'Removed product'}`, getSizeName(variant)].filter(Boolean).join(', '),
  );
  return [
    toDateInput(new Date(order.created_at)),
    String(order.id).slice(0, 8),
    getCustomerName(order),
    order.phone,
    order.city,
    products.join('; '),
    order.shipping_amount || 0,
    order.discount_amount || 0,
    order.tax_amount || 0,
    order.total_amount,
    getReturnedValue(order),
    isPaid(order) ? 'Paid' : 'Not paid',
    order.payment_method,
    getStatusLabel(order.status),
  ];
}
