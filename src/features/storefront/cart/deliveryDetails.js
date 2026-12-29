import { getPinState, STATE_NAMES } from '@/lib/gst';
import { toWhatsAppNumber } from '@/lib/orders';

/** Who gets the parcel and where. Kept in the shopper's browser only; the website itself saves none of it. */
const KEY = 'vedmeet-delivery-1';

const EMPTY_DETAILS = { name: '', phone: '', address: '', landmark: '', pin: '', city: '', state: '', isRemembered: true };

function read(storageName) {
  try {
    return JSON.parse(window[storageName].getItem(KEY));
  } catch {
    return null;
  }
}

function write(storageName, details) {
  try {
    if (details) window[storageName].setItem(KEY, JSON.stringify(details));
    else window[storageName].removeItem(KEY);
  } catch {
    // Private browsing can refuse storage; the form still works without it.
  }
}

/** What was typed in this tab, or else what was remembered from the last order. */
export const readDetails = () => ({ ...EMPTY_DETAILS, ...(read('sessionStorage') ?? read('localStorage')) });

/** Keeps the details for the next order on this device, or forgets them when the shopper does not want that. */
export const rememberDetails = (details) => write('localStorage', details.isRemembered ? details : null);

/** Keeps a half-filled form while the shopper goes back for another product. Gone when the tab is closed. */
export function keepDraft(details) {
  write('sessionStorage', details);
  if (!details.isRemembered) rememberDetails(details);
}

const isIndianMobile = (phone) => /^91[6-9]\d{9}$/.test(toWhatsAppNumber(phone) ?? '');
const withoutSpaces = (text) => text.replace(/\s/g, '');

/** What still has to be filled in or corrected, by field, in the order of the form. */
export function getProblems({ name, phone, address, pin, city, state }) {
  const problems = [
    ['name', !name.trim(), 'Type the name of the person who will receive the order.'],
    ['phone', !isIndianMobile(phone), 'Type a 10-digit mobile number.'],
    ['address', !address.trim(), 'Type the house number, street and area.'],
    ['pin', !/^[1-9]\d{5}$/.test(withoutSpaces(pin)), 'Type the 6-digit PIN code.'],
    ['city', !city.trim(), 'Type the city, town or village.'],
    ['state', !state, 'Choose the state.'],
  ];
  return Object.fromEntries(problems.filter(([, isWrong]) => isWrong).map(([field, , text]) => [field, text]));
}

/** The details as staff read them in the message. Only for details without problems. */
export function tidyDetails({ name, phone, address, landmark, pin, city, state }) {
  return {
    name: name.trim(),
    phone: toWhatsAppNumber(phone).replace(/^(91)(\d{5})(\d{5})$/, '+$1 $2 $3'),
    address: address.split('\n').map((line) => line.trim().replace(/,$/, '')).filter(Boolean).join(', '),
    landmark: landmark.trim(),
    pin: withoutSpaces(pin),
    city: city.trim(),
    state,
  };
}

/** Fills the blanks from a customer's profile and their first saved address. Never replaces what was typed. */
export function fillFromAccount(details, profile, saved) {
  const filled = {
    ...details,
    name: details.name || profile?.full_name || '',
    phone: details.phone || profile?.phone_number || '',
  };
  if (!saved || details.address || details.pin || details.city) return filled;

  // The address book keeps one line that ends with the city, state and PIN code.
  const ending = `, ${saved.city}, ${saved.state} - ${saved.zip_code}`.toLowerCase();
  const line = saved.full_address ?? '';
  return {
    ...filled,
    address: line.toLowerCase().endsWith(ending) ? line.slice(0, -ending.length) : line,
    pin: saved.zip_code ?? '',
    city: saved.city ?? '',
    state: STATE_NAMES.find((name) => name.toLowerCase() === saved.state?.trim().toLowerCase()) ?? getPinState(saved.zip_code) ?? '',
  };
}
