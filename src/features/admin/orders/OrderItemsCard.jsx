import { useState } from 'react';
import Button from '@/components/Button';
import Thumbnail from '@/components/Thumbnail';
import { CARD, CARD_TITLE, NOTE_BOX } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { cn } from '@/lib/cn';
import { countOf, formatMoney, shortId } from '@/lib/format';
import { getSizeName, getStock } from '@/lib/inventory';
import { describeTotals, isUndone } from '@/lib/orders';
import { getDamagedUnits, getKeptLines, getReturnedUnits } from '@/lib/returns';
import { getWantedUnits, returnOrderStock, takeOrderStock } from '@/services/stock';

/** What was bought, what it cost, and whether it has left the stock count. */
export default function OrderItemsCard({ order, lines, taken, onChanged }) {
  const totals = describeTotals(order, lines);
  const returned = getReturnedUnits(order.returns);
  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>Items</h2>
      <ul className="mt-3 divide-y divide-sage-200">
        {lines.map((line) => <Line key={line.id} line={line} returned={returned.get(line.id) ?? 0} />)}
        {lines.length === 0 && <li className="py-4 text-base text-stone-600">No items are listed on this order.</li>}
      </ul>

      <dl className="space-y-2 border-t border-sage-200 pt-4 text-base">
        <Amount label="Products" value={formatMoney(totals.items)} />
        {totals.discount > 0 && <Amount label="Discount" value={`−${formatMoney(totals.discount)}`} />}
        {totals.delivery > 0 && <Amount label="Delivery" value={formatMoney(totals.delivery)} />}
        {totals.gst > 0 && !totals.isGstIncluded && <Amount label="GST" value={formatMoney(totals.gst)} />}
        <div className="flex items-baseline justify-between gap-4 pt-1 font-semibold text-sage-900">
          <dt className="text-lg">Total</dt>
          <dd className="text-xl tabular-nums">{formatMoney(totals.total)}</dd>
        </div>
        {totals.gst > 0 && totals.isGstIncluded && (
          <p className="text-right text-[15px] text-stone-600">includes {formatMoney(totals.gst)} GST</p>
        )}
      </dl>

      {lines.length > 0 && <StockNote order={order} lines={lines} taken={taken} onChanged={onChanged} />}
    </section>
  );
}

function Line({ line: { product, variant, quantity, price }, returned }) {
  const size = getSizeName(variant);
  return (
    <li className="flex items-center gap-4 py-4">
      <Thumbnail src={product?.image ?? product?.images?.[0]} className="h-16 w-14" />
      <div className="min-w-0 flex-1">
        <p className="text-[17px] font-semibold leading-snug text-sage-900">
          {product?.name?.trim() || 'Product no longer listed'}
          {size && `, ${size}`}
        </p>
        <p className="mt-0.5 text-[15px] text-stone-600">
          {quantity} × {formatMoney(price)}
          {variant && `. ${countOf(getStock(variant), 'unit')} left in stock`}
        </p>
        {returned > 0 && <p className="text-[15px] font-medium text-red-800">{countOf(returned, 'unit')} came back</p>}
      </div>
      <p className="text-[17px] font-semibold tabular-nums text-sage-900">{formatMoney(quantity * price)}</p>
    </li>
  );
}

function Amount({ label, value }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-stone-600">{label}</dt>
      <dd className="tabular-nums text-sage-900">{value}</dd>
    </div>
  );
}

/** Says what this order did to the stock count and offers the step that is missing, if any. */
function StockNote({ order, lines, taken, onChanged }) {
  const { notify, notifyError, ask } = useFeedback();
  const [saving, setSaving] = useState(false);
  const number = shortId(order.id);

  // null: the movements could not be read.
  if (!taken) return <p className="mt-5 text-[15px] text-stone-600">The stock records of this order could not be loaded.</p>;

  const isOver = isUndone(order);
  const keptLines = getKeptLines(lines, order.returns);
  const wanted = isOver ? new Map() : getWantedUnits(keptLines);
  const takenUnits = [...taken.values()].reduce((sum, units) => sum + Math.max(0, units), 0);
  const missingUnits = [...wanted].reduce((sum, [id, units]) => sum + Math.max(0, units - (taken.get(id) ?? 0)), 0);
  const extraUnits = [...taken].reduce((sum, [id, units]) => sum + Math.max(0, units - (wanted.get(id) ?? 0)), 0);
  const wasPutBack = taken.size > 0 && takenUnits === 0;

  async function run(action, message) {
    setSaving(true);
    try {
      await action();
      notify(message);
      await onChanged();
    } catch (error) {
      console.error('Error changing stock:', error);
      notifyError(`The stock count did not change. ${error.message}`);
    }
    setSaving(false);
  }

  async function handleTake() {
    const isSure = await ask({
      title: `Take ${countOf(missingUnits, 'unit')} out of stock?`,
      text: 'Do this only if the products are not already off the count. The older website lowers it by itself when an order is placed there.',
      confirmLabel: 'Take from stock',
    });
    if (isSure) await run(() => takeOrderStock(order.id, number, keptLines), 'Taken out of stock.');
  }

  /** Only when saving a cancelled order or a return did not get as far as the stock. */
  const handlePutBack = () =>
    run(
      () => returnOrderStock(order.id, { reason: `${order.returns.at(-1)?.number ?? 'Cancelled'}: order #${number}`, kept: wanted, damaged: getDamagedUnits(order.returns) }),
      'Put back in stock.',
    );

  if (extraUnits > 0) {
    return (
      <div className={cn(NOTE_BOX, 'mt-5')}>
        <p>{countOf(extraUnits, 'unit')} from this order {extraUnits === 1 ? 'is' : 'are'} still counted as sold.</p>
        <Button type="button" variant="outline" disabled={saving} className="mt-3" onClick={handlePutBack}>Put back in stock</Button>
      </div>
    );
  }
  if (isOver) return <p className="mt-5 text-[15px] text-stone-600">{wasPutBack ? 'These items are no longer counted as sold.' : 'This order did not change the stock count.'}</p>;
  if (missingUnits > 0) {
    return (
      <div className={cn(NOTE_BOX, 'mt-5')}>
        <p>
          {takenUnits > 0 ? `${countOf(missingUnits, 'unit')} of this order` : 'These items'} have not been taken out of stock here. If the
          order came from the older website, its stock was lowered there already.
        </p>
        <Button type="button" variant="outline" disabled={saving} className="mt-3" onClick={handleTake}>Take from stock</Button>
      </div>
    );
  }
  if (wanted.size === 0) return <p className="mt-5 text-[15px] text-stone-600">These items have no size in the product list, so they are not counted in stock.</p>;
  return <p className="mt-5 text-[15px] text-sage-700">Taken out of stock.</p>;
}
