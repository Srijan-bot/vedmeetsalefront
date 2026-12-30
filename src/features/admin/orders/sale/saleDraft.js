import { getCustomers } from '@/lib/customers';
import { makeDraftStorage } from '@/lib/draftStorage';
import { dayToIso, shortId, toDateInput } from '@/lib/format';
import { makeId } from '@/lib/id';
import { getStock } from '@/lib/inventory';
import { getSaleTotals, splitName, toPaise, toWhatsAppNumber } from '@/lib/orders';
import { getGstRate, getPricing } from '@/lib/products';
import { getOrderContacts } from '@/services/orders';

/** What the customer has paid so far. */
export const PAID = { full: true, part: 'part', none: false };

/**
 * A sale being typed. The order's id is made here and saved with the draft, so that pressing
 * Save again after a lost connection finishes the same order instead of making a second one.
 */
const newDraft = (customer = {}) => ({
  id: makeId(),
  paymentId: makeId(),
  lines: [], // { variantId, quantity, price }. A price of null means the shop's price
  source: null, // one of ORDER_SOURCES, null until chosen
  name: '',
  phone: '',
  isPaid: null, // one of PAID, null until chosen
  advance: '', // when a part is paid
  paymentMethod: 'UPI',
  delivery: '',
  discount: '',
  address: '',
  city: '',
  zip: '',
  notes: '',
  date: toDateInput(new Date()),
  isHandedOver: false,
  asksCustomer: false, // stays New until the customer confirms it on WhatsApp
  leadId: null, // the call request this sale came from
  requestId: null, // the WhatsApp order this sale came from
  known: null, // the customer whose details were filled in, see fillCustomer
  ...customer,
});

export const saleStorage = makeDraftStorage('vedmeet-new-sale', newDraft);

/** Is the unfinished sale the one that is asked for now? */
function isSameSale(draft, customer) {
  if (customer.requestId) return draft.requestId === customer.requestId;
  if (customer.leadId) return draft.leadId === customer.leadId;
  return !draft.requestId && draft.phone === customer.phone && draft.name === customer.name;
}

/**
 * The unfinished sale, or a new one. `customer` comes from a call request, { name, phone, leadId }, from a WhatsApp
 * order (toSaleStart), or from the list of customers.
 */
export function openDraft(customer) {
  const draft = saleStorage.read();
  const isSame = !customer || (draft && isSameSale(draft, customer));
  if (draft && isSame) return draft;
  return newDraft(customer?.key ? fillCustomer(newDraft(), customer) : customer);
}

/** Everyone who ordered before, for the suggestions. */
export const loadCustomers = async () => getCustomers(await getOrderContacts());

const ADDRESS_FIELDS = ['address', 'city', 'zip'];

/** Fills in a customer who ordered before. An address typed by hand stays. */
export function fillCustomer(draft, customer) {
  const isTyped = (field) => draft[field].trim() !== '' && draft[field] !== draft.known?.[field];
  const { key, name, phone, address, city, zip, buyer, orders, lastOrder } = customer;
  return {
    name,
    phone,
    ...Object.fromEntries(ADDRESS_FIELDS.filter((field) => !isTyped(field)).map((field) => [field, customer[field]])),
    known: { key, name, phone, address, city, zip, buyer, orders, lastOrder },
  };
}

/**
 * After a new name or number was typed. A corrected spelling or a changed number is still the same customer.
 * When both are different it is someone else, who must not get the old customer's address or GST number.
 */
export function forgetOther(draft) {
  const { known } = draft;
  if (!known) return draft;
  const isSame = draft.name.trim() === known.name || toWhatsAppNumber(draft.phone) === toWhatsAppNumber(known.phone);
  if (isSame) return draft;
  const cleared = ADDRESS_FIELDS.filter((field) => draft[field] === known[field]).map((field) => [field, '']);
  return { ...draft, ...Object.fromEntries(cleared), known: null };
}

/** The price the shop shows for a size. A size without its own price uses the product's. */
export const getShopPrice = (variant) =>
  getPricing(variant.products ?? {}, variant).price || getPricing(variant.products ?? {}).price;

/** Lines joined with their variant. A size deleted since the draft was made is left out. */
export const joinLines = (lines, variants) =>
  lines.flatMap((line) => {
    const variant = variants.find(({ id }) => id === line.variantId);
    if (!variant) return [];
    return [{ ...line, price: line.price ?? String(getShopPrice(variant)), variant, gstRate: getGstRate(variant.products, variant) }];
  });

export const isShort = ({ variant, quantity }) => quantity > getStock(variant);

/** The business details from this customer's last bill, in the shape that orders keep them. */
function toBillDetails({ known }) {
  const { businessName, gstin, state } = known?.buyer ?? {};
  return businessName || gstin || state ? { business_name: businessName, gstin, state } : null;
}

function getFirstStatus({ isHandedOver, asksCustomer }) {
  if (isHandedOver) return 'Delivered';
  return asksCustomer ? 'Pending' : 'Confirmed';
}

/** The rows to save. */
export function toOrder(draft, lines) {
  const totals = getSaleTotals({ lines, delivery: draft.delivery, discount: draft.discount });
  const text = (value) => value.trim() || null;
  return {
    id: draft.id,
    ...splitName(draft.name),
    phone: text(draft.phone),
    address: text(draft.address),
    city: text(draft.city),
    zip: text(draft.zip),
    shipping_address: { ...toBillDetails(draft), source: draft.source },
    notes: text(draft.notes),
    total_amount: totals.total,
    tax_amount: totals.gst,
    shipping_amount: totals.delivery,
    discount_amount: totals.discount,
    status: getFirstStatus(draft),
    payment_status: draft.isPaid === PAID.full ? 'Paid' : 'Pending',
    payment_method: draft.isPaid ? draft.paymentMethod : null,
    created_at: dayToIso(draft.date),
    lines: lines.map(({ variant, quantity, price }) => ({
      product_id: variant.product_id,
      variant_id: variant.id,
      quantity,
      price: Number(price),
    })),
  };
}

/** The payment to write down with the sale, or null. */
export function toPayment(draft, total) {
  const amount = draft.isPaid === PAID.full ? total : toPaise(Number(draft.advance));
  if (!draft.isPaid || !(amount > 0)) return null;
  return { id: draft.paymentId, orderId: draft.id, orderNumber: shortId(draft.id), amount, method: draft.paymentMethod, date: draft.date };
}

/** What still has to be filled in, as { field, text }, or null. */
export function findProblem(draft, lines, total) {
  if (!lines.length) return { field: 'products', text: 'Choose at least one product.' };
  if (lines.some(({ price }) => price === '' || !(Number(price) >= 0))) return { field: 'products', text: 'Enter a price for each product.' };
  if (!draft.source) return { field: 'source', text: 'Choose how the customer ordered.' };
  if (!draft.name.trim()) return { field: 'name', text: "Enter the customer's name." };
  if (draft.phone.trim() && draft.phone.replace(/\D/g, '').length < 10) return { field: 'phone', text: 'The phone number is too short.' };
  if (draft.asksCustomer && !draft.requestId && !toWhatsAppNumber(draft.phone)) return { field: 'phone', text: 'Enter the WhatsApp number of the customer who should confirm.' };
  if (draft.isPaid === null) return { field: 'paid', text: 'Choose whether the customer has paid.' };
  if (draft.isPaid === PAID.part && !(Number(draft.advance) > 0 && Number(draft.advance) < total)) {
    return { field: 'advance', text: 'Enter how much was paid: more than zero, and less than the total.' };
  }
  if (!draft.date) return { field: 'date', text: 'Choose the date of the sale.' };
  return null;
}
