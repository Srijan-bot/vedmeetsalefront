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

export const STATE_NAMES = Object.values(STATES).sort();

export const getStateCode = (name) => Object.keys(STATES).find((code) => STATES[code] === name) ?? '';

/** 2 digits for the state, the 10-character PAN, then 3 more characters. */
export const isGstNumber = (text) => /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]{3}$/.test(text ?? '');

/** The state a GST number belongs to, or null. */
export const getGstinState = (gstin) => STATES[gstin?.slice(0, 2)] ?? null;

/** First digits of a PIN code that belong to one state only, longest first. Shared areas are left out on purpose. */
const PIN_STATES = [
  [/^(744)/, 'Andaman and Nicobar Islands'], [/^(737)/, 'Sikkim'], [/^(799)/, 'Tripura'], [/^(403)/, 'Goa'], [/^(194)/, 'Ladakh'],
  [/^(160|24[46789]|26[23]|362|396|533|605|609|67331|6825[5])/, null],
  [/^11/, 'Delhi'], [/^1[23]/, 'Haryana'], [/^1[45]/, 'Punjab'], [/^17/, 'Himachal Pradesh'], [/^1[89]/, 'Jammu and Kashmir'],
  [/^2[0-8]/, 'Uttar Pradesh'], [/^3[0-4]/, 'Rajasthan'], [/^3[6-9]/, 'Gujarat'], [/^4[0-4]/, 'Maharashtra'], [/^4[5-8]/, 'Madhya Pradesh'],
  [/^49/, 'Chhattisgarh'], [/^50/, 'Telangana'], [/^5[1-3]/, 'Andhra Pradesh'], [/^5[6-9]/, 'Karnataka'], [/^6[0-4]/, 'Tamil Nadu'],
  [/^6[7-9]/, 'Kerala'], [/^7[0-4]/, 'West Bengal'], [/^7[5-7]/, 'Odisha'], [/^78/, 'Assam'], [/^8[045]/, 'Bihar'], [/^83/, 'Jharkhand'],
];

/** The state a PIN code lies in, or null when that is not certain. */
export function getPinState(pin) {
  const digits = String(pin ?? '').replace(/\D/g, '');
  return digits.length === 6 ? (PIN_STATES.find(([pattern]) => pattern.test(digits))?.[1] ?? null) : null;
}

/** The seller's state, from the GST number or the address in Settings. */
export const getSellerState = ({ gstin, address1, address2 }) =>
  getGstinState(gstin) ?? STATE_NAMES.find((name) => `${address1} ${address2}`.toLowerCase().includes(name.toLowerCase())) ?? 'Uttar Pradesh';

/**
 * Details for a business bill are kept with the order, in its shipping_address column:
 * { state, gstin, business_name }. The older website keeps a state there too.
 */
export function getBuyer(order) {
  const saved = order.shipping_address && typeof order.shipping_address === 'object' ? order.shipping_address : {};
  return {
    businessName: saved.business_name ?? '',
    gstin: saved.gstin ?? '',
    state: STATE_NAMES.find((name) => name.toLowerCase() === saved.state?.trim?.().toLowerCase()) ?? '',
  };
}

/** Where the goods go. Null when nobody said and the PIN code does not tell. */
export const getBuyerState = (order, buyer = getBuyer(order)) => (buyer.state || getGstinState(buyer.gstin)) ?? getPinState(order.zip);
