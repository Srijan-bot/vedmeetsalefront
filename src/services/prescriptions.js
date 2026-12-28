import { supabase } from '@/lib/supabase';
import { addNotification } from './notifications';
import { unwrap, unwrapOr } from './query';

const BUCKET = 'prescriptions';
const IMAGE_LINK_SECONDS = 3600;

const unique = (values) => [...new Set(values.filter(Boolean))];

/**
 * Prescriptions with unread questions first, each with its customer (`user`)
 * and the staff member who referred it (`referrer`).
 * @param {string} status 'all' or a value of prescriptions.status
 */
export async function getPrescriptions(status = 'all') {
  let query = supabase
    .from('prescriptions')
    .select('*')
    .order('has_new_query', { ascending: false })
    .order('created_at', { ascending: false });
  if (status !== 'all') query = query.eq('status', status);

  const prescriptions = unwrapOr([], 'prescriptions', await query);
  const people = unique(prescriptions.flatMap((item) => [item.user_id, item.referred_by]));
  if (!people.length) return prescriptions;

  const { data: profiles } = await supabase.from('profiles').select('id, full_name, email').in('id', people);
  const byId = Object.fromEntries((profiles ?? []).map((profile) => [profile.id, profile]));
  return prescriptions.map((item) => ({ ...item, user: byId[item.user_id], referrer: byId[item.referred_by] }));
}

async function getReferrer(id) {
  if (!id) return null;
  const { data } = await supabase.from('profiles').select('full_name, email, role').eq('id', id).single();
  return data;
}

/** One prescription with its referrer, medicines, discussion and a temporary link to the photo. */
export async function getPrescription(id) {
  const prescription = unwrap(await supabase.from('prescriptions').select('*').eq('id', id).single());

  const [referrer, items, queries, image] = await Promise.all([
    getReferrer(prescription.referred_by),
    supabase
      .from('prescription_items')
      .select('*, product:medicine_id(*), variant:variant_id(*)')
      .eq('prescription_id', id)
      .then(unwrap),
    supabase
      .from('prescription_queries')
      .select('*')
      .eq('prescription_id', id)
      .order('created_at', { ascending: true })
      .then(unwrap),
    supabase.storage.from(BUCKET).createSignedUrl(prescription.image_path, IMAGE_LINK_SECONDS).then(unwrap),
  ]);
  return { ...prescription, referrer, items, queries, signedImageUrl: image.signedUrl };
}

/** Adds a message to the discussion and flags the prescription as having a new question. */
export async function addPrescriptionQuery(prescriptionId, message, userId) {
  const row = { prescription_id: prescriptionId, message, user_id: userId };
  unwrap(await supabase.from('prescription_queries').insert([row]).select().single());
  await supabase.rpc('set_new_query_flag', { p_id: prescriptionId });
}

export async function markPrescriptionSeen(prescriptionId) {
  await supabase.rpc('clear_new_query_flag', { p_id: prescriptionId });
}

/** Replaces the prescription's medicines, marks it as referred and tells the customer. */
export async function referPrescription(prescriptionId, medicines, staffId) {
  unwrap(await supabase.from('prescription_items').delete().eq('prescription_id', prescriptionId));

  const rows = medicines.map(({ medicine_id, variant_id, quantity, is_alternative, doctor_note }) => ({
    prescription_id: prescriptionId,
    medicine_id,
    variant_id,
    quantity,
    is_alternative,
    doctor_note,
  }));
  if (rows.length) unwrap(await supabase.from('prescription_items').insert(rows));

  const changes = { status: 'referred', referred_by: staffId };
  unwrap(await supabase.from('prescriptions').update(changes).eq('id', prescriptionId));

  const { data: owner } = await supabase.from('prescriptions').select('user_id').eq('id', prescriptionId).single();
  if (!owner) return;
  await addNotification({
    user_id: owner.user_id,
    type: 'prescription_referred',
    content: 'Your prescription has been reviewed and medicines referred.',
    link: `/prescriptions/${prescriptionId}`,
    reference_id: prescriptionId,
  });
}
