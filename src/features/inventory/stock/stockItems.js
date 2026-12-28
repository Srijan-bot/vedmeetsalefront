import { formatDate } from '@/lib/format';
import { allocateBatches, EXPIRY_WARNING_DAYS, getDaysToExpiry, getItemName, getMinStock, getStock, isExpired, isLowStock, isSoldOut } from '@/lib/inventory';

/** Pure functions behind the stock screens. An item is one size of one product with its batches. */

/** Items by name, each with the batches that should still be on the shelf, earliest expiry first. */
export function toStockItems(variants, batches) {
  return variants
    .filter(({ products }) => products)
    .map((variant) => {
      const stock = getStock(variant);
      const left = allocateBatches(stock, batches.filter((batch) => batch.variant_id === variant.id));
      const [first] = left.filter(({ expiry_date: expiry }) => expiry);
      return {
        id: variant.id,
        name: getItemName(variant),
        variant,
        stock,
        batches: left,
        nextExpiry: first?.expiry_date ?? null,
        isHidden: Boolean(variant.products.is_archived),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

const isOnSale = ({ isHidden }) => !isHidden;
export const isItemSoldOut = (item) => isOnSale(item) && isSoldOut(item.variant);
export const isItemLow = (item) => isOnSale(item) && !isSoldOut(item.variant) && isLowStock(item.variant);
/** Expired stock counts too: it is the most urgent. */
export const isItemExpiring = ({ batches }) => batches.some((batch) => getDaysToExpiry(batch) <= EXPIRY_WARNING_DAYS);
export const isToReorder = (item) => isItemSoldOut(item) || isItemLow(item);

export const FILTERS = [
  { value: 'on-sale', label: 'On sale', test: isOnSale },
  { value: 'sold-out', label: 'Sold out', test: isItemSoldOut, isWork: true, empty: 'Nothing is sold out' },
  { value: 'low', label: 'Running low', test: isItemLow, isWork: true, empty: 'Nothing is running low' },
  { value: 'expiring', label: 'Expiring', test: isItemExpiring, isWork: true, empty: `Nothing expires in the next ${EXPIRY_WARNING_DAYS} days` },
  { value: 'hidden', label: 'Hidden from the shop', test: ({ isHidden }) => isHidden, empty: 'No products are hidden' },
];

export function matchesSearch({ name, variant, batches }, search) {
  const text = search.trim().toLowerCase();
  const fields = [name, variant.sku, variant.products?.brand, ...batches.map((batch) => batch.batch_number)];
  return !text || fields.some((value) => value?.toLowerCase().includes(text));
}

/** "Expired on 3 Jan 2026" or "Expires 3 Jan 2027" */
export const describeExpiry = (batch) =>
  batch.expiry_date ? `${isExpired(batch) ? 'Expired on' : 'Expires'} ${formatDate(batch.expiry_date)}` : 'No expiry date';


export const CSV_HEADERS = ['Product', 'Brand', 'SKU', 'In stock', 'Reorder at', 'Cost of one', 'Value at cost', 'Next expiry', 'On sale'];

export const toCsvRow = ({ name, variant, stock, nextExpiry, isHidden }) => [
  name,
  variant.products?.brand,
  variant.sku,
  stock,
  getMinStock(variant),
  variant.cost_price || '',
  variant.cost_price ? stock * variant.cost_price : '',
  nextExpiry ?? '',
  isHidden ? 'No' : 'Yes',
];
