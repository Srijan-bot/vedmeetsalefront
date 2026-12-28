/**
 * Rules about products shared by the shop and the admin screens.
 * No React and no database calls here.
 */

/**
 * Categories and concerns have been saved as arrays, Postgres "{a,b}" text,
 * JSON text and comma-separated text over time. Always returns clean strings.
 */
export function toList(value) {
  if (Array.isArray(value)) return cleanList(value);
  if (typeof value !== 'string') return [];

  const text = value.trim();
  if (text.startsWith('{') && text.endsWith('}')) {
    return cleanList(text.slice(1, -1).split(',').map((item) => item.trim().replace(/^"|"$/g, '')));
  }
  if (text.startsWith('[') && text.endsWith(']')) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) return cleanList(parsed);
    } catch {
      // Not JSON after all: treat it as comma-separated text.
    }
  }
  return cleanList(text.split(','));
}

const cleanList = (items) => items.map((item) => String(item).trim()).filter(Boolean);

/** Products point at a category by id; older ones use its name. */
export function isInCategory(product, { id, name }) {
  const wanted = [id, name].filter(Boolean).map((value) => String(value).toLowerCase());
  return toList(product.category).some((value) => wanted.includes(value.toLowerCase()));
}

/** Category names of a product, joined with commas. Products store ids; older ones may hold names. */
export function getCategoryNames(product, categories) {
  return toList(product?.category)
    .map((key) => categories.find(({ id, name }) => id === key || name === key)?.name ?? key)
    .join(', ');
}

/** The previous product form saved sizes like "105 undefined" when no unit was chosen. */
export const cleanMeasure = (text) => text?.replace(/\s+undefined\b/g, '');

/** The same for showing to shoppers: single spaces, and null when it is blank. */
export const tidyMeasure = (text) => cleanMeasure(text)?.replace(/\s+/g, ' ').trim() || null;

/** What the pack holds, such as "100 ml". Null when neither size is filled in. */
export const getPackSize = (product) => tidyMeasure(product.volume) ?? tidyMeasure(product.weight);

/** Names and brands are often saved with stray spaces around them. */
export const tidyProduct = (product) => ({
  ...product,
  name: product.name?.trim() ?? '',
  brand: product.brand?.trim() ?? '',
});

/**
 * Photos are uploaded in this order: pack shot, styled shots, printed label.
 * With three or more, the second is therefore a styled shot.
 * @returns {{ all: string[], styled: string|null }}
 */
export function getPhotos(product) {
  const extra = Array.isArray(product.images) ? product.images : [];
  const all = [...new Set([product.image, ...extra].filter(Boolean))];
  return { all, styled: all.length >= 3 ? all[1] : null };
}

/** Splits text typed as lines or bullets into items. Text on a single line is split at its commas. */
export function splitItems(text) {
  const typed = (text || '').trim();
  return typed
    .split(/[\n•]/.test(typed) ? /[\n•]+/ : /,+/)
    .map((item) => item.trim().replace(/^-\s*/, ''))
    .filter(Boolean);
}

export function stripHtml(value) {
  return String(value ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Units of all sizes together. products.stock_quantity is an old copy that nothing keeps up to date. */
export function getProductStock({ product_variants: sizes, stock_quantity: ownStock }) {
  if (!sizes?.length) return Number(ownStock) || 0;
  return sizes.reduce((sum, size) => sum + (Number(size.stock_quantity) || 0), 0);
}

/** GST percentage of a size. The rate set on the product wins: every size is created with 18 by default. */
export const getGstRate = (product, variant) => Number(product?.gst_rate ?? variant?.gst_rate) || 0;

/** The offer columns that products and sizes both have. The price after the discount is in whole rupees. */
export function toOfferColumns(price, percentage) {
  const percent = Number(percentage) || 0;
  if (percent <= 0) return { discount_percentage: 0, disc_price: null };
  return { discount_percentage: percent, disc_price: Math.round((Number(price) || 0) * (1 - percent / 100)) };
}

const percentOff = (original, selling) => Math.round(((original - selling) / original) * 100);

/**
 * Price of a product, or of one of its sizes.
 * @returns {{ price: number, original: number|null, percent: number }}
 *   original is null when there is nothing to strike through.
 */
export function getPricing(product, variant = null) {
  let price;
  let original;

  if (variant) {
    const base = Number(variant.price) || 0;
    // A size without its own discount uses the product's.
    const discount = variant.discount_percentage || product.discount_percentage || 0;
    price = discount > 0 ? Math.round(base * (1 - discount / 100)) : base;
    original = Number(variant.mrp) || (discount > 0 ? base : null);
  } else {
    const base = Number(product.price) || 0;
    const discounted = Number(product.disc_price) || 0;
    price = discounted > 0 && discounted < base ? discounted : base;
    original = base;
  }

  const hasDiscount = original > price;
  return {
    price,
    original: hasDiscount ? original : null,
    percent: hasDiscount ? percentOff(original, price) : 0,
  };
}

/** Discount to advertise on a card. Uses the stored percentage when there is no discounted price. */
export function getDiscountPercent(product) {
  return getPricing(product).percent || Math.round(Number(product.discount_percentage) || 0);
}
