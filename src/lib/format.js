/** Whole rupees with Indian digit groups, for shop prices: ₹4,560 */
export const formatPrice = (value) => `₹${Math.round(Number(value) || 0).toLocaleString('en-IN')}`;

/** Paise only when there are some, for the admin: ₹4,560 or ₹4,560.50 */
export function formatMoney(value) {
  const amount = Math.round((Number(value) || 0) * 100) / 100;
  const digits = Number.isInteger(amount) ? 0 : 2;
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** For sums that can go below zero: −₹40 */
export const formatSigned = (value) => (value < 0 ? `−${formatMoney(-value)}` : formatMoney(value));

/** Two decimals, for invoices and accounts: ₹399.00 */
export const formatAmount = (value) => `₹${(Number(value) || 0).toFixed(2)}`;

/** The first 8 characters of an order's id, as shown to customers. */
export const shortId = (id) => String(id).slice(0, 8);

/** 28 Dec 2026 */
export const formatDate = (value, { locale = 'en-IN', month = 'short' } = {}) =>
  new Date(value).toLocaleDateString(locale, { day: 'numeric', month, year: 'numeric' });

/** "Today, 2:30 pm", "Yesterday, 2:30 pm" or "24 Dec 2026". `words` say it in another language: see sayWhen in i18n/language.js. */
export function formatWhen(value, words = {}) {
  const { locale = 'en-IN', today = 'Today', yesterday = 'Yesterday' } = words;
  const date = new Date(value);
  const time = date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  const day = new Date();
  if (date.toDateString() === day.toDateString()) return `${today}, ${time}`;
  day.setDate(day.getDate() - 1);
  if (date.toDateString() === day.toDateString()) return `${yesterday}, ${time}`;
  return formatDate(date, words);
}

/** Date in local time for a date field: 2026-12-28 */
export function toDateInput(date) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** A date field as a point in time. Past days are saved at noon, so the date stays the same whatever the time zone. */
export const dayToIso = (day) => (day === toDateInput(new Date()) ? new Date() : new Date(`${day}T12:00:00`)).toISOString();

/** "1 unit", "3 units" */
export const countOf = (count, noun, plural = `${noun}s`) => `${count.toLocaleString('en-IN')} ${count === 1 ? noun : plural}`;
