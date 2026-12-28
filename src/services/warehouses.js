import { supabase } from '@/lib/supabase';
import { unwrap, unwrapOr } from './query';

export async function getWarehouses() {
  const result = await supabase.from('warehouses').select('*').eq('is_active', true).order('created_at');
  return unwrapOr([], 'warehouses', result);
}

export async function addWarehouse(warehouse) {
  return unwrap(await supabase.from('warehouses').insert([warehouse]).select());
}

export async function updateWarehouse(id, changes) {
  unwrap(await supabase.from('warehouses').update(changes).eq('id', id));
}

export async function deleteWarehouse(id) {
  unwrap(await supabase.from('warehouses').delete().eq('id', id));
}
