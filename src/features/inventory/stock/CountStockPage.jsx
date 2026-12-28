import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '@/components/Button';
import Thumbnail from '@/components/Thumbnail';
import { CARD, ERROR_BOX } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { countOf } from '@/lib/format';
import { isSurprisingCount } from '@/lib/inventory';
import { setStockCount } from '@/services/stock';
import { getAllVariants } from '@/services/variants';
import { toStockItems } from './stockItems';

/** One pass along the shelf: type what is there, leave the rest empty, save once. */
export default function CountStockPage() {
  const { data: variants, loading, error, reload } = useAsyncData(getAllVariants, []);
  const { notify, ask } = useFeedback();
  const navigate = useNavigate();
  const [counts, setCounts] = useState({}); // variant id to what was typed
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState([]);

  const items = useMemo(() => toStockItems(variants, []).filter(({ isHidden }) => !isHidden), [variants]);
  const counted = items.filter(({ id }) => counts[id]);

  async function handleSubmit(event) {
    event.preventDefault();
    const surprising = counted.filter(({ id, stock }) => isSurprisingCount(stock, Number(counts[id])));
    if (surprising.length) {
      const isSure = await ask({
        title: 'Are these numbers right?',
        text: surprising.map(({ id, name, stock }) => `${name}: ${counts[id]} instead of ${stock}`).join('. '),
        confirmLabel: 'Yes, save them',
        cancelLabel: 'No, check again',
      });
      if (!isSure) return;
    }

    setSaving(true);
    const notSaved = [];
    for (const { id, name } of counted) {
      try {
        await setStockCount({ variantId: id, counted: Number(counts[id]), reason: 'Counted by hand' });
        setCounts((current) => ({ ...current, [id]: '' }));
      } catch (saveError) {
        console.error(`Error saving the count of ${name}:`, saveError);
        notSaved.push(name);
      }
    }
    setSaving(false);
    setFailed(notSaved);
    if (notSaved.length) {
      reload();
      return;
    }
    notify(`${countOf(counted.length, 'count')} saved.`);
    navigate('/admin/stock');
  }

  return (
    <>
      <PageHeader
        title="Count the shelf"
        text="Type how many of each you have. Leave a product empty if you did not count it."
        back={{ to: '/admin/stock', label: 'Stock' }}
      />
      {loading && <Loading text="Loading products…" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <form onSubmit={handleSubmit}>
          {failed.length > 0 && (
            <p role="alert" className={cn(ERROR_BOX, 'mb-4')}>
              Not saved: {failed.join(', ')}. The other counts are saved. Check your internet connection and press Save again.
            </p>
          )}
          <div className={cn(CARD, 'overflow-hidden')}>
            <ul className="divide-y divide-sage-200">
              {items.map(({ id, name, stock, variant }) => (
                <li key={id} className="flex items-center gap-4 px-4 py-3.5 sm:px-6">
                  <Thumbnail src={variant.products?.image} />
                  <label htmlFor={`count-${id}`} className="min-w-0 flex-1">
                    <span className="block text-[17px] font-semibold leading-snug text-sage-900">{name}</span>
                    <span className="block text-[15px] text-stone-600">The shop shows {stock}</span>
                  </label>
                  <input
                    id={`count-${id}`}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    disabled={saving}
                    value={counts[id] ?? ''}
                    onChange={(event) => setCounts((current) => ({ ...current, [id]: event.target.value.replace(/\D/g, '').slice(0, 5) }))}
                    className="field w-24 shrink-0 text-center text-xl font-semibold tabular-nums"
                  />
                </li>
              ))}
            </ul>
            {items.length === 0 && <Empty title="No products are on sale" />}
          </div>
          <div className="sticky bottom-16 -mx-4 mt-5 border-t border-sage-200 bg-cream px-4 py-3 sm:mx-0 sm:px-0 md:static md:border-0 md:py-0">
            <Button type="submit" size="lg" disabled={saving || !counted.length} className="w-full sm:w-auto">
              {saving ? 'Saving…' : counted.length ? `Save ${countOf(counted.length, 'count')}` : 'Save'}
            </Button>
          </div>
        </form>
      )}
    </>
  );
}
