import { formatMoney, shortId } from '@/lib/format';
import { getCustomerName, toWhatsAppNumber } from '@/lib/orders';
import { getPaymentState } from '@/lib/payments';
import { fillText, getOrderDetails, getOrderValues } from '@/lib/whatsappTexts';
import { getOrderLines, moveOrder } from '@/services/orders';
import { getOrderPayments } from '@/services/payments';
import { unwrap } from '@/services/query';
import { getSiteSettings } from '@/services/settings';
import { returnOrderStock } from '@/services/stock';
import { supabase } from './db';
import { isOpenChat, send } from './send';
import { changeMessage, findContact, getAnsweredSummary, getContact, getLastSent, getLastSummary, getRequestOfOrder, getSummary, hasMessage, saveContact, tellStaff } from './store';
import { fillTemplate } from './templates';

/** Messages about a recorded order, and what a customer answers to its summary. */

/** A problem that staff read as it is. */
export class StaffError extends Error {}

const SUMMARY_BUTTONS = [{ title: 'Confirm Order', action: 'confirm' }, { title: 'Cancel Order', action: 'cancel' }];

async function readOrder(id) {
  const order = unwrap(await supabase.from('orders').select('*').eq('id', id).maybeSingle());
  if (!order) throw new StaffError('This order no longer exists.');
  return order;
}

/** Who gets the messages: the person who ordered on WhatsApp, or else the phone number of the order. */
async function findCustomer(order) {
  const request = await getRequestOfOrder(order.id);
  if (request) return getContact(request.contact_id);
  const phone = toWhatsAppNumber(order.phone);
  if (!phone) throw new StaffError('The phone number of this order is not complete.');
  return (await findContact({ phone })) ?? { phone, name: getCustomerName(order), isUnknown: true };
}

/** Sends one of the owner's texts: as a normal message within 24 hours, and as an approved template after that. */
async function sendText({ contact: found, order, key, values, settings, staffId, buttons = [] }) {
  if (found.stopped_at) throw new StaffError('This customer asked for no more WhatsApp messages. Please call them.');
  const contact = found.isUnknown ? await saveContact({ phone: found.phone, name: found.name }) : found;
  const text = fillText(settings.messages[key].text, values);
  const details = { kind: key, order_id: order.id, sender: staffId ? 'staff' : 'site', staff_id: staffId };
  let reply = { text, buttons: buttons.map(({ title, id }) => ({ id, title })) };
  if (!isOpenChat(contact)) {
    const template = await fillTemplate(key, settings, values, buttons.map(({ id }) => id));
    if (!template) {
      throw new StaffError('The customer has not written in the last 24 hours, and Meta has not approved this message yet. See Settings, WhatsApp.');
    }
    reply = { text, template };
  }
  const row = await send(contact, reply, details);
  if (row.status === 'failed') throw new StaffError(row.error);
  return row;
}

const readPayments = async (order) => getPaymentState(order, await getOrderPayments(order.id));

/** The final order with Confirm Order and Cancel Order. */
export async function sendSummary({ orderId, settings, staffId }) {
  const order = await readOrder(orderId);
  if (order.status !== 'Pending') throw new StaffError('Only a new order can be confirmed by the customer.');
  const [contact, lines, { received }] = await Promise.all([findCustomer(order), getOrderLines(orderId), readPayments(order)]);
  if (!lines.length) throw new StaffError('This order has no products.');
  const values = { ...getOrderValues(order), details: getOrderDetails(order, lines, { received }) };
  const buttons = SUMMARY_BUTTONS.map(({ title, action }) => ({ title, id: `${action}:${orderId}` }));
  return sendText({ contact, order, key: 'summary', values, settings, staffId, buttons });
}

/** Automatic messages only go to people who have written on WhatsApp themselves, and only once for each step. */
async function getReasonToSkip({ contact, order, key, settings }) {
  if (!settings.messages[key].isAutomatic) return 'off';
  if (contact.isUnknown || !contact.last_message_at) return 'never wrote';
  if (contact.stopped_at) return 'stopped';
  return key !== 'payment_received' && (await hasMessage(order.id, key)) ? 'sent before' : null;
}

/** `amount` is for the two payment messages. Returns null when an automatic message is not wanted. */
export async function sendAbout({ orderId, key, amount, isAutomatic, settings, staffId }) {
  const order = await readOrder(orderId);
  const contact = await findCustomer(order).catch((error) => {
    if (isAutomatic) return null;
    throw error;
  });
  if (isAutomatic && (!contact || (await getReasonToSkip({ contact, order, key, settings })))) return null;

  const values = getOrderValues(order);
  if (key.startsWith('payment')) {
    const isRequest = key === 'payment_request';
    if (!(amount > 0)) throw new StaffError('Enter the amount.');
    const [{ balance }, { company_upi_id: upi }] = await Promise.all([readPayments(order), getSiteSettings()]);
    if (isRequest && !upi?.trim()) throw new StaffError('Enter your UPI ID under Settings first.');
    const left = isRequest ? balance - amount : balance;
    Object.assign(values, { amount: formatMoney(amount), balance: formatMoney(Math.max(0, left)), upi: upi?.trim() });
  }
  return sendText({ contact, order, key, values, settings, staffId });
}

// ---- The customer's answer

const link = (orderId) => `/admin/orders/${orderId}`;

/** { action, orderId, summary } when this message answers an order summary, or null. */
export async function readSummaryAnswer(contact, { id, replyId, contextId, text }, { isConfirm, isCancel }) {
  const [, action, orderId] = replyId?.match(/^(confirm|cancel):([0-9a-f-]{36})$/) ?? [];
  if (action) return { action, orderId, summary: (await getSummary(contextId)) ?? (await getLastSummary(orderId)) };
  if (replyId || !(isConfirm(text) || isCancel(text))) return null;
  const toAnswer = (summary) => ({ action: isCancel(text) ? 'cancel' : 'confirm', orderId: summary.order_id, summary });
  const answered = await getAnsweredSummary(contact.id, id);
  if (answered) return toAnswer(answered);
  // Typed instead of tapped: only when the summary is the last thing the customer got.
  const last = await getLastSent(contact.id);
  return last?.kind === 'summary' && !last.answer ? toAnswer(last) : null;
}

/** What to say when the order can no longer be confirmed or cancelled by a tap. */
function describeState(action, order) {
  const name = `order #${shortId(order.id)}`;
  if (order.status === 'Cancelled') return action === 'cancel' ? `Your ${name} is already cancelled.` : `Your ${name} was cancelled. Our team will write to you here.`;
  if (action === 'confirm') return `Your ${name} is already confirmed. Thank you.`;
  return `Your ${name} is already confirmed, so our team has to check this first. They will write to you here.`;
}

/** Confirms or cancels the order. Safe to repeat for the same message. */
export async function takeSummaryAnswer({ contact, event, answer, settings }) {
  const { action, orderId, summary } = answer;
  const say = (text) => send(contact, { text }, { order_id: orderId });
  if (!summary || summary.contact_id !== contact.id || summary.order_id !== orderId) return say('We could not find this order. Please write to us here.');

  const latest = await getLastSummary(orderId);
  if (action === 'confirm' && latest && latest.id !== summary.id && latest.body !== summary.body) {
    return say('This order has changed since that message. Please use the buttons under the latest one.');
  }

  let order = await readOrder(orderId);
  const status = action === 'confirm' ? 'Confirmed' : 'Cancelled';
  let isDone = summary.answer_id === event.id && order.status === status;
  if (order.status === 'Pending') {
    await changeMessage(summary.id, { answer_id: event.id });
    isDone = await moveOrder(order, status);
    order = isDone ? { ...order, status } : await readOrder(orderId);
  }
  const name = getCustomerName(order);
  const number = `#${shortId(orderId)}`;
  if (!isDone) {
    const isWish = (action === 'cancel') !== (order.status === 'Cancelled');
    if (isWish) await tellStaff(`${name} tapped ${action === 'cancel' ? 'Cancel' : 'Confirm'} Order, but order ${number} is ${order.status.toLowerCase()}`, link(orderId), orderId);
    return say(describeState(action, order));
  }

  await changeMessage(summary.id, { answer: action });
  if (action === 'cancel') await returnOrderStock(orderId, { reason: `Order ${number} was cancelled` });
  const { received } = await readPayments(order);
  const refund = action === 'cancel' && received > 0 ? `. ${formatMoney(received)} was paid already and has to be returned` : '';
  await tellStaff(`${name} ${action === 'confirm' ? 'confirmed' : 'cancelled'} order ${number} on WhatsApp${refund}`, link(orderId), orderId);
  const key = action === 'confirm' ? 'confirmed' : 'cancelled';
  return send(contact, { text: fillText(settings.messages[key].text, getOrderValues(order)) }, { kind: key, order_id: orderId });
}
