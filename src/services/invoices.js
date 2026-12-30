import { withoutPhone } from '@/lib/contactLine';
import { shortId } from '@/lib/format';
import { getBuyer } from '@/lib/gst';
import { supabase } from '@/lib/supabase';
import { getOrder } from './orders';
import { getOrderPayments } from './payments';
import { readByIds, readOr, unwrap, unwrapOr } from './query';
import { withReturnsIfAllowed } from './returns';
import { getSiteSettings } from './settings';

const DUPLICATE_KEY = '23505';
const NUMBER_ATTEMPTS = 4;

/** Used when the next number in the series cannot be found out, and by the older website. */
const makePlainNumber = (order) => `INV-${shortId(order.id).toUpperCase()}`;

/** "VM/26-27/" for the financial year from April to March. GST asks for a new series each year, of 16 characters at most. */
export function getSeries(prefix, date = new Date()) {
  const start = date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
  return `${prefix}/${String(start).slice(2)}-${String(start + 1).slice(2)}/`;
}

async function getNextNumber() {
  const series = getSeries('VM');
  const result = await supabase
    .from('invoices')
    .select('invoice_number')
    .like('invoice_number', `${series}%`)
    .order('invoice_number', { ascending: false })
    .limit(1);
  const last = unwrap(result)[0]?.invoice_number;
  return `${series}${String((Number(last?.slice(series.length)) || 0) + 1).padStart(5, '0')}`;
}

/** The number of an order's saved invoice, or null when none was made yet. */
export async function getInvoiceNumber(orderId) {
  const result = await supabase.from('invoices').select('invoice_number').eq('order_id', orderId).maybeSingle();
  return unwrapOr(null, 'invoice number', result)?.invoice_number ?? null;
}

/** Map of order id to { invoice_number, created_at }, for the GST list. */
export async function getInvoiceNumbers(orderIds) {
  const rows = await readByIds(orderIds, (ids) => supabase.from('invoices').select('order_id, invoice_number, created_at').in('order_id', ids));
  return new Map(rows.map((row) => [row.order_id, row]));
}

/** Seller details from Settings, with the company's own as a default. The GSTIN has no default: a wrong one is worse than none. */
export const toCompany = (settings) => ({
  name: settings?.company_name || 'Vedmeet Organics Pvt. Ltd.',
  address1: settings?.company_address_line1 || 'Viswnath puram Colony, Awaleshpur',
  address2: settings?.company_address_line2 || 'Varanasi, Uttar Pradesh, 221106',
  gstin: settings?.company_gstin || '',
  contact: withoutPhone(settings?.company_contact) || 'support@vedmeet.com',
  terms: settings?.invoice_terms || '',
});

/** Where customers pay. Always the present details, also on an older bill. */
export const toPayTo = (settings) => ({ upiId: settings?.company_upi_id || '', bank: settings?.company_bank || '' });

export async function getInvoiceItems(orderId) {
  const result = await supabase
    .from('order_items')
    .select('*, product:products(name, hsn_code, gst_rate), variant:product_variants(name, sku, hsn_code, gst_rate)')
    .eq('order_id', orderId);
  return unwrap(result) || [];
}


const makeSnapshot = (order, settings, items) => ({
  companyDetails: toCompany(settings),
  buyer: getBuyer(order),
  items,
  orderSummary: {
    total_amount: order.total_amount,
    tax_amount: order.tax_amount,
    shipping_amount: order.shipping_amount,
    discount_amount: order.discount_amount,
  },
});

const readInvoice = (orderId) => supabase.from('invoices').select('*').eq('order_id', orderId).maybeSingle();

const toRow = (order, snapshot) => ({ total_amount: order.total_amount, tax_amount: order.tax_amount || 0, snapshot_data: snapshot });

/**
 * Saves a new bill under the next free number. An order never gets a second number: when its bill is
 * opened twice at the same moment, both show the one that was saved first.
 */
async function addInvoice(order, snapshot) {
  const row = { ...toRow(order, snapshot), order_id: order.id, created_at: new Date().toISOString() };
  for (let attempt = 1; ; attempt += 1) {
    const isLast = attempt === NUMBER_ATTEMPTS;
    const number = isLast ? makePlainNumber(order) : await getNextNumber().catch(() => makePlainNumber(order));
    const result = await supabase.from('invoices').insert({ ...row, invoice_number: number }).select().single();
    if (result.error?.code !== DUPLICATE_KEY) return result;
    // Either this order has its bill by now, or another order took the number a moment ago.
    const saved = await readInvoice(order.id);
    if (saved.data || isLast) return saved;
  }
}

/** Replaces what a saved bill says. Its number and date stay. */
const changeInvoice = (order, snapshot) =>
  supabase.from('invoices').update(toRow(order, snapshot)).eq('order_id', order.id).select().single();

/**
 * Everything the bill page prints. Null when the order cannot be found.
 *
 * WRITES for a tax invoice: the first time it is opened, the company details and items are
 * saved with it, so later price or settings changes never alter it. An advance bill is not
 * an invoice: it has no number, and nothing is saved. With `isDraft` nothing is saved either.
 */
export async function getBill(orderId, { isAdvance = false, isDraft = false } = {}) {
  const found = await getOrder(orderId);
  if (!found) return null;

  const [[order], settings, payments, stored] = await Promise.all([
    withReturnsIfAllowed([found]),
    getSiteSettings(),
    // A customer may not be allowed to read the entries. The bill then goes by the order's own status.
    readOr([], 'the payments of an order', getOrderPayments(orderId)),
    readInvoice(orderId).then((result) => unwrapOr(null, 'invoice', result)),
  ]);
  const describe = (invoice, snapshot) => ({
    order: { ...order, ...snapshot.orderSummary },
    company: snapshot.companyDetails,
    buyer: snapshot.buyer ?? getBuyer(order),
    items: snapshot.items,
    number: invoice?.invoice_number || makePlainNumber(order),
    date: invoice?.created_at || order.created_at,
    payments,
    payTo: toPayTo(settings),
  });

  if (!isAdvance && stored?.snapshot_data) return describe(stored, stored.snapshot_data);
  const snapshot = makeSnapshot(order, settings, await getInvoiceItems(orderId));
  if (isAdvance || isDraft) return { ...describe(null, snapshot), number: null, date: new Date().toISOString() };
  // Someone without permission to save can still see and print the bill.
  const saved = unwrapOr(stored, 'saved invoice', await (stored ? changeInvoice : addInvoice)(order, snapshot));
  return describe(saved, saved?.snapshot_data ?? snapshot);
}

/** Makes a saved bill again from the order and Settings as they are now. Its number and date stay. */
export async function remakeInvoice(order) {
  const [settings, items] = await Promise.all([getSiteSettings(), getInvoiceItems(order.id)]);
  unwrap(await changeInvoice(order, makeSnapshot(order, settings, items)));
}
