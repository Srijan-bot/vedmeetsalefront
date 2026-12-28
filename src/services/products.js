import { tidyProduct } from '@/lib/products';
import { supabase } from '@/lib/supabase';
import { unwrap, unwrapOr } from './query';

const MIN_SEARCH_LENGTH = 2;

/** Every product with its product_variants, hidden ones too, by name. For staff screens. */
export async function getProducts() {
  return unwrap(await supabase.from('products').select('*, product_variants(*)').order('name'));
}

export async function getProduct(id) {
  return unwrapOr(null, 'product', await supabase.from('products').select('*').eq('id', id).single());
}

/** Products shoppers may see, each with its product_variants. Archived ones are left out. */
export async function getPublishedProducts() {
  const result = await supabase.from('products').select('*, product_variants(*)').not('is_archived', 'is', true).order('id');
  return unwrap(result).map(tidyProduct);
}

/** Published products for the search box. */
export async function searchProducts(query) {
  // Commas and brackets are part of the filter syntax, so they cannot be searched for.
  const text = query.replace(/[,()%]/g, ' ').trim();
  if (text.length < MIN_SEARCH_LENGTH) return [];
  const result = await supabase
    .from('products')
    .select('id, name, image, brand, price, disc_price, volume, weight')
    .not('is_archived', 'is', true)
    .or(`name.ilike.%${text}%,brand.ilike.%${text}%,meta_keywords.ilike.%${text}%`)
    .limit(8);
  return unwrapOr([], 'product search', result).map(tidyProduct);
}

/** Whole product rows whose name contains the text, for the prescription screen. */
export async function findProductsByName(name) {
  if (name.length < MIN_SEARCH_LENGTH) return [];
  const result = await supabase.from('products').select('*').ilike('name', `%${name}%`).limit(10);
  return unwrapOr([], 'products by name', result);
}

/** One product with its sizes, oldest size first, for the product form. Null when there is no such product. */
export async function getProductToEdit(id) {
  const result = await supabase
    .from('products')
    .select('*, product_variants(*)')
    .eq('id', id)
    .order('created_at', { referencedTable: 'product_variants' })
    .maybeSingle();
  return unwrap(result);
}

/** Adds a product and returns its id. The database makes a "Standard" size for it by itself. */
export async function addProduct(row) {
  return unwrap(await supabase.from('products').insert([row]).select('id').single()).id;
}

/** Changes only the given columns. Fails when the product is gone or may not be changed. */
export async function updateProduct(id, changes) {
  unwrap(await supabase.from('products').update(changes).eq('id', id).select('id').single());
}

/** Takes a product out of the shop, or puts it back. Products are never deleted: old orders point at them. */
export const setProductHidden = (id, isHidden) => updateProduct(id, { is_archived: isHidden });
