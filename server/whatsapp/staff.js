import { getMessageInfo } from '@/lib/whatsappTexts';
import { unwrap } from '@/services/query';
import { getNumber, registerNumber, subscribeApp } from './api';
import { config, getMissingSecrets } from './config';
import { supabase } from './db';
import { getFileLinks } from './files';
import { PAUSE_MS } from './inbox';
import { sendAbout, sendSummary, StaffError } from './orders';
import { isOpenChat, send } from './send';
import { changeContact, getContact, getRequest, getSettings } from './store';
import { getTemplates, submitTemplates } from './templates';

/** What the admin can ask the server for. Each request carries the login of a staff member. */

const ID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

function readId(value) {
  if (!ID.test(value ?? '')) throw new StaffError('This link is not complete.');
  return value;
}

async function getOpenSettings() {
  const settings = await getSettings();
  if (!settings.isOn) throw new StaffError('WhatsApp is switched off under Settings, WhatsApp.');
  return settings;
}

const toAnswer = (row) => (row ? { isSent: true } : { isSkipped: true });

/** Is everything set up? `number` is what Meta says about the phone number. */
async function check() {
  const missing = getMissingSecrets();
  if (missing.length) return { missing };
  try {
    const { display_phone_number: phone, verified_name: name, is_on_biz_app: isOnApp, status } = await getNumber();
    return { missing, number: { phone, name, isOnApp: isOnApp === true, isRegistered: status === 'CONNECTED' } };
  } catch (error) {
    return { missing, problem: error.message };
  }
}

/** Starts the delivery of messages. A number that is not used in the WhatsApp Business app is registered first, with a PIN. */
async function connect({ pin }) {
  if (pin) {
    if (!/^\d{6}$/.test(pin)) throw new StaffError('The PIN has 6 digits.');
    await registerNumber(pin);
  }
  if (config.isMeta) await subscribeApp();
  return check();
}

async function reply({ requestId, text }, staffId) {
  await getOpenSettings();
  const words = String(text ?? '').trim();
  if (!words) throw new StaffError('Write a message first.');
  if (words.length > 4000) throw new StaffError('This message is too long.');
  const request = await getRequest(readId(requestId));
  if (!request) throw new StaffError('This request no longer exists.');
  const contact = await getContact(request.contact_id);
  if (contact.stopped_at) throw new StaffError('This customer asked for no more WhatsApp messages. Please call them.');
  if (!isOpenChat(contact)) throw new StaffError('The customer last wrote more than 24 hours ago. WhatsApp only allows the approved messages now.');
  // The automatic questions wait while a person is writing.
  await changeContact(contact, { paused_until: new Date(Date.now() + PAUSE_MS).toISOString() });
  const row = await send(contact, { text: words }, { request_id: request.id, order_id: request.order_id, sender: 'staff', staff_id: staffId });
  if (row.status === 'failed') throw new StaffError(row.error);
  return { isSent: true };
}

async function tell({ orderId, key, amount, isAutomatic }, staffId) {
  const settings = await getOpenSettings();
  if (!getMessageInfo(key) || key === 'summary') throw new StaffError('This message does not exist.');
  return toAnswer(await sendAbout({ orderId: readId(orderId), key, amount: Number(amount), isAutomatic: isAutomatic === true, settings, staffId }));
}

const forAdmin = (run) => (details, staff) => {
  if (staff.role !== 'admin') throw new StaffError('Only an admin can do this.');
  return run(details);
};

const ACTIONS = {
  check: forAdmin(check),
  connect: forAdmin(connect),
  templates: forAdmin(async () => ({ templates: await getTemplates(await getSettings()) })),
  submitTemplates: forAdmin(async () => {
    const settings = await getSettings();
    const problems = await submitTemplates(settings);
    return { problems, templates: await getTemplates(settings) };
  }),
  summary: async ({ orderId }, { id }) => toAnswer(await sendSummary({ orderId: readId(orderId), settings: await getOpenSettings(), staffId: id })),
  tell: (details, { id }) => tell(details, id),
  reply: (details, { id }) => reply(details, id),
  files: async ({ requestId }) => ({ files: await getFileLinks(readId(requestId)) }),
};

/** The staff member behind a login token, or null. */
async function readStaff(token) {
  const { data } = await supabase.auth.getUser(token);
  if (!data?.user) return null;
  const profile = unwrap(await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle());
  return ['admin', 'agent'].includes(profile?.role) ? { id: data.user.id, role: profile.role } : null;
}

/** { status, body } for a request from the admin. */
export async function answerStaff(token, details) {
  const staff = token ? await readStaff(token) : null;
  if (!staff) return { status: 401, body: { error: 'Please sign in with a staff account.' } };
  const run = Object.hasOwn(ACTIONS, details?.action) ? ACTIONS[details.action] : null;
  if (!run) return { status: 400, body: { error: 'The server does not know this action. Deploy its latest version.' } };
  try {
    return { status: 200, body: await run(details, staff) };
  } catch (error) {
    if (!(error instanceof StaffError)) console.error(`Action ${details.action} failed:`, error);
    return { status: 200, body: { error: error.message || 'Something went wrong.' } };
  }
}
