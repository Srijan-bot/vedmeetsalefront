import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { getWhatsAppUrl } from '@/config/contact';
import Breadcrumb from '@/features/storefront/Breadcrumb';
import { useCatalog } from '@/features/storefront/catalog';
import Notice from '@/features/storefront/Notice';
import ProductGrid, { ProductGridSkeleton } from '@/features/storefront/ProductGrid';
import { t } from '@/i18n/language';

import { FilterLists, FilterSheet } from './FilterPanel';
import {
  filterProducts,
  getActiveFilters,
  getFilterGroups,
  getFiltersFromUrl,
  getSpellingSuggestion,
  NO_FILTERS,
  SORT_OPTIONS,
} from './shopFilters';

const COLUMNS = 'lg:grid-cols-3';

/** The filters live in the page address, so a filtered list can be shared and the back button works. */
function useShopFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => getFiltersFromUrl(searchParams), [searchParams]);

  function setFilter(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value === NO_FILTERS[key]) next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  }

  return { filters, setFilter, clearFilters: () => setSearchParams({}, { replace: true }) };
}

export default function ShopPage() {
  const { data: catalog, error, loading, reload } = useCatalog();
  const { filters, setFilter, clearFilters } = useShopFilters();
  const [sheetOpen, setSheetOpen] = useState(false);

  const { visible, groups, active } = useMemo(
    () => ({
      visible: filterProducts(catalog.products, filters, catalog),
      groups: getFilterGroups(catalog, filters),
      active: getActiveFilters(catalog, filters),
    }),
    [catalog, filters],
  );
  const category = active.find(({ key }) => key === 'category');
  const lists = { groups, filters, onChange: setFilter };

  let title = category ? t(category.label) : t('All medicines');
  if (filters.search) title = t('Results for “{search}”', { search: filters.search });

  return (
    <div className="page-width py-6 sm:py-8 lg:pb-20">
      <Breadcrumb items={[{ label: t('Home'), to: '/' }, { label: t('Shop') }]} />

      <div className="mt-4 flex flex-col gap-x-6 gap-y-5 sm:mt-6 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="break-words text-[2.25rem] font-semibold leading-[1.05] sm:text-5xl sm:leading-[1.05]">{loading ? t('Medicines') : title}</h1>
          <p role="status" className="mt-2 text-base text-stone-600">
            {loading ? t('Loading…') : countMedicines(visible.length)}
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setSheetOpen(true)} className="flex-1 md:hidden">
            <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
            {t('Filters')}{active.length > 0 && ` (${active.length})`}
          </Button>
          <SortSelect value={filters.sort} onChange={(value) => setFilter('sort', value)} />
        </div>
      </div>

      <div className="mt-8 md:grid md:grid-cols-[200px_minmax(0,1fr)] md:gap-10 lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-14">
        <aside aria-label={t('Filters')} className="hidden md:block">
          <FilterLists {...lists} />
        </aside>

        <div>
          <ActiveFilters
            active={active}
            search={filters.search}
            onRemove={(key) => setFilter(key, NO_FILTERS[key])}
            onClear={clearFilters}
          />
          {loading && <ProductGridSkeleton count={6} columns={COLUMNS} />}
          {!loading && visible.length > 0 && <ProductGrid products={visible} columns={COLUMNS} />}
          {!loading && visible.length === 0 && (
            <NoResults
              error={error}
              search={filters.search}
              suggestion={getSpellingSuggestion(catalog.products, filters.search)}
              onUseSuggestion={(name) => setFilter('search', name)}
              onClear={clearFilters}
              onRetry={reload}
            />
          )}
        </div>
      </div>

      {sheetOpen && (
        <FilterSheet {...lists} resultCount={visible.length} onClear={clearFilters} onClose={() => setSheetOpen(false)} />
      )}
    </div>
  );
}

const countMedicines = (count) => (count === 1 ? t('1 medicine') : t('{count} medicines', { count }));

function SortSelect({ value, onChange }) {
  return (
    <div className="relative flex-1 md:w-56 md:flex-none">
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={t('Sort medicines')}
        className={buttonClass({ variant: 'outline', className: 'w-full cursor-pointer appearance-none justify-start pr-10' })}
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{t(option.label)}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-sage-700" aria-hidden="true" />
    </div>
  );
}

function ActiveFilters({ active, search, onRemove, onClear }) {
  const named = active.map(({ key, label }) => ({ key, label: t(label) }));
  const chips = search ? [{ key: 'search', label: `“${search}”` }, ...named] : named;
  if (chips.length === 0) return null;

  return (
    <ul aria-label={t('Filters in use')} className="mb-6 flex flex-wrap items-center gap-2">
      {chips.map(({ key, label }) => (
        <li key={key}>
          <button
            type="button"
            onClick={() => onRemove(key)}
            aria-label={t('Remove {name}', { name: label })}
            className="focus-ring inline-flex min-h-[40px] items-center gap-2 rounded-full bg-sage-200/70 pl-4 pr-3 text-[15px] font-medium text-sage-900 transition-colors hover:bg-sage-200"
          >
            {label}
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </li>
      ))}
      {chips.length > 1 && (
        <li>
          <button type="button" onClick={onClear} className="focus-ring min-h-[40px] rounded px-2 text-[15px] font-medium text-sage-800 underline underline-offset-4">
            {t('Clear all')}
          </button>
        </li>
      )}
    </ul>
  );
}

function NoResults({ error, search, suggestion, onUseSuggestion, onClear, onRetry }) {
  if (error) {
    return (
      <Notice title={t('We could not load the medicines')} text={t('Check your connection and try again.')}>
        <Button onClick={onRetry}>{t('Try again')}</Button>
      </Notice>
    );
  }

  const message = search
    ? `Hi, do you have this medicine? ${search}`
    : "Hi, I'm looking for a medicine I can't find on your website: ";
  return (
    <Notice title={t('No medicines match')} text={t('We may still be able to get it for you. Send us the name and we will check.')}>
      <a href={getWhatsAppUrl(message)} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'whatsapp' })}>
        {t('Ask on WhatsApp')}
      </a>
      {suggestion && <Button variant="outline" onClick={() => onUseSuggestion(suggestion)}>{t('Did you mean {name}?', { name: t(suggestion) })}</Button>}
      <Button variant="outline" onClick={onClear}>{t('Show all medicines')}</Button>
    </Notice>
  );
}
