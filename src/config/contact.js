import { env } from './env';

/** wa.me link that opens a chat with this message already typed. */
export function getWhatsAppUrl(message) {
  const number = env.whatsappNumber.replace(/[^\d]/g, '');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/** The same for staff writing to a customer. The number needs its country code and nothing but digits. */
export const getCustomerChatUrl = (number, message) => `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

/** Opens WhatsApp with this message typed, to choose there who gets it. */
export const getShareUrl = (message) => `https://wa.me/?text=${encodeURIComponent(message)}`;

/** The message a shopper sends to order a product. */
export function getOrderMessage(productName, productUrl) {
  return `Hi, I'd like to order: ${productName} (${productUrl})`;
}

export function getWhatsAppOrderUrl(productName, productUrl) {
  return getWhatsAppUrl(getOrderMessage(productName, productUrl));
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

/** WhatsApp link for an order that is not about one product. */
export function getGeneralOrderUrl() {
  return getWhatsAppOrderUrl('Vedmeet Ayurveda Products', window.location.origin);
}
