import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import Button from '@/components/Button';
import Thumbnail from '@/components/Thumbnail';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { cn } from '@/lib/cn';
import { countOf, formatDate } from '@/lib/format';
import { getDaysToExpiry, EXPIRY_WARNING_DAYS, getMinStock, isExpired } from '@/lib/inventory';
import { removeUnits } from '@/services/stock';
import { describeExpiry, isItemLow, isItemSoldOut } from './stockItems';

function getState(item) {
  if (item.stock <= 0) return { text: item.isHidden ? 'None' : 'Sold out', color: 'text-red-800' };
  if (isItemLow(item)) return { text: 'Running low', color: 'text-saffron-900' };
  return { text: 'In stock', color: 'text-sage-700' };
}

/** One size of a product: how many there are, what expires next, and the two things to do with it. */
export default function StockRow({ item, onArrived, onFix, onSetLevel, onChanged }) {
  const { name, variant, stock, batches } = item;
  const [isOpen, setIsOpen] = useState(false);
  const state = getState(item);
  const urgent = batches.find((batch) => getDaysToExpiry(batch) <= EXPIRY_WARNING_DAYS);

  return (
    <li className="px-4 py-4 sm:px-6">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 lg:grid-cols-[auto_minmax(0,1fr)_7rem_auto]">
        <Thumbnail src={variant.products?.image} className="h-16 w-14" />
        <div className="min-w-0">
          <p className="text-[17px] font-semibold leading-snug text-sage-900">{name}</p>
          {urgent && (
            <p className={cn('mt-0.5 text-[15px]', isExpired(urgent) ? 'text-red-800' : 'text-saffron-900')}>
              {countOf(urgent.remaining, 'unit')} {isExpired(urgent) ? 'expired on' : `expire${urgent.remaining === 1 ? 's' : ''} on`} {formatDate(urgent.expiry_date)}
            </p>
          )}
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            aria-expanded={isOpen}
            aria-label={`Batches and reorder level of ${name}`}
            className="focus-ring -ml-1 mt-0.5 inline-flex min-h-8 items-center gap-1 rounded px-1 text-[15px] text-stone-600 hover:text-sage-900"
          >
            Details
            <ChevronDown className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')} aria-hidden="true" />
          </button>
        </div>
        <div className="self-start text-right lg:self-center">
          <p className={cn('text-[1.75rem] font-semibold leading-none tabular-nums', isItemSoldOut(item) ? 'text-red-800' : 'text-sage-900')}>{stock}</p>
          <p className={cn('mt-1 text-[15px] font-medium', state.color)}>{state.text}</p>
        </div>
        <div className="col-span-3 grid grid-cols-2 gap-2 lg:col-span-1 lg:flex">
          <Button type="button" variant="outline" onClick={() => onArrived(item)}>Stock arrived</Button>
          <Button type="button" variant="outline" onClick={() => onFix(item)}>Fix the count</Button>
        </div>
      </div>
      {isOpen && <Details item={item} onSetLevel={onSetLevel} onChanged={onChanged} />}
    </li>
  );
}

function Details({ item, onSetLevel, onChanged }) {
  const { variant, batches, stock } = item;
  const inBatches = batches.reduce((sum, { remaining }) => sum + remaining, 0);
  const firstToSell = batches.find((batch) => !isExpired(batch));

  return (
    <div className="mt-3 rounded-xl bg-sage-50 p-4 lg:ml-[72px]">
      <ul className="space-y-3">
        {batches.map((batch) => (
          <Batch key={batch.id} batch={batch} item={item} isFirst={batches.length > 1 && batch === firstToSell} onChanged={onChanged} />
        ))}
        {stock > inBatches && (
          <li className="text-[15px] text-stone-700">
            {countOf(stock - inBatches, 'unit')} without a batch. Use “Stock arrived” for new deliveries to keep their expiry date.
          </li>
        )}
        {stock <= 0 && <li className="text-[15px] text-stone-700">There is nothing on the shelf.</li>}
      </ul>
      <p className="mt-4 border-t border-sage-200 pt-3 text-[15px] text-stone-700">
        Counts as running low at {countOf(getMinStock(variant), 'unit')} or fewer.{' '}
        <button type="button" onClick={() => onSetLevel(item)} className="focus-ring rounded font-medium text-sage-800 underline underline-offset-4">
          Change
        </button>
      </p>
    </div>
  );
}

function Batch({ batch, item, isFirst, onChanged }) {
  const { notify, notifyError, ask } = useFeedback();
  const [saving, setSaving] = useState(false);
  const expired = isExpired(batch);

  async function handleRemove() {
    const isSure = await ask({
      title: `Take ${countOf(batch.remaining, 'expired unit')} off the shelf?`,
      text: `${item.name}, batch ${batch.batch_number}. The stock count goes down from ${item.stock} to ${item.stock - batch.remaining}.`,
      confirmLabel: 'Take them off',
    });
    if (!isSure) return;
    setSaving(true);
    try {
      await removeUnits({ variantId: item.id, units: batch.remaining, type: 'expired', reason: `Batch ${batch.batch_number} expired`, referenceId: batch.id });
      notify('Expired units taken off the count.');
      await onChanged();
    } catch (error) {
      console.error('Error removing expired units:', error);
      notifyError(`The count did not change. ${error.message}`);
    }
    setSaving(false);
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[15px]">
      <div>
        <p className="font-medium text-sage-900">
          About {countOf(batch.remaining, 'unit')} of batch {batch.batch_number}
          {isFirst && <span className="ml-2 rounded-md bg-saffron-200 px-2 py-0.5 font-medium">Sell first</span>}
        </p>
        <p className={expired ? 'text-red-800' : 'text-stone-600'}>{describeExpiry(batch)}</p>
      </div>
      {expired && <Button type="button" variant="outline" size="sm" disabled={saving} onClick={handleRemove}>Take expired off</Button>}
    </li>
  );
}
