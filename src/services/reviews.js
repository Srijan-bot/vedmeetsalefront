import { supabase } from '@/lib/supabase';
import { unwrapOr } from './query';

/** A product's reviews with each reviewer's name, newest first. */
export async function getProductReviews(productId) {
  const result = await supabase
    .from('product_reviews')
    .select('*, profiles:user_id(full_name)')
    .eq('product_id', productId)
    .order('created_at', { ascending: false });
  return unwrapOr([], 'product reviews', result);
}
