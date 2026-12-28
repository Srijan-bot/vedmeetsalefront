import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '@/components/Button';
import SearchBox from '@/components/SearchBox';
import Thumbnail from '@/components/Thumbnail';
import { useAccess } from '@/features/admin/access/accessContext';
import FilterChips from '@/features/admin/components/FilterChips';
import { CARD, INPUT } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { countOf } from '@/lib/format';
import { getPhotos } from '@/lib/products';
import { setOffer } from '@/services/offers';
import { getProducts } from '@/services/products';
import BundlesSection from './BundlesSection';
import { describeChange, describeOffer, FILTERS, isOfferable, MAX_PERCENT } from './offerRules';

const TEXT_BUTTON = 'focus-ring min-h-9 rounded text-[15px] font-medium text-sage-700 underline underline-offset-4 hover:text-sage-900';

/** Percentages off, chosen per product. Every size of a product gets the same one. */
export default function OffersPage() {
  const { data, loading, error, reload } = useAsyncData(getProducts, []);
  const { isOn } = useAccess();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [chosenIds, setChosenIds] = useState([]);

  const products = data.filter(isOfferable);
  const filter = FILTERS.find(({ value }) => value === params.get('show')) ?? FILTERS[0];
  const query = search.trim().toLowerCase();
  const shown = products.filter((product) =>
    query ? [product.name, product.brand].some((text) => text?.toLowerCase().includes(query)) : filter.test(product),
  );
  const chosen = products.filter(({ id }) => chosenIds.includes(id));
  const isAllChosen = shown.length > 0 && shown.every(({ id }) => chosenIds.includes(id));

  const toggle = (id) => setChosenIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  return (
    <>
      <PageHeader title="Offers" text="Tick the products, type the discount, and the shop shows it at once. It applies to every size of a product." />

      {loading && <Loading text="Loading products…" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <>
          <SearchBox value={search} onChange={setSearch} label="Search products" placeholder="Name or brand" className="max-w-xl" />
          <FilterChips
            label="Show products"
            className="my-4"
            options={FILTERS.map(({ value, label, test }) => ({ value, label, count: products.filter(test).length }))}
            value={query ? null : filter.value}
            onChange={(value) => {
              setSearch('');
              setParams(value === FILTERS[0].value ? {} : { show: value }, { replace: true });
            }}
          />

          {chosen.length > 0 && (
            <OfferBar
              products={chosen}
              onDone={() => {
                setChosenIds([]);
                reload();
              }}
              onClear={() => setChosenIds([])}
            />
          )}

          <div className={cn(CARD, 'overflow-hidden')}>
            {shown.length > 1 && (
              <div className="border-b border-sage-200 px-4 py-2 sm:px-6">
                <button type="button" onClick={() => setChosenIds(isAllChosen ? [] : shown.map(({ id }) => id))} className={TEXT_BUTTON}>
                  {isAllChosen ? 'Untick all' : `Tick all ${shown.length}`}
                </button>
              </div>
            )}
            <ul className="divide-y divide-sage-200">
              {shown.map((product) => (
                <OfferRow key={product.id} product={product} isChosen={chosenIds.includes(product.id)} onToggle={() => toggle(product.id)} />
              ))}
            </ul>
            {shown.length === 0 && <Empty title={query ? `Nothing found for “${search.trim()}”` : filter.empty} />}
          </div>
        </>
      )}

      {isOn('bundles') && !loading && !error && <BundlesSection products={products} />}
    </>
  );
}

function OfferRow({ product, isChosen, onToggle }) {
  const { before, now, discount } = describeOffer(product);
  return (
    <li>
      <label className={cn('flex cursor-pointer items-center gap-4 px-4 py-4 hover:bg-sage-50 sm:px-6', isChosen && 'bg-sage-50')}>
        <input type="checkbox" checked={isChosen} onChange={onToggle} className="h-5 w-5 shrink-0 accent-sage-700" />
        <Thumbnail src={getPhotos(product).all[0]} className="h-16 w-14" />
        <span className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-6">
          <span className="block min-w-0 flex-1 text-[17px] font-semibold leading-snug text-sage-900">
            {product.name.trim()}
            {product.is_archived && <span className="ml-2 text-[15px] font-normal text-stone-600">Hidden</span>}
          </span>
          <span className="mt-1 flex flex-wrap items-baseline gap-x-2 text-base sm:mt-0">
            {discount && <s className="text-[15px] text-stone-500">{before}</s>}
            <span className="font-semibold text-sage-900">{now}</span>
            {discount && <span className="rounded-md bg-saffron-200 px-2 py-0.5 text-sm font-semibold text-sage-900">{discount}</span>}
          </span>
        </span>
      </label>
    </li>
  );
}

/** What to do with the ticked products. Stays in view while the list scrolls. */
function OfferBar({ products, onDone, onClear }) {
  const { notify, notifyError, ask } = useFeedback();
  const [typed, setTyped] = useState('');
  const [saving, setSaving] = useState(false);
  const percent = Number(typed);
  const isValid = Number.isInteger(percent) && percent >= 1 && percent <= MAX_PERCENT;
  const hasOffers = products.some((product) => describeOffer(product).discount);
  const count = countOf(products.length, 'product');

  async function save(percentage, message) {
    setSaving(true);
    try {
      await setOffer(products, percentage);
    } catch (error) {
      console.error('Error changing the offer:', error);
      notifyError(`Not every product was changed. Press the button again to finish. ${error.message}`);
      setSaving(false);
      return;
    }
    notify(message);
    onDone();
  }

  async function apply(event) {
    event.preventDefault();
    if (!isValid || saving) return;
    const isSure = await ask({
      title: `Take ${percent}% off ${count}?`,
      text: describeChange(products, percent),
      confirmLabel: `Yes, ${percent}% off`,
    });
    if (isSure) save(percent, `${percent}% off ${count}.`);
  }

  async function remove() {
    const isSure = await ask({
      title: `End the offer on ${count}?`,
      text: 'Customers see the normal price again.',
      confirmLabel: 'End the offer',
    });
    if (isSure) save(0, `The offer on ${count} has ended.`);
  }

  return (
    <form
      onSubmit={apply}
      className="sticky top-16 z-30 mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-sage-300 bg-sage-100 px-4 py-3 md:top-20 sm:px-6"
    >
      <p className="mr-auto text-base font-semibold text-sage-900">
        {count} ticked{' '}
        <button type="button" onClick={onClear} className={cn(TEXT_BUTTON, 'ml-2')}>Untick</button>
      </p>
      <div className="flex items-center gap-2">
        <input
          type="number"
          inputMode="numeric"
          min="1"
          max={MAX_PERCENT}
          step="1"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          aria-label={`Discount in percent, 1 to ${MAX_PERCENT}`}
          placeholder="10"
          className={cn(INPUT, 'w-20')}
        />
        <span className="text-base text-sage-900">% off</span>
      </div>
      <Button type="submit" disabled={!isValid || saving}>{saving ? 'Saving…' : 'Start the offer'}</Button>
      {hasOffers && <Button type="button" variant="outline" onClick={remove} disabled={saving}>End the offer</Button>}
    </form>
  );
}
