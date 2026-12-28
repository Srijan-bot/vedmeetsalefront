import { toDateInput } from '@/lib/format';
import { toPaise } from '@/lib/orders';
import { getSentBackLines, toStockLines } from '@/lib/purchase';
import { addSupplierPayment, removeEntry, renameSupplier, saveSupplierBill, saveSupplierDetails, saveSupplierReturn } from './accounting';
import { receiveStock, sendBackStock, undoPurchaseStock } from './stock';

/**
 * Purchase invoices: the bill in the accounts together with the goods in stock. A saved one is never edited.
 * To correct a mistake it is removed, which takes the goods out of stock again, and typed once more.
 */

const getDay = ({ date }) => toDateInput(new Date(date));

/** Removes an entry whose goods could not be counted. The first error matters more than a second one. */
const takeBack = (id) => removeEntry(id).catch((error) => console.error('Could not remove the entry again:', error));

/**
 * Saves a bill with its products, counts them into stock, then writes down what was paid already.
 * `bill` is what saveSupplierBill takes. `newHsn` is a Map of size id to an HSN code nobody had typed before.
 * Every id is made by the form, so saving again after a lost answer finishes the same purchase.
 * Returns false when everything is saved except the payment.
 */
export async function savePurchase({ bill, warehouseId, newHsn, payment }) {
  await saveSupplierBill(bill);
  try {
    await receiveStock({
      lines: toStockLines(bill.purchase, bill.date).map((line) => ({ ...line, hsn: newHsn.get(line.variantId) })),
      warehouseId,
      source: [bill.supplier, bill.number && `bill ${bill.number}`].filter(Boolean).join(', '),
      referenceId: bill.id,
    });
  } catch (error) {
    await takeBack(bill.id);
    throw error;
  }
  if (!payment) return true;
  try {
    await addSupplierPayment({ ...payment, supplier: bill.supplier, billId: bill.id });
    return true;
  } catch (error) {
    console.error('Error writing down the payment of a purchase:', error);
    return false;
  }
}

/** For a bill typed by mistake. Goods that were counted go out of stock again. Payments stay with the supplier. */
export async function removePurchase(bill) {
  if (bill.purchase) await undoPurchaseStock({ referenceId: bill.id, lines: toStockLines(bill.purchase, getDay(bill)) });
  await removeEntry(bill.id);
}

/** The stock lines of goods that go back, with the batch and cost they came with. */
function toSentBackStock(bill, lines) {
  const arrived = toStockLines(bill.purchase, getDay(bill));
  return lines.map(({ index, units }) => ({ ...arrived[index], units }));
}

/** Goods that go back to the supplier: less to pay, and out of stock. `chosen` as in getSentBackLines. */
export async function sendGoodsBack({ id, bill, chosen, date, note }) {
  const lines = getSentBackLines(bill.purchase, chosen);
  const sum = (key) => toPaise(lines.reduce((total, line) => total + line[key], 0));
  await saveSupplierReturn({ id, date, supplier: bill.supplier, billId: bill.id, note, lines, amount: sum('amount'), gst: sum('gst') });
  try {
    await sendBackStock({ lines: toSentBackStock(bill, lines), supplier: bill.supplier, referenceId: id });
  } catch (error) {
    await takeBack(id);
    throw error;
  }
}

/** For goods sent back that was written down by mistake. */
export async function removeSentBack(row, bill) {
  if (bill?.purchase) await undoPurchaseStock({ referenceId: row.id, lines: toSentBackStock(bill, row.lines), isSentBack: true });
  await removeEntry(row.id);
}

/** Saves the details of a supplier. `names` are the spellings used so far: everything moves to the new name. */
export async function saveSupplier({ id, name, details, names = [] }) {
  await saveSupplierDetails({ id, name, details });
  const others = names.filter((known) => known !== name);
  if (others.length) await renameSupplier(others, name);
}
