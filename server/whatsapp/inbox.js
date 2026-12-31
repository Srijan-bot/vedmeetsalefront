import { describeRequestLines, getRequestCustomer, isClosed, isUnfinished } from '@/lib/whatsappRequests';
import { fillText } from '@/lib/whatsappTexts';
import { shortId } from '@/lib/format';
import { getPublishedProducts } from '@/services/products';
import { checkAnswer, isCancel, isHelp, isResume, isStartWord, isStop, isYes } from './answers';
import { describeError } from './api';
import { toCatalogue, toEntry, toLine, toUnknownLine } from './catalogue';
import { askForFile, askNow, joinText, settleFile, startQuestions, takeAnswer } from './chat';
import { keepFile } from './files';
import { readSummaryAnswer, takeSummaryAnswer } from './orders';
import { send } from './send';
import {
  addMessage, addRequest, changeContact, changeMessage, changeRequest, claimMessage, findContact, finishMessage, getFiles, getLooseFiles, getOpenChat,
  getRecentOrderId, getRequest, getRequestIdOf, getRequestOfOrder, getRequests, getSummary, hasMenu, releaseMessage, saveContact, saveStatus,
  tellStaff, wasStaffTold,
} from './store';
import { readWebsiteMessage, toWebsiteLines } from './websiteMessage';

/** Decides what happens with each message that arrives. */

const HOUR = 60 * 60 * 1000;
/** Staff are writing by hand: the automatic questions wait. */
export const PAUSE_MS = 12 * HOUR;
/** A chat that nobody finished for this long starts again from the beginning. */
const FORGOTTEN_MS = 72 * HOUR;
const MAX_OPEN = 5;
const HANDLED_KEPT = 20;

const MENU = [{ id: 'menu:order', title: 'Order here' }, { id: 'menu:talk', title: 'Talk to our team' }];
const isConfirm = (text) => isYes(text) || /^\s*confirm( order)?\s*[.!]*\s*$/i.test(text ?? '');
const isPast = (time, ms = 0) => !time || new Date(time).getTime() + ms < Date.now();
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** For the conversation that staff see: a photo is always mentioned, also when it came with words. */
const LABELS = { audio: 'Voice message', video: 'Video', sticker: 'Sticker', contacts: 'Contact card' };
const getBody = ({ text, media, isUnreadable, kind }) =>
  [media && 'Photo or file', text].filter(Boolean).join(': ') || (isUnreadable && (LABELS[kind] ?? 'A message that cannot be shown here')) || '';

// ---- Requests

const requestLink = ({ id }) => `/admin/orders?request=${id}`;

/** Changes a request on top of what others changed meanwhile. `change` gets the latest row and returns the changes, or null. */
async function edit(request, change) {
  for (let latest = request, tries = 0; latest && tries < 6; tries += 1) {
    const changes = await change(latest);
    if (!changes) return latest;
    const saved = await changeRequest(latest, changes);
    if (saved) return saved;
    latest = await getRequest(request.id);
  }
  throw new Error('A request changed too often to be saved.');
}

const close = (request, reason) => edit(request, ({ status }) => (status === 'closed' ? null : { status: 'closed', asking: null, closed_reason: reason }));

/** Files the message under a request, with its photo. Returns null, or the words for the customer when the photo could not be kept. */
async function keepMessage(request, event) {
  await changeMessage(event.id, { request_id: request.id, ...(request.order_id && { order_id: request.order_id }) });
  return event.media ? keepFile(request.id, event) : null;
}

const getOrderLink = (request) => (request.order_id ? `/admin/orders/${request.order_id}` : requestLink(request));

function getTopic(request) {
  if (request.kind === 'question') return 'a question';
  return isUnfinished(request) ? 'an order that is not finished' : `WhatsApp order #${shortId(request.order_id ?? request.id)}`;
}

/** Files the message under a request, and tells staff unless they still have something unread there. Returns the request. */
async function attach(request, event, contact, settings) {
  const problem = await keepMessage(request, event);
  if (problem) await send(contact, { text: problem }, { request_id: request.id });
  let wasRead = false;
  const saved = await edit(request, (latest) => {
    wasRead = !latest.is_unread;
    const changes = { ...(wasRead && { is_unread: true }), ...(event.media && !problem && settleFile(latest, settings.questions)) };
    return Object.keys(changes).length ? changes : null;
  });
  if (wasRead) await tellStaff(`${getName(request, contact)} wrote about ${getTopic(request)}`, getOrderLink(request), request.id);
  return saved;
}

const getName = (request, contact) => getRequestCustomer({ ...request, contact }).name || contact.name || (contact.phone ? `+${contact.phone}` : 'A customer');

const describeRequest = (request, fileCount) => [describeRequestLines(request.lines), fileCount > 0 && 'with a prescription'].filter(Boolean).join(', ') || 'see the request';

const NEW_ORDER = 'New WhatsApp order';

/** Tells staff about a new order, once. */
async function announce(request, contact) {
  if (await wasStaffTold(request.id, NEW_ORDER)) return;
  const { length } = await getFiles(request.id);
  await tellStaff(`${NEW_ORDER} from ${getName(request, contact)}: ${describeRequest(request, length)}`.slice(0, 300), requestLink(request), request.id);
}

/** The words after an order came in, or '' when the owner switched them off. */
const getThanks = (request, contact, settings) =>
  settings.messages.received.isAutomatic ? fillText(settings.messages.received.text, { name: getRequestCustomer({ ...request, contact }).name.split(' ')[0], order: `#${shortId(request.id)}` }) : '';

// ---- Questions

async function getShop(request, contact, requests, settings) {
  const [products, files] = await Promise.all([getPublishedProducts(), getFiles(request.id)]);
  // What this person answered in earlier orders.
  const earlier = requests.filter(({ id }) => id !== request.id).map((other) => getRequestCustomer({ ...other, contact: null }));
  const find = (key) => earlier.find((details) => details[key])?.[key];
  const phone = contact.phone?.startsWith('91') && contact.phone.length === 12 ? contact.phone.slice(2) : contact.phone && `+${contact.phone}`;
  const name = find('name') ?? contact.name;
  return {
    questions: settings.questions.filter(({ isOn }) => isOn),
    catalogue: toCatalogue(products),
    known: { name: /\p{L}{2}/u.test(name ?? '') ? name : null, phone, address: find('address'), city: find('city'), pin: find('pin') },
    fileCount: files.length,
  };
}

const withEvent = (request, event) => [...request.handled_ids.filter((id) => id !== event.id), event.id].slice(-HANDLED_KEPT);

/** The files that came just before this request. */
async function collectLooseFiles(request, contact) {
  for (const { id, media } of await getLooseFiles(contact.id)) {
    if (!(await keepFile(request.id, { id, media }))) await changeMessage(id, { request_id: request.id });
  }
}

/** A new chat, or the one that this customer has already. One that was left unfinished long ago makes room for the new one. */
async function openChat(contact, event) {
  const row = { contact_id: contact.id, source: 'whatsapp', is_unread: false, handled_ids: [event.id] };
  const added = await addRequest(row);
  if (added) return { request: added, isNew: true };
  const other = await getOpenChat(contact.id);
  if (other && !isPast(other.updated_at, FORGOTTEN_MS)) return { request: other, isNew: false };
  if (other) await close(other, 'Not finished');
  const request = await addRequest(row);
  if (!request) throw new Error('The chat could not be started.');
  return { request, isNew: true };
}

/** Asks the question that waits for an answer, or the first one. */
async function showQuestion(request, event, contact, requests, settings, greeting) {
  const problem = await keepMessage(request, event);
  await collectLooseFiles(request, contact);
  const shop = await getShop(request, contact, requests, settings);
  // Nothing is asked yet, or the owner removed that question meanwhile.
  const saved = await edit(request, (latest) => (!isUnfinished(latest) || askNow(latest, shop) ? null : startQuestions(latest, shop)));
  const reply = askNow(saved, shop, joinText(problem, greeting));
  return reply && send(contact, reply, { request_id: request.id });
}

async function startChat(event, contact, requests, settings) {
  if (requests.filter(({ status }) => status === 'new').length >= MAX_OPEN) {
    return send(contact, { text: 'We already have several orders from you. Our team will check them and write to you here.' });
  }
  const { request, isNew } = await openChat(contact, event);
  return showQuestion(request, event, contact, requests, settings, isNew ? settings.greeting : '');
}

/** What follows after a customer placed or cancelled an order. */
async function finishOrder(request, contact, settings) {
  const details = { request_id: request.id };
  if (isClosed(request)) {
    if (request.submitted_at) await tellStaff(`${getName(request, contact)} cancelled a WhatsApp order that was waiting`, requestLink(request), request.id);
    return send(contact, { text: `Your order is cancelled. Write “${settings.startWords[0]}” to start a new one.` }, details);
  }
  await announce(request, contact);
  const thanks = getThanks(request, contact, settings);
  return thanks ? send(contact, { text: thanks }, { ...details, kind: 'received' }) : null;
}

/** The next step of a request that waits for an answer. */
async function takeStep(request, event, contact, requests, settings) {
  const details = { request_id: request.id };
  const problem = await keepMessage(request, event);
  if (event.isUnreadable) return send(contact, { text: 'Sorry, we cannot open this kind of message here. Please write your answer.' }, details);
  if (problem) return send(contact, { text: problem }, details);

  const shop = await getShop(request, contact, requests, settings);
  let result;
  const saved = await edit(request, (latest) => {
    // Handled before, and only the answer to the customer was lost.
    if (latest.handled_ids.includes(event.id)) {
      result = { reply: askNow(latest, shop) };
      return null;
    }
    // Staff recorded or closed it a moment ago: the questions are over.
    if (latest.status === 'recorded' || isClosed(latest)) {
      result = null;
      return null;
    }
    result = takeAnswer(latest, shop, { text: event.text, replyId: event.replyId, hasFile: Boolean(event.media) });
    const always = { handled_ids: withEvent(latest, event), ...(!isUnfinished(latest) && { is_unread: true }) };
    if (result.isCancelled) return { ...always, status: 'closed', asking: null, closed_reason: 'Cancelled by the customer' };
    if (result.isPlaced) return { ...always, status: 'new', asking: null, is_unread: true, submitted_at: new Date().toISOString() };
    return { ...always, ...result.changes };
  });

  if (!result) return attach(saved, event, contact, settings);
  if (result.isPlaced || result.isCancelled) return finishOrder(saved, contact, settings);
  if (result.reply) return send(contact, result.reply, details);
  return !isUnfinished(request) && !saved.asking && !event.media ? send(contact, { text: 'Thank you. That is all we need for now.' }, details) : null;
}

// ---- Orders written by the website

/** The parts of the website's message as answers to the owner's questions. What is not clear is asked again. */
function toAnswers({ details, note }, questions) {
  const answers = [];
  for (const [type, value] of Object.entries(details)) {
    const question = questions.find((item) => item.isOn && item.type === type) ?? { key: type, type, label: { name: 'Name', phone: 'Phone number', address: 'Address', city: 'City', pin: 'PIN code' }[type], options: [] };
    const checked = value ? checkAnswer(question, value) : {};
    if (checked.value) answers.push({ key: question.key, type, label: question.label, value: checked.value });
  }
  if (note) answers.push({ key: 'medicines', type: 'notes', label: 'Medicines', value: note.slice(0, 1000) });
  return answers;
}

const describeKnown = ({ id }) => `We already have this order. Its number is #${shortId(id)}.`;

async function takeWebsiteOrder(order, event, contact, requests, settings) {
  // Sent twice: the same order, not a second one.
  const same = requests.find((request) => request.message === event.text && request.status === 'new' && !request.handled_ids.includes(event.id));
  if (same) {
    const latest = await attach(same, event, contact, settings);
    const shop = await getShop(latest, contact, requests, settings);
    // The photo that was missing came with it, so the next question can follow.
    const saved = event.media ? await edit(latest, (now) => (now.asking ? null : startQuestions(now, shop))) : latest;
    const note = describeKnown(same);
    return send(contact, askNow(saved, shop, note) ?? { text: note }, { request_id: same.id });
  }
  const chat = requests.find(isUnfinished);
  if (chat) await close(chat, 'Ordered on the website instead');

  // Found when this message was cut short the last time.
  let request = requests.find(({ handled_ids: ids }) => ids.includes(event.id));
  if (!request) {
    const products = await getPublishedProducts();
    request = await addRequest({
      contact_id: contact.id,
      status: 'new',
      source: 'website',
      lines: toWebsiteLines(order.items, products, { toItem: toEntry, toLine, toUnknownLine }),
      answers: toAnswers(order, settings.questions),
      message: event.text.slice(0, 8000),
      handled_ids: [event.id],
      submitted_at: new Date().toISOString(),
    });
  }
  const problem = await keepMessage(request, event);
  await collectLooseFiles(request, contact);
  const shop = await getShop(request, contact, requests, settings);
  const isMissingFile = order.hasPrescription && !shop.fileCount;
  request = await edit(request, (latest) => (isMissingFile ? { asking: askForFile(shop) } : startQuestions(latest, shop)));
  await announce(request, contact);
  const reply = askNow(request, shop, joinText(problem, getThanks(request, contact, settings)));
  return reply && send(contact, reply, { request_id: request.id, kind: 'received' });
}

// ---- Chats that are not an order

/** Puts the message in front of staff, together with the orders. */
async function askStaff(event, contact, chat) {
  const request = chat
    ? await edit(chat, () => ({ status: 'new', kind: chat.lines.length ? 'order' : 'question', asking: null, is_unread: true, submitted_at: new Date().toISOString() }))
    : await addRequest({ contact_id: contact.id, status: 'new', kind: 'question', handled_ids: [event.id], submitted_at: new Date().toISOString() });
  const problem = await keepMessage(request, event);
  if (problem) await send(contact, { text: problem }, { request_id: request.id });
  await collectLooseFiles(request, contact);
  await tellStaff(`${getName(request, contact)} would like to talk to you on WhatsApp`, requestLink(request), request.id);
  return request;
}

async function callStaff(event, contact, current, settings) {
  const isKnown = current && !isUnfinished(current);
  if (isKnown) await attach(current, event, contact, settings);
  const request = isKnown ? current : await askStaff(event, contact, current);
  await changeContact(contact, { paused_until: new Date(Date.now() + PAUSE_MS).toISOString() });
  return send(contact, { text: 'Our team will answer you here as soon as they can.' }, { request_id: request.id });
}

/** "Cancel", when only staff can do that: the order is recorded, or what is open here is a question. */
async function askToCancel(request, event, contact) {
  await keepMessage(request, event);
  await edit(request, ({ is_unread: isUnread }) => (isUnread ? null : { is_unread: true }));
  const orderId = request.order_id ?? (await getRecentOrderId(contact.id));
  const about = orderId ? `, about order #${shortId(orderId)}` : '';
  await tellStaff(`${getName(request, contact)} wrote “cancel” on WhatsApp${about}`, orderId ? `/admin/orders/${orderId}` : requestLink(request), orderId ?? request.id);
  return send(contact, { text: 'Our team will check this and write to you here.' }, { request_id: request.id, ...(request.order_id && { order_id: request.order_id }) });
}

/** A button under an older message, whose question is over. */
async function answerOldButton(owner, event, contact, settings) {
  if (!owner || isClosed(owner)) {
    return send(contact, { text: `That button no longer works. Write “${settings.startWords[0]}” to start a new order, or HELP to talk to our team.` });
  }
  await keepMessage(owner, event);
  return send(contact, { text: describeKnown(owner) }, { request_id: owner.id, ...(owner.order_id && { order_id: owner.order_id }) });
}

/** The photo that came with a typed answer to an order summary. */
async function keepAnswerFile(orderId, event, contact, requests) {
  // Found by the message's id when it was cut short the last time.
  const request = requests.find(({ handled_ids: ids }) => ids.includes(event.id)) ?? (await getRequestOfOrder(orderId));
  if (!request) return askStaff(event, contact);
  const problem = await keepMessage(request, event);
  return problem && send(contact, { text: problem }, { request_id: request.id });
}

/** A message from somebody whose order was recorded without WhatsApp. False when there is none. */
async function takeRecentOrder(event, contact) {
  const orderId = await getRecentOrderId(contact.id);
  if (!orderId) return false;
  await changeMessage(event.id, { order_id: orderId });
  // A photo needs a place where staff can open it.
  if (event.media) await askStaff(event, contact);
  else await tellStaff(`${contact.name || `+${contact.phone}`} wrote on WhatsApp about order #${shortId(orderId)}`, `/admin/orders/${orderId}`, orderId);
  return true;
}

/** Somebody comes back to an order that they left unfinished for too long. It is closed by now. */
async function answerForgotten(event, contact, current, settings) {
  // Their words can be about another order of theirs, so staff see them. A tap can only be about the closed one.
  if (!event.replyId) await (current ? attach(current, event, contact, settings) : takeRecentOrder(event, contact));
  return send(contact, { text: `Your earlier order was not finished, so we closed it. Write “${settings.startWords[0]}” to start again.` });
}

/** Everything else, from somebody without an order in progress. */
async function answerOther(event, contact, settings) {
  if (await takeRecentOrder(event, contact)) return null;
  if (settings.answers === 'everyone' && !(await hasMenu(contact.id))) {
    return send(contact, { text: settings.greeting, buttons: MENU }, { kind: 'menu' });
  }
  return settings.showOtherChats ? askStaff(event, contact) : null;
}

// ---- The way of a message

async function decide(event, contact, settings) {
  const { text, replyId, contextId, media } = event;
  const requests = await getRequests(contact.id);
  let chat = requests.find(isUnfinished);

  if (isStop(text) && !replyId) {
    if (chat) await close(chat, 'The customer asked for no more messages');
    if (contact.stopped_at) return null;
    await changeContact(contact, { stopped_at: new Date().toISOString() });
    return send(contact, { text: 'You will get no more messages from us here. Write START if you change your mind.' });
  }

  const answer = await readSummaryAnswer(contact, event, { isConfirm, isCancel });
  if (answer) {
    if (media) await keepAnswerFile(answer.orderId, event, contact, requests);
    await changeMessage(event.id, { order_id: answer.orderId });
    return takeSummaryAnswer({ contact, event, answer, settings });
  }

  const website = text ? readWebsiteMessage(text) : null;
  const isStart = replyId ? replyId === 'menu:order' : isStartWord(text, settings.startWords);
  if (contact.stopped_at) {
    if (!isResume(text) && !isStart && website?.kind !== 'order') {
      const known = requests.find((request) => !isClosed(request));
      return known ? attach(known, event, contact, settings) : null;
    }
    await changeContact(contact, { stopped_at: null });
    if (isResume(text) && !isStart) return send(contact, { text: `Welcome back. Write “${settings.startWords[0]}” to order.` });
  }
  if (website?.kind === 'order') return takeWebsiteOrder(website, event, contact, requests, settings);

  // This message placed or cancelled an order before, and was cut short after that.
  const done = requests.find(({ status, kind, asking, handled_ids: ids }) => ids.includes(event.id) && kind === 'order' && !asking && ['new', 'closed'].includes(status));
  if (done) return finishOrder(done, contact, settings);

  const forgotten = chat && isPast(chat.updated_at, FORGOTTEN_MS) ? chat : null;
  if (forgotten) {
    await close(forgotten, 'Not finished');
    chat = null;
  }
  // A button stays under its message for good, so it can belong to an earlier order than the one in progress.
  const ownerId = replyId ? await getRequestIdOf(contextId) : null;
  const owner = ownerId ? requests.find(({ id }) => id === ownerId) : null;
  const current = (owner !== forgotten && owner) || (chat ?? requests.find((request) => !isClosed(request) && !isUnfinished(request)) ?? null);

  // A tap on one of our own buttons means that the customer goes on with the questions.
  if (!isPast(contact.paused_until) && !replyId && !isStart) return current ? attach(current, event, contact, settings) : answerOther(event, contact, settings);
  if (contact.paused_until && (replyId || isStart)) await changeContact(contact, { paused_until: null });

  if (replyId ? replyId === 'menu:talk' : isHelp(text)) return callStaff(event, contact, current, settings);
  if (chat && isStart && !media) return showQuestion(chat, event, contact, requests, settings, chat.asking ? '' : settings.greeting);
  if (isStart && !chat) return startChat(event, contact, requests, settings);
  if (forgotten && (!replyId || ownerId === forgotten.id)) return answerForgotten(event, contact, current, settings);

  const wantsCancel = replyId ? replyId === 'cancel' : !media && isCancel(text);
  // A question is not an order: "cancel" must not close it as if the customer's real order were cancelled.
  const canAnswer = current && (isUnfinished(current) || (current.status === 'new' && (current.asking || (current.kind === 'order' && wantsCancel))));
  if (canAnswer) return takeStep(current, event, contact, requests, settings);
  if (current && !isClosed(current) && wantsCancel) return askToCancel(current, event, contact);
  if (ownerId) return answerOldButton(owner, event, contact, settings);
  return current ? attach(current, event, contact, settings) : answerOther(event, contact, settings);
}

/** Whether a message belongs to the shop at all. Private chats of a number that is also used by hand are not kept. */
async function isOurs(event, contact, settings) {
  const { text, replyId, contextId, media } = event;
  if (settings.answers === 'everyone' || settings.showOtherChats) return true;
  // A photo can be the first half of an order. Only its number is kept, not the photo itself.
  if (media || replyId || isStartWord(text, settings.startWords) || (text && readWebsiteMessage(text)?.kind === 'order')) return true;
  if (!contact) return false;
  if (isStop(text) || isResume(text) || (contextId && (await getSummary(contextId)))) return true;
  return (await getRequests(contact.id)).some((request) => !isClosed(request)) || Boolean(await getRecentOrderId(contact.id));
}

async function takeMessage(event, settings) {
  const known = await findContact(event);
  if (!(await isOurs(event, known, settings))) return;
  const isLatest = isPast(known?.last_message_at) && !(known?.last_message_at > event.at);
  const contact = await saveContact(event, isLatest ? { last_message_at: event.at } : {});
  const claim = await claimMessage({
    id: event.id,
    contact_id: contact.id,
    sender: 'customer',
    kind: event.media ? 'file' : 'chat',
    body: getBody(event).slice(0, 8000),
    media: event.media ?? null,
    created_at: event.at,
  });
  if (claim === 'done') return;
  if (claim === 'busy') throw new Error(`Message ${event.id} is being handled by another call.`);
  try {
    await decide(event, contact, settings);
    await finishMessage(event.id);
  } catch (error) {
    await releaseMessage(event.id);
    throw error;
  }
}

/** Staff answered in the WhatsApp Business app, so the automatic questions wait. */
async function takeEcho(event) {
  const contact = await findContact(event);
  if (!contact) return;
  const current = (await getRequests(contact.id)).find((request) => !isClosed(request));
  if (!current) return;
  await addMessage({ id: event.id, contact_id: contact.id, request_id: current.id, order_id: current.order_id, sender: 'phone', body: getBody(event), status: 'sent', created_at: event.at });
  await changeContact(contact, { paused_until: new Date(Date.now() + PAUSE_MS).toISOString() });
}

async function takeStatus({ id, status, error }) {
  const problem = error ? describeError(error) : null;
  if (await saveStatus(id, status, problem)) return;
  // It can be faster than the answer to our own call.
  await wait(1500);
  await saveStatus(id, status, problem);
}

export async function handleEvent(event, settings) {
  if (event.type === 'status') return takeStatus(event);
  if (!settings.isOn || !(event.phone || event.userId)) return null;
  return event.type === 'echo' ? takeEcho(event) : takeMessage(event, settings);
}
