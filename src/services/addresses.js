import { supabase } from '@/lib/supabase';
import { unwrap } from './query';

/** A customer's saved addresses, the default one first. */
export async function getAddresses(userId) {
  const result = await supabase
    .from('user_addresses')
    .select('*')
    .eq('user_id', userId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });
  return unwrap(result) || [];
}

export async function addAddress(address) {
  unwrap(await supabase.from('user_addresses').insert(address));
}

/** A database trigger clears the previous default. */
export async function setDefaultAddress(id) {
  unwrap(await supabase.from('user_addresses').update({ is_default: true }).eq('id', id));
}

export async function deleteAddress(id) {
  unwrap(await supabase.from('user_addresses').delete().eq('id', id));
}
