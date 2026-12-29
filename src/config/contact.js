import { formatMoney } from '@/lib/format';
import { DELIVERY_CHARGE, getSaleTotals } from '@/lib/orders';
import { getGstRate, getPackSize, getPricing } from '@/lib/products';
import { env } from './env';

/** The blanks a shopper fills in before pressing send. Last in the message, where the cursor is. */
const DELIVER_TO = ['*Deliver to*', 'Name: ', 'Phone: ', 'Address: ', 'PIN code: '];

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
 * The message a shopper sends to order a product. WhatsApp shows text between *stars* in bold.
 * `variantName` is only given when the product has sizes to choose from.
 */
export function getOrderMessage({ product, variant, variantName, quantity = 1 }) {
  const size = variantName ?? getPackSize(product);
  return [
    'Hi Vedmeet, here are my order details:',
    '',
    '*My order*',
    `Product: ${product.name}${size ? ` (${size})` : ''}`,
    `Link: ${getProductUrl(product.id)}`,
    `Quantity: ${quantity}`,
    ...getAmountLines({ product, variant, quantity }),
    '',
    ...DELIVER_TO,
  ].join('\n');
}

function getAmountLines({ product, variant, quantity }) {
  const { price } = getPricing(product, variant);
  if (price <= 0) return ['Price: please tell me', `Delivery charge: ${formatMoney(DELIVERY_CHARGE)}`];

  const gstRate = getGstRate(product, variant ?? product.product_variants?.[0]);
  const totals = getSaleTotals({ lines: [{ price, quantity, gstRate }], delivery: DELIVERY_CHARGE });
  return [
    `Price: ${formatMoney(price)}${quantity > 1 ? ' each' : ''}`,
    `Total price: ${formatMoney(totals.items)}`,
    // Shop prices already contain GST, so it is shown but not added again.
    gstRate > 0 ? `GST ${gstRate}% (included): ${formatMoney(totals.gst)}` : 'GST: included',
    `Delivery charge: ${formatMoney(totals.delivery)}`,
    `*Total amount: ${formatMoney(totals.total)}*`,
  ];
}

export const getWhatsAppOrderUrl = (order) => getWhatsAppUrl(getOrderMessage(order));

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

/** WhatsApp link for an order that is not about one product: the same message with the product left blank. */
export function getGeneralOrderUrl() {
  return getWhatsAppUrl(['Hi Vedmeet, here are my order details:', '', '*My order*', 'Product: ', 'Quantity: ', '', ...DELIVER_TO].join('\n'));
}

/** WhatsApp link for a question. */
export const getQuestionUrl = () => getWhatsAppUrl('Hi Vedmeet, I have a question: ');
