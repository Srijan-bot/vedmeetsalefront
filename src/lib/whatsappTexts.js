import { formatMoney, shortId } from './format';
import { getSizeName } from './inventory';
import { describeTotals, getCustomerName } from './orders';

/**
 * The messages a customer gets about an order. The owner changes the texts under Settings, WhatsApp.
 * Used by the admin and by the WhatsApp server (server/whatsapp). No React and no database calls.
 *
 * `canBeAutomatic` ones go out by themselves when they are switched on. Staff can send every one by hand.
 */
export const MESSAGES = [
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

export const getMessageInfo = (key) => MESSAGES.find((message) => message.key === key);

/** What can stand between { } in a text. A line whose detail is not known, such as a tracking number, is left out. */
export const PLACEHOLDERS = [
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
export const getPlaceholders = (text) => [...new Set([...text.matchAll(PLACEHOLDER)].map(([, name]) => name))];

/** Puts the details into a text. */
export function fillText(text, values) {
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

/** What is wrong with a text the owner typed, or null. */
export function findTextProblem(key, text) {
  if (!text.trim()) return 'Enter the message.';
  if (text.length > 900) return 'This message is too long: 900 characters at most.';
  const unknown = getPlaceholders(text).find((name) => !PLACEHOLDERS.some((item) => item.name === name));
  if (unknown) return `{${unknown}} is not one of the details below.`;
  if (key === 'summary' && !text.includes('{details}')) return 'Keep {details} in this message: it shows the products and prices to confirm.';
  if (key === 'payment_request' && !text.includes('{amount}')) return 'Keep {amount} in this message.';
  return null;
}

/** "Triphala Juice (500 ml)" for a line of an order, which carries its product and variant. */
const getLineName = ({ product, variant }) => {
  const size = getSizeName(variant);
  return `${product?.name?.trim() || 'Product'}${size ? ` (${size})` : ''}`;
};

/** The products, amounts and address of an order, as the customer gets them. `received` is what was paid already. */
export function getOrderDetails(order, lines, { received = 0 } = {}) {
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
export const getOrderValues = (order) => ({
  name: order.first_name?.trim() ?? '',
  order: `#${shortId(order.id)}`,
  total: formatMoney(order.total_amount),
  tracking: order.delivery_code?.trim() ?? '',
});

const EVENTS = { Pending: 'received', Confirmed: 'confirmed', Processing: 'packed', Shipped: 'sent', Delivered: 'delivered', Cancelled: 'cancelled' };

/** The message that belongs to an order's status, or undefined. */
export const getStatusEvent = (status) => EVENTS[status];
