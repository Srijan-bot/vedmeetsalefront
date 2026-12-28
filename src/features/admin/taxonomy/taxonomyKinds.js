import { countOf } from '@/lib/format';
import { isInCategory } from '@/lib/products';

/**
 * The three lists that sort products. `value` is also the database table.
 * Products store a category or concern by id, and a brand by its name.
 */
export const KINDS = [
  { value: 'categories', label: 'Categories', noun: 'category', text: 'Shoppers use these to browse the shop.' },
  { value: 'concerns', label: 'Health concerns', noun: 'health concern', text: 'What a product helps with, such as joint pain.' },
  { value: 'brands', label: 'Brands', noun: 'brand', text: 'The maker of a product, with a logo and a few words about it.' },
];

/** "Hair Care" and "haircare" are the same. */
const toKey = (name) => (name ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export const findSameName = (items, name, ownId) => items.find((item) => item.id !== ownId && toKey(item.name) === toKey(name));

const isSameBrand = (product, brand) => (product.brand ?? '').trim().toLowerCase() === brand.name.trim().toLowerCase();

const isUsedBy = {
  categories: (product, category) => isInCategory(product, category),
  concerns: (product, concern) => isInCategory({ category: product.concern }, concern),
  brands: isSameBrand,
};

/** The products that use an item of this kind. */
export const getUsers = (kind, item, products) => products.filter((product) => isUsedBy[kind](product, item));

/** How a brand is spelled on the products that use it. */
export const getUsedNames = (brand, products) => [...new Set(getUsers('brands', brand, products).map((product) => product.brand))];

export function describeUse(users) {
  const onSale = users.filter((product) => !product.is_archived).length;
  if (onSale) return `${countOf(onSale, 'product')} on sale`;
  return users.length ? 'Only hidden products, so shoppers do not see it' : 'No products, so shoppers do not see it';
}

const EFFECTS = {
  categories: 'They stay on sale, but without this category.',
  concerns: 'They stay on sale, but without this health concern.',
  brands: 'They stay on sale and keep the name, but the logo and the text about the brand are gone.',
};

export const describeDelete = (kind, users) =>
  users.length ? `${countOf(users.length, 'product')} ${users.length === 1 ? 'uses' : 'use'} it. ${EFFECTS[kind]}` : 'No product uses it.';