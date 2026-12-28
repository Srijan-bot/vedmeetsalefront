import { supabase } from '@/lib/supabase';
import { unwrap, unwrapOr } from './query';

const NEW_DOCTOR_RATING = 5.0;

export async function getDoctors() {
  return unwrapOr([], 'doctors', await supabase.from('doctors').select('*'));
}

export async function getDoctor(id) {
  return unwrapOr(null, 'doctor', await supabase.from('doctors').select('*').eq('id', id).single());
}

export async function addDoctor(form) {
  const row = { ...form, price: parseFloat(form.price), rating: NEW_DOCTOR_RATING };
  return unwrap(await supabase.from('doctors').insert([row]).select());
}

export async function updateDoctor(id, form) {
  unwrap(await supabase.from('doctors').update({ ...form, price: parseFloat(form.price) }).eq('id', id));
}

export async function deleteDoctor(id) {
  unwrap(await supabase.from('doctors').delete().eq('id', id));
}
