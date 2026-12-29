/** Rules about what a shopper is ordering. No React and no database calls. */
import { DELIVERY_CHARGE, getSaleTotals } from './orders';
import { getGstRate, getPackSize, getPricing } from './products';

/** One product as it is ordered. `product` comes with its product_variants. */
export function toOrderItem({ product, variant = product.product_variants?.[0] ?? null, quantity = 1 }) {
  const hasSizes = product.product_variants?.length > 1;
  return {
    product,
    variant,
    quantity,
    // A lone size, usually called "Standard", is not worth naming.
    size: hasSizes ? variant.name : getPackSize(product),
    price: getPricing(product, variant).price,
    gstRate: getGstRate(product, variant),
  };
}

/**
 * Cart lines with today's names and prices. `missing` are the lines whose product or size is no longer on sale.
 * Lines are { productId, variantId, quantity }.
 */
export function getCartItems(lines, products) {
  const items = [];
  const missing = [];
  for (const line of lines) {
    const product = products.find(({ id }) => id === line.productId);
    const sizes = product?.product_variants ?? [];
    const variant = sizes.find(({ id }) => id === line.variantId) ?? (sizes.length === 1 ? sizes[0] : null);
    if (product && (variant || sizes.length === 0)) items.push({ ...toOrderItem({ product, variant, quantity: line.quantity }), line });
    else missing.push(line);
  }
  return { items, missing };
}

/** { items, delivery, total, gst, gstByRate, hasUnpriced }. GST is the part of the prices that is tax, for each rate. */
export function getOrderTotals(orderItems) {
  const priced = orderItems.filter(({ price }) => price > 0);
  const rates = [...new Set(priced.map(({ gstRate }) => gstRate))].filter((rate) => rate > 0).sort((a, b) => a - b);
  return {
    ...getSaleTotals({ lines: priced, delivery: DELIVERY_CHARGE }),
    gstByRate: rates.map((rate) => ({ rate, amount: getSaleTotals({ lines: priced.filter(({ gstRate }) => gstRate === rate) }).gst })),
    hasUnpriced: priced.length < orderItems.length,
  };
}
