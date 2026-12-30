import { matchesHindi } from '@/i18n/hindiSearch';
import { getDiscountPercent, getPricing, isInCategory, toList } from '@/lib/products';

export const ALL = 'All';

export const NO_FILTERS = {
  category: ALL,
  concern: ALL,
  brand: ALL,
  dosage: ALL,
  search: '',
  sort: 'featured',
};

export const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-low', label: 'Price: low to high' },
  { value: 'price-high', label: 'Price: high to low' },
  { value: 'discount', label: 'Biggest discount' },
  { value: 'rating', label: 'Top rated' },
];

const SORTERS = {
  'price-low': (a, b) => getPricing(a).price - getPricing(b).price,
  'price-high': (a, b) => getPricing(b).price - getPricing(a).price,
  discount: (a, b) => getDiscountPercent(b) - getDiscountPercent(a),
  rating: (a, b) => (b.rating || 0) - (a.rating || 0),
};

/** Products have no dosage field, so it is read from the name. The first match wins. */
const DOSAGE_WORDS = [
  ['Tablet', ['tab']],
  ['Syrup', ['syrup']],
  ['Oil', ['oil', 'taila']],
  ['Churna', ['churna', 'powder']],
  ['Balm/Gel', ['balm', 'gel']],
  ['Capsule', ['cap']],
  ['Tea', ['tea']],
  ['Juice', ['juice']],
  ['Chyawanprash', ['prash']],
];

const DOSAGE_OPTIONS = [
  'Tablet', 'Syrup', 'Churna', 'Oil', 'Balm/Gel', 'Capsule', 'Tea', 'Juice', 'Chyawanprash', 'Other',
].map((name) => ({ id: name, name }));

const FILTER_GROUPS = [
  { key: 'category', title: 'Health need', getOptions: (catalog) => catalog.categories },
  { key: 'concern', title: 'Concern', getOptions: (catalog) => catalog.concerns },
  { key: 'brand', title: 'Brand', getOptions: (catalog) => catalog.brands },
  { key: 'dosage', title: 'Form', getOptions: () => DOSAGE_OPTIONS },
];

/** Everyday words for a symptom, and the health concern they point to. */
const SYMPTOM_CONCERNS = {
  'digestive health': ['burning', 'acid', 'gas', 'stomach'],
  'hair care': ['hair', 'bald', 'dandruff'],
  'pain relief': ['pain', 'ache', 'joint'],
  'immunity boosters': ['cold', 'cough', 'immunity', 'flu'],
  diabetes: ['sugar', 'diabet'],
  'oral care': ['tooth', 'mouth', 'gum'],
  'dark spots & pigmentation': ['skin', 'face', 'acne'],
};

const MAX_TYPOS = 2;

const includesText = (value, text) => String(value ?? '').toLowerCase().includes(text);
const lowerList = (value) => toList(value).map((item) => item.toLowerCase());

/** The filters named in a shop link, such as /shop?category=…&search=…&sort=… */
export function getFiltersFromUrl(searchParams) {
  const named = Object.keys(NO_FILTERS).map((key) => [key, searchParams.get(key)]);
  return { ...NO_FILTERS, ...Object.fromEntries(named.filter(([, value]) => value)) };
}

/**
 * The filter lists with only the options that have products. `count` is how many products
 * the shopper would see after choosing the option, with the other filters left as they are.
 */
export function getFilterGroups(catalog, filters) {
  const countWith = (choice) => filterProducts(catalog.products, choice, catalog).length;
  return FILTER_GROUPS.map(({ key, title, getOptions }) => ({
    key,
    title,
    options: getOptions(catalog)
      .filter(({ id }) => countWith({ ...NO_FILTERS, [key]: id }) > 0)
      .map(({ id, name }) => ({ id, name, count: countWith({ ...filters, [key]: id }) })),
  })).filter(({ options }) => options.length > 1);
}

/** The filters in use, each with the text for its "remove" button. */
export function getActiveFilters(catalog, filters) {
  return FILTER_GROUPS.filter(({ key }) => filters[key] !== ALL).map(({ key, getOptions }) => ({
    key,
    label: findName(getOptions(catalog), filters[key]) ?? filters[key],
  }));
}

/** Applies every filter, then sorts. `lists` holds the categories, concerns and brands to look names up in. */
export function filterProducts(products, filters, lists) {
  const { category, concern, brand, dosage, search, sort } = filters;
  let result = products;

  if (category !== ALL) {
    const target = { id: category, name: findName(lists.categories, category) };
    result = result.filter((product) => isInCategory(product, target));
  }
  if (concern !== ALL) {
    const name = (findName(lists.concerns, concern) ?? concern).toLowerCase();
    result = result.filter((product) => matchesConcern(product, concern, name));
  }
  if (brand !== ALL) {
    const names = [brand, findName(lists.brands, brand)].filter(Boolean).map((value) => String(value).toLowerCase());
    result = result.filter((product) => names.includes(String(product.brand ?? '').toLowerCase()));
  }
  if (dosage !== ALL) {
    result = result.filter((product) => getDosage(product.name) === dosage);
  }
  if (search.trim()) {
    result = searchIn(result, search.toLowerCase());
  }

  return SORTERS[sort] ? [...result].sort(SORTERS[sort]) : result;
}

const findName = (list, id) => list.find((item) => String(item.id) === String(id))?.name;

function matchesConcern(product, id, name) {
  const concerns = toList(product.concern);
  return (
    concerns.includes(String(id)) ||
    concerns.some((value) => includesText(value, name)) ||
    includesText(product.features, name) ||
    includesText(product.description, name)
  );
}

function getDosage(productName) {
  const match = DOSAGE_WORDS.find(([, words]) => words.some((word) => includesText(productName, word)));
  return match ? match[0] : 'Other';
}

/** Matches on text first; if nothing is found, treats the search as a symptom. */
function searchIn(products, query) {
  const matches = products.filter(
    (product) =>
      includesText(product.name, query) ||
      includesText(product.meta_keywords, query) ||
      includesText(product.description, query) ||
      matchesHindi(product, query),
  );
  if (matches.length > 0) return matches;

  const concerns = Object.keys(SYMPTOM_CONCERNS).filter((concern) =>
    SYMPTOM_CONCERNS[concern].some((word) => query.includes(word)),
  );
  return products.filter((product) =>
    [...lowerList(product.concern), ...lowerList(product.category)].some((value) => concerns.includes(value)),
  );
}

/** The product name closest to a misspelled search, or null. */
export function getSpellingSuggestion(products, search) {
  const query = search.trim() ? search.toLowerCase() : '';
  if (!query) return null;

  let closest = null;
  let fewestTypos = MAX_TYPOS + 1;
  for (const { name } of products) {
    const typos = countTypos(query, name.toLowerCase().slice(0, Math.max(query.length, 5)));
    if (typos < fewestTypos) {
      fewestTypos = typos;
      closest = name;
    }
  }
  return closest;
}

/** Levenshtein distance: how many letters to add, remove or change to turn a into b. */
function countTypos(a, b) {
  let previous = Array.from({ length: a.length + 1 }, (_, index) => index);
  for (let row = 1; row <= b.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= a.length; column += 1) {
      current[column] =
        a[column - 1] === b[row - 1]
          ? previous[column - 1]
          : 1 + Math.min(previous[column - 1], current[column - 1], previous[column]);
    }
    previous = current;
  }
  return previous[a.length];
}
