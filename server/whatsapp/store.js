import { toWhatsAppSettings } from '@/lib/whatsappSettings';
import { readAll, unwrap } from '@/services/query';
import { supabase } from './db';

/** Reads and writes of the whatsapp_ tables. The columns are explained in supabase/whatsapp/1-tables.sql. */

const DUPLICATE_KEY = '23505';
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
/** A message still marked as being handled after this time was lost on the way, so it is taken up again. */
const CLAIM_MS = 2 * MINUTE;
/** Later messages of a customer belong to an order that is at most this old. */
const RECENT_MS = 30 * DAY;

const now = () => new Date().toISOString();
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const first = (rows) => rows[0] ?? null;

export async function getSettings() {
  const row = unwrap(await supabase.from('whatsapp_settings').select('value').maybeSingle());
  return toWhatsAppSettings(row?.value);
}

// ---- Contacts

async function readContact(column, value) {
  return value ? unwrap(await supabase.from('whatsapp_contacts').select('*').eq(column, value).maybeSingle()) : null;
}

export const findContact = async ({ phone, userId }) => (await readContact('phone', phone)) ?? readContact('user_id', userId);

export const getContact = (id) => readContact('id', id);

export async function changeContact(contact, changes) {
  return first(unwrap(await supabase.from('whatsapp_contacts').update(changes).eq('id', contact.id).select())) ?? contact;
}

/** The row of this person, made when there is none. */
export async function saveContact({ phone, userId, name }, changes = {}) {
  const found = await findContact({ phone, userId });
  if (!found) {
    const { data, error } = await supabase.from('whatsapp_contacts').insert({ phone, user_id: userId, name, ...changes }).select().single();
    if (!error) return data;
    // Two messages of a new customer at the same moment.
    if (error.code !== DUPLICATE_KEY) throw error;
    return changeContact(await findContact({ phone, userId }), changes);
  }
  const news = {
    ...(name && name !== found.name && { name }),
    // The other row may have it already, when a person was first seen without and later with a number.
    ...(userId && !found.user_id && !(await readContact('user_id', userId)) && { user_id: userId }),
    ...(phone && !found.phone && { phone }),
    ...changes,
  };
  return Object.keys(news).length ? changeContact(found, news) : found;
}

// ---- Messages

/** 'mine' to handle it now, 'done' when it was handled before, 'busy' while another call is handling it. */
export async function claimMessage(row) {
  const { error } = await supabase.from('whatsapp_messages').insert({ ...row, claimed_at: now() });
  if (!error) return 'mine';
  if (error.code !== DUPLICATE_KEY) throw error;
  const saved = unwrap(await supabase.from('whatsapp_messages').select('handled_at').eq('id', row.id).single());
  if (saved.handled_at) return 'done';
  const taken = await supabase
    .from('whatsapp_messages')
    .update({ claimed_at: now() })
    .eq('id', row.id)
    .is('handled_at', null)
    .or(`claimed_at.is.null,claimed_at.lt.${ago(CLAIM_MS)}`)
    .select('id');
  return unwrap(taken).length ? 'mine' : 'busy';
}

export const changeMessage = async (id, changes) => { unwrap(await supabase.from('whatsapp_messages').update(changes).eq('id', id)); };
export const finishMessage = (id, changes = {}) => changeMessage(id, { ...changes, handled_at: now() });
export const releaseMessage = (id) => changeMessage(id, { claimed_at: null });

/** A message from the shop or from staff. The same one twice is fine. */
export async function addMessage(row) {
  unwrap(await supabase.from('whatsapp_messages').upsert(row, { onConflict: 'id', ignoreDuplicates: true }));
}

/** A late "sent" never hides that a message failed. */
const STATUS_ORDER = ['sent', 'failed', 'delivered', 'read'];

/** Statuses can arrive in any order, and never go back. False when the message is not known (yet). */
export async function saveStatus(id, status, error) {
  const found = unwrap(await supabase.from('whatsapp_messages').select('status').eq('id', id).maybeSingle());
  if (!found) return false;
  if (STATUS_ORDER.indexOf(status) > STATUS_ORDER.indexOf(found.status)) await changeMessage(id, { status, ...(error && { error }) });
  return true;
}

/** True when the customer got the first question of the shop, with its buttons, in the last day. */
export async function hasMenu(contactId) {
  const query = supabase.from('whatsapp_messages').select('id').eq('contact_id', contactId).eq('kind', 'menu').neq('status', 'failed').gt('created_at', ago(DAY)).limit(1);
  return unwrap(await query).length > 0;
}

/** Photos that came before the order they belong to. */
export async function getLooseFiles(contactId, minutes = 15) {
  const query = supabase.from('whatsapp_messages').select('*').eq('contact_id', contactId).eq('kind', 'file').is('request_id', null);
  return unwrap(await query.gt('created_at', ago(minutes * MINUTE)).order('created_at'));
}

/** The last thing the shop sent this person. */
export async function getLastSent(contactId) {
  const query = supabase.from('whatsapp_messages').select('*').eq('contact_id', contactId).neq('sender', 'customer').neq('status', 'failed');
  return first(unwrap(await query.order('created_at', { ascending: false }).limit(1)));
}

/** The order this person was last written about, for customers whose order did not start on WhatsApp. */
export async function getRecentOrderId(contactId) {
  const query = supabase.from('whatsapp_messages').select('order_id').eq('contact_id', contactId).not('order_id', 'is', null);
  return first(unwrap(await query.gt('created_at', ago(RECENT_MS)).order('created_at', { ascending: false }).limit(1)))?.order_id ?? null;
}

/** True when this order already got this message. */
export async function hasMessage(orderId, kind) {
  const query = supabase.from('whatsapp_messages').select('id').eq('order_id', orderId).eq('kind', kind).neq('status', 'failed').limit(1);
  return unwrap(await query).length > 0;
}

/** The request that a message of ours was about, or null. */
export async function getRequestIdOf(messageId) {
  return messageId ? (unwrap(await supabase.from('whatsapp_messages').select('request_id').eq('id', messageId).maybeSingle())?.request_id ?? null) : null;
}

export async function getSummary(id) {
  return id ? unwrap(await supabase.from('whatsapp_messages').select('*').eq('id', id).eq('kind', 'summary').maybeSingle()) : null;
}

/** The summary that this message of the customer answered, when the answer was cut short and arrives once more. */
export async function getAnsweredSummary(contactId, eventId) {
  const query = supabase.from('whatsapp_messages').select('*').eq('contact_id', contactId).eq('kind', 'summary').eq('answer_id', eventId);
  return first(unwrap(await query.limit(1)));
}

/** The last summary of an order that was not refused by WhatsApp. */
export async function getLastSummary(orderId) {
  const query = supabase.from('whatsapp_messages').select('*').eq('order_id', orderId).eq('kind', 'summary');
  return unwrap(await query.order('created_at', { ascending: false }).limit(5)).find(({ status }) => status !== 'failed') ?? null;
}

// ---- Requests

const requests = () => supabase.from('whatsapp_requests');

export const getRequest = async (id) => unwrap(await requests().select('*').eq('id', id).maybeSingle());
export const getRequestOfOrder = async (orderId) => unwrap(await requests().select('*').eq('order_id', orderId).maybeSingle());

/** The latest requests of a customer, newest first. */
export async function getRequests(contactId) {
  return unwrap(await requests().select('*').eq('contact_id', contactId).gt('created_at', ago(RECENT_MS)).order('created_at', { ascending: false }).limit(20));
}

/** The chat this customer has not finished, however old it is. There is one at most. */
export const getOpenChat = async (contactId) => unwrap(await requests().select('*').eq('contact_id', contactId).eq('status', 'collecting').maybeSingle());

/** Null when this customer has another chat in progress. */
export async function addRequest(row) {
  const { data, error } = await requests().insert(row).select().single();
  if (error?.code === DUPLICATE_KEY) return null;
  return unwrap({ data, error });
}

/** Changes a request unless somebody else changed it meanwhile: then null. */
export async function changeRequest(request, changes) {
  return first(unwrap(await requests().update(changes).eq('id', request.id).eq('version', request.version).select()));
}

// ---- Files

export const getFiles = async (requestId) => unwrap(await supabase.from('whatsapp_files').select('*').eq('request_id', requestId).order('created_at'));

export async function addFile(row) {
  unwrap(await supabase.from('whatsapp_files').upsert(row, { onConflict: 'message_id', ignoreDuplicates: true }));
}

// ---- Staff

/** True when staff already have a line about this request under their bell that begins with these words. */
export async function wasStaffTold(referenceId, start) {
  const { data, error } = await supabase.from('notifications').select('content').eq('type', 'whatsapp').eq('reference_id', referenceId);
  if (error) console.error('The notifications could not be read:', error);
  return Boolean(data?.some(({ content }) => content?.startsWith(start)));
}

/** Writes a line under the bell of every admin and agent. Logged rather than thrown: the order matters more. */
export async function tellStaff(content, link, referenceId) {
  try {
    const staff = await readAll(() => supabase.from('profiles').select('id').in('role', ['admin', 'agent']).order('id'));
    const rows = staff.map(({ id }) => ({ user_id: id, type: 'whatsapp', content, link, reference_id: referenceId }));
    if (rows.length) unwrap(await supabase.from('notifications').insert(rows));
  } catch (error) {
    console.error('Staff could not be told:', error);
  }
}
