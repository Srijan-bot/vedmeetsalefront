import { createClient } from '@supabase/supabase-js';
import { config } from './config';

/**
 * The database with the server's own key, which no access rule limits.
 * The build puts this in place of src/lib/supabase.js, so that src/services work here too. See vite.server.config.js.
 */
export const supabase = createClient(config.supabaseUrl, config.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
