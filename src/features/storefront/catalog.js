import { useSharedData } from '@/hooks/useSharedData';
import { isInCategory } from '@/lib/products';
import { createSharedData } from '@/lib/sharedData';
import { getPublishedProducts } from '@/services/products';
import { getSiteSettingsToEdit } from '@/services/settings';
import { getBrands, getCategories, getConcerns } from '@/services/taxonomy';

const TIMEOUT_MS = 10_000;

const EMPTY_CATALOG = { products: [], categories: [], concerns: [], brands: [] };

/** Used until the settings load, and for any that are blank. */
const DEFAULT_STORE = {
  heroTitle: 'Pure Ayurveda, Delivered.',
  heroSubtitle: 'Authentic remedies sourced from nature, crafted for your modern lifestyle.',
  company: 'Vedmeet Organics Pvt. Ltd.',
  address: ['Viswnathpuram Colony, Awaleshpur', 'Varanasi, U.P, 221106'],
  email: 'support@vedmeet.com',
};


function withTimeout(promise) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('The connection is taking too long.')), TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Published products, and the categories and brands that have at least one of them. */
async function fetchCatalog() {
  const [products, categories, concerns, brands] = await Promise.all([
    getPublishedProducts(),
    getCategories(),
    getConcerns(),
    getBrands(),
  ]);
  const countIn = (category) => products.filter((product) => isInCategory(product, category)).length;
  const brandNames = new Set(products.map(({ brand }) => brand.toLowerCase()));

  return {
    products,
    categories: categories.map((category) => ({ ...category, count: countIn(category) })).filter(({ count }) => count > 0),
    concerns,
    brands: brands.map((brand) => ({ ...brand, name: brand.name.trim() })).filter(({ name }) => brandNames.has(name.toLowerCase())),
  };
}

/** Headline and company details from the admin Settings page, and whether the shop is closed for now. */
async function fetchStore() {
  // Fails when the settings cannot be read, so that the defaults never replace the saved copy.
  const settings = await getSiteSettingsToEdit();
  const address = [settings.company_address_line1, settings.company_address_line2].filter(Boolean);
  return {
    heroTitle: settings.hero_title || DEFAULT_STORE.heroTitle,
    heroSubtitle: settings.hero_subtitle || DEFAULT_STORE.heroSubtitle,
    company: settings.company_name || DEFAULT_STORE.company,
    address: address.length > 0 ? address : DEFAULT_STORE.address,
    // Saved as one line of text: "support@… | +91…"
    email: settings.company_contact?.match(/[^\s|,]+@[^\s|,]+/)?.[0] ?? DEFAULT_STORE.email,
    isClosed: settings.maintenance_mode === 'true',
  };
}

// Change the number at the end when the shape of the data changes: copies in browsers are then ignored.
const catalog = createSharedData('vedmeet-catalog-1', () => withTimeout(fetchCatalog()));
const store = createSharedData('vedmeet-store-1', () => withTimeout(fetchStore()));

/** The catalogue straight from the database, or from less than a minute ago. */
export const loadCatalog = catalog.refresh;
export const useCatalog = () => useSharedData(catalog, EMPTY_CATALOG);
export const useStore = () => useSharedData(store, DEFAULT_STORE);

/** The categories with the most products, in alphabetical order. */
export const getTopCategories = (categories, limit) =>
  [...categories]
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .sort((a, b) => a.name.localeCompare(b.name));
