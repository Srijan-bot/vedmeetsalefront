import { createClient } from '@supabase/supabase-js';
import { env } from '@/config/env';
import { ROLES } from '@/config/roles';
import { supabase } from '@/lib/supabase';
import { updateProfile } from './profiles';
import { unwrap } from './query';

const PROFILE_ATTEMPTS = 10;
const PROFILE_WAIT_MS = 1000;

/** The profile row is created by a database trigger, shortly after the sign-up. */
async function waitForProfile(id) {
  for (let attempt = 0; attempt < PROFILE_ATTEMPTS; attempt++) {
    const { data } = await supabase.from('profiles').select('id').eq('id', id).single();
    if (data) return;
    await new Promise((resolve) => setTimeout(resolve, PROFILE_WAIT_MS));
  }
  throw new Error('Profile creation timed out. The user was created but the profile is missing.');
}

/**
 * Creates a login and gives it a role.
 * Signs up through a separate client, because signing up on the shared one
 * would replace the admin's own session with the new person's.
 */
export async function createStaffUser({ email, password, role }) {
  const signUpClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: 'staff-sign-up' },
  });
  const { user, session } = unwrap(
    await signUpClient.auth.signUp({ email, password, options: { data: { admin_created: true } } }),
  );

  if (role !== ROLES.USER) {
    await waitForProfile(user.id);
    await updateProfile(user.id, { role });
  }
  return { needsConfirmation: !session };
}
