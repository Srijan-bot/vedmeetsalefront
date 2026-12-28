import { cleanMeasure, getPhotos, stripHtml, toList, toOfferColumns } from '@/lib/products';

/**
 * Converts between database rows and the product form. No React, no database calls.
 *
 * Only the columns on the form are ever saved. Stock counts, purchase costs and ratings
 * belong to other screens, and saving a copy of them here would undo changes made there.
 *
 * A size keeps "value unit" texts in one column and the form shows two inputs:
 *   volume     -> net_qty, net_unit                              (what the customer gets)
 *   weight     -> shipping_weight_value, shipping_weight_unit    (packed, for the courier)
 *   dimensions -> dimensions_value, dimensions_unit
 */

let keyCount = 0;
const createKey = () => `new-${Date.now()}-${++keyCount}`;

/** The database's own default for a size. A rate chosen on the product replaces it. */
export const DEFAULT_GST_RATE = 18;

const TEXT_FIELDS = [
  'name', 'meta_description', 'description', 'benefits', 'usage', 'ingredients', 'features',
  'specifications', 'brand', 'seo_title', 'meta_keywords', 'hsn_code',
];

/** What a new product has besides the form. It starts without stock: that is added under Stock. */
const NEW_PRODUCT_COLUMNS = { product_type: 'Medicine', stock_quantity: 0, cost_price: 0, rating: 0, reviews: 0, stock_status: 'In Stock' };
const NEW_SIZE_COLUMNS = { stock_quantity: 0, cost_price: 0, gst_rate: DEFAULT_GST_RATE, min_stock_level: 10, reorder_quantity: 50 };

/** "fl oz" comes before "oz" so that the longer unit is found first. */
const KNOWN_UNITS = [
  'fl oz', 'mg', 'kg', 'lb', 'oz', 'ml', 'pcs', 'tabs', 'caps',
  'strips', 'pack', 'jar', 'bottle', 'box', 'cm', 'in', 'g', 'l', 'm',
];
const VALUE_WITH_UNIT = new RegExp(`^(.*?)\\s*\\b(${KNOWN_UNITS.join('|')})$`, 'i');

/** "100 ml" -> value and unit. Text without a known unit is all value. */
function splitUnit(text, defaultUnit) {
  const measure = (cleanMeasure(text) || '').trim();
  const [, value, unit] = measure.match(VALUE_WITH_UNIT) ?? [];
  return value ? { value, unit: unit.toLowerCase() } : { value: measure, unit: defaultUnit };
}

const joinUnit = (value, unit) => (value.trim() ? `${value.trim()} ${unit}` : null);

/** Works for a size and for an old product row: both have these columns. */
function toMeasureFields({ volume, weight, dimensions, pieces }) {
  const netQuantity = splitUnit(volume, 'g');
  const shippingWeight = splitUnit(weight, 'g');
  const box = splitUnit(dimensions, 'cm');
  return {
    net_qty: netQuantity.value,
    net_unit: netQuantity.unit,
    shipping_weight_value: shippingWeight.value,
    shipping_weight_unit: shippingWeight.unit,
    dimensions_value: box.value,
    dimensions_unit: box.unit,
    pieces: pieces || '',
  };
}

const toMeasureColumns = (size) => ({
  volume: joinUnit(size.net_qty, size.net_unit),
  weight: joinUnit(size.shipping_weight_value, size.shipping_weight_unit),
  dimensions: joinUnit(size.dimensions_value, size.dimensions_unit),
  pieces: parseInt(size.pieces) || null,
});

/** A size as the form shows it. `row` is a size, or an old product that has none. */
const toSize = (row, id, name) => ({
  id,
  name: name ?? row.name ?? '',
  sku: row.sku ?? '',
  price: Number(row.price) || '',
  mrp: Number(row.mrp) || '',
  discount_percentage: row.discount_percentage || 0,
  stock: row.stock_quantity || 0,
  ...toMeasureFields(row),
});

/** A size that is not in the database yet. */
export const createSize = (name = '') => toSize({}, createKey(), name);

export const isUnsaved = (size) => size.id.startsWith('new-');

/** One photo: a link, or a picked file that is uploaded on save. */
export const createPhoto = (url) => ({ key: createKey(), url, file: null });

export const createPhotoFromFile = (file) => ({ key: createKey(), url: URL.createObjectURL(file), file });

/** Older products hold category names instead of ids. Ones that no longer exist are left as they are. */
const toIds = (value, options) => toList(value).map((key) => options.find(({ id, name }) => id === key || name === key)?.id ?? key);

/** The form for a product row with its product_variants, or for a new product. */
export function toFormState(product, { categories, concerns }) {
  if (!product) {
    const blank = Object.fromEntries(TEXT_FIELDS.map((name) => [name, '']));
    return { product: { ...blank, category: [], concern: [], gst_rate: '', isOnSale: true }, sizes: [createSize('Standard')], photos: [] };
  }
  const sizes = product.product_variants;
  return {
    product: {
      ...Object.fromEntries(TEXT_FIELDS.map((name) => [name, product[name] ?? ''])),
      meta_description: product.meta_description || product.short_description || '',
      category: toIds(product.category, categories),
      concern: toIds(product.concern, concerns),
      gst_rate: product.gst_rate === null ? '' : String(Number(product.gst_rate)),
      isOnSale: !product.is_archived,
      discount_percentage: product.discount_percentage || 0,
    },
    sizes: sizes.length ? sizes.map((size) => toSize(size, size.id)) : [toSize(product, createKey(), 'Standard')],
    photos: getPhotos(product).all.map(createPhoto),
  };
}

const toPrice = (text) => Math.max(0, Number(text) || 0);

/** The product row to save. The shop's cards show its price and size, which are those of the first size. */
export function toProductRow({ product, sizes: [first], urls, isNew }) {
  const texts = Object.fromEntries(TEXT_FIELDS.map((name) => [name, product[name].trim()]));
  return {
    ...(isNew && NEW_PRODUCT_COLUMNS),
    ...texts,
    // An emptied editor still holds empty paragraphs.
    description: stripHtml(texts.description) ? texts.description : '',
    hsn_code: texts.hsn_code || null,
    // Kept exactly as it is in the list of brands, stray spaces included: products and brands are matched by it.
    brand: product.brand,
    category: product.category,
    concern: product.concern,
    is_archived: !product.isOnSale,
    gst_rate: product.gst_rate === '' ? null : Number(product.gst_rate),
    image: urls[0] ?? '',
    images: urls.slice(1),
    price: toPrice(first.price),
    ...toOfferColumns(toPrice(first.price), product.discount_percentage),
    ...toMeasureColumns(first),
  };
}

export const toSizeRow = (size) => ({
  name: size.name.trim() || 'Standard',
  sku: size.sku.trim() || null,
  price: toPrice(size.price),
  mrp: toPrice(size.mrp),
  ...toOfferColumns(toPrice(size.price), size.discount_percentage),
  ...toMeasureColumns(size),
});

export const toNewSizeRow = (size, productId) => ({ ...NEW_SIZE_COLUMNS, ...toSizeRow(size), product_id: productId });

/** What still has to be filled in, as { field, text }, or null. `field` is the id of a part of the form. */
export function findProblem({ product, sizes }) {
  if (!product.name.trim()) return { field: 'about', text: 'Give the product a name.' };
  const names = sizes.map(({ name }) => name.trim().toLowerCase());
  if (sizes.length > 1 && names.some((name) => !name)) return { field: 'sizes', text: 'Give every size a name, such as 100 g.' };
  if (new Set(names).size < names.length) return { field: 'sizes', text: 'Two sizes have the same name. Customers could not tell them apart.' };
  return null;
}