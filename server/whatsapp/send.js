import { makeId } from '@/lib/id';
import { postMessage } from './api';
import { addMessage } from './store';

const DAY_MS = 24 * 60 * 60 * 1000;
/** The most WhatsApp takes with buttons or a list, and without. */
const WITH_BUTTONS = 1024;
const TEXT_ONLY = 4096;

/** WhatsApp lets a business write freely for 24 hours after the customer's last message. */
export const isOpenChat = ({ last_message_at: at }) => Boolean(at) && Date.now() - new Date(at).getTime() < DAY_MS - 60 * 1000;

/** A text too long for buttons goes first by itself, and its last part follows with the buttons. */
function split(reply) {
  const { text } = reply;
  if (!text || reply.template || (!reply.buttons?.length && !reply.list)) return [{ ...reply, text: text?.slice(0, TEXT_ONLY) }];
  if (text.length <= WITH_BUTTONS) return [reply];
  const at = text.lastIndexOf('\n\n');
  const [start, end] = at > 0 && text.length - at <= WITH_BUTTONS ? [text.slice(0, at), text.slice(at + 2)] : [text, 'Please choose:'];
  return [{ text: start.slice(0, TEXT_ONLY) }, { ...reply, text: end }];
}

/**
 * Sends a reply and keeps it with the conversation. `details` are the other columns of whatsapp_messages.
 * Returns the row. A message that WhatsApp refuses is kept too, with status "failed" and the reason, so that staff see it.
 */
export async function send(contact, reply, details = {}) {
  const parts = split(reply);
  let row;
  for (const [index, part] of parts.entries()) {
    const isLast = index === parts.length - 1;
    row = {
      contact_id: contact.id,
      sender: 'site',
      ...details,
      // The whole text, so that two summaries of an order can be compared.
      body: isLast && details.kind === 'summary' ? reply.text : part.text,
      ...(!isLast && { kind: 'chat' }),
      created_at: new Date().toISOString(),
    };
    try {
      row = { ...row, id: await postMessage(contact, part), status: 'sent' };
    } catch (error) {
      console.error('Not sent:', error.code ?? '', error.message);
      row = { ...row, id: `failed.${makeId()}`, status: 'failed', error: error.message };
    }
    await addMessage(row);
    if (row.status === 'failed') return row;
  }
  return row;
}
