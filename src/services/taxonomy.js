import { supabase } from '@/lib/supabase';
import { unwrap, unwrapOr } from './query';

const UNSPLASH = 'https://images.unsplash.com';
const CROP = 'auto=format&fit=crop&q=80&w=800';

/** Shown when the categories table is empty or unreachable. */
const FALLBACK_CATEGORIES = [
  { id: 'single-herbs', name: 'Single Herbs', image: `${UNSPLASH}/photo-1615485925694-a031e464a2c4?${CROP}` },
  { id: 'wellness-kits', name: 'Wellness Kits', image: `${UNSPLASH}/photo-1544367563-12123d8965cd?${CROP}` },
  { id: 'skincare', name: 'Skincare', image: `${UNSPLASH}/photo-1570172619644-dfd03ed5d881?${CROP}` },
  { id: 'haircare', name: 'Haircare', image: `${UNSPLASH}/photo-1526947425960-94d046f4377c?${CROP}` },
  { id: 'immunity', name: 'Immunity', image: `${UNSPLASH}/photo-1615485290382-441e4d049cb5?${CROP}` },
];

const FALLBACK_BRANDS = [
  {
    id: '1',
    name: 'Organic India',
    logo: 'https://upload.wikimedia.org/wikipedia/en/thumb/8/8e/Organic_India_logo.svg/1200px-Organic_India_logo.svg.png',
    description: 'Organic India is a multi-national company based in Lucknow, India...',
    origin_country: 'India',
  },
];

const listByName = (table) => supabase.from(table).select('*').order('name');

// Shop
export async function getCategories() {
  const rows = unwrapOr(null, 'categories', await listByName('categories'));
  return rows?.length ? rows : FALLBACK_CATEGORIES;
}

export async function getConcerns() {
  return unwrapOr([], 'concerns', await listByName('concerns'));
}

export async function getBrands() {
  const rows = unwrapOr(null, 'brands', await listByName('brands'));
  return rows?.length ? rows : FALLBACK_BRANDS;
}

/** Products store the brand's name, not its id. Null when there is no match. */
export async function getBrandByName(name) {
  const { data } = await supabase.from('brands').select('*').eq('name', name).single();
  return data;
}

// Admin. `table` is categories, concerns or brands.
/** Only what is really saved, and an error when it cannot be read. */
export const getTaxonomy = async (table) => unwrap(await listByName(table));

export async function addTaxonomy(table, row) {
  unwrap(await supabase.from(table).insert([row]));
}

export async function updateTaxonomy(table, id, row) {
  unwrap(await supabase.from(table).update(row).eq('id', id).select('id').single());
}

export async function deleteTaxonomy(table, id) {
  unwrap(await supabase.from(table).delete().eq('id', id).select('id').single());
}

/**
 * Saves a brand, and its new name on the products that use the old one.
 * `usedNames` are the spellings found on those products. If they cannot be changed,
 * the brand goes back to its old name, so both keep matching.
 */
export async function updateBrand(brand, row, usedNames) {
  await updateTaxonomy('brands', brand.id, row);
  const outdated = usedNames.filter((name) => name !== row.name);
  if (!outdated.length) return;
  const { error } = await supabase.from('products').update({ brand: row.name }).in('brand', outdated);
  if (!error) return;
  await updateTaxonomy('brands', brand.id, { name: brand.name });
  throw error;
}