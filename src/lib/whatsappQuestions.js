/**
 * The questions a customer gets when they order in the WhatsApp chat. The owner changes them under Settings, WhatsApp.
 * Used by the admin and by the WhatsApp server (server/whatsapp). No React and no database calls.
 *
 * A question is { key, label, question, example, type, isRequired, isOn, options }. They are asked in the order of
 * the list. The type says what the answer is used for: an "address" becomes the delivery address of the order,
 * and the free types (text, number, choice...) go into its note.
 */
export const QUESTION_TYPES = [
  { value: 'products', label: 'Products', text: 'The customer picks from your products on sale, or types a name.', isSingle: true },
  { value: 'quantity', label: 'Quantity', text: 'Asked right after each product, wherever it stands in the list.', isSingle: true },
  { value: 'name', label: 'Customer name', isSingle: true },
  { value: 'phone', label: 'Phone number', text: 'The customer can use the number they write from with one tap.', isSingle: true },
  { value: 'address', label: 'Delivery address', isSingle: true },
  { value: 'city', label: 'City', isSingle: true },
  { value: 'pin', label: 'PIN code', text: 'Only a real 6-digit PIN code is accepted.', isSingle: true },
  { value: 'file', label: 'Photo or PDF', text: 'For prescriptions: JPG, PNG or PDF, up to 10 MB each.' },
  { value: 'notes', label: 'Instructions' },
  { value: 'text', label: 'Short text' },
  { value: 'long_text', label: 'Long text' },
  { value: 'number', label: 'Number' },
  { value: 'choice', label: 'Choice from a list', text: 'The customer taps one of your options.' },
];

export const getQuestionType = (value) => QUESTION_TYPES.find((type) => type.value === value);

/** WhatsApp shows ten rows in a list at most, and one of them is "Skip". */
export const MAX_OPTIONS = 9;
export const MAX_OPTION_LENGTH = 24;
export const MAX_QUESTION_LENGTH = 500;
const MAX_QUESTIONS = 20;

const ask = (key, type, label, question, example, isRequired = true, isOn = true) => ({ key, label, question, example, type, isRequired, isOn, options: [] });

export const DEFAULT_QUESTIONS = [
  ask('products', 'products', 'Products', 'Which product would you like? You can also write its name.', ''),
  ask('quantity', 'quantity', 'Quantity', 'How many would you like?', '2'),
  ask('prescription', 'file', 'Prescription', 'Do you have a prescription? Please send a photo or PDF of it here.', '', false),
  ask('name', 'name', 'Name', 'What is your name?', 'Asha Sharma'),
  ask('phone', 'phone', 'Phone number', 'Which phone number should we call about this order?', '98765 43210'),
  ask('address', 'address', 'Address', 'What is the full delivery address, with house number, street and city?', '12, MG Road, Lucknow'),
  ask('city', 'city', 'City', 'Which city is it in?', 'Lucknow', true, false),
  ask('pin', 'pin', 'PIN code', 'What is the PIN code?', '226001'),
  ask('notes', 'notes', 'Instructions', 'Is there anything else we should know?', 'Please call before coming', false),
];

const tidy = (value) => String(value ?? '').trim();

/** The saved questions, made safe to use: a missing part gets a sensible value. */
export function toQuestions(saved) {
  if (!Array.isArray(saved)) return DEFAULT_QUESTIONS;
  return saved
    .filter((item) => tidy(item?.key) && getQuestionType(item.type))
    .map((item) => {
      const label = tidy(item.label) || getQuestionType(item.type).label;
      return {
        key: tidy(item.key),
        label,
        question: tidy(item.question) || label,
        example: tidy(item.example),
        type: item.type,
        isRequired: item.isRequired === true,
        isOn: item.isOn !== false,
        options: Array.isArray(item.options) ? item.options.map(tidy).filter(Boolean).slice(0, MAX_OPTIONS) : [],
      };
    });
}

/** A field name made from the label, such as "delivery_time", that no other question has yet. */
export function makeKey(label, questions) {
  const base = tidy(label).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'question';
  let key = base;
  for (let number = 2; questions.some((item) => item.key === key); number += 1) key = `${base}_${number}`;
  return key;
}

/** What is wrong with one question, or null. `others` are the rest of the list. */
export function findQuestionProblem(question, others) {
  const { key, label, question: text, type, options } = question;
  if (!tidy(label)) return 'Enter a label. Staff see it next to the answer.';
  if (!tidy(text)) return 'Enter the question that the customer gets.';
  if (tidy(text).length > MAX_QUESTION_LENGTH) return `The question is too long: ${MAX_QUESTION_LENGTH} characters at most.`;
  if (!/^[a-z0-9_]{1,40}$/.test(key)) return 'The field name may only have small letters, digits and _.';
  if (others.some((item) => item.key === key)) return `Another question already has the field name “${key}”.`;
  if (getQuestionType(type).isSingle && others.some((item) => item.type === type)) {
    return `There is already a question of the type “${getQuestionType(type).label}”. One is enough.`;
  }
  if (type === 'choice') {
    if (options.length < 2) return 'Enter at least two options, each on its own line.';
    if (options.length > MAX_OPTIONS) return `WhatsApp shows ${MAX_OPTIONS} options at most.`;
    if (new Set(options.map((option) => option.toLowerCase())).size < options.length) return 'Two options are the same.';
    const long = options.find((option) => option.length > MAX_OPTION_LENGTH);
    if (long) return `“${long}” is too long: ${MAX_OPTION_LENGTH} characters at most.`;
  }
  return null;
}

/** What is wrong with the list as a whole, or null. */
export function findListProblem(questions) {
  if (questions.length > MAX_QUESTIONS) return `${MAX_QUESTIONS} questions are the most a customer can be asked.`;
  if (!questions.some(({ type, isOn }) => isOn && (type === 'products' || type === 'file'))) {
    return 'Keep the products question or a photo question switched on. Without them a customer cannot order anything.';
  }
  return null;
}

/**
 * What the answers mean for the order. Answers are { key, type, label, value }.
 * `extras` have no place of their own in an order, so they go into its note: [{ label, value }].
 */
export function readAnswers(answers) {
  const details = { name: '', phone: '', address: '', city: '', pin: '' };
  const extras = [];
  for (const { type, label, value } of answers ?? []) {
    if (!value) continue;
    if (type in details && !details[type]) details[type] = value;
    else extras.push({ label, value });
  }
  return { ...details, extras };
}
