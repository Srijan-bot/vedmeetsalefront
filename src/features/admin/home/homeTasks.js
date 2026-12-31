import { isWaiting } from '@/features/admin/leads/leads';
import { getMonthStart, getSalesTotals } from '@/features/admin/sales/salesReport';
import { isItemExpiring, isItemLow, isItemSoldOut, toStockItems } from '@/features/inventory/stock/stockItems';
import { countOf, formatMoney } from '@/lib/format';
import { EXPIRY_WARNING_DAYS } from '@/lib/inventory';
import { isNew, isToSend, isUnpaid } from '@/lib/orders';
import { isBetween } from '@/lib/returns';
import { getBillsDueSoon } from '@/lib/suppliers';
import { isWaiting as isRequestWaiting } from '@/lib/whatsappRequests';

/** The work that is waiting, most urgent first: { path, count, label, note }. Nothing waiting is left out. */
export function getTasks({ orders, requests, leads, variants, batches, suppliers }) {
  const items = toStockItems(variants, batches);
  const unpaid = orders.filter(isUnpaid);
  const bills = getBillsDueSoon(suppliers);
  const count = (list, test) => list.filter(test).length;

  return [
    { path: '/admin/orders', count: count(requests, isRequestWaiting), label: 'WhatsApp orders to check', note: 'Record the sale once you have checked them' },
    { path: '/admin/orders?show=new', count: count(orders, isNew), label: 'New orders', note: 'Confirm them with the customer' },
    { path: '/admin/orders?show=to-send', count: count(orders, isToSend), label: 'Orders to pack and send' },
    { path: '/admin/leads', count: count(leads, isWaiting), label: 'People waiting for a call' },
    {
      path: '/admin/orders?show=unpaid',
      count: unpaid.length,
      label: 'Orders not paid yet',
      note: `${formatMoney(getSalesTotals(unpaid).unpaid)} to collect`,
    },
    {
      path: '/admin/suppliers?show=due',
      count: bills.length,
      label: 'Supplier bills to pay',
      note: `${formatMoney(bills.reduce((sum, { left }) => sum + left, 0))}, due this week or late`,
    },
    { path: '/admin/stock?show=sold-out', count: count(items, isItemSoldOut), label: 'Sold out', note: 'On sale in the shop, with nothing left' },
    { path: '/admin/stock?show=low', count: count(items, isItemLow), label: 'Running low', note: 'Time to order more' },
    { path: '/admin/stock?show=expiring', count: count(items, isItemExpiring), label: 'Expiring', note: `Within ${EXPIRY_WARNING_DAYS} days, or expired already` },
  ].filter((task) => task.count > 0);
}

/** Totals for this month so far, and for the same days of last month, to compare like with like. */
export function getMonthSales(orders, returns, now = new Date()) {
  const totalsBetween = (from, to) =>
    getSalesTotals(
      orders.filter(({ created_at: created }) => isBetween(created, { from, to })),
      returns.filter(({ date }) => isBetween(date, { from, to })),
    );
  const lastStart = getMonthStart(-1, now);
  const monthStart = getMonthStart(0, now);
  const sameMoment = new Date(lastStart.getTime() + (now - monthStart));
  return {
    current: totalsBetween(monthStart, new Date(now.getTime() + 1)),
    previous: totalsBetween(lastStart, sameMoment < monthStart ? sameMoment : monthStart),
  };
}

/** "₹2,400 more than by this day last month" */
export function describeChange({ current, previous }) {
  if (previous.orders === 0) return null;
  const difference = Math.round(current.total - previous.total);
  if (difference === 0) return 'The same as by this day last month';
  return `${formatMoney(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'} than by this day last month`;
}

export const describeSales = ({ orders, units }) => `${countOf(orders, 'order')}, ${countOf(units, 'unit')}`;
