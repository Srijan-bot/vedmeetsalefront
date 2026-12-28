import { getHsn } from '@/lib/bill';
import { makeDraftStorage } from '@/lib/draftStorage';
import { toDateInput } from '@/lib/format';
import { getGstinState, isGstNumber } from '@/lib/gst';
import { makeId } from '@/lib/id';
import { getItemName } from '@/lib/inventory';
import { toPaise } from '@/lib/orders';
import { getGstRate } from '@/lib/products';
import { getPurchaseTotals } from '@/lib/purchase';
import { findSupplier, getLastSupply, getSupplied, getSupplierKey } from '@/lib/suppliers';

/** What was paid to the supplier so far. */
export const PAID = { full: 'full', part: 'part', none: 'none' };

/** A bill is often rounded to full rupees. A larger difference means that something was typed wrong. */
const LARGEST_ROUNDING = 5;

/**
 * A purchase invoice being typed. Its ids are made here and saved with the draft, so that pressing Save again
 * after a lost connection finishes the same purchase instead of making a second one.
 */
const newDraft = () => ({
  id: makeId(),
  paymentId: makeId(),
  cardId: makeId(), // for the details of a supplier who is new
  supplier: '',
  filledFrom: null, // the key of the supplier whose last supply was filled in
  phone: '',
  gstin: '',
  number: '',
  date: toDateInput(new Date()),
  due: null, // null until typed: then it follows from the supplier's usual days to pay
  lines: [], // see newLine
  isGstIncluded: false,
  discount: '',
  charges: '',
  printed: '', // the total on the paper, to check the sums
  note: '',
  warehouseId: '',
  paid: null, // one of PAID, null until chosen
  amountPaid: '',
  method: 'Bank transfer',
});

export const purchaseStorage = makeDraftStorage('vedmeet-new-purchase', newDraft);

/** One product on the bill. `last` is its line on an earlier bill of this supplier. */
function newLine(variant, last, isSuggested = false) {
  const cost = last?.cost ?? variant.cost_price;
  return {
    key: makeId(),
    variantId: variant.id,
    units: '',
    free: '',
    cost: cost > 0 ? String(cost) : '',
    rate: String(last?.rate ?? getGstRate(variant.products, variant)),
    hsn: getHsn({ product: variant.products, variant }) || last?.hsn || '',
    batch: '',
    expiry: '',
    lastUnits: last?.units ?? null,
    isSuggested, // from the last supply. Without a quantity it is not part of this bill
  };
}

const isUntouched = ({ isSuggested, units }) => isSuggested && units === '';

/** Fills in what this supplier brought the last time. Products chosen by hand stay. */
export function fillSupplier(draft, supplier, variants) {
  const lastBill = getLastSupply(supplier);
  const own = draft.lines.filter((line) => !isUntouched(line));
  const suggested = lastBill
    ? getSupplied({ bills: [lastBill] }).flatMap((last) => {
        const variant = variants.find(({ id }) => id === last.id);
        return variant && !own.some(({ variantId }) => variantId === last.id) ? [newLine(variant, last, true)] : [];
      })
    : [];
  return {
    ...draft,
    supplier: supplier.name,
    filledFrom: supplier.key,
    lines: [...own, ...suggested],
    isGstIncluded: own.length > 0 || !lastBill ? draft.isGstIncluded : Boolean(lastBill.purchase.isGstIncluded),
  };
}

/** After the name was changed: the suggestions of another supplier no longer fit. */
export function changeSupplierName(draft, name) {
  if (!draft.filledFrom || draft.filledFrom === getSupplierKey(name)) return { ...draft, supplier: name };
  return { ...draft, supplier: name, filledFrom: null, lines: draft.lines.filter((line) => !isUntouched(line)) };
}

export function addProduct(draft, variant, supplier) {
  const last = supplier && getSupplied(supplier).find(({ id }) => id === variant.id);
  return { ...draft, lines: [...draft.lines, newLine(variant, last && { ...last, units: last.lastUnits })] };
}

export const withLastQuantities = (draft) => ({
  ...draft,
  lines: draft.lines.map((line) => (line.units === '' && line.lastUnits ? { ...line, units: String(line.lastUnits) } : line)),
});

/** The unfinished purchase, or a new one. `key` is the supplier in the address, when the page was opened from theirs. */
export function openDraft(key, { suppliers, variants }) {
  const draft = purchaseStorage.read();
  if (draft && (!key || getSupplierKey(draft.supplier) === key)) return draft;
  const supplier = key && findSupplier(suppliers, key);
  return supplier ? fillSupplier(newDraft(), supplier, variants) : newDraft();
}

/** Lines joined with their size. A size deleted since the draft was made is left out. */
export const joinLines = (lines, variants) =>
  lines.flatMap((line) => {
    const variant = variants.find(({ id }) => id === line.variantId);
    return variant ? [{ ...line, variant, name: getItemName(variant) }] : [];
  });

export const getUsedLines = (lines) => lines.filter((line) => !isUntouched(line));

/** The day the bill has to be paid, or an empty text. */
export function getDueDay(draft, supplier) {
  if (draft.due !== null) return draft.due;
  const days = parseInt(supplier?.details.days);
  if (!(days >= 0) || !draft.date) return '';
  const date = new Date(`${draft.date}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toDateInput(date);
}

/** The purchase as it is kept with the bill, see lib/purchase.js. */
export function toPurchase(draft, lines, supplier, isRegistered) {
  const { gstin = draft.gstin.trim(), phone = draft.phone.trim(), address = '', state = '' } = supplier?.details ?? {};
  const purchase = {
    isGstIncluded: draft.isGstIncluded,
    isRegistered,
    discount: Number(draft.discount) || 0,
    charges: Number(draft.charges) || 0,
    rounding: 0,
    supplier: { gstin, phone, address, state: state || (getGstinState(gstin) ?? '') },
    lines: lines.map(({ variant, name, units, free, cost, rate, hsn, batch, expiry }) => ({
      id: variant.id,
      name,
      sku: variant.sku ?? '',
      hsn: hsn.trim(),
      batch: batch.trim(),
      expiry,
      units: Number(units) || 0,
      free: Number(free) || 0,
      cost: Number(cost) || 0,
      rate: Number(rate) || 0,
    })),
  };
  const rounding = getDifference(draft, getPurchaseTotals(purchase).total);
  return Math.abs(rounding) <= LARGEST_ROUNDING ? { ...purchase, rounding } : purchase;
}

/** How far the total on the paper is from the sums. Zero when nobody typed it. */
export const getDifference = (draft, total) => (draft.printed.trim() ? toPaise(Number(draft.printed) - total) : 0);

/** HSN codes typed for sizes that had none: Map of size id to code. */
export const getNewHsn = (lines) =>
  new Map(lines.filter(({ variant, hsn }) => hsn.trim() && !getHsn({ product: variant.products, variant })).map(({ variantId, hsn }) => [variantId, hsn.trim()]));

/** What was paid with the bill, or null. */
export function toPayment(draft, total) {
  if (draft.paid !== PAID.full && draft.paid !== PAID.part) return null;
  const amount = draft.paid === PAID.full ? total : toPaise(Number(draft.amountPaid));
  return amount > 0 ? { id: draft.paymentId, amount, method: draft.method, date: draft.date, note: '' } : null;
}

function findLineProblem({ name, units, cost, expiry }, day) {
  if (!(Number(units) > 0)) return `Enter how many of ${name} came.`;
  if (cost === '' || !(Number(cost) >= 0)) return `Enter what one ${name} cost.`;
  if (expiry && expiry <= day) return `${name} would have expired before it came. Check the expiry date.`;
  return null;
}

/** What still has to be filled in, as { field, text }, or null. `lines` are the used ones, `total` includes the rounding. */
export function findProblem(draft, lines, { total, due }) {
  if (!draft.supplier.trim()) return { field: 'supplier', text: 'Enter who the goods came from.' };
  if (draft.gstin.trim() && !isGstNumber(draft.gstin.trim())) return { field: 'gstin', text: 'A GST number has 15 characters, like 09ABCDE1234F1Z5.' };
  if (!draft.date) return { field: 'date', text: 'Enter the date on the bill.' };
  if (due && due < draft.date) return { field: 'due', text: 'This is before the date of the bill.' };
  if (!lines.length) return { field: 'products', text: 'Enter how many came of at least one product.' };
  const lineProblem = lines.map((line) => findLineProblem(line, draft.date)).find(Boolean);
  if (lineProblem) return { field: 'products', text: lineProblem };
  if (getDifference(draft, total) !== 0) return { field: 'printed', text: 'This does not match the sums. Check the quantities, costs and GST against the paper.' };
  if (!draft.paid) return { field: 'paid', text: 'Choose whether you have paid.' };
  if (draft.paid === PAID.part && !(Number(draft.amountPaid) > 0 && Number(draft.amountPaid) < total)) {
    return { field: 'amountPaid', text: 'Enter how much you paid: more than zero, and less than the total.' };
  }
  return null;
}
