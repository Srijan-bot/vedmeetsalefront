import { formatMoney } from '@/lib/format';
import { DELIVERY_CHARGE, getSaleTotals } from '@/lib/orders';
import { getRequestLineName } from '@/lib/whatsappRequests';
import { checkAnswer, isCancel, isNo, isYes, readNumber } from './answers';
import { readProducts, toLine, toUnknownLine } from './catalogue';

/**
 * Takes an order in the chat, question by question. No database and no WhatsApp calls: it gets the request as it is
 * and says what changes and what to answer.
 *
 * request.asking is the question that waits for an answer:
 *   { key }                          a question of the owner
 *   { key, step: 'pick', page }      the product list
 *   { key, step: 'unknown', text }   a typed name that the shop does not have
 *   { key, step: 'quantity', item }  how many of this product
 *   { key, step: 'more' }            another product?
 *   { step: 'recap' }                everything once more, with the button Place order
 *   { step: 'change' }               which answer to change
 *
 * shop is { questions, catalogue, known, fileCount }: the questions that are switched on, the products in stock, what
 * is known about the customer, and the number of files with this request.
 *
 * A reply is { text, buttons } or { text, list: { button, rows } }. Each reply costs money after the first thousand
 * in a month, so an acknowledgement and the next question always go together.
 */
const ROWS = 10; // the most WhatsApp shows in one list
const FILE_THANKS = 'Thank you, we have your file.';

const skipButton = (question) => (question.isRequired ? [] : [{ id: `skip:${question.key}`, title: 'Skip' }]);
const isProducts = ({ type }) => type === 'products';
const isFile = ({ type }) => type === 'file';
const findQuestion = (shop, key) => shop.questions.find((question) => question.key === key) ?? (key === ANY_FILE.key ? ANY_FILE : undefined);

/** For a prescription that was announced on the website while the owner has no photo question. */
const ANY_FILE = { key: 'prescription_photo', type: 'file', label: 'Prescription', question: 'Please send a photo or PDF of your prescription here.', example: '', isRequired: false, options: [] };

function isSettled(question, request, shop) {
  if (request.answers.some(({ key }) => key === question.key)) return true;
  return isProducts(question) && (request.lines.length > 0 || shop.fileCount > 0);
}

/** The next thing to ask. An order of the website is with staff already: only what they cannot do without is asked. */
export function findNext(request, shop) {
  const isComplete = request.status !== 'collecting';
  const next = shop.questions.find((question) => {
    if (question.type === 'quantity' || (isComplete && (!question.isRequired || isProducts(question)))) return false;
    return !isSettled(question, request, shop);
  });
  if (next) return isProducts(next) ? { key: next.key, step: 'pick', page: 0 } : { key: next.key };
  return isComplete ? null : { step: 'recap' };
}

/** Asks for the photo of a prescription that the customer said would follow. */
export const askForFile = (shop) => ({ key: (shop.questions.find(isFile) ?? ANY_FILE).key });

/** The first question. Files that came before it answer the photo question. */
export function startQuestions(request, shop) {
  const { answers } = shop.fileCount > 0 ? takeFile({ ...request, asking: null }, shop).changes : request;
  return { answers, asking: findNext({ ...request, answers }, shop) };
}

export const joinText = (...parts) => parts.filter(Boolean).join('\n\n');
const cut = (text, length) => (text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text);
const withExample = ({ question, example }) => (example ? `${question}\n_Example: ${example}_` : question);
const priceOf = (price) => (price > 0 ? formatMoney(price) : 'ask for the price');

const toProductRow = ({ variantId, name, size, price }) => ({
  id: `product:${variantId}`,
  title: cut(name, 24),
  description: cut([name.length > 24 ? name : null, size, priceOf(price)].filter(Boolean).join(', '), 72),
});

function toProductList(items, page, extra) {
  const room = ROWS - extra.length;
  const isLong = items.length > room;
  const size = isLong ? room - 1 : room;
  const start = page * size < items.length ? page * size : 0;
  const rows = items.slice(start, start + size).map(toProductRow);
  const next = start + size < items.length ? page + 1 : 0;
  if (isLong) rows.push({ id: `page:${next}`, title: next ? 'More products' : 'Back to the first ones' });
  return [...rows, ...extra];
}

const describeAdded = (lines) => `In your order:\n${lines.map((line) => `• ${line.quantity} × ${getRequestLineName(line)}`).join('\n')}`;

function describeOrder(request, shop) {
  const { lines, answers } = request;
  const priced = lines.filter(({ price }) => price > 0);
  const totals = getSaleTotals({ lines: priced, delivery: DELIVERY_CHARGE });
  return [
    '*Your order*',
    ...lines.map((line) => `${line.quantity} × ${getRequestLineName(line)}: ${line.price > 0 ? formatMoney(line.price * line.quantity) : 'our team will tell you the price'}`),
    ...(shop.fileCount > 0 ? [`Prescription: ${shop.fileCount === 1 ? '1 file' : `${shop.fileCount} files`}`] : []),
    ...(priced.length ? ['', `Delivery charge: ${formatMoney(DELIVERY_CHARGE)}`, `*Total: ${formatMoney(totals.total)}*${priced.length < lines.length ? ' plus the products without a price' : ''}`] : []),
    '',
    ...answers.filter(({ type, value }) => value && type !== 'file').map(({ label, value }) => `${label}: ${value}`),
  ].join('\n').trim();
}

/** The reply that asks what request.asking says. `note` comes before the question, in the same message. */
export function askNow(request, shop, note = '') {
  const { asking } = request;
  if (!asking) return note ? { text: note } : null;

  if (asking.step === 'recap') {
    return {
      text: joinText(note, describeOrder(request, shop), 'Is everything right?'),
      buttons: [{ id: 'place', title: 'Place order' }, { id: 'change', title: 'Change something' }, { id: 'cancel', title: 'Cancel' }],
    };
  }
  if (asking.step === 'change') {
    const rows = shop.questions
      .filter(({ type }) => type !== 'quantity')
      .slice(0, ROWS)
      .map((question) => {
        const answer = request.answers.find(({ key }) => key === question.key)?.value;
        const text = isProducts(question) ? request.lines.map(getRequestLineName).join(', ') : answer;
        return { id: `edit:${question.key}`, title: cut(question.label, 24), description: cut(text || 'Nothing yet', 72) };
      });
    return { text: joinText(note, 'What would you like to change?'), list: { button: 'Choose', rows } };
  }

  const question = findQuestion(shop, asking.key);
  // The owner removed it meanwhile. The caller moves on, see takeAnswer.
  if (!question) return null;

  if (asking.step === 'unknown') {
    return {
      text: joinText(note, `We did not find “${cut(asking.text, 100)}” in our shop. Shall we add it as you wrote it? Our team will check it.`),
      buttons: [{ id: 'anyway', title: 'Add it anyway' }, { id: 'page:0', title: 'See the products' }],
    };
  }
  if (asking.step === 'quantity') {
    const ask = shop.questions.find(({ type }) => type === 'quantity');
    const { item } = asking;
    return {
      text: joinText(note, `*${getRequestLineName(item)}*, ${priceOf(item.price)}`, ask?.question ?? 'How many would you like?'),
      buttons: [1, 2, 3].filter((number) => number <= item.stock).map((number) => ({ id: `quantity:${number}`, title: String(number) })),
    };
  }
  if (asking.step === 'more') {
    return {
      text: joinText(note, describeAdded(request.lines), 'Would you like another product?'),
      buttons: [{ id: 'more', title: 'Add another' }, { id: 'done', title: 'That is all' }],
    };
  }
  if (isProducts(question)) {
    const found = asking.found ? shop.catalogue.filter(({ variantId }) => asking.found.includes(variantId)) : shop.catalogue;
    const extra = question.isRequired ? [] : [{ id: `skip:${question.key}`, title: 'No product' }];
    // Nothing in stock: the customer can still write what they want.
    if (!found.length) return { text: joinText(note, 'Please write the name of the product you would like.'), buttons: skipButton(question) };
    return { text: joinText(note, withExample(question)), list: { button: 'See the products', rows: toProductList(found, asking.page ?? 0, extra) } };
  }
  if (question.type === 'choice') {
    const options = [...question.options.map((option, index) => ({ id: `option:${question.key}:${index}`, title: option })), ...skipButton(question)];
    const text = joinText(note, withExample(question));
    if (options.length <= 3 && options.every(({ title }) => title.length <= 20)) return { text, buttons: options };
    return { text, list: { button: 'Choose', rows: options } };
  }
  const known = shop.known[question.type];
  return {
    text: joinText(note, withExample(question), known && `We have: ${known}`),
    buttons: [...(known ? [{ id: `use:${question.key}`, title: 'Use this' }] : []), ...skipButton(question)],
  };
}

/** The request with these changes, and the reply that follows from them. */
function moveOn(request, shop, changes, note) {
  const changed = { ...request, ...changes };
  if (!('asking' in changes)) changed.asking = findNext(changed, shop);
  const reply = askNow(changed, shop, note);
  return { changes: { lines: changed.lines, answers: changed.answers, asking: changed.asking }, reply };
}

/** The present question once more. */
const repeat = (request, shop, note) => {
  // The owner may have removed this question while it was waiting.
  const isGone = request.asking?.key && !findQuestion(shop, request.asking.key);
  return isGone ? moveOn(request, shop, {}, note) : moveOn(request, shop, { asking: request.asking }, note);
};

const record = (answers, { key, type, label }, value) => {
  const answer = { key, type, label, value };
  return answers.some((other) => other.key === key) ? answers.map((other) => (other.key === key ? answer : other)) : [...answers, answer];
};

function addLine(lines, line) {
  const isSame = (other) => (line.variantId ? other.variantId === line.variantId : other.name === line.name);
  return lines.some(isSame) ? lines.map((other) => (isSame(other) ? line : other)) : [...lines, line];
}

/** A product was chosen: how many? Without the quantity question it is one. */
function choose(request, shop, item, quantity) {
  const { key } = request.asking;
  const hasQuantity = shop.questions.some(({ type }) => type === 'quantity');
  if (!quantity && hasQuantity) return moveOn(request, shop, { asking: { key, step: 'quantity', item } });
  return addQuantity(request, shop, item, quantity ?? 1);
}

function addQuantity(request, shop, item, quantity) {
  const { key } = request.asking;
  if (quantity > item.stock) {
    return moveOn(request, shop, { asking: { key, step: 'quantity', item } }, `Sorry, we have only ${item.stock} of these at the moment.`);
  }
  return moveOn(request, shop, { lines: addLine(request.lines, toLine(item, quantity)), asking: { key, step: 'more' } });
}

function takeProductText(request, shop, text) {
  const { key } = request.asking;
  const wanted = readProducts(text, shop.catalogue);
  if (wanted.length === 1) {
    const [{ found, quantity }] = wanted;
    if (found.length === 1) return choose(request, shop, found[0], quantity);
    if (found.length > 1) {
      return moveOn(request, shop, { asking: { key, step: 'pick', page: 0, found: found.map(({ variantId }) => variantId) } }, 'We have several of these.');
    }
    return moveOn(request, shop, { asking: { key, step: 'unknown', text: text.trim().slice(0, 200) } });
  }
  const lines = wanted.reduce((all, { found, quantity }) => addLine(all, toLine(found[0], Math.min(quantity ?? 1, found[0].stock))), request.lines);
  return moveOn(request, shop, { lines, asking: { key, step: 'more' } });
}

/** A button or a row of a list. Null when it belongs to an older question. */
function takeReply(request, shop, id) {
  const { asking } = request;
  const [action, value, index] = id.split(':');
  const question = asking.key && findQuestion(shop, asking.key);
  const isCurrent = question?.key === value;

  if (asking.step === 'recap' || asking.step === 'change') {
    if (action === 'place') {
      if (request.lines.length || shop.fileCount) return { isPlaced: true };
      const first = shop.questions.find((item) => isProducts(item) || isFile(item));
      return first ? moveOn(request, shop, { asking: isProducts(first) ? { key: first.key, step: 'pick', page: 0 } : { key: first.key } }, 'Your order is still empty.') : null;
    }
    if (action === 'change') return moveOn(request, shop, { asking: { step: 'change' } });
    if (action === 'cancel') return { isCancelled: true };
    if (action === 'edit') {
      const edited = findQuestion(shop, value);
      if (!edited) return null;
      if (isProducts(edited)) return moveOn(request, shop, { lines: [], asking: { key: edited.key, step: 'pick', page: 0 } }, 'Your product list is empty again.');
      return moveOn(request, shop, { asking: { key: edited.key } });
    }
    return null;
  }
  if (isCurrent && action === 'skip' && !question.isRequired) return moveOn(request, shop, { answers: record(request.answers, question, '') });
  if (isCurrent && action === 'use' && shop.known[question.type]) return moveOn(request, shop, { answers: record(request.answers, question, shop.known[question.type]) });
  if (isCurrent && action === 'option' && question.options[index]) return moveOn(request, shop, { answers: record(request.answers, question, question.options[index]) });

  if (!question || !isProducts(question)) return null;
  if (action === 'page') {
    // The next page of what was found for a typed name, not of the whole shop.
    const found = asking.step === 'pick' ? asking.found : undefined;
    return moveOn(request, shop, { asking: { key: question.key, step: 'pick', page: Number(value) || 0, ...(found && { found }) } });
  }
  if (action === 'more') return moveOn(request, shop, { asking: { key: question.key, step: 'pick', page: 0 } });
  if (action === 'product') {
    const item = shop.catalogue.find(({ variantId }) => variantId === value);
    if (!item) return moveOn(request, shop, { asking: { key: question.key, step: 'pick', page: 0 } }, 'Sorry, that product has just sold out.');
    return choose(request, shop, item);
  }
  if (action === 'quantity' && asking.step === 'quantity') return addQuantity(request, shop, asking.item, Number(value));
  if (action === 'anyway' && asking.step === 'unknown') {
    return moveOn(request, shop, { lines: addLine(request.lines, toUnknownLine(asking.text)), asking: { key: question.key, step: 'more' } });
  }
  if (action === 'done' && asking.step === 'more') return moveOn(request, shop, {});
  return null;
}

function takeText(request, shop, text) {
  const { asking } = request;
  if (asking.step === 'recap') return isYes(text) ? takeReply(request, shop, 'place') : repeat(request, shop, 'Please tap one of the buttons.');
  if (asking.step === 'change') return repeat(request, shop, 'Please choose one from the list.');

  const question = findQuestion(shop, asking.key);
  if (!question) return repeat(request, shop);
  if (isProducts(question)) {
    if (asking.step === 'quantity') {
      const quantity = readNumber(text);
      return quantity ? addQuantity(request, shop, asking.item, quantity) : repeat(request, shop, 'Please write a number, such as 2.');
    }
    if (asking.step === 'more' && isNo(text)) return moveOn(request, shop, {});
    if (asking.step === 'more' && isYes(text)) return takeReply(request, shop, 'more');
    if (asking.step === 'unknown' && isYes(text)) return takeReply(request, shop, 'anyway');
    // Not this name: back to the products chosen so far, or to the list.
    if (asking.step === 'unknown' && isNo(text)) return request.lines.length ? moveOn(request, shop, { asking: { key: question.key, step: 'more' } }) : takeReply(request, shop, 'page:0');
    if (!question.isRequired && isNo(text)) return takeReply(request, shop, `skip:${question.key}`);
    return takeProductText(request, shop, text);
  }
  // "No" can be one of the owner's options. Then it is an answer.
  const isOption = question.type === 'choice' && Boolean(checkAnswer(question, text).value);
  if (!question.isRequired && !isOption && isNo(text)) return takeReply(request, shop, `skip:${question.key}`);
  if (isFile(question)) return repeat(request, shop, question.isRequired ? 'We need this for your order.' : 'If you have none, tap Skip.');
  if (shop.known[question.type] && isYes(text)) return takeReply(request, shop, `use:${question.key}`);

  const { value, problem } = checkAnswer(question, text);
  return problem ? repeat(request, shop, problem) : moveOn(request, shop, { answers: record(request.answers, question, value) });
}

/** The question that a photo answers: the one that waits, or the first photo question without an answer. */
function findFileQuestion({ asking, answers }, shop) {
  const asked = asking?.key && findQuestion(shop, asking.key);
  return asked && isFile(asked) ? asked : shop.questions.find((item) => isFile(item) && !answers.some(({ key, value }) => key === item.key && value));
}

/** The changes when a photo came while staff write by hand. It counts as the answer, and nothing else is asked now. */
export function settleFile(request, questions) {
  const isOver = request.status !== 'collecting' && !request.asking;
  const question = isOver ? null : findFileQuestion(request, { questions: questions.filter(({ isOn }) => isOn) });
  if (!question) return {};
  return { answers: record(request.answers, question, 'Sent'), ...(request.asking?.key === question.key && { asking: null }) };
}

/** A photo or PDF has been kept with the request. It may come at any time, so the present question often just stays. */
function takeFile(request, shop) {
  const asked = request.asking?.key && findQuestion(shop, request.asking.key);
  const question = findFileQuestion(request, shop);
  const answers = question ? record(request.answers, question, 'Sent') : request.answers;
  const isAnswer = asked && (isFile(asked) || (isProducts(asked) && request.asking.step !== 'quantity' && !request.lines.length));
  if (isAnswer) return moveOn(request, shop, { answers }, FILE_THANKS);
  return { changes: { answers }, reply: null };
}

/**
 * What a message means for an order in progress. The button Cancel counts at every step: the caller knows which order it belongs to.
 * Returns { changes, reply }, or { isPlaced } or { isCancelled }.
 */
export function takeAnswer(request, shop, { text, replyId, hasFile }) {
  if (replyId === 'cancel' || (!replyId && !hasFile && isCancel(text))) return { isCancelled: true };
  // The first question never went out, because something failed at that moment.
  if (!request.asking && request.status === 'collecting') return moveOn(request, shop, startQuestions(request, shop), hasFile ? FILE_THANKS : '');
  if (hasFile) return takeFile(request, shop);
  if (!request.asking) return { changes: {}, reply: null };
  if (replyId) return takeReply(request, shop, replyId) ?? repeat(request, shop, 'That button belongs to an earlier question.');
  return takeText(request, shop, text ?? '');
}
