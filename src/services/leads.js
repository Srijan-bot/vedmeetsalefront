import { supabase } from '@/lib/supabase';
import { unwrap } from './query';

/** People who asked to be called, newest first. The form for it is on the older website. */
export async function getLeads() {
  return unwrap(await supabase.from('leads').select('*').order('created_at', { ascending: false }));
}

export async function updateLeadStatus(id, status) {
  unwrap(await supabase.from('leads').update({ status }).eq('id', id));
}
