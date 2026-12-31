import { getDiscountPercent, getPhotos, getProductStock, isInCategory, toList } from '@/lib/products';

/** Products shown on the home page before "See all". */
export const PAGE_SIZE = 12;
const EXAMPLE_PRODUCTS = 2;
const SLIDER_LENGTH = 10;
const MIN_DEALS = 3;
const MIN_SLIDER_ITEMS = 4;

const number = (value) => Number(value) || 0;
const byStockFirst = (a, b) => (getProductStock(b) > 0) - (getProductStock(a) > 0);

/** A full set of photos means that the first one is a good pack shot. */
const byPhotosFirst = (a, b) => Boolean(getPhotos(b).styled) - Boolean(getPhotos(a).styled);

/** Products for the pictures of how to order: in stock first, and from different categories where possible. */
export function getExampleProducts(products) {
  const candidates = products.filter(({ image }) => image).sort((a, b) => byStockFirst(a, b) || byPhotosFirst(a, b));
  const picked = [];
  const usedCategories = new Set();

  for (const product of candidates) {
    const categories = toList(product.category);
    if (categories.some((id) => usedCategories.has(id))) continue;
    categories.forEach((id) => usedCategories.add(id));
    picked.push(product);
  }
  return [...new Set([...picked, ...candidates])].slice(0, EXAMPLE_PRODUCTS);
}

/** Each category with the photo of one of its products, using a different product each time where possible. */
export function getCategoryTiles(categories, products) {
  const used = new Set();
  // Categories with the fewest products choose first.
  const tiles = [...categories]
    .sort((a, b) => a.count - b.count)
    .map((category) => {
      const members = products.filter((product) => product.image && isInCategory(product, category));
      const product = members.find(({ id }) => !used.has(id)) ?? members[0];
      if (product) used.add(product.id);
      return { ...category, image: product?.image ?? category.image };
    });
  return tiles.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Sliders above the product grid: discounts when there are a few, then the most reviewed
 * products once the catalogue is too big for the grid to show all of it.
 */
export function getSliders(products) {
  const deals = products
    .filter((product) => getDiscountPercent(product) > 0)
    .sort((a, b) => getDiscountPercent(b) - getDiscountPercent(a))
    .slice(0, SLIDER_LENGTH);
  const popular = products
    .filter(({ reviews }) => number(reviews) > 0)
    .sort((a, b) => number(b.reviews) - number(a.reviews) || number(b.rating) - number(a.rating))
    .slice(0, SLIDER_LENGTH);

  return [
    deals.length >= MIN_DEALS && { id: 'deals', title: 'Best deals', items: deals, viewAllTo: '/shop?sort=discount' },
    products.length > PAGE_SIZE &&
      popular.length >= MIN_SLIDER_ITEMS && {
        id: 'popular',
        title: 'Most reviewed',
        items: popular,
        viewAllTo: '/shop?sort=rating',
      },
  ].filter(Boolean);
}
