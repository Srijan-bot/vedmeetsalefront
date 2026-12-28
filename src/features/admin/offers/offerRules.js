import { formatPrice } from '@/lib/format';
import { toOfferColumns } from '@/lib/products';

/** More than this is almost always a typing slip. */
export const MAX_PERCENT = 90;

/** Products named one by one before a change is made; the rest are counted. */
const NAMED = 4;

/** What carries a price: the sizes, or the product itself when it has none. */
const getPriced = (product) => (product.product_variants.length ? product.product_variants : [product]);

const getPercents = (product) => getPriced(product).map((size) => Number(size.discount_percentage || product.discount_percentage) || 0);

const hasOffer = (product) => getPercents(product).some((percent) => percent > 0);

export const FILTERS = [
  { value: 'all', label: 'All', test: () => true, empty: 'No products in the shop' },
  { value: 'on-offer', label: 'On offer', test: hasOffer, empty: 'Nothing is on offer' },
  { value: 'no-offer', label: 'Not on offer', test: (product) => !hasOffer(product), empty: 'Every product is on offer' },
];

/** Hidden products are listed only while they still carry an offer, so that it can be ended. */
export const isOfferable = (product) => !product.is_archived || hasOffer(product);

function formatRange(prices) {
  const known = prices.filter((price) => price > 0);
  if (!known.length) return 'Price on request';
  const [low, high] = [Math.min(...known), Math.max(...known)];
  return low === high ? formatPrice(low) : `${formatPrice(low)} to ${formatPrice(high)}`;
}

/** Prices after a discount on every size, as text. */
const formatDiscounted = (product, percents) =>
  formatRange(getPriced(product).map(({ price }, index) => toOfferColumns(price, percents[index]).disc_price ?? Number(price)));

/** The normal price, the price now and the discount as shown in the list. `discount` is null without an offer. */
export function describeOffer(product) {
  const percents = getPercents(product);
  const [low, high] = [Math.min(...percents), Math.max(...percents)];
  return {
    before: formatRange(getPriced(product).map(({ price }) => Number(price))),
    now: formatDiscounted(product, percents),
    discount: high > 0 ? `${low === high ? '' : 'up to '}${high}% off` : null,
  };
}

/** "Orthomal oil: ₹338 instead of ₹375." for the question before an offer starts. */
export function describeChange(products, percent) {
  const lines = products.slice(0, NAMED).map((product) => {
    const now = formatDiscounted(product, getPriced(product).map(() => percent));
    return `${product.name.trim()}: ${now} instead of ${describeOffer(product).before}.`;
  });
  const others = products.length - NAMED;
  return [...lines, others > 0 && `And ${others} more.`].filter(Boolean).join(' ');
}
