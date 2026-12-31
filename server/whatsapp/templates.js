import { MESSAGES, getPlaceholders, PLACEHOLDERS } from '@/lib/whatsappTexts';
import { createTemplate, listTemplates } from './api';

/**
 * Messages that may still be sent when the customer last wrote more than 24 hours ago. Meta has to approve their text
 * first. They are made from the owner's own texts: the name ends with a code of the text, so a changed text is a new
 * template and can never be filled in wrongly.
 */
const ENDING = 'Reply here if you have a question.';
const LANGUAGE = 'en';
const MAX_VALUE = 700;

function getCode(text) {
  let code = 0x811c9dc5;
  for (const letter of text) code = Math.imul(code ^ letter.codePointAt(0), 0x01000193) >>> 0;
  return code.toString(16).padStart(8, '0');
}

/** { name, body, names }: the text with {{1}}, {{2}}... in place of the names. Meta wants fixed words at both ends. */
function toTemplate(key, text) {
  const whole = `${text.startsWith('{') ? 'Vedmeet: ' : ''}${text.trim()}\n${ENDING}`;
  const names = getPlaceholders(whole);
  const body = whole.replace(/\{(\w+)\}/g, (_, name) => `{{${names.indexOf(name) + 1}}}`);
  return { name: `vedmeet_${key}_${getCode(whole)}`, body, names };
}

const BUTTONS = ['Confirm Order', 'Cancel Order'];

/** What Meta checks. The examples are made up. */
function toSubmission(key, text) {
  const { name, body, names } = toTemplate(key, text);
  const examples = names.map((item) => PLACEHOLDERS.find((placeholder) => placeholder.name === item)?.example ?? 'Example');
  return {
    name,
    language: LANGUAGE,
    category: 'UTILITY',
    components: [
      { type: 'BODY', text: body, ...(names.length && { example: { body_text: [examples] } }) },
      ...(key === 'summary' ? [{ type: 'BUTTONS', buttons: BUTTONS.map((title) => ({ type: 'QUICK_REPLY', text: title })) }] : []),
    ],
  };
}

/** A value inside a template may not have line breaks. */
const toValue = (value) => String(value || '-').replace(/\*/g, '').replace(/\s*\n+\s*/g, '; ').replace(/\s+/g, ' ').trim();

/** Every message with the state of its template: approved, pending, rejected, or missing. */
export async function getTemplates({ messages }) {
  const saved = await listTemplates();
  return MESSAGES.map(({ key, label }) => {
    const { name } = toTemplate(key, messages[key].text);
    const found = saved.find((template) => template.name === name);
    return { key, label, name, status: found?.status ?? 'missing', reason: found?.reason && found.reason !== 'NONE' ? found.reason : null };
  });
}

/** Sends the texts that Meta has not seen yet for approval. */
export async function submitTemplates(settings) {
  const missing = (await getTemplates(settings)).filter(({ status }) => status === 'missing');
  const problems = [];
  for (const { key, label } of missing) {
    try {
      await createTemplate(toSubmission(key, settings.messages[key].text));
    } catch (error) {
      problems.push(`${label}: ${error.message}`);
    }
  }
  return problems;
}

/** The filled-in template for a message, or null when Meta has not approved it. `payloads` go with the buttons. */
export async function fillTemplate(key, settings, values, payloads = []) {
  const template = (await getTemplates(settings)).find((item) => item.key === key);
  if (template?.status !== 'approved') return null;
  const { name, names } = toTemplate(key, settings.messages[key].text);
  const texts = names.map((item) => toValue(item === 'name' ? values.name || 'customer' : values[item]));
  if (texts.some((text) => text.length > MAX_VALUE)) return null;
  return {
    name,
    language: { code: LANGUAGE },
    components: [
      ...(texts.length ? [{ type: 'body', parameters: texts.map((text) => ({ type: 'text', text })) }] : []),
      ...payloads.map((payload, index) => ({ type: 'button', sub_type: 'quick_reply', index: String(index), parameters: [{ type: 'payload', payload }] })),
    ],
  };
}
