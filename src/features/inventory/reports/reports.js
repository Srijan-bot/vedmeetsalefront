import { daysFromNow, getDaysToExpiry, getStock } from '@/lib/inventory';
import { getGstRate } from '@/lib/products';

/** The sums behind the purchase reports. No React and no database calls here. */

const AGING_DAYS = 90;

const sumOf = (items, getValue) => items.reduce((sum, item) => sum + getValue(item), 0);

/** Types were saved in mixed case over time. */
const isPurchase = ({ transaction_type: type }) => ['purchase', 'inward'].includes(type?.toLowerCase());

const getPurchaseValue = (entry) =>
  entry.total_value || Math.abs(entry.quantity_change || 0) * (entry.unit_cost || entry.product_variants?.cost_price || 0);

/** Sizes in stock whose last delivery was over 90 days ago, with their nearest expiry date. */
export function getAgingStock({ variants, batches, ledger }) {
  const lastMoved = new Map();
  for (const { variant_id: id, transaction_date: date } of ledger) {
    lastMoved.set(id, Math.max(lastMoved.get(id) ?? 0, new Date(date).getTime()));
  }
  const limit = daysFromNow(-AGING_DAYS).getTime();

  const items = variants
    .filter((variant) => getStock(variant) > 0 && (lastMoved.get(variant.id) ?? new Date(variant.created_at).getTime()) < limit)
    .map((variant) => {
      const [nearestExpiry = null] = batches
        .filter((batch) => batch.variant_id === variant.id && batch.expiry_date)
        .map((batch) => batch.expiry_date)
        .sort();
      return { ...variant, nearestExpiry, value: getStock(variant) * (variant.price || 0) };
    });
  return { items, totalValue: sumOf(items, (item) => item.value) };
}

export function getSuggestedAction(expiryDate) {
  const days = getDaysToExpiry({ expiry_date: expiryDate });
  if (days <= 0) return 'Take off the shelf';
  if (days < 90) return 'Put on offer';
  return 'No hurry';
}

/** Purchases per calendar month, oldest first. */
export function getMonthlyPurchases(ledger) {
  const months = new Map();
  for (const entry of ledger.filter(isPurchase)) {
    const date = new Date(entry.transaction_date);
    const time = new Date(date.getFullYear(), date.getMonth()).getTime();
    months.set(time, (months.get(time) ?? 0) + getPurchaseValue(entry));
  }
  const rows = [...months]
    .sort(([a], [b]) => a - b)
    .map(([time, purchases]) => ({ name: new Date(time).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }), purchases }));
  return { rows, total: sumOf(rows, (row) => row.purchases) };
}

/** GST paid on purchases, per rate. Cost prices are taken as before GST. */
export function getGstPaid({ variants, ledger }) {
  const variantsById = new Map(variants.map((variant) => [variant.id, variant]));
  const slabs = new Map();
  for (const entry of ledger.filter(isPurchase)) {
    const variant = variantsById.get(entry.variant_id);
    const rate = getGstRate(variant?.products, variant);
    slabs.set(rate, (slabs.get(rate) ?? 0) + getPurchaseValue(entry));
  }
  const rows = [...slabs].sort(([a], [b]) => a - b).map(([rate, value]) => ({ rate, value, gst: (value * rate) / 100 }));
  return { rows, total: sumOf(rows, (row) => row.gst) };
}
