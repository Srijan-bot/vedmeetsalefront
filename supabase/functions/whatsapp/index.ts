// Made by "npm run build:whatsapp" from server/whatsapp. Change it there, not here.
// @ts-nocheck
import { createClient } from 'npm:@supabase/supabase-js@2.86.0';

/** The only file that reads the server's secrets. They are set in the Supabase dashboard and never reach a browser. */
const read = (name) => Deno.env.get(name)?.trim() || null;

/** Newer Supabase projects give the server its keys as { "default": "sb_secret_..." }. */
function readServiceKey() {
  try {
    const keys = JSON.parse(read('SUPABASE_SECRET_KEYS') ?? '{}');
    return keys.default ?? Object.values(keys)[0] ?? read('SUPABASE_SERVICE_ROLE_KEY');
  } catch {
    return read('SUPABASE_SERVICE_ROLE_KEY');
  }
}

const META_URL = 'https://graph.facebook.com/v27.0';

const config = {
  supabaseUrl: read('SUPABASE_URL'),
  serviceKey: readServiceKey(),
  token: read('WHATSAPP_TOKEN'),
  phoneId: read('WHATSAPP_PHONE_ID'),
  businessId: read('WHATSAPP_BUSINESS_ID'),
  appSecret: read('WHATSAPP_APP_SECRET'),
  verifyToken: read('WHATSAPP_VERIFY_TOKEN'),
  // Only for a provider that passes on Meta's own format, such as 360dialog.
  apiUrl: (read('WHATSAPP_API_URL') ?? META_URL).replace(/\/+$/, ''),
  isMeta: !read('WHATSAPP_API_URL') || read('WHATSAPP_API_URL').includes('graph.facebook.com'),
  keyHeader: read('WHATSAPP_KEY_HEADER'),
};

/** The secrets that still have to be set, by name. */
const getMissingSecrets = () =>
  [
    ['WHATSAPP_TOKEN', config.token],
    ['WHATSAPP_VERIFY_TOKEN', config.verifyToken],
    ...(config.isMeta ? [['WHATSAPP_PHONE_ID', config.phoneId], ['WHATSAPP_BUSINESS_ID', config.businessId], ['WHATSAPP_APP_SECRET', config.appSecret]] : []),
  ].filter(([, value]) => !value).map(([name]) => name);

/**
 * Turns what WhatsApp sends into simple events. No database calls.
 *   { type: 'message', id, phone, userId, name, at, text, replyId, contextId, media, isUnreadable }
 *   { type: 'status', id, status, error }
 *   { type: 'echo', id, phone, userId, at, text }   typed by staff in the WhatsApp Business app
 */
const MEDIA = ['image', 'document'];
/** A reaction, a changed number, and an edited or deleted message are nothing to answer. */
const IGNORED = ['reaction', 'system', 'edit', 'revoke'];
const isForUs = ({ id, type, group_id: group }) => Boolean(id) && !group && !IGNORED.includes(type);

function readContent(message) {
  const { type } = message;
  if (type === 'text') return { text: message.text?.body ?? '' };
  if (type === 'interactive') {
    const reply = message.interactive?.button_reply ?? message.interactive?.list_reply;
    return { text: reply?.title ?? '', replyId: reply?.id };
  }
  if (type === 'button') return { text: message.button?.text ?? '', replyId: message.button?.payload };
  if (MEDIA.includes(type)) {
    const { id, mime_type: mimeType, filename, caption } = message[type] ?? {};
    return { text: caption ?? '', media: { id, mimeType: String(mimeType ?? '').split(';')[0], name: filename ?? null } };
  }
  if (type === 'location') {
    const { latitude, longitude, name, address } = message.location ?? {};
    return { text: [name, address, `https://maps.google.com/?q=${latitude},${longitude}`].filter(Boolean).join(', '), isLocation: true };
  }
  // Voice notes, videos, stickers and what comes next.
  return { text: '', isUnreadable: true, kind: type };
}

const toTime = (seconds) => new Date(Number(seconds) * 1000 || Date.now()).toISOString();

function readEvents(payload, phoneId) {
  const events = [];
  for (const { changes = [] } of payload?.entry ?? []) {
    for (const { field, value } of changes) {
      if (!value || (phoneId && value.metadata?.phone_number_id && value.metadata.phone_number_id !== phoneId)) continue;
      const contacts = value.contacts ?? [];
      const findProfile = (message) => contacts.find(({ wa_id: phone, user_id: userId }) => (phone && phone === message.from) || (userId && userId === message.from_user_id)) ?? contacts[0];

      if (field === 'messages') {
        for (const message of (value.messages ?? []).filter(isForUs)) {
          const profile = findProfile(message);
          events.push({
            type: 'message',
            id: message.id,
            phone: message.from || profile?.wa_id || null,
            userId: message.from_user_id ?? profile?.user_id ?? null,
            name: profile?.profile?.name ?? null,
            at: toTime(message.timestamp),
            contextId: message.context?.id ?? null,
            ...readContent(message),
          });
        }
        for (const { id, status, errors } of value.statuses ?? []) events.push({ type: 'status', id, status, error: errors?.[0] ?? null });
      }
      if (field === 'smb_message_echoes') {
        for (const message of (value.message_echoes ?? []).filter(isForUs)) {
          events.push({ type: 'echo', id: message.id, phone: message.to ?? null, userId: message.to_user_id ?? null, at: toTime(message.timestamp), ...readContent(message) });
        }
      }
    }
  }
  return events;
}

/** Rules about orders shared by the admin and the customer's order page. No React and no database calls. */


const isOneOf = (...statuses) => ({ status }) => statuses.includes(status);
/** Called off or sent back: not a sale. */
const isUndone = isOneOf('Cancelled', 'Returned');

const isPaid = ({ payment_status: status }) => status?.toLowerCase() === 'paid';

const getCustomerName = ({ first_name: first, last_name: last }) =>
  [first, last].filter((part) => part?.trim()).join(' ').trim() || 'No name';

/** What a shopper pays for delivery, in rupees. Once per order, however much is in it. */
const DELIVERY_CHARGE = 15;

/** Rounds to whole paise. */
const toPaise = (amount) => Math.round(amount * 100) / 100;

const getItemsTotal = (lines) => lines.reduce((sum, line) => sum + (Number(line.price) || 0) * (Number(line.quantity) || 0), 0);

/** Shop prices already contain GST. This is the part of `amount` that is GST. */
const getIncludedGst = (amount, rate) => toPaise((amount * (Number(rate) || 0)) / (100 + (Number(rate) || 0)));

/** What the customer pays, and the GST inside it. Lines are { price, quantity, gstRate }. */
function getSaleTotals({ lines, delivery, discount }) {
  const items = getItemsTotal(lines);
  const lessDiscount = Math.min(Math.max(Number(discount) || 0, 0), items);
  const share = items > 0 ? (items - lessDiscount) / items : 0; // the discount lowers every line alike
  const gst = lines.reduce((sum, line) => sum + getIncludedGst(line.price * line.quantity * share, line.gstRate), 0);
  return {
    items: toPaise(items),
    discount: toPaise(lessDiscount),
    delivery: toPaise(Math.max(Number(delivery) || 0, 0)),
    total: toPaise(items - lessDiscount + Math.max(Number(delivery) || 0, 0)),
    gst: toPaise(gst),
  };
}

/**
 * The amounts of a saved order, for the order page and the invoice.
 * Orders made here have GST inside the prices; the older website could add it on top.
 */
function describeTotals(order, lines) {
  const items = toPaise(getItemsTotal(lines));
  const discount = Number(order.discount_amount) || 0;
  const delivery = Number(order.shipping_amount) || 0;
  const gst = Number(order.tax_amount) || 0;
  const total = Number(order.total_amount) || 0;
  return { items, discount, delivery, gst, total, isGstIncluded: Math.abs(items - discount + delivery - total) < 1 };
}

/** Indian numbers get their country code: "98765 43210" becomes "919876543210". Null when it is not a full number. */
function toWhatsAppNumber(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (digits.length === 10) return `91${digits}`;
  return digits.length >= 11 && digits.length <= 15 ? digits : null;
}

/**
 * The questions a customer gets when they order in the WhatsApp chat. The owner changes them under Settings, WhatsApp.
 * Used by the admin and by the WhatsApp server (server/whatsapp). No React and no database calls.
 *
 * A question is { key, label, question, example, type, isRequired, isOn, options }. They are asked in the order of
 * the list. The type says what the answer is used for: an "address" becomes the delivery address of the order,
 * and the free types (text, number, choice...) go into its note.
 */
const QUESTION_TYPES = [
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

const getQuestionType = (value) => QUESTION_TYPES.find((type) => type.value === value);

/** WhatsApp shows ten rows in a list at most, and one of them is "Skip". */
const MAX_OPTIONS = 9;

const ask = (key, type, label, question, example, isRequired = true, isOn = true) => ({ key, label, question, example, type, isRequired, isOn, options: [] });

const DEFAULT_QUESTIONS = [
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
function toQuestions(saved) {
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

/**
 * What the answers mean for the order. Answers are { key, type, label, value }.
 * `extras` have no place of their own in an order, so they go into its note: [{ label, value }].
 */
function readAnswers(answers) {
  const details = { name: '', phone: '', address: '', city: '', pin: '' };
  const extras = [];
  for (const { type, label, value } of answers ?? []) {
    if (!value) continue;
    if (type in details && !details[type]) details[type] = value;
    else extras.push({ label, value });
  }
  return { ...details, extras };
}

/**
 * Orders that came in on WhatsApp and wait for staff: rows of whatsapp_requests, each with its `contact` and `files`.
 * One becomes an order when staff record the sale. No React and no database calls.
 */

/** The customer has not finished answering the questions. */
const isUnfinished = ({ status }) => status === 'collecting';
const isClosed = ({ status }) => status === 'closed';

/** "Triphala Juice (500 ml)" */
const getRequestLineName = ({ name, size }) => `${name}${size ? ` (${size})` : ''}`;

const describeRequestLines = (lines) => lines.map((line) => `${line.quantity} × ${getRequestLineName(line)}`).join(', ');

/** Who asks, by what they answered or else by their WhatsApp profile. */
function getRequestCustomer({ answers, contact }) {
  const details = readAnswers(answers);
  return { ...details, name: details.name || contact?.name || '', phone: details.phone || contact?.phone || '' };
}

/** Whole rupees with Indian digit groups, for shop prices: ₹4,560 */

/** Paise only when there are some, for the admin: ₹4,560 or ₹4,560.50 */
function formatMoney(value) {
  const amount = Math.round((Number(value) || 0) * 100) / 100;
  const digits = Number.isInteger(amount) ? 0 : 2;
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** The first 8 characters of an order's id, as shown to customers. */
const shortId = (id) => String(id).slice(0, 8);

/** Stock rules shared by the admin screens. No React and no database calls. */


const getStock = ({ stock_quantity: quantity }) => parseInt(quantity) || 0;

const PLAIN_SIZE_NAMES = ['', 'standard', 'default'];

/** A size's name, or '' when it only says "Standard". */
const getSizeName = (variant) => {
  const name = variant?.name?.trim() ?? '';
  return PLAIN_SIZE_NAMES.includes(name.toLowerCase()) ? '' : name;
};

/**
 * The messages a customer gets about an order. The owner changes the texts under Settings, WhatsApp.
 * Used by the admin and by the WhatsApp server (server/whatsapp). No React and no database calls.
 *
 * `canBeAutomatic` ones go out by themselves when they are switched on. Staff can send every one by hand.
 */
const MESSAGES = [
  {
    key: 'received',
    label: 'Order received',
    when: 'A customer finishes an order on WhatsApp',
    canBeAutomatic: true,
    isAutomatic: true,
    text: 'Thank you {name}. We have received your order {order}. Our team will check it and send you the final price here to confirm.',
  },
  {
    key: 'summary',
    label: 'Order confirmation request',
    when: 'You press “Send the order summary”. The customer gets the buttons Confirm Order and Cancel Order',
    text: 'Namaste {name}, please check your Vedmeet order {order}.\n\n{details}\n\nIs everything right?',
  },
  {
    key: 'confirmed',
    label: 'Order confirmed',
    when: 'An order is confirmed',
    canBeAutomatic: true,
    isAutomatic: true,
    text: 'Thank you {name}. Your Vedmeet order {order} for {total} is confirmed. We will tell you when it is sent.',
  },
  {
    key: 'packed',
    label: 'Order being packed',
    when: 'You tell the customer that you are packing it',
    text: 'Namaste {name}, your Vedmeet order {order} is being packed.',
  },
  {
    key: 'sent',
    label: 'Order sent',
    when: 'You press “Mark as sent”',
    canBeAutomatic: true,
    isAutomatic: true,
    text: 'Namaste {name}, your Vedmeet order {order} has been sent.\nTracking number: {tracking}',
  },
  {
    key: 'delivered',
    label: 'Order delivered',
    when: 'You press “Mark as delivered”',
    canBeAutomatic: true,
    isAutomatic: true,
    text: 'Namaste {name}, your Vedmeet order {order} has been delivered. Thank you for choosing Vedmeet.',
  },
  {
    key: 'cancelled',
    label: 'Order cancelled',
    when: 'An order is cancelled',
    canBeAutomatic: true,
    isAutomatic: true,
    text: 'Namaste {name}, your Vedmeet order {order} has been cancelled. Please reply here if you have a question.',
  },
  {
    key: 'payment_request',
    label: 'Payment instructions',
    when: 'You ask for a payment on the order page',
    text: 'Namaste {name}, please pay {amount} for your Vedmeet order {order}.\nUPI: {upi}\nLeft to pay after that: {balance}',
  },
  {
    key: 'payment_received',
    label: 'Payment received',
    when: 'You write down a payment',
    canBeAutomatic: true,
    isAutomatic: false,
    text: 'Namaste {name}, we have received {amount} for your Vedmeet order {order}. Thank you.\nLeft to pay: {balance}',
  },
];

const getMessageInfo = (key) => MESSAGES.find((message) => message.key === key);

/** What can stand between { } in a text. A line whose detail is not known, such as a tracking number, is left out. */
const PLACEHOLDERS = [
  { name: 'name', text: 'first name of the customer', example: 'Asha' },
  { name: 'order', text: 'order number', example: '#4f7a21c9' },
  { name: 'total', text: 'amount of the whole order', example: '₹515' },
  { name: 'details', text: 'products, prices, delivery charge and address', example: '1. Triphala Juice (500 ml) × 2: ₹500' },
  { name: 'tracking', text: 'tracking number', example: 'AB123456789IN' },
  { name: 'amount', text: 'amount asked for or received', example: '₹200' },
  { name: 'balance', text: 'what is left to pay after it', example: '₹315' },
  { name: 'upi', text: 'your UPI ID from Settings', example: 'shop@upi' },
];

const PLACEHOLDER = /\{(\w+)\}/g;

/** The placeholders of a text in order, without repeats. */
const getPlaceholders = (text) => [...new Set([...text.matchAll(PLACEHOLDER)].map(([, name]) => name))];

/** Puts the details into a text. */
function fillText(text, values) {
  return text
    .split('\n')
    // A customer without a name is still greeted: "Namaste, your order..."
    .map((line) => line.replace(/ ?\{name\}/g, (match) => (values.name ? match.replace('{name}', values.name) : '')))
    .filter((line) => getPlaceholders(line).every((name) => values[name]))
    .map((line) => line.replace(PLACEHOLDER, (_, name) => values[name]))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** "Triphala Juice (500 ml)" for a line of an order, which carries its product and variant. */
const getLineName = ({ product, variant }) => {
  const size = getSizeName(variant);
  return `${product?.name?.trim() || 'Product'}${size ? ` (${size})` : ''}`;
};

/** The products, amounts and address of an order, as the customer gets them. `received` is what was paid already. */
function getOrderDetails(order, lines, { received = 0 } = {}) {
  const { items, discount, delivery, gst, total, isGstIncluded } = describeTotals(order, lines);
  const address = [order.address, order.city, order.zip].map((part) => part?.trim()).filter(Boolean).join(', ');
  return [
    ...lines.map((line, index) => `${lines.length > 1 ? `${index + 1}. ` : ''}${getLineName(line)} × ${line.quantity}: ${formatMoney(line.price * line.quantity)}`),
    '',
    ...(discount > 0 ? [`Products: ${formatMoney(items)}`, `Discount: −${formatMoney(discount)}`] : []),
    `Delivery charge: ${delivery > 0 ? formatMoney(delivery) : 'free'}`,
    ...(gst > 0 && !isGstIncluded ? [`GST: ${formatMoney(gst)}`] : []),
    `*Total: ${formatMoney(total)}*${gst > 0 && isGstIncluded ? ` (includes ${formatMoney(gst)} GST)` : ''}`,
    ...(received > 0 ? [`Paid: ${formatMoney(received)}`, `Left to pay: ${formatMoney(Math.max(0, total - received))}`] : []),
    '',
    `Deliver to: ${[getCustomerName(order), address].filter(Boolean).join(', ')}`,
  ].join('\n');
}

/** The values for fillText that every order has. */
const getOrderValues = (order) => ({
  name: order.first_name?.trim() ?? '',
  order: `#${shortId(order.id)}`,
  total: formatMoney(order.total_amount),
  tracking: order.delivery_code?.trim() ?? '',
});

/**
 * Rules about products shared by the shop and the admin screens.
 * No React and no database calls here.
 */


/** The previous product form saved sizes like "105 undefined" when no unit was chosen. */
const cleanMeasure = (text) => text?.replace(/\s+undefined\b/g, '');

/** The same for showing to shoppers: single spaces, and null when it is blank. */
const tidyMeasure = (text) => cleanMeasure(text)?.replace(/\s+/g, ' ').trim() || null;

/** What the pack holds, such as "100 ml". Null when neither size is filled in. */
const getPackSize = (product) => tidyMeasure(product.volume) ?? tidyMeasure(product.weight);

/** Names and brands are often saved with stray spaces around them. */
const tidyProduct = (product) => ({
  ...product,
  name: product.name?.trim() ?? '',
  brand: product.brand?.trim() ?? '',
});

/** GST percentage of a size. The rate set on the product wins: every size is created with 18 by default. */
const getGstRate = (product, variant) => Number(product?.gst_rate ?? variant?.gst_rate) || 0;

const percentOff = (original, selling) => Math.round(((original - selling) / original) * 100);

/**
 * Price of a product, or of one of its sizes.
 * @returns {{ price: number, original: number|null, percent: number }}
 *   original is null when there is nothing to strike through.
 */
function getPricing(product, variant = null) {
  let price;
  let original;

  if (variant) {
    const base = Number(variant.price) || 0;
    // A size without its own discount uses the product's.
    const discount = variant.discount_percentage || product.discount_percentage || 0;
    price = discount > 0 ? Math.round(base * (1 - discount / 100)) : base;
    original = Number(variant.mrp) || (discount > 0 ? base : null);
  } else {
    const base = Number(product.price) || 0;
    const discounted = Number(product.disc_price) || 0;
    price = discounted > 0 && discounted < base ? discounted : base;
    original = base;
  }

  const hasDiscount = original > price;
  return {
    price,
    original: hasDiscount ? original : null,
    percent: hasDiscount ? percentOff(original, price) : 0,
  };
}

/**
 * The database with the server's own key, which no access rule limits.
 * The build puts this in place of src/lib/supabase.js, so that src/services work here too. See vite.server.config.js.
 */
const supabase$1 = createClient(config.supabaseUrl, config.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

/**
 * Two ways to finish a Supabase call:
 *   unwrap     - writes and must-have reads: throw, so the screen can report it.
 *   unwrapOr   - lists that should still render: log the error, use the fallback.
 */
function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

function unwrapOr(fallback, label, { data, error }) {
  if (error) {
    console.error(`Error fetching ${label}:`, error);
    return fallback;
  }
  return data;
}

/** Supabase answers with this many rows at most, without saying that there are more. */
const PAGE_ROWS = 1000;

/** Every row of a long list, in parts. `makeQuery` returns a new query each time, always in the same order. */
async function readAll(makeQuery) {
  const rows = [];
  for (;;) {
    const part = unwrap(await makeQuery().range(rows.length, rows.length + PAGE_ROWS - 1));
    rows.push(...part);
    if (part.length < PAGE_ROWS) return rows;
  }
}

/** Products shoppers may see, each with its product_variants. Archived ones are left out. */
async function getPublishedProducts() {
  const result = await supabase$1.from('products').select('*, product_variants(*)').not('is_archived', 'is', true).order('id');
  return unwrap(result).map(tidyProduct);
}

/** Checks what a customer typed. No database calls. */

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const MAX_QUANTITY = 99;

/** The number in "2", "2 bottles" or "two", or null. */
function readNumber(text) {
  const digits = text.match(/^\D*(\d{1,3})\D*$/);
  const number = digits ? Number(digits[1]) : NUMBER_WORDS.indexOf(text.trim().toLowerCase());
  return number >= 1 && number <= MAX_QUANTITY ? number : null;
}

const isLong = (type) => type === 'address' || type === 'long_text' || type === 'notes';

/** { value } or { problem }, the words to answer with. */
function checkAnswer({ type, options }, typed) {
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

const isStop = isWord(['stop', 'stop messages', 'unsubscribe', 'stop all', 'opt out', 'बंद करो']);
const isResume = isWord(['start', 'unstop', 'subscribe']);
const isCancel = isWord(['cancel', 'cancel order', 'cancel my order', 'cancel it']);
const isHelp = isWord(['help', 'agent', 'human', 'person', 'staff', 'team', 'talk to a person', 'talk to team', 'madad', 'मदद']);
const isYes = isWord(['yes', 'y', 'ok', 'okay', 'haan', 'ha', 'yes please', 'हाँ']);
const isNo = isWord(['no', 'n', 'nope', 'no thanks', 'nahi', 'nahin', 'skip', 'none', 'nothing', 'that is all', 'thats all', 'done', 'नहीं']);
/** The whole message is one of the owner's start words. */
const isStartWord = (text, words) => words.some((word) => normalize(word) !== '' && normalize(word) === normalize(text ?? ''));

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

class WhatsAppError extends Error {
  constructor({ code, message, error_data: data } = {}) {
    super(KNOWN_ERRORS[code] ?? data?.details ?? message ?? 'WhatsApp did not answer.');
    this.code = code;
  }
}

const describeError = ({ code, title, message, error_data: data } = {}) => KNOWN_ERRORS[code] ?? data?.details ?? message ?? title ?? 'Not delivered';

const authorization = () => (config.keyHeader ? { [config.keyHeader]: config.token } : { Authorization: `Bearer ${config.token}` });

const RETRY_CODES = [4, 80007, 130429, 131000, 131016, 131056, 133004];
const wait$1 = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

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
    await wait$1(1500);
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
async function postMessage(contact, reply) {
  const answer = await call(toPath('messages'), {
    messaging_product: 'whatsapp', recipient_type: 'individual', ...toRecipient(contact), ...toContent(reply),
  });
  return answer.messages[0].id;
}

/** { url, mime_type, file_size } of a photo or PDF. The address works for five minutes. */
const getMedia = (id) => call(id);

async function downloadMedia(url) {
  // Providers hand out Meta's address, but want the file asked for at their own.
  const address = config.isMeta ? url : `${config.apiUrl}${new URL(url).pathname}${new URL(url).search}`;
  const response = await fetch(address, { headers: authorization(), signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new WhatsAppError({ message: `The file could not be fetched (${response.status}).` });
  return response.arrayBuffer();
}

const NUMBER_FIELDS = 'display_phone_number,verified_name,quality_rating,status,is_on_biz_app';

const getNumber = () => call(`${config.isMeta ? config.phoneId : 'health_status'}?fields=${NUMBER_FIELDS}`);

/** From then on WhatsApp sends this business account's messages to our app. Safe to repeat. */
const subscribeApp = () => call(`${config.businessId}/subscribed_apps`, {});

const registerNumber = (pin) => call(toPath('register'), { messaging_product: 'whatsapp', pin });

const templatePath = () => (config.isMeta ? `${config.businessId}/message_templates` : 'message_templates');

async function listTemplates() {
  const answer = await call(`${templatePath()}?limit=250`);
  return (answer.data ?? []).map(({ name, status, rejected_reason: reason }) => ({ name, status: String(status).toLowerCase(), reason }));
}

const createTemplate = (template) => call(templatePath(), template);

/** Rules about what a shopper is ordering. No React and no database calls. */

/** One product as it is ordered. `product` comes with its product_variants. */
function toOrderItem({ product, variant = product.product_variants?.[0] ?? null, quantity = 1 }) {
  const hasSizes = product.product_variants?.length > 1;
  return {
    product,
    variant,
    quantity,
    // A lone size, usually called "Standard", is not worth naming.
    size: hasSizes ? variant.name : getPackSize(product),
    price: getPricing(product, variant).price,
    gstRate: getGstRate(product, variant),
  };
}

/** The products a customer can order in the chat, and finding them by the name they type. No database calls. */

function toEntry(product, variant) {
  const { size, price } = toOrderItem({ product, variant });
  return { productId: product.id, variantId: variant.id, name: product.name, size: size || null, price: price || null, stock: getStock(variant) };
}

/** One entry for each size that is in stock. `products` come from getPublishedProducts. */
const toCatalogue = (products) =>
  products
    .flatMap((product) => (product.product_variants ?? []).map((variant) => toEntry(product, variant)))
    .filter(({ name, stock }) => name && stock > 0)
    .sort((a, b) => a.name.localeCompare(b.name) || a.price - b.price);

const toLine = ({ productId, variantId, name, size, price }, quantity) => ({ productId, variantId, name, size, price, quantity });

/** Something the shop does not list. Staff see it as the customer wrote it. */
const toUnknownLine = (text, quantity = 1) => ({ productId: null, variantId: null, name: text.slice(0, 200), size: null, price: null, quantity });

const FILLER = new Set(['i', 'want', 'need', 'to', 'order', 'buy', 'please', 'pls', 'a', 'an', 'the', 'of', 'me', 'send', 'give', 'and', 'some', 'bottle', 'bottles', 'pack', 'packs', 'packet', 'chahiye', 'hai', 'ka', 'ki', 'ke', 'mujhe']);

const toTokens = (text) => String(text ?? '').toLowerCase().replace(/(\d)\s+(ml|g|gm|kg|l)\b/g, '$1$2').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

/** True when the words are the same but for one letter. */
function isOneOff(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  const rest = (x, y) => x.slice(i + 1) === y.slice(i + 1) || x.slice(i + 1) === y.slice(i) || x.slice(i) === y.slice(i + 1);
  return rest(a, b);
}

const isMatch = (typed, known) => typed === known || (typed.length >= 4 && known.startsWith(typed)) || (typed.length >= 5 && known.length >= 5 && isOneOff(typed, known));

/** The entries that fit the typed words best: all of them when several fit alike, and none when it is only a guess. */
function findProducts(text, catalogue) {
  const words = toTokens(text).filter((word) => !FILLER.has(word));
  if (!words.length) return [];
  const scored = catalogue.map((item) => {
    const known = toTokens(`${item.name} ${item.size ?? ''}`);
    return { item, score: words.filter((word) => known.some((other) => isMatch(word, other))).length / words.length };
  });
  const best = Math.max(0, ...scored.map(({ score }) => score));
  return best > 0.5 ? scored.filter(({ score }) => score === best).map(({ item }) => item) : [];
}

const QUANTITY = /^(\d{1,2})\s*(?:x|×|\*)?\s+(?=\p{L})(.+)$|^(.+?)\s*(?:x|×|\*)\s*(\d{1,2})$/iu;

/** "2 x neem soap" is { text: 'neem soap', quantity: 2 }. Without a number, quantity is null. */
function readQuantity(text) {
  const match = text.trim().match(QUANTITY);
  if (!match) return { text: text.trim(), quantity: null };
  const quantity = Number(match[1] ?? match[4]);
  // "50 ml neem oil" starts with a size, not with a quantity.
  const isSize = match[1] && /^(ml|g|gm|gram|grams|kg|l|litre|mg|tablets?|capsules?)\b/i.test(match[2]);
  return quantity > 0 && !isSize ? { text: match[2] ?? match[3], quantity } : { text: text.trim(), quantity: null };
}

/** What a typed message asks for: [{ text, quantity, found }], one for each product named in it. */
function readProducts(text, catalogue) {
  const read = (part) => {
    const { text: name, quantity } = readQuantity(part);
    return { text: name, quantity, found: findProducts(name, catalogue) };
  };
  const whole = read(text);
  if (whole.found.length === 1) return [whole];
  const parts = text.split(/\n|,|\+|&|\band\b|\baur\b/i).map((part) => part.trim()).filter((part) => /\p{L}/u.test(part)).map(read);
  return parts.length > 1 && parts.every(({ found }) => found.length === 1) ? parts : [whole];
}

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
function findNext(request, shop) {
  const isComplete = request.status !== 'collecting';
  const next = shop.questions.find((question) => {
    if (question.type === 'quantity' || (isComplete && (!question.isRequired || isProducts(question)))) return false;
    return !isSettled(question, request, shop);
  });
  if (next) return isProducts(next) ? { key: next.key, step: 'pick', page: 0 } : { key: next.key };
  return isComplete ? null : { step: 'recap' };
}

/** Asks for the photo of a prescription that the customer said would follow. */
const askForFile = (shop) => ({ key: (shop.questions.find(isFile) ?? ANY_FILE).key });

/** The first question. Files that came before it answer the photo question. */
function startQuestions(request, shop) {
  const { answers } = shop.fileCount > 0 ? takeFile({ ...request, asking: null }, shop).changes : request;
  return { answers, asking: findNext({ ...request, answers }, shop) };
}

const joinText = (...parts) => parts.filter(Boolean).join('\n\n');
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
function askNow(request, shop, note = '') {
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
function settleFile(request, questions) {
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
function takeAnswer(request, shop, { text, replyId, hasFile }) {
  if (replyId === 'cancel' || (!replyId && !hasFile && isCancel(text))) return { isCancelled: true };
  // The first question never went out, because something failed at that moment.
  if (!request.asking && request.status === 'collecting') return moveOn(request, shop, startQuestions(request, shop), hasFile ? FILE_THANKS : '');
  if (hasFile) return takeFile(request, shop);
  if (!request.asking) return { changes: {}, reply: null };
  if (replyId) return takeReply(request, shop, replyId) ?? repeat(request, shop, 'That button belongs to an earlier question.');
  return takeText(request, shop, text ?? '');
}

/**
 * A new uuid, made before saving so that sending the same thing twice cannot store it twice.
 * randomUUID is missing when the site is opened over plain http, such as from a phone on the office network.
 */
function makeId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const hex = [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`;
}

/**
 * The id of the first, second, third… row that belongs to something, made from that thing's own id. Two people who save
 * the same row at the same moment get the same id, so the database refuses the second one.
 */
const makeNumberedId = (id, number) => `${String(id).slice(0, 24)}${String(number).padStart(12, '0')}`;

/**
 * The database with the server's own key, which no access rule limits.
 * The build puts this in place of src/lib/supabase.js, so that src/services work here too. See vite.server.config.js.
 */
const supabase = createClient(config.supabaseUrl, config.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

/** Everything the owner sets under Settings, WhatsApp. One row of whatsapp_settings. No React and no database calls. */

/** Whom the shop answers by itself. Orders from the website and orders in progress are always answered. */
const ANSWER_CHOICES = [
  { value: 'words', label: 'Only people who write a start word', text: 'Choose this when you also use this number in the WhatsApp Business app.' },
  { value: 'everyone', label: 'Everyone who writes', text: 'They can choose between ordering and talking to your team.' },
];

const DEFAULTS = {
  answers: 'words',
  startWords: ['order', 'i want to order', 'new order', 'buy', 'ऑर्डर'],
  greeting: 'Namaste! Welcome to Vedmeet. I will take your order here, step by step. Write HELP at any time to talk to our team.',
};

/** The saved settings, with a sensible value for everything that is missing. */
function toWhatsAppSettings(saved) {
  const words = Array.isArray(saved?.startWords) ? saved.startWords.map((word) => String(word).trim()).filter(Boolean) : [];
  return {
    isOn: saved?.isOn === true,
    answers: ANSWER_CHOICES.some(({ value }) => value === saved?.answers) ? saved.answers : DEFAULTS.answers,
    startWords: words.length ? words : DEFAULTS.startWords,
    showOtherChats: saved?.showOtherChats === true,
    greeting: String(saved?.greeting ?? '').trim() || DEFAULTS.greeting,
    questions: toQuestions(saved?.questions),
    messages: Object.fromEntries(
      MESSAGES.map(({ key, text, canBeAutomatic, isAutomatic }) => {
        const own = saved?.messages?.[key];
        return [key, { text: own?.text?.trim() || text, isAutomatic: Boolean(canBeAutomatic) && (own?.isAutomatic ?? isAutomatic) }];
      }),
    ),
  };
}

/** Reads and writes of the whatsapp_ tables. The columns are explained in supabase/whatsapp/1-tables.sql. */

const DUPLICATE_KEY$1 = '23505';
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
/** A message still marked as being handled after this time was lost on the way, so it is taken up again. */
const CLAIM_MS = 2 * MINUTE;
/** Later messages of a customer belong to an order that is at most this old. */
const RECENT_MS = 30 * DAY;

const now = () => new Date().toISOString();
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const first = (rows) => rows[0] ?? null;

async function getSettings() {
  const row = unwrap(await supabase.from('whatsapp_settings').select('value').maybeSingle());
  return toWhatsAppSettings(row?.value);
}

// ---- Contacts

async function readContact(column, value) {
  return value ? unwrap(await supabase.from('whatsapp_contacts').select('*').eq(column, value).maybeSingle()) : null;
}

const findContact = async ({ phone, userId }) => (await readContact('phone', phone)) ?? readContact('user_id', userId);

const getContact = (id) => readContact('id', id);

async function changeContact(contact, changes) {
  return first(unwrap(await supabase.from('whatsapp_contacts').update(changes).eq('id', contact.id).select())) ?? contact;
}

/** The row of this person, made when there is none. */
async function saveContact({ phone, userId, name }, changes = {}) {
  const found = await findContact({ phone, userId });
  if (!found) {
    const { data, error } = await supabase.from('whatsapp_contacts').insert({ phone, user_id: userId, name, ...changes }).select().single();
    if (!error) return data;
    // Two messages of a new customer at the same moment.
    if (error.code !== DUPLICATE_KEY$1) throw error;
    return changeContact(await findContact({ phone, userId }), changes);
  }
  const news = {
    ...(name && name !== found.name && { name }),
    // The other row may have it already, when a person was first seen without and later with a number.
    ...(userId && !found.user_id && !(await readContact('user_id', userId)) && { user_id: userId }),
    ...(phone && !found.phone && { phone }),
    ...changes,
  };
  return Object.keys(news).length ? changeContact(found, news) : found;
}

// ---- Messages

/** 'mine' to handle it now, 'done' when it was handled before, 'busy' while another call is handling it. */
async function claimMessage(row) {
  const { error } = await supabase.from('whatsapp_messages').insert({ ...row, claimed_at: now() });
  if (!error) return 'mine';
  if (error.code !== DUPLICATE_KEY$1) throw error;
  const saved = unwrap(await supabase.from('whatsapp_messages').select('handled_at').eq('id', row.id).single());
  if (saved.handled_at) return 'done';
  const taken = await supabase
    .from('whatsapp_messages')
    .update({ claimed_at: now() })
    .eq('id', row.id)
    .is('handled_at', null)
    .or(`claimed_at.is.null,claimed_at.lt.${ago(CLAIM_MS)}`)
    .select('id');
  return unwrap(taken).length ? 'mine' : 'busy';
}

const changeMessage = async (id, changes) => { unwrap(await supabase.from('whatsapp_messages').update(changes).eq('id', id)); };
const finishMessage = (id, changes = {}) => changeMessage(id, { ...changes, handled_at: now() });
const releaseMessage = (id) => changeMessage(id, { claimed_at: null });

/** A message from the shop or from staff. The same one twice is fine. */
async function addMessage(row) {
  unwrap(await supabase.from('whatsapp_messages').upsert(row, { onConflict: 'id', ignoreDuplicates: true }));
}

/** A late "sent" never hides that a message failed. */
const STATUS_ORDER = ['sent', 'failed', 'delivered', 'read'];

/** Statuses can arrive in any order, and never go back. False when the message is not known (yet). */
async function saveStatus(id, status, error) {
  const found = unwrap(await supabase.from('whatsapp_messages').select('status').eq('id', id).maybeSingle());
  if (!found) return false;
  if (STATUS_ORDER.indexOf(status) > STATUS_ORDER.indexOf(found.status)) await changeMessage(id, { status, ...(error && { error }) });
  return true;
}

/** True when the customer got the first question of the shop, with its buttons, in the last day. */
async function hasMenu(contactId) {
  const query = supabase.from('whatsapp_messages').select('id').eq('contact_id', contactId).eq('kind', 'menu').neq('status', 'failed').gt('created_at', ago(DAY)).limit(1);
  return unwrap(await query).length > 0;
}

/** Photos that came before the order they belong to. */
async function getLooseFiles(contactId, minutes = 15) {
  const query = supabase.from('whatsapp_messages').select('*').eq('contact_id', contactId).eq('kind', 'file').is('request_id', null);
  return unwrap(await query.gt('created_at', ago(minutes * MINUTE)).order('created_at'));
}

/** The last thing the shop sent this person. */
async function getLastSent(contactId) {
  const query = supabase.from('whatsapp_messages').select('*').eq('contact_id', contactId).neq('sender', 'customer').neq('status', 'failed');
  return first(unwrap(await query.order('created_at', { ascending: false }).limit(1)));
}

/** The order this person was last written about, for customers whose order did not start on WhatsApp. */
async function getRecentOrderId(contactId) {
  const query = supabase.from('whatsapp_messages').select('order_id').eq('contact_id', contactId).not('order_id', 'is', null);
  return first(unwrap(await query.gt('created_at', ago(RECENT_MS)).order('created_at', { ascending: false }).limit(1)))?.order_id ?? null;
}

/** True when this order already got this message. */
async function hasMessage(orderId, kind) {
  const query = supabase.from('whatsapp_messages').select('id').eq('order_id', orderId).eq('kind', kind).neq('status', 'failed').limit(1);
  return unwrap(await query).length > 0;
}

/** The request that a message of ours was about, or null. */
async function getRequestIdOf(messageId) {
  return messageId ? (unwrap(await supabase.from('whatsapp_messages').select('request_id').eq('id', messageId).maybeSingle())?.request_id ?? null) : null;
}

async function getSummary(id) {
  return id ? unwrap(await supabase.from('whatsapp_messages').select('*').eq('id', id).eq('kind', 'summary').maybeSingle()) : null;
}

/** The summary that this message of the customer answered, when the answer was cut short and arrives once more. */
async function getAnsweredSummary(contactId, eventId) {
  const query = supabase.from('whatsapp_messages').select('*').eq('contact_id', contactId).eq('kind', 'summary').eq('answer_id', eventId);
  return first(unwrap(await query.limit(1)));
}

/** The last summary of an order that was not refused by WhatsApp. */
async function getLastSummary(orderId) {
  const query = supabase.from('whatsapp_messages').select('*').eq('order_id', orderId).eq('kind', 'summary');
  return unwrap(await query.order('created_at', { ascending: false }).limit(5)).find(({ status }) => status !== 'failed') ?? null;
}

// ---- Requests

const requests = () => supabase.from('whatsapp_requests');

const getRequest = async (id) => unwrap(await requests().select('*').eq('id', id).maybeSingle());
const getRequestOfOrder = async (orderId) => unwrap(await requests().select('*').eq('order_id', orderId).maybeSingle());

/** The latest requests of a customer, newest first. */
async function getRequests(contactId) {
  return unwrap(await requests().select('*').eq('contact_id', contactId).gt('created_at', ago(RECENT_MS)).order('created_at', { ascending: false }).limit(20));
}

/** The chat this customer has not finished, however old it is. There is one at most. */
const getOpenChat = async (contactId) => unwrap(await requests().select('*').eq('contact_id', contactId).eq('status', 'collecting').maybeSingle());

/** Null when this customer has another chat in progress. */
async function addRequest(row) {
  const { data, error } = await requests().insert(row).select().single();
  if (error?.code === DUPLICATE_KEY$1) return null;
  return unwrap({ data, error });
}

/** Changes a request unless somebody else changed it meanwhile: then null. */
async function changeRequest(request, changes) {
  return first(unwrap(await requests().update(changes).eq('id', request.id).eq('version', request.version).select()));
}

// ---- Files

const getFiles = async (requestId) => unwrap(await supabase.from('whatsapp_files').select('*').eq('request_id', requestId).order('created_at'));

async function addFile(row) {
  unwrap(await supabase.from('whatsapp_files').upsert(row, { onConflict: 'message_id', ignoreDuplicates: true }));
}

// ---- Staff

/** True when staff already have a line about this request under their bell that begins with these words. */
async function wasStaffTold(referenceId, start) {
  const { data, error } = await supabase.from('notifications').select('content').eq('type', 'whatsapp').eq('reference_id', referenceId);
  if (error) console.error('The notifications could not be read:', error);
  return Boolean(data?.some(({ content }) => content?.startsWith(start)));
}

/** Writes a line under the bell of every admin and agent. Logged rather than thrown: the order matters more. */
async function tellStaff(content, link, referenceId) {
  try {
    const staff = await readAll(() => supabase.from('profiles').select('id').in('role', ['admin', 'agent']).order('id'));
    const rows = staff.map(({ id }) => ({ user_id: id, type: 'whatsapp', content, link, reference_id: referenceId }));
    if (rows.length) unwrap(await supabase.from('notifications').insert(rows));
  } catch (error) {
    console.error('Staff could not be told:', error);
  }
}

/** Prescriptions: from WhatsApp into the private folder, and links to them for staff. */
const BUCKET = 'whatsapp-files';
const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 10;
const LINK_SECONDS = 3600;

const isKept = ({ mimeType }) => mimeType in EXTENSIONS;

/** The first bytes tell what a file really is, whatever it is called. */
function getRealType(bytes) {
  const start = [...bytes.slice(0, 4)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  if (start.startsWith('ffd8ff')) return 'image/jpeg';
  if (start === '89504e47') return 'image/png';
  return start === '25504446' ? 'application/pdf' : null;
}

/** Keeps the file of a message with a request. Returns null when that worked, or the words for the customer. */
async function keepFile(requestId, { id: messageId, media }) {
  const files = await getFiles(requestId);
  if (files.some(({ message_id: known }) => known === messageId)) return null;
  if (files.length >= MAX_FILES) return `We already have ${MAX_FILES} files for this order, which is the most we can keep.`;
  if (!isKept(media)) return 'We can only keep photos (JPG or PNG) and PDF files.';
  try {
    const { url, file_size: size } = await getMedia(media.id);
    if (Number(size) > MAX_BYTES) return 'This file is too big. Please send one of up to 10 MB.';
    const bytes = new Uint8Array(await downloadMedia(url));
    if (bytes.length > MAX_BYTES) return 'This file is too big. Please send one of up to 10 MB.';
    const type = getRealType(bytes);
    if (!type) return 'We could not open this file. Please send a photo (JPG or PNG) or a PDF.';
    const path = `${requestId}/${makeId()}.${EXTENSIONS[type]}`;
    unwrap(await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: type }));
    await addFile({ request_id: requestId, message_id: messageId, path, mime_type: type, name: media.name?.slice(0, 200) ?? null, size: bytes.length });
    return null;
  } catch (error) {
    console.error('A file could not be kept:', error);
    return 'We could not open your file. Please send it once more.';
  }
}

/** The files of a request with links that work for an hour: one to look at, one to download. */
async function getFileLinks(requestId) {
  const files = await getFiles(requestId);
  const folder = supabase.storage.from(BUCKET);
  return Promise.all(
    files.map(async ({ id, path, mime_type: type, name, created_at: at }, index) => {
      const title = name || `Prescription ${index + 1}.${EXTENSIONS[type]}`;
      const [view, download] = await Promise.all([folder.createSignedUrl(path, LINK_SECONDS), folder.createSignedUrl(path, LINK_SECONDS, { download: title })]);
      return { id, name: title, type, at, url: unwrap(view).signedUrl, downloadUrl: unwrap(download).signedUrl };
    }),
  );
}

/** GST rules for bills and accounts. No React and no database calls. */

/** State codes as they stand at the start of a GST number. */
const STATES = {
  '01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand', '06': 'Haryana',
  '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', 10: 'Bihar', 11: 'Sikkim', 12: 'Arunachal Pradesh', 13: 'Nagaland',
  14: 'Manipur', 15: 'Mizoram', 16: 'Tripura', 17: 'Meghalaya', 18: 'Assam', 19: 'West Bengal', 20: 'Jharkhand', 21: 'Odisha',
  22: 'Chhattisgarh', 23: 'Madhya Pradesh', 24: 'Gujarat', 26: 'Dadra and Nagar Haveli and Daman and Diu', 27: 'Maharashtra',
  29: 'Karnataka', 30: 'Goa', 31: 'Lakshadweep', 32: 'Kerala', 33: 'Tamil Nadu', 34: 'Puducherry', 35: 'Andaman and Nicobar Islands',
  36: 'Telangana', 37: 'Andhra Pradesh', 38: 'Ladakh',
};

Object.values(STATES).sort();

/**
 * Products that customers sent back. Each return has its own return invoice (a credit note), kept as an entry
 * in the accounts, see services/returns.js. The order and its invoice stay as they were.
 * No React and no database calls.
 */

const sumOf$1 = (rows, getValue) => toPaise(rows.reduce((sum, row) => sum + (Number(getValue(row)) || 0), 0));

/** What the return invoices of an order come to. */
const getReturnedValue = ({ returns = [] }) => sumOf$1(returns, ({ value }) => value);

/** What was paid for an order. No React and no database calls. Payments are rows from services/payments.js. */

const sumOf = (rows, column) => rows.reduce((sum, row) => sum + (Number(row[column]) || 0), 0);

/**
 * `order.returns`, when there are any, lower what the customer has to pay: `due`.
 * `unlisted` is money the order counts as paid without an entry for it: the older website only marks orders as Paid.
 * `toRefund` is what still has to be given back for cancelled orders and returned products.
 */
function getPaymentState(order, payments = []) {
  const total = Number(order.total_amount) || 0;
  const returned = getReturnedValue(order);
  const isOver = isUndone(order);
  const due = isOver && !returned ? 0 : Math.max(0, toPaise(total - returned));
  const listed = toPaise(sumOf(payments, 'debit_amount'));
  const givenBack = toPaise(sumOf(payments, 'credit_amount'));
  // Saving a return writes down the money received before it, see services/returnInvoices.js. So here only `due` can be unlisted.
  const expected = returned > 0 ? due - (listed - givenBack) : total - listed;
  const unlisted = isPaid(order) ? Math.max(0, toPaise(expected)) : 0;
  const received = toPaise(listed + unlisted - givenBack);
  return {
    total,
    returned,
    due,
    unlisted,
    received,
    balance: isOver ? 0 : Math.max(0, toPaise(due - received)),
    toRefund: isOver || returned > 0 ? Math.max(0, toPaise(received - due)) : 0,
  };
}

/**
 * The build puts this in place of src/services/auth.js. What the server changes was not done by a staff member:
 * stock movements and the history of an order keep an empty name for it.
 */
const NOBODY = { id: null };

const requireUser = async () => NOBODY;

/** An order's lines with the stock, size and tax details that staff need. */
async function getOrderLines(orderId) {
  const result = await supabase$1
    .from('order_items')
    .select(
      `*,
      product:products(name, image, images, weight, dimensions, volume, gst_rate),
      variant:product_variants(id, name, sku, stock_quantity, weight, dimensions, volume, gst_rate)`,
    )
    .eq('order_id', orderId);
  return unwrap(result);
}

/** A record for later. The order itself does not depend on it. */
async function addStatusHistory(orderId, oldStatus, newStatus, userId) {
  const { error } = await supabase$1
    .from('order_status_history')
    .insert({ order_id: orderId, old_status: oldStatus, new_status: newStatus, changed_by: userId });
  if (error) console.error('Could not save the status history:', error);
}

/**
 * Moves an order on from the status it was read with. False when it has another one by now: a customer can confirm or
 * cancel on WhatsApp while the order is open on a screen, and the later change must not hide the earlier one.
 */
async function moveOrder(order, status, changes = {}) {
  const user = await requireUser();
  const rows = unwrap(await supabase$1.from('orders').update({ status, ...changes }).eq('id', order.id).eq('status', order.status).select('id'));
  if (!rows.length) return false;
  await addStatusHistory(order.id, order.status, status, user.id);
  return true;
}

/**
 * Money received for orders is kept in accounting_ledger, one row for each payment:
 *   debit_amount   received        reference_id    the order
 *   credit_amount  given back      reference_type  order_payment
 *   account_name   how it was paid
 * orders.payment_status stays in step: Paid once nothing is left to pay. The older website reads only that.
 */
const KIND = 'order_payment';
const COLUMNS = 'id, transaction_date, account_name, debit_amount, credit_amount, reference_id, description';

const select = () => supabase$1.from('accounting_ledger').select(COLUMNS).eq('reference_type', KIND);

/** Oldest first. */
async function getOrderPayments(orderId) {
  return unwrap(await select().eq('reference_id', orderId).order('transaction_date'));
}

/**
 * site_settings is a key/value table with two formats:
 *   plain text - getSiteSettings / updateSiteSettings (contact details, maintenance_mode...)
 *   JSON       - getSetting / saveSetting (shipping rates, packaging boxes...)
 */
const toSettings = (rows) => Object.fromEntries(rows.map(({ key, value }) => [key, value]));
const readSettings = () => supabase$1.from('site_settings').select('*');

async function getSiteSettings() {
  return toSettings(unwrapOr([], 'settings', await readSettings()));
}

/**
 * Stock lives in several tables:
 *   product_variants.stock_quantity  the count the shop shows
 *   warehouse_stock                  the count in each storeroom
 *   inventory_transactions           every movement
 *   product_batches                  what was bought, its cost and expiry
 *   inventory_ledger                 the costed history behind the purchase reports
 *   accounting_ledger                purchase values for accounting
 *
 * A database trigger applies each inserted movement to warehouse_stock, then sets the shop's
 * count to the total of the storerooms. So a movement is the ONLY thing to write:
 *   - never write stock_quantity directly
 *   - never write warehouse_batch_stock: a second trigger counts that table too, and stock
 *     received by writing both was added twice
 *
 * The older website lowers stock_quantity without a movement. The next movement would undo that,
 * so every change below first writes an adjustment that brings the storeroom in line with the shop.
 */

const DUPLICATE_KEY = '23505';
const SALE = 'sale';
const RETURN = 'return';
const DAMAGED = 'damaged';
const ALIGN_NOTE = 'Matched to the count shown in the shop';

/**
 * The present counts of these sizes: `shown` in the shop, and `held` per storeroom.
 * `main` is the storeroom used when none is chosen.
 */
async function getLevels(variantIds) {
  const [variants, held, warehouses] = (
    await Promise.all([
      supabase$1.from('product_variants').select('id, stock_quantity').in('id', variantIds),
      supabase$1.from('warehouse_stock').select('variant_id, warehouse_id, quantity'),
      supabase$1.from('warehouses').select('id').eq('is_active', true).order('created_at'),
    ])
  ).map(unwrap);

  const main = warehouses[0]?.id ?? held[0]?.warehouse_id;
  if (!main) throw new Error('No storeroom was found to keep stock in.');

  return {
    /** Without access to warehouse_stock the database returns no rows at all, not an error. */
    isReadable: held.length > 0,
    levels: new Map(
      variants.map((variant) => [
        variant.id,
        {
          variantId: variant.id,
          main,
          shown: variant.stock_quantity ?? 0,
          held: new Map(held.filter((row) => row.variant_id === variant.id).map((row) => [row.warehouse_id, row.quantity])),
        },
      ]),
    ),
  };
}

const getHeldTotal = ({ held }) => [...held.values()].reduce((sum, quantity) => sum + quantity, 0);

/**
 * The rows for one change. Units added go to one storeroom; units removed are taken from
 * wherever there are some. Updates `level`, so several changes can follow each other.
 */
function buildChange(level, units, details, warehouseId = level.main) {
  const parts = [];
  let left = units;
  if (units < 0) {
    const places = [warehouseId, ...[...level.held.keys()].filter((id) => id !== warehouseId)];
    for (const place of places) {
      const taken = Math.min(Math.max(0, level.held.get(place) ?? 0), -left);
      if (taken > 0) parts.push([place, -taken]);
      left += taken;
    }
  }
  if (left !== 0) parts.push([warehouseId, left]);

  return parts.map(([place, change]) => {
    level.held.set(place, (level.held.get(place) ?? 0) + change);
    return {
      variant_id: level.variantId,
      warehouse_id: place,
      quantity_change: change,
      transaction_type: details.type,
      reason: details.reason,
      reference_id: details.referenceId ?? null,
      performed_by: details.userId,
    };
  });
}

/** Rows that make the storerooms add up to what the shop shows. Usually none. */
const buildAlignment = (level, userId) =>
  buildChange(level, level.shown - getHeldTotal(level), { type: 'adjustment', reason: ALIGN_NOTE, userId });

// Orders
/**
 * What an order did to the stock, as Maps of variant id to units: `taken` and not put back, and `damaged` when it came
 * back. `count` is the number of movements behind it.
 */
async function readOrderMovements(orderId) {
  const rows = unwrap(
    await supabase$1
      .from('inventory_transactions')
      .select('variant_id, quantity_change, transaction_type')
      .eq('reference_id', String(orderId))
      .in('transaction_type', [SALE, RETURN, DAMAGED]),
  );
  const taken = new Map();
  const damaged = new Map();
  for (const { variant_id: id, quantity_change: change, transaction_type: type } of rows) {
    const units = type === DAMAGED ? damaged : taken;
    units.set(id, (units.get(id) ?? 0) - change);
  }
  return { taken, damaged, count: rows.length };
}

/**
 * Saves the next movements of an order. When somebody else changed its stock since `before` was read, such as two
 * people saving the same sale, the database refuses these rows and `again` works out what is still left to do.
 */
async function saveOrderMovements(orderId, before, rows, again) {
  if (!rows.length) return;
  const { error } = await supabase$1
    .from('inventory_transactions')
    .insert(rows.map((row, index) => ({ ...row, id: index ? makeId() : makeNumberedId(orderId, before.count) })));
  if (!error) return;
  if (error.code !== DUPLICATE_KEY || (await readOrderMovements(orderId)).count === before.count) throw error;
  await again();
}

/**
 * Puts back what an order took and the customer does not keep. Safe to repeat. An order that never took any
 * stock here changes nothing. `kept` and `damaged` are Maps of variant id to units: everything the customer
 * keeps, and everything that came back broken so far. Damaged goods count as returned but do not go on sale again.
 */
async function returnOrderStock(orderId, { reason, kept = new Map(), damaged = new Map() }) {
  const [user, before] = await Promise.all([requireUser(), readOrderMovements(orderId)]);
  const back = [...before.taken].map(([id, units]) => [id, units - (kept.get(id) ?? 0)]).filter(([, units]) => units > 0);
  if (!back.length) return;

  const { isReadable, levels } = await getLevels(back.map(([id]) => id));
  if (!isReadable) throw new Error('The stock records could not be read with this account.');

  const details = { referenceId: String(orderId), userId: user.id };
  const rows = back.flatMap(([id, units]) => {
    const level = levels.get(id);
    if (!level) return [];
    const broken = Math.min(units, Math.max(0, (damaged.get(id) ?? 0) - (before.damaged.get(id) ?? 0)));
    return [
      ...buildAlignment(level, user.id),
      ...buildChange(level, units, { ...details, type: RETURN, reason }),
      ...(broken > 0 ? buildChange(level, -broken, { ...details, type: DAMAGED, reason: `${reason} damaged` }) : []),
    ];
  });
  await saveOrderMovements(orderId, before, rows, () => returnOrderStock(orderId, { reason, kept, damaged }));
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** The most WhatsApp takes with buttons or a list, and without. */
const WITH_BUTTONS = 1024;
const TEXT_ONLY = 4096;

/** WhatsApp lets a business write freely for 24 hours after the customer's last message. */
const isOpenChat = ({ last_message_at: at }) => Boolean(at) && Date.now() - new Date(at).getTime() < DAY_MS - 60 * 1000;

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
async function send(contact, reply, details = {}) {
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
async function getTemplates({ messages }) {
  const saved = await listTemplates();
  return MESSAGES.map(({ key, label }) => {
    const { name } = toTemplate(key, messages[key].text);
    const found = saved.find((template) => template.name === name);
    return { key, label, name, status: found?.status ?? 'missing', reason: found?.reason && found.reason !== 'NONE' ? found.reason : null };
  });
}

/** Sends the texts that Meta has not seen yet for approval. */
async function submitTemplates(settings) {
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
async function fillTemplate(key, settings, values, payloads = []) {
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

/** Messages about a recorded order, and what a customer answers to its summary. */

/** A problem that staff read as it is. */
class StaffError extends Error {}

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
async function sendSummary({ orderId, settings, staffId }) {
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
async function sendAbout({ orderId, key, amount, isAutomatic, settings, staffId }) {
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
async function readSummaryAnswer(contact, { id, replyId, contextId, text }, { isConfirm, isCancel }) {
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
async function takeSummaryAnswer({ contact, event, answer, settings }) {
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

/**
 * Reads the messages that the website types for the customer. They are written in src/config/contact.js: a change of
 * the words there needs the same change here. Customers can edit the text, so nothing in it is taken for certain,
 * and prices are never read from it. No database calls.
 */
const ORDER = /^\s*hi vedmeet,\s*here are my order details/i;
const PRESCRIPTION = /^\s*hi vedmeet,\s*i want to order the medicines in my prescription/i;
const QUESTION = /^\s*hi vedmeet,\s*(is .+ available\?|i have a question)/i;

const MAX_LINES = 30;
const clean = (text) => (text ?? '').replace(/\*/g, '').trim();

/** The text after "Name:" and the like, or ''. */
function readField(rows, label) {
  const row = rows.find((text) => text.toLowerCase().startsWith(`${label.toLowerCase()}:`));
  return row ? row.slice(label.length + 1).trim() : '';
}

/** What the shopper typed about the medicines. It can have several lines. */
function readNote(rows) {
  const start = rows.findIndex((row) => /^medicines:/i.test(row));
  if (start < 0) return '';
  const [first, ...others] = rows.slice(start);
  return [first.replace(/^medicines:/i, '').trim(), ...others].filter(Boolean).join('\n');
}

function readItems(rows) {
  const items = [];
  for (const row of rows) {
    const product = row.match(/^product(?:\s+\d+)?:\s*(.*)$/i);
    if (product) {
      items.push({ name: product[1].trim(), quantity: 1, productId: null });
      continue;
    }
    const item = items.at(-1);
    if (!item) continue;
    const quantity = row.match(/^quantity:\s*(\d{1,3})\b/i);
    if (quantity) item.quantity = Math.max(1, Number(quantity[1]));
    const link = row.match(/^link:\s*\S*\/product\/(\d+)/i);
    if (link) item.productId = Number(link[1]);
  }
  return items.filter(({ name }) => name).slice(0, MAX_LINES);
}

/**
 * { kind: 'order', items, details, hasPrescription, note } or { kind: 'question' }, or null for any other text.
 * An order form that was sent back empty is null too.
 */
function readWebsiteMessage(text) {
  if (QUESTION.test(text)) return { kind: 'question' };
  const isPrescription = PRESCRIPTION.test(text);
  if (!isPrescription && !ORDER.test(text)) return null;

  const rows = text.split('\n').map(clean);
  const items = isPrescription ? [] : readItems(rows);
  // The part under "Deliver to", so that a line in the note about the medicines is not taken for the address.
  const heading = rows.findLastIndex((row) => /^deliver to$/i.test(row));
  const place = heading < 0 ? rows : rows.slice(heading + 1);
  const before = heading < 0 ? rows.slice(0, Math.max(0, rows.findIndex((row) => /^name:/i.test(row)))) : rows.slice(0, heading);
  const landmark = readField(place, 'Landmark');
  const details = {
    name: readField(place, 'Name'),
    phone: readField(place, 'Phone'),
    address: [readField(place, 'Address'), landmark && `Landmark: ${landmark}`].filter(Boolean).join(', '),
    city: readField(place, 'City'),
    pin: readField(place, 'PIN code').replace(/\D/g, ''),
  };
  const note = isPrescription ? readNote(before) : '';
  if (!isPrescription && !items.length) return null;
  return { kind: 'order', items, details, hasPrescription: isPrescription || rows.some((row) => /^prescription$/i.test(row)), note };
}

/** Lines for a request, with today's names and prices. `toLine` and `toUnknownLine` come from catalogue.js. */
function toWebsiteLines(items, products, { toItem, toLine, toUnknownLine }) {
  return items.map(({ name, quantity, productId }) => {
    const product = products.find(({ id }) => id === productId);
    const sizes = (product?.product_variants ?? []).map((variant) => toItem(product, variant));
    // "Neem Soap (100 g)": the size stands at the end.
    const found = sizes.length === 1 ? sizes[0] : sizes.find(({ size }) => size && name.toLowerCase().endsWith(`(${size.toLowerCase()})`));
    return found ? toLine(found, quantity) : toUnknownLine(name, quantity);
  });
}

/** Decides what happens with each message that arrives. */

const HOUR = 60 * 60 * 1000;
/** Staff are writing by hand: the automatic questions wait. */
const PAUSE_MS = 12 * HOUR;
/** A chat that nobody finished for this long starts again from the beginning. */
const FORGOTTEN_MS = 72 * HOUR;
const MAX_OPEN = 5;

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

const withEvent = (request, event) => [...request.handled_ids.filter((id) => id !== event.id), event.id].slice(-20);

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

async function handleEvent(event, settings) {
  if (event.type === 'status') return takeStatus(event);
  if (!settings.isOn || !(event.phone || event.userId)) return null;
  return event.type === 'echo' ? takeEcho(event) : takeMessage(event, settings);
}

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
async function answerStaff(token, details) {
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

/**
 * The WhatsApp server: one Supabase Edge Function with two kinds of visitors.
 *   WhatsApp   brings messages. Its signature shows that they are real.
 *   the admin  asks for a message to be sent. The login of the staff member goes with it.
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-region, x-retry-count, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const toJson = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const toText = (body, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/plain' } });

/** Compares without telling, by the time it takes, how much was right. */
function isEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

async function isSigned(signature, bytes) {
  if (!config.appSecret || !signature) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(config.appSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const code = new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes));
  return isEqual(signature.toLowerCase(), `sha256=${[...code].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`);
}

/** Meta asks once, when the address is entered, whether it is really ours. */
function answerCheck(params) {
  const isRight = params.get('hub.mode') === 'subscribe' && isEqual(params.get('hub.verify_token'), config.verifyToken);
  return isRight ? toText(params.get('hub.challenge') ?? '') : toText('Not allowed', 403);
}

async function takeEvents(payload) {
  const events = readEvents(payload, config.isMeta ? config.phoneId : null);
  if (!events.length) return true;
  const settings = await getSettings();
  let isDone = true;
  // One after the other: the order of a customer's messages matters.
  for (const event of events) {
    try {
      await handleEvent(event, settings);
    } catch (error) {
      isDone = false;
      console.error(`Could not handle ${event.type} ${event.id}:`, error);
    }
  }
  return isDone;
}

async function answerWhatsApp(request, params, bytes) {
  // A provider may not pass on Meta's signature. It then proves itself with ?key= in the address.
  const hasKey = !config.isMeta && isEqual(params.get('key'), config.verifyToken);
  if (!hasKey && !(await isSigned(request.headers.get('x-hub-signature-256'), bytes))) return toText('Not allowed', 401);
  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return toText('Not readable', 400);
  }
  const work = takeEvents(payload).catch((error) => {
    console.error('Messages could not be handled:', error);
    return false;
  });
  // Keeps the work going when WhatsApp hangs up early.
  globalThis.EdgeRuntime?.waitUntil(work);
  // Anything but 200 makes WhatsApp send the same messages again later. Those that were handled are skipped then.
  return (await work) ? toText('OK') : toText('Try again', 500);
}

async function answerAdmin(request, bytes) {
  let details;
  try {
    details = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return toJson({ error: 'The request could not be read.' }, 400);
  }
  const { status, body } = await answerStaff(request.headers.get('authorization')?.replace(/^Bearer\s+/i, ''), details);
  return toJson(body, status);
}

async function answer(request) {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const params = new URL(request.url).searchParams;
  if (request.method === 'GET') return answerCheck(params);
  if (request.method !== 'POST') return toText('Not allowed', 405);
  try {
    const bytes = new Uint8Array(await request.arrayBuffer());
    const isFromWhatsApp = request.headers.has('x-hub-signature-256') || params.has('key');
    return await (isFromWhatsApp ? answerWhatsApp(request, params, bytes) : answerAdmin(request, bytes));
  } catch (error) {
    console.error('Request failed:', error);
    return toJson({ error: 'The WhatsApp server had a problem. Please try again.' }, 500);
  }
}

Deno.serve(answer);

export { answer };
