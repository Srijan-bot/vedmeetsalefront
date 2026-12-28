import { supabase } from '@/lib/supabase';
import { unwrap, unwrapOr } from './query';

export async function getAppointments() {
  const result = await supabase
    .from('appointments')
    .select('*, doctors (name, specialty, image, price)')
    .order('appointment_date', { ascending: false });
  return unwrapOr([], 'appointments', result);
}

export async function updateAppointmentStatus(id, status) {
  unwrap(await supabase.from('appointments').update({ status }).eq('id', id));
}
