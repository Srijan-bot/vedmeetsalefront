import { getBuyer, getBuyerState, getSellerState } from './gst';
import { getSizeName } from './inventory';
import { describeTotals, getIncludedGst, toPaise } from './orders';
import { getGstRate } from './products';

/** The sums on a bill and in the GST summary. No React and no database calls. */

const sumOf = (rows, getValue) => toPaise(rows.reduce((sum, row) => sum + getValue(row), 0));

export const getHsn = ({ product, variant }) => product?.hsn_code || variant?.hsn_code || '';

/** Nobody chose this product's GST rate, so the 18% that every size starts with is used. */
export const hasNoGstRate = ({ product, variant }) => product != null && product.gst_rate == null && Number(variant?.gst_rate) > 0;

/**
 * An order's lines with their share of the discount and their GST.
 * Orders made here have GST inside the prices; the older website could add it on top.
 */
export function getTaxLines(order, items) {
  const totals = describeTotals(order, items);
  const share = totals.items > 0 ? Math.max(0, totals.items - totals.discount) / totals.items : 0;
  return items.map((item) => {
    const rate = getGstRate(item.product, item.variant);
    const amount = toPaise((Number(item.price) || 0) * (Number(item.quantity) || 0) * share);
    const gst = totals.isGstIncluded ? getIncludedGst(amount, rate) : toPaise((amount * rate) / 100);
    return {
      id: item.id,
      productId: item.product_id,
      variantId: item.variant_id,
      name: item.product?.name?.trim() || 'Product',
      size: getSizeName(item.variant),
      hsn: getHsn(item),
      quantity: item.quantity,
      price: Number(item.price) || 0,
      rate,
      gst,
      taxable: totals.isGstIncluded ? toPaise(amount - gst) : amount,
      amount: totals.isGstIncluded ? amount : toPaise(amount + gst),
    };
  });
}

/** Within a state, half goes to the centre and half to the state. Between states it is one tax. */
export function splitGst(gst, isOtherState) {
  if (isOtherState) return { cgst: 0, sgst: 0, igst: gst };
  const cgst = toPaise(gst / 2);
  return { cgst, sgst: toPaise(gst - cgst), igst: 0 };
}

/** One row for each HSN code and rate. */
export function getTaxSummary(lines, isOtherState) {
  const groups = new Map();
  for (const line of lines) {
    const key = `${line.hsn} ${line.rate}`;
    groups.set(key, [...(groups.get(key) ?? []), line]);
  }
  return [...groups.values()]
    .map((group) => {
      const gst = sumOf(group, (line) => line.gst);
      return { hsn: group[0].hsn, rate: group[0].rate, taxable: sumOf(group, (line) => line.taxable), gst, ...splitGst(gst, isOtherState) };
    })
    .sort((a, b) => a.rate - b.rate || a.hsn.localeCompare(b.hsn));
}

/** Everything a bill prints besides names and dates. */
export function buildBill({ order, company, buyer = getBuyer(order), items }) {
  const totals = describeTotals(order, items);
  const lines = getTaxLines(order, items);
  const sellerState = getSellerState(company);
  const buyerState = getBuyerState(order, buyer);
  const isOtherState = Boolean(buyerState) && buyerState !== sellerState;
  const gst = sumOf(lines, (line) => line.gst);
  // Without a GST number the shop may not charge GST, so the bill does not mention any.
  const isRegistered = Boolean(company.gstin);
  // An older order whose tax does not match its lines keeps the tax it was saved with, in one sum.
  const hasSplit = totals.isGstIncluded || Math.abs(gst - totals.gst) < 1;
  const expected = totals.items - totals.discount + totals.delivery + (totals.isGstIncluded ? 0 : totals.gst);

  return {
    totals,
    lines,
    isOtherState,
    sellerState,
    placeOfSupply: buyerState ?? sellerState,
    isPlaceKnown: Boolean(buyerState),
    showsGst: isRegistered && hasSplit && gst > 0,
    summary: getTaxSummary(lines, isOtherState),
    gst,
    taxable: sumOf(lines, (line) => line.taxable),
    ...splitGst(gst, isOtherState),
    rounding: toPaise(totals.total - expected),
  };
}
