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
export function readWebsiteMessage(text) {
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
export function toWebsiteLines(items, products, { toItem, toLine, toUnknownLine }) {
  return items.map(({ name, quantity, productId }) => {
    const product = products.find(({ id }) => id === productId);
    const sizes = (product?.product_variants ?? []).map((variant) => toItem(product, variant));
    // "Neem Soap (100 g)": the size stands at the end.
    const found = sizes.length === 1 ? sizes[0] : sizes.find(({ size }) => size && name.toLowerCase().endsWith(`(${size.toLowerCase()})`));
    return found ? toLine(found, quantity) : toUnknownLine(name, quantity);
  });
}
