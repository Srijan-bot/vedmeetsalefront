/** Rules about orders shared by the admin and the customer's order page. No React and no database calls. */

/** The database accepts these eight statuses only. Staff and customers see the plain words. */
const STATUS_LABELS = {
  Pending: 'New',
  Confirmed: 'Confirmed',
  Processing: 'Being packed',
  Shipped: 'Sent',
  'Out for Delivery': 'Out for delivery',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
  Returned: 'Returned',
};

export const getStatusLabel = (status) => STATUS_LABELS[status] ?? status;

const isOneOf = (...statuses) => ({ status }) => statuses.includes(status);

export const isNew = isOneOf('Pending');
export const isToSend = isOneOf('Confirmed', 'Processing');
export const isOnTheWay = isOneOf('Shipped', 'Out for Delivery');
export const isDelivered = isOneOf('Delivered');
/** Called off or sent back: not a sale. */
export const isUndone = isOneOf('Cancelled', 'Returned');
/** Still needs something from the shop before it is finished. */
export const isOpen = (order) => isNew(order) || isToSend(order) || isOnTheWay(order);

export const isPaid = ({ payment_status: status }) => status?.toLowerCase() === 'paid';
export const isUnpaid = (order) => !isPaid(order) && !isUndone(order);

/** What usually happens next: the status to move to, and the words on the button. */
export function getNextStep(order) {
  if (isNew(order)) return { status: 'Confirmed', label: 'Confirm order' };
  if (isToSend(order)) return { status: 'Shipped', label: 'Mark as sent' };
  if (isOnTheWay(order)) return { status: 'Delivered', label: 'Mark as delivered' };
  return null;
}

export const PAYMENT_METHODS = ['UPI', 'Cash', 'Bank transfer', 'Card', 'Cash on delivery'];

export const getCustomerName = ({ first_name: first, last_name: last }) =>
  [first, last].filter((part) => part?.trim()).join(' ').trim() || 'No name';

/** The database keeps two names; the form asks for one. */
export function splitName(name) {
  const [first = '', ...rest] = name.trim().split(/\s+/);
  return { first_name: first, last_name: rest.join(' ') };
}

/** What a shopper pays for delivery, in rupees. Once per order, however much is in it. */
export const DELIVERY_CHARGE = 15;

/** Rounds to whole paise. */
export const toPaise = (amount) => Math.round(amount * 100) / 100;

export const getItemsTotal = (lines) => lines.reduce((sum, line) => sum + (Number(line.price) || 0) * (Number(line.quantity) || 0), 0);

/** Shop prices already contain GST. This is the part of `amount` that is GST. */
export const getIncludedGst = (amount, rate) => toPaise((amount * (Number(rate) || 0)) / (100 + (Number(rate) || 0)));

/** What the customer pays, and the GST inside it. Lines are { price, quantity, gstRate }. */
export function getSaleTotals({ lines, delivery, discount }) {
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
export function describeTotals(order, lines) {
  const items = toPaise(getItemsTotal(lines));
  const discount = Number(order.discount_amount) || 0;
  const delivery = Number(order.shipping_amount) || 0;
  const gst = Number(order.tax_amount) || 0;
  const total = Number(order.total_amount) || 0;
  return { items, discount, delivery, gst, total, isGstIncluded: Math.abs(items - discount + delivery - total) < 1 };
}

/** Indian numbers get their country code: "98765 43210" becomes "919876543210". Null when it is not a full number. */
export function toWhatsAppNumber(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (digits.length === 10) return `91${digits}`;
  return digits.length >= 11 && digits.length <= 15 ? digits : null;
}

/** The message a customer gets at each stage. The staff member can change it in WhatsApp before sending. */
export function getStatusMessage(order, { orderNumber, total }) {
  const hello = `Namaste ${order.first_name?.trim() || ''}`.trim();
  const name = `your Vedmeet order #${orderNumber}`;
  const messages = {
    Pending: `we have received ${name} for ${total}. We will confirm it shortly.`,
    Confirmed: `${name} for ${total} is confirmed. We will tell you when it is sent.`,
    Processing: `${name} is being packed.`,
    Shipped: `${name} has been sent.${order.delivery_code ? ` Tracking number: ${order.delivery_code}` : ''}`,
    'Out for Delivery': `${name} is out for delivery today.${order.delivery_code ? ` Tracking number: ${order.delivery_code}` : ''}`,
    Delivered: `${name} has been delivered. Thank you for choosing Vedmeet.`,
    Cancelled: `${name} has been cancelled. Please message us if you have any question.`,
    Returned: `we have received the return of ${name}.`,
  };
  return `${hello}, ${messages[order.status] ?? `this is about ${name}.`}`;
}
