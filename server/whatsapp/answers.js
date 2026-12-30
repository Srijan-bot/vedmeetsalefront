import { toWhatsAppNumber } from '@/lib/orders';

/** Checks what a customer typed. No database calls. */

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const MAX_QUANTITY = 99;

/** The number in "2", "2 bottles" or "two", or null. */
export function readNumber(text) {
  const digits = text.match(/^\D*(\d{1,3})\D*$/);
  const number = digits ? Number(digits[1]) : NUMBER_WORDS.indexOf(text.trim().toLowerCase());
  return number >= 1 && number <= MAX_QUANTITY ? number : null;
}

const isLong = (type) => type === 'address' || type === 'long_text' || type === 'notes';

/** { value } or { problem }, the words to answer with. */
export function checkAnswer({ type, options }, typed) {
  const text = typed.trim().replace(/[ \t]+/g, ' ');
  if (!text) return { problem: 'Please write your answer as a message.' };
  if (text.length > (isLong(type) ? 1000 : 150)) return { problem: 'That is too long. Please write it in fewer words.' };

  if (type === 'name') return /\p{L}{2}/u.test(text) ? { value: text } : { problem: 'Please write your name in letters.' };
  if (type === 'phone') {
    const number = toWhatsAppNumber(text);
    return number ? { value: number.length === 12 && number.startsWith('91') ? number.slice(2) : `+${number}` } : { problem: 'That number is not complete. Please write all 10 digits.' };
  }
  if (type === 'address') return text.length >= 10 ? { value: text } : { problem: 'Please write the full address, with house number, street and city.' };
  if (type === 'pin') {
    const digits = text.replace(/\D/g, '');
    return /^[1-9]\d{5}$/.test(digits) ? { value: digits } : { problem: 'A PIN code has 6 digits. Please write it again.' };
  }
  if (type === 'number') return /^-?[\d,]*\.?\d+$/.test(text) ? { value: text } : { problem: 'Please answer with a number.' };
  if (type === 'choice') {
    const found = options.find((option) => option.toLowerCase() === text.toLowerCase());
    return found ? { value: found } : { problem: 'Please tap one of the options.' };
  }
  return { value: text };
}

const normalize = (text) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const isWord = (words) => (text) => words.includes(normalize(text ?? ''));

export const isStop = isWord(['stop', 'stop messages', 'unsubscribe', 'stop all', 'opt out', 'बंद करो']);
export const isResume = isWord(['start', 'unstop', 'subscribe']);
export const isCancel = isWord(['cancel', 'cancel order', 'cancel my order', 'cancel it']);
export const isHelp = isWord(['help', 'agent', 'human', 'person', 'staff', 'team', 'talk to a person', 'talk to team', 'madad', 'मदद']);
export const isYes = isWord(['yes', 'y', 'ok', 'okay', 'haan', 'ha', 'yes please', 'हाँ']);
export const isNo = isWord(['no', 'n', 'nope', 'no thanks', 'nahi', 'nahin', 'skip', 'none', 'nothing', 'that is all', 'thats all', 'done', 'नहीं']);
/** The whole message is one of the owner's start words. */
export const isStartWord = (text, words) => words.some((word) => normalize(word) !== '' && normalize(word) === normalize(text ?? ''));
