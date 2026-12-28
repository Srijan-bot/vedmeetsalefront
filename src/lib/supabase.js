import { createClient } from '@supabase/supabase-js';
import { env } from '@/config/env';

if (!env.supabaseUrl || !env.supabaseAnonKey) {
  console.error('Missing Supabase settings. Copy .env.example to .env and fill in the VITE_SUPABASE_ values.');
}

export const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: {
    // The default Navigator lock can stall with several tabs open or under StrictMode.
    lock: (_name, _acquireTimeout, fn) => fn(),
  },
});
