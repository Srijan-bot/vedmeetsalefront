import { getBuyer } from './gst';
import { getCustomerName, toPaise, toWhatsAppNumber } from './orders';
import { getReturnedValue, isSale } from './returns';

/** Customers, put together from their orders: there is no separate list to keep up to date. No React and no database calls. */

const toWords = (text) => String(text ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

const FILLED_IN = ['address', 'city', 'zip', 'email'];

/** The same person has the same number, however it was typed. Without a number, the name has to do. */
function getKey(order) {
  const number = toWhatsAppNumber(order.phone);
  if (number) return number;
  const name = toWords([order.first_name, order.last_name].filter(Boolean).join(' '));
  return name && `name ${name}`;
}

/** Orders come newest first, so the latest details win. What the latest order left empty comes from an older one. */
export function getCustomers(orders) {
  const customers = new Map();
  for (const order of orders) {
    const key = getKey(order);
    if (!key) continue;
    if (!customers.has(key)) {
      customers.set(key, {
        key, name: '', names: [], phone: order.phone?.trim() ?? '', address: '', city: '', zip: '', email: '',
        buyer: getBuyer(order), orders: 0, spent: 0, lastOrder: order.created_at,
      });
    }
    const customer = customers.get(key);
    const name = getCustomerName(order);
    if (name !== 'No name') {
      customer.name ||= name;
      if (!customer.names.includes(name)) customer.names.push(name);
    }
    for (const field of FILLED_IN) customer[field] ||= order[field]?.trim() ?? '';
    if (!customer.buyer.gstin && !customer.buyer.businessName) customer.buyer = getBuyer(order);
    if (isSale(order)) {
      customer.orders += 1;
      customer.spent = toPaise(customer.spent + (Number(order.total_amount) || 0) - getReturnedValue(order));
    }
  }
  return [...customers.values()];
}

/** Customers whose name, business, city or number contains the text. */
export function findCustomers(customers, text) {
  const words = toWords(text).split(' ').filter(Boolean);
  if (!words.length) return [];
  const digits = text.replace(/\D/g, '');
  const isNumber = digits.length >= 3 && !/[a-z]/i.test(text);
  return customers.filter(({ names, buyer, city, phone, email }) => {
    if (isNumber) return phone.replace(/\D/g, '').includes(digits.length > 10 ? digits.slice(-10) : digits);
    const known = toWords([...names, buyer.businessName, buyer.gstin, city, email].join(' '));
    return words.every((word) => known.includes(word));
  });
}

/** The customer with this full number, or undefined. */
export function findByPhone(customers, phone) {
  const number = toWhatsAppNumber(phone);
  return number ? customers.find(({ key }) => key === number) : undefined;
}

/** The customer with exactly this name. Undefined when two people share it: the wrong number is worse than none. */
export function findByName(customers, name) {
  const wanted = toWords(name);
  const matches = wanted ? customers.filter(({ names }) => names.some((known) => toWords(known) === wanted)) : [];
  return matches.length === 1 ? matches[0] : undefined;
}
