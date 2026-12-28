import { supabase } from '@/lib/supabase';
import { unwrap, unwrapOr } from './query';

const NO_ROWS = 'PGRST116';

/** Null for a new account that has not saved a profile yet. */
export async function getProfile(userId) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
  if (error && error.code !== NO_ROWS) console.error('Error fetching profile:', error);
  return data;
}

/** The person's role, or 'user' when none is stored. */
export async function getRole(userId) {
  const { data } = await supabase.from('profiles').select('role').eq('id', userId).single();
  return data?.role || 'user';
}

export async function getProfiles() {
  return unwrap(await supabase.from('profiles').select('*').order('role'));
}

/** Names and emails of the given people, keyed by id. Unknown and repeated ids are fine. */
export async function getProfilesById(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return {};
  const result = await supabase.from('profiles').select('id, email, full_name').in('id', unique);
  return Object.fromEntries(unwrapOr([], 'profiles', result).map((profile) => [profile.id, profile]));
}

export async function updateProfile(id, changes) {
  unwrap(await supabase.from('profiles').update(changes).eq('id', id).select('id').single());
}

/** Creates the profile row if the person does not have one yet. */
export async function saveProfile(id, changes) {
  unwrap(await supabase.from('profiles').upsert({ id, ...changes }));
}

/** Deletes the login as well, through the delete_user database function. */
export async function deleteProfile(id) {
  unwrap(await supabase.rpc('delete_user', { target_user_id: id }));
}
