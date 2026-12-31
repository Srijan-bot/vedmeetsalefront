import { config } from './config';

/** Calls to the WhatsApp Cloud API. No database calls. */

/** What WhatsApp answers, in words that staff understand. */
const KNOWN_ERRORS = {
  190: 'The WhatsApp access token is no longer valid. Make a new one and save it as WHATSAPP_TOKEN.',
  131026: 'This number cannot get WhatsApp messages.',
  131030: 'This number is not on the list of test numbers in the Meta app.',
  131042: 'WhatsApp could not charge the business account. Check the payment method in WhatsApp Manager.',
  131047: 'The customer last wrote more than 24 hours ago, so WhatsApp only allows an approved template.',
  131050: 'The customer has blocked these messages.',
  132001: 'The template is not approved yet.',
  133010: 'The number is not registered with the WhatsApp API yet.',
};

export class WhatsAppError extends Error {
  constructor({ code, message, error_data: data } = {}) {
    super(KNOWN_ERRORS[code] ?? data?.details ?? message ?? 'WhatsApp did not answer.');
    this.code = code;
  }
}

export const describeError = ({ code, title, message, error_data: data } = {}) => KNOWN_ERRORS[code] ?? data?.details ?? message ?? title ?? 'Not delivered';

const authorization = () => (config.keyHeader ? { [config.keyHeader]: config.token } : { Authorization: `Bearer ${config.token}` });

const RETRY_CODES = [4, 80007, 130429, 131000, 131016, 131056, 133004];
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function call(path, body, { isRetry = false } = {}) {
  if (!config.token) throw new WhatsAppError({ message: 'WHATSAPP_TOKEN is not set.' });
  const response = await fetch(`${config.apiUrl}/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { ...authorization(), ...(body && { 'Content-Type': 'application/json' }) },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15000),
  });
  const answer = await response.json().catch(() => null);
  if (response.ok && answer && !answer.error) return answer;
  // Only errors that say it was not sent, so that a customer never gets the same message twice.
  if (!isRetry && (response.status === 429 || RETRY_CODES.includes(answer?.error?.code))) {
    await wait(1500);
    return call(path, body, { isRetry: true });
  }
  throw new WhatsAppError(typeof answer?.error === 'string' ? { message: answer.error } : answer?.error ?? { message: `WhatsApp answered with error ${response.status}.` });
}

/** Meta needs the number's id in the address; providers know it from the key. */
const toPath = (path) => (config.isMeta ? `${config.phoneId}/${path}` : path);

/** A person is known by phone number, or by WhatsApp's own id when they hide the number. Without the + WhatsApp would add 91 to it. */
const toRecipient = ({ phone, user_id: userId }) => (phone ? { to: `+${phone}` } : { recipient: userId });

const toContent = ({ text, buttons, list, template }) => {
  if (template) return { type: 'template', template };
  if (list) {
    const rows = list.rows.map(({ id, title, description }) => ({ id, title, ...(description && { description }) }));
    return { type: 'interactive', interactive: { type: 'list', body: { text }, action: { button: list.button, sections: [{ title: list.button, rows }] } } };
  }
  if (buttons?.length) {
    const replies = buttons.map((reply) => ({ type: 'reply', reply }));
    return { type: 'interactive', interactive: { type: 'button', body: { text }, action: { buttons: replies } } };
  }
  return { type: 'text', text: { body: text, preview_url: false } };
};

/** Sends one message and returns WhatsApp's id for it. */
export async function postMessage(contact, reply) {
  const answer = await call(toPath('messages'), {
    messaging_product: 'whatsapp', recipient_type: 'individual', ...toRecipient(contact), ...toContent(reply),
  });
  return answer.messages[0].id;
}

/** { url, mime_type, file_size } of a photo or PDF. The address works for five minutes. */
export const getMedia = (id) => call(id);

export async function downloadMedia(url) {
  // Providers hand out Meta's address, but want the file asked for at their own.
  const address = config.isMeta ? url : `${config.apiUrl}${new URL(url).pathname}${new URL(url).search}`;
  const response = await fetch(address, { headers: authorization(), signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new WhatsAppError({ message: `The file could not be fetched (${response.status}).` });
  return response.arrayBuffer();
}

const NUMBER_FIELDS = 'display_phone_number,verified_name,quality_rating,status,is_on_biz_app';

export const getNumber = () => call(`${config.isMeta ? config.phoneId : 'health_status'}?fields=${NUMBER_FIELDS}`);

/** From then on WhatsApp sends this business account's messages to our app. Safe to repeat. */
export const subscribeApp = () => call(`${config.businessId}/subscribed_apps`, {});

export const registerNumber = (pin) => call(toPath('register'), { messaging_product: 'whatsapp', pin });

const templatePath = () => (config.isMeta ? `${config.businessId}/message_templates` : 'message_templates');

export async function listTemplates() {
  const answer = await call(`${templatePath()}?limit=250`);
  return (answer.data ?? []).map(({ name, status, rejected_reason: reason }) => ({ name, status: String(status).toLowerCase(), reason }));
}

export const createTemplate = (template) => call(templatePath(), template);
