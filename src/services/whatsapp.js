import { supabase } from '@/lib/supabase';
import { toWhatsAppSettings } from '@/lib/whatsappSettings';
import { unwrap } from './query';

/**
 * WhatsApp orders: reads of the whatsapp_ tables, and calls to the WhatsApp server (server/whatsapp), which is the
 * only one that can send a message or open a prescription. See docs/WHATSAPP.md.
 */

/**
 * The tables are made by hand in Supabase. Until then every screen works as if WhatsApp were switched off.
 * 22P02 is a link that holds something else than an id.
 */
const isMissing = (error) => ['PGRST205', '42P01', '22P02'].includes(error?.code);
const unwrapIfThere = (fallback, { data, error }) => (isMissing(error) ? fallback : unwrap({ data, error }));

const WITH_CONTACT = '*, contact:whatsapp_contacts (*), files:whatsapp_files (id, name, mime_type, created_at)';
const DAY_MS = 24 * 60 * 60 * 1000;
const LIST_DAYS = 60;

// ---- Settings

/** `isInstalled` is false while the tables are not there yet. */
export async function getWhatsAppSettings() {
  const row = unwrapIfThere(undefined, await supabase.from('whatsapp_settings').select('value').maybeSingle());
  return { ...toWhatsAppSettings(row?.value), isInstalled: row !== undefined };
}

/** For screens that only want to know whether WhatsApp can be used. Never throws. */
export const getWhatsAppIfOn = async () => {
  try {
    const settings = await getWhatsAppSettings();
    return settings.isOn ? settings : null;
  } catch (error) {
    console.error('Error reading the WhatsApp settings:', error);
    return null;
  }
};

/**
 * Saves some of the settings on top of what is saved now, so that a change made on another screen stays.
 * `messages` holds only the messages that change, each with only what changes. Returns all settings.
 */
export async function changeWhatsAppSettings({ messages = {}, ...changes }) {
  const { isInstalled, ...saved } = await getWhatsAppSettings();
  if (!isInstalled) throw new Error('The WhatsApp tables have not been added to the database yet.');
  const changed = Object.entries(messages).map(([key, message]) => [key, { ...saved.messages[key], ...message }]);
  const value = { ...saved, ...changes, messages: { ...saved.messages, ...Object.fromEntries(changed) } };
  unwrap(await supabase.from('whatsapp_settings').upsert({ id: true, value, updated_at: new Date().toISOString() }));
  return { ...value, isInstalled };
}

// ---- Requests

/** Orders and questions from WhatsApp that are not recorded as a sale, newest first. */
export async function getOpenRequests() {
  const query = supabase.from('whatsapp_requests').select(WITH_CONTACT).neq('status', 'recorded');
  const since = new Date(Date.now() - LIST_DAYS * DAY_MS).toISOString();
  return unwrapIfThere([], await query.gt('created_at', since).order('created_at', { ascending: false }).limit(500));
}

export const getRequest = async (id) =>
  unwrapIfThere(null, await supabase.from('whatsapp_requests').select(WITH_CONTACT).eq('id', id).maybeSingle());

const getRequestOfOrder = async (orderId) =>
  unwrapIfThere(null, await supabase.from('whatsapp_requests').select(WITH_CONTACT).eq('order_id', orderId).maybeSingle());

/** The messages about a request or an order, oldest first. */
export async function getMessages({ requestId, orderId }) {
  const about = [requestId && `request_id.eq.${requestId}`, orderId && `order_id.eq.${orderId}`].filter(Boolean).join(',');
  const query = supabase.from('whatsapp_messages').select('id, sender, kind, body, status, error, answer, created_at').or(about);
  return unwrapIfThere([], await query.order('created_at', { ascending: false }).limit(200)).reverse();
}

/** What WhatsApp has about an order: { request, messages }. The request is null when it did not start there. */
export async function getOrderChat(orderId) {
  const request = await getRequestOfOrder(orderId);
  return { request, messages: await getMessages({ requestId: request?.id, orderId }) };
}

async function changeRequest(id, changes) {
  const rows = unwrap(await supabase.from('whatsapp_requests').update(changes).eq('id', id).select('id'));
  if (!rows.length) throw new Error('This account may not change WhatsApp orders.');
}

export const markRequestRead = (id) => changeRequest(id, { is_unread: false });
/** The sale is saved: from now on everything about it is on the order page. */
export const markRequestRecorded = (id, orderId) => changeRequest(id, { status: 'recorded', order_id: orderId, closed_reason: null, is_unread: false });

/** Only while it is not a sale. */
async function changeOpenRequest(id, changes) {
  const rows = unwrap(await supabase.from('whatsapp_requests').update(changes).eq('id', id).is('order_id', null).select('id'));
  if (!rows.length) throw new Error('This order was recorded as a sale in the meantime.');
}

export const closeRequest = (id, reason) => changeOpenRequest(id, { status: 'closed', closed_reason: reason || null, is_unread: false });
export const reopenRequest = (id) => changeOpenRequest(id, { status: 'new', closed_reason: null });

// ---- The WhatsApp server

/** Asks the server for something. Throws an Error with words for staff. */
export async function askServer(action, details = {}) {
  const { data, error } = await supabase.functions.invoke('whatsapp', { body: { action, ...details } });
  if (data?.error) throw new Error(data.error);
  if (!error) return data;
  const answer = await error.context?.json?.().catch(() => null);
  throw new Error(answer?.error ?? 'The WhatsApp server does not answer. Check your internet connection, and that the server is set up.');
}

/** The final order with the buttons Confirm Order and Cancel Order. */
export const sendOrderSummary = (orderId) => askServer('summary', { orderId });

/** One of the MESSAGES in lib/whatsappTexts.js. An automatic one is skipped when it is switched off or was sent before. */
export const tellCustomer = ({ orderId, key, amount, isAutomatic = false }) => askServer('tell', { orderId, key, amount, isAutomatic });

export const replyToCustomer = (requestId, text) => askServer('reply', { requestId, text });

/** Prescriptions with links that work for an hour: [{ id, name, type, at, url, downloadUrl }]. */
export const getRequestFiles = async (requestId) => (await askServer('files', { requestId })).files;