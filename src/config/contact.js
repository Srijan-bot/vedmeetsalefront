import { formatMoney } from '@/lib/format';
import { getOrderTotals } from '@/lib/shopOrder';
import { env } from './env';

const ORDER_GREETING = 'Hi Vedmeet, here are my order details:';

/** wa.me link that opens a chat with this message already typed. */
export function getWhatsAppUrl(message) {
  const number = env.whatsappNumber.replace(/[^\d]/g, '');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/** The same for staff writing to a customer. The number needs its country code and nothing but digits. */
export const getCustomerChatUrl = (number, message) => `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

/** Opens WhatsApp with this message typed, to choose there who gets it. */
export const getShareUrl = (message) => `https://wa.me/?text=${encodeURIComponent(message)}`;

/**
 * The message a shopper sends to order everything in their cart. WhatsApp shows text between *stars* in bold.
 * `orderItems` come from lib/shopOrder.js and `details` from tidyDetails in the cart's deliveryDetails.js.
 * With `hasPrescription` it says that a photo of the prescription follows.
 */
export function getOrderMessage(orderItems, details, { hasPrescription = false } = {}) {
  const isSeveral = orderItems.length > 1;
  return [
    ORDER_GREETING,
    ...orderItems.flatMap((item, index) => ['', ...getItemLines(item, isSeveral ? `Product ${index + 1}` : 'Product')]),
    '',
    '*Amount*',
    ...getAmountLines(getOrderTotals(orderItems)),
    ...(hasPrescription ? ['', '*Prescription*', 'I am sending a photo of it in this chat.'] : []),
    '',
    ...getDeliveryLines(details),
  ].join('\n');
}

/** The message that goes before the photo of a prescription. `note` is what the shopper typed about the medicines. */
export function getPrescriptionMessage({ note, details }) {
  return [
    'Hi Vedmeet, I want to order the medicines in my prescription. I am sending a photo of it in this chat.',
    '',
    `*Medicines:* ${note.trim() || 'all in the prescription'}`,
    '',
    ...getDeliveryLines(details),
  ].join('\n');
}

const getDeliveryLines = (details) => [
  '*Deliver to*',
  `Name: ${details.name}`,
  `Phone: ${details.phone}`,
  `Address: ${details.address}`,
  ...(details.landmark ? [`Landmark: ${details.landmark}`] : []),
  `City: ${details.city}`,
  `State: ${details.state}`,
  `PIN code: ${details.pin}`,
];

function getItemLines({ product, size, quantity, price }, label) {
  const amount = quantity > 1 ? `${formatMoney(price)} × ${quantity} = ${formatMoney(price * quantity)}` : formatMoney(price);
  return [
    `*${label}: ${product.name}${size ? ` (${size})` : ''}*`,
    `Quantity: ${quantity}`,
    `Price: ${price > 0 ? amount : 'please tell me'}`,
    `Link: ${getProductUrl(product.id)}`,
  ];
}

function getAmountLines({ items, gstByRate, delivery, total, hasUnpriced }) {
  if (items <= 0) return [`Delivery charge: ${formatMoney(delivery)}`, 'Total amount: please tell me'];
  return [
    `Total price: ${formatMoney(items)}`,
    // Shop prices already contain GST, so it is shown but not added again.
    ...(gstByRate.length > 0 ? gstByRate.map(({ rate, amount }) => `GST ${rate}% (included): ${formatMoney(amount)}`) : ['GST: included']),
    `Delivery charge: ${formatMoney(delivery)}`,
    `*Total amount: ${formatMoney(total)}*${hasUnpriced ? ' plus the products without a price' : ''}`,
  ];
}

/** tel: link for ordering by phone. */
export function getCallOrderUrl() {
  return `tel:${env.phoneNumber.replace(/[^\d+]/g, '')}`;
}

/** The phone number spaced for reading: +91 81150 87103 */
export function getPhoneLabel() {
  return env.phoneNumber.replace(/^(\+91)[\s-]*(\d{5})(\d{5})$/, '$1 $2 $3');
}

/** Absolute URL of a product page, used inside the WhatsApp message. */
export function getProductUrl(productId) {
  return `${window.location.origin}/product/${productId}`;
}

/** WhatsApp link with an empty order form, for when the shop and its cart are closed. */
export function getBlankOrderUrl() {
  const blanks = ['Product: ', 'Quantity: ', '', '*Deliver to*', 'Name: ', 'Phone: ', 'Address: ', 'PIN code: '];
  return getWhatsAppUrl([ORDER_GREETING, '', ...blanks].join('\n'));
}

/** WhatsApp link to ask about a product that is not on sale at the moment. */
export const getAvailabilityUrl = ({ id, name }) => getWhatsAppUrl(`Hi Vedmeet, is ${name} available?\n${getProductUrl(id)}`);

/** WhatsApp link for a question. */
export const getQuestionUrl = () => getWhatsAppUrl('Hi Vedmeet, I have a question: ');
