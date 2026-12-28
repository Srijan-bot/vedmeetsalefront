import { toOfferColumns } from '@/lib/products';
import { supabase } from '@/lib/supabase';
import { updateProduct } from './products';
import { unwrap, unwrapOr } from './query';
import { updateVariant } from './variants';

/**
 * Puts one discount on every size of the products and on the products themselves; 0 takes it off.
 * Products come from getProducts(). If it stops halfway, doing it again finishes the rest.
 */
export async function setOffer(products, percentage) {
  for (const { id, price, product_variants: sizes } of products) {
    for (const size of sizes) await updateVariant(size.id, toOfferColumns(size.price, percentage));
    await updateProduct(id, toOfferColumns(price, percentage));
  }
}

// Bundles
export async function getBundles() {
  return unwrapOr([], 'bundles', await supabase.from('bundles').select('*').order('created_at', { ascending: false }));
}

export async function createBundle(bundle) {
  return unwrap(await supabase.from('bundles').insert([bundle]).select());
}

export async function deleteBundle(id) {
  unwrap(await supabase.from('bundles').delete().eq('id', id));
}