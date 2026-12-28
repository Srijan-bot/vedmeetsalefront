import { supabase } from '@/lib/supabase';
import { readByIds, unwrap, unwrapOr } from './query';

export async function getVariants(productId) {
  const result = await supabase.from('product_variants').select('*').eq('product_id', productId).order('created_at');
  return unwrapOr([], 'variants', result);
}

/** Every variant with the product fields that the stock, sale and report screens show. */
export async function getAllVariants() {
  const result = await supabase
    .from('product_variants')
    .select(`*, products (id, name, image, category, brand, product_type, hsn_code, gst_rate,
      price, disc_price, discount_percentage, volume, weight, is_archived)`)
    .order('created_at');
  return unwrap(result);
}

/** What these sizes cost at present: Map of id to cost price. */
export async function getCostPrices(ids) {
  const rows = await readByIds(ids, (part) => supabase.from('product_variants').select('id, cost_price').in('id', part));
  return new Map(rows.map(({ id, cost_price: cost }) => [id, Number(cost) || 0]));
}

/** The ids of a product's sizes, oldest first. */
export async function getVariantIds(productId) {
  const result = await supabase.from('product_variants').select('id').eq('product_id', productId).order('created_at');
  return unwrap(result).map(({ id }) => id);
}

/** Adds a size and returns its id. */
export async function addVariant(row) {
  return unwrap(await supabase.from('product_variants').insert([row]).select('id').single()).id;
}

/**
 * Changes only the given columns. Fails when the size is gone or may not be changed.
 * Never pass stock_quantity: the count changes through services/stock.js.
 */
export async function updateVariant(id, changes) {
  unwrap(await supabase.from('product_variants').update(changes).eq('id', id).select('id').single());
}

const TABLES_WITH_VARIANTS = ['order_items', 'inventory_transactions', 'prescription_items'];

/** True when an order, a stock change or a prescription mentions this size, so it has to stay. */
export async function isVariantUsed(id) {
  const results = await Promise.all(
    TABLES_WITH_VARIANTS.map((table) => supabase.from(table).select('*', { count: 'exact', head: true }).eq('variant_id', id)),
  );
  return results.some((result) => {
    unwrap(result);
    return result.count > 0;
  });
}

export async function deleteVariant(id) {
  unwrap(await supabase.from('product_variants').delete().eq('id', id));
}