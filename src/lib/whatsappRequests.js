import { DELIVERY_CHARGE } from './orders';
import { readAnswers } from './whatsappQuestions';

/**
 * Orders that came in on WhatsApp and wait for staff: rows of whatsapp_requests, each with its `contact` and `files`.
 * One becomes an order when staff record the sale. No React and no database calls.
 */

/** The customer has not finished answering the questions. */
export const isUnfinished = ({ status }) => status === 'collecting';
/** Ready for staff to check. */
export const isWaiting = ({ status }) => status === 'new';
export const isClosed = ({ status }) => status === 'closed';
export const isQuestion = ({ kind }) => kind === 'question';

/** "Triphala Juice (500 ml)" */
export const getRequestLineName = ({ name, size }) => `${name}${size ? ` (${size})` : ''}`;

export const describeRequestLines = (lines) => lines.map((line) => `${line.quantity} × ${getRequestLineName(line)}`).join(', ');

/** Who asks, by what they answered or else by their WhatsApp profile. */
export function getRequestCustomer({ answers, contact }) {
  const details = readAnswers(answers);
  return { ...details, name: details.name || contact?.name || '', phone: details.phone || contact?.phone || '' };
}

/** Products with a size we sell, each once. */
function toSaleLines(lines) {
  const byVariant = new Map();
  for (const { variantId, quantity, price } of lines.filter((line) => line.variantId)) {
    const known = byVariant.get(variantId);
    byVariant.set(variantId, { variantId, quantity: quantity + (known?.quantity ?? 0), price: price > 0 ? String(price) : null });
  }
  return [...byVariant.values()];
}

/** What New sale starts with. The request's id becomes the order's id, so the same request is never recorded twice. */
export function toSaleStart(request) {
  const { name, phone, address, city, pin, extras } = getRequestCustomer(request);
  return {
    id: request.id,
    paymentId: request.payment_id,
    requestId: request.id,
    source: request.source,
    asksCustomer: true,
    lines: toSaleLines(request.lines),
    name,
    phone,
    address,
    city,
    zip: pin,
    delivery: String(DELIVERY_CHARGE),
    notes: extras.map(({ label, value }) => `${label}: ${value}`).join('\n'),
  };
}
