/** Stock rules shared by the admin screens. No React and no database calls. */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Used for sizes that have no minimum stock level of their own. */
const DEFAULT_MIN_STOCK = 10;

/** Batches that expire within this many days are pointed out. */
export const EXPIRY_WARNING_DAYS = 90;

export const getMinStock = ({ min_stock_level: minimum }) => parseInt(minimum) || DEFAULT_MIN_STOCK;

export const getStock = ({ stock_quantity: quantity }) => parseInt(quantity) || 0;

export const isSoldOut = (variant) => getStock(variant) <= 0;
/** At or below the minimum. Includes sold out. */
export const isLowStock = (variant) => getStock(variant) <= getMinStock(variant);

const PLAIN_SIZE_NAMES = ['', 'standard', 'default'];

/** A size's name, or '' when it only says "Standard". */
export const getSizeName = (variant) => {
  const name = variant?.name?.trim() ?? '';
  return PLAIN_SIZE_NAMES.includes(name.toLowerCase()) ? '' : name;
};

/** "Neem Soap, 100 g" for a variant row that carries its product as `products`. */
export const getItemName = (variant) =>
  [variant.products?.name?.trim() || 'Unknown product', getSizeName(variant)].filter(Boolean).join(', ');

// Expiry. A batch without an expiry date never expires.
export function daysFromNow(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

export const expiresBefore = ({ expiry_date: expiry }, date) => Boolean(expiry) && new Date(expiry) < date;

export const isExpired = (batch) => expiresBefore(batch, new Date());

/** Negative once the batch has expired, Infinity when it never does. */
export const getDaysToExpiry = ({ expiry_date: expiry }) =>
  expiry ? Math.ceil((new Date(expiry) - Date.now()) / DAY_MS) : Infinity;

const expiryTime = ({ expiry_date: expiry }) => (expiry ? new Date(expiry).getTime() : Infinity);

/**
 * How many units of each batch should still be on the shelf.
 *
 * Sales are not recorded per batch. Staff are told to sell the earliest expiry first, so
 * whatever is left must be from the batches that expire last: those are filled first.
 * Returned earliest expiry first, as `remaining`; empty batches are left out.
 */
export function allocateBatches(stock, batches) {
  let left = Math.max(0, stock);
  return batches
    .toSorted((a, b) => expiryTime(b) - expiryTime(a))
    .map((batch) => {
      const remaining = Math.min(left, Math.max(0, batch.initial_quantity || 0));
      left -= remaining;
      return { ...batch, remaining };
    })
    .filter(({ remaining }) => remaining > 0)
    .reverse();
}

/** A count this far from the present one is more often a typing slip than a real change. */
export function isSurprisingCount(present, counted) {
  const difference = Math.abs(counted - present);
  return difference > 20 && (counted > present * 3 || counted * 3 < present);
}
