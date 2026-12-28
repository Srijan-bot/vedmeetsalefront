import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import Pagination from '@/components/Pagination';
import SearchBox from '@/components/SearchBox';
import Thumbnail from '@/components/Thumbnail';
import { ROLES } from '@/config/roles';
import { useAccess } from '@/features/admin/access/accessContext';
import FilterChips from '@/features/admin/components/FilterChips';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { usePagination } from '@/hooks/usePagination';
import { cn } from '@/lib/cn';
import { countOf, formatPrice } from '@/lib/format';
import { getCategoryNames, getPhotos, getPricing, getProductStock } from '@/lib/products';
import { getProducts, setProductHidden } from '@/services/products';
import { getCategories } from '@/services/taxonomy';

const PAGE_SIZE = 25;
const TEXT_BUTTON =
  'focus-ring inline-flex min-h-9 items-center rounded text-[15px] font-medium text-sage-700 underline underline-offset-4 hover:text-sage-900 disabled:text-stone-400';

const FILTERS = [
  { value: 'on-sale', label: 'In the shop', test: (product) => !product.is_archived, empty: 'No products in the shop' },
  { value: 'hidden', label: 'Hidden', test: (product) => product.is_archived, empty: 'No hidden products' },
  { value: 'all', label: 'All', test: () => true, empty: 'No products yet' },
];

async function loadProducts() {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  return products.map((product) => ({ ...product, categoryNames: getCategoryNames(product, categories) }));
}

function matchesSearch({ name, brand, categoryNames, product_variants: sizes }, search) {
  const query = search.trim().toLowerCase();
  return [name, brand, categoryNames, ...sizes.map(({ sku }) => sku)].some((text) => text?.toLowerCase().includes(query));
}

/** "₹115", or "₹115 to ₹230" for sizes with different prices. */
function describePrice(product) {
  const { product_variants: sizes } = product;
  const pricings = sizes.length ? sizes.map((size) => getPricing(product, size)) : [getPricing(product)];
  const prices = pricings.map(({ price }) => price).filter((price) => price > 0);
  if (!prices.length) return 'Price on request';
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  return low === high ? formatPrice(low) : `${formatPrice(low)} to ${formatPrice(high)}`;
}

export default function ProductsPage() {
  const { data: products, loading, error, reload, setData } = useAsyncData(loadProducts, []);
  const { role } = useAccess();
  const { notify, notifyError } = useFeedback();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);

  const filter = FILTERS.find(({ value }) => value === params.get('show')) ?? FILTERS[0];
  // A search looks through every product, hidden ones too.
  const shown = products.filter((product) => (search.trim() ? matchesSearch(product, search) : filter.test(product)));
  const pages = usePagination(shown, PAGE_SIZE, `${filter.value} ${search}`);

  async function toggleHidden({ id, name, is_archived: isHidden }) {
    setBusyId(id);
    try {
      await setProductHidden(id, !isHidden);
      setData((current) => current.map((product) => (product.id === id ? { ...product, is_archived: !isHidden } : product)));
      notify(isHidden ? `${name.trim()} is in the shop again.` : `${name.trim()} is hidden. You find it under “Hidden”.`);
    } catch (saveError) {
      console.error('Error hiding or showing the product:', saveError);
      notifyError(`${name.trim()} was not changed. ${saveError.message}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader title="Products">
        <Link to="/admin/products/new" className={buttonClass()}>
          <Plus className="h-5 w-5" aria-hidden="true" /> Add a product
        </Link>
      </PageHeader>

      {loading && <Loading text="Loading products…" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <>
          <SearchBox value={search} onChange={setSearch} label="Search products" placeholder="Name, brand, category or code" className="max-w-xl" />
          <FilterChips
            label="Show products"
            className="my-4"
            options={FILTERS.map(({ value, label, test }) => ({ value, label, count: products.filter(test).length }))}
            value={search.trim() ? null : filter.value}
            onChange={(value) => {
              setSearch('');
              setParams(value === FILTERS[0].value ? {} : { show: value }, { replace: true });
            }}
          />
          <div className={cn(CARD, 'overflow-hidden')}>
            <ul className="divide-y divide-sage-200">
              {pages.visible.map((product) => (
                <ProductRow
                  key={product.id}
                  product={product}
                  isBusy={busyId === product.id}
                  onToggle={role === ROLES.SEO_WRITER ? null : () => toggleHidden(product)}
                />
              ))}
            </ul>
            {shown.length === 0 && <Empty title={search.trim() ? `Nothing found for “${search.trim()}”` : filter.empty} />}
            <Pagination pages={pages} noun="products" />
          </div>
        </>
      )}
    </>
  );
}

function ProductRow({ product, isBusy, onToggle }) {
  const { id, brand, categoryNames, product_variants: sizes, is_archived: isHidden } = product;
  const name = product.name.trim();
  const stock = getProductStock(product);
  const about = [brand?.trim(), categoryNames, sizes.length > 1 && countOf(sizes.length, 'size')].filter(Boolean).join(' · ');

  return (
    <li className="flex items-start gap-4 px-4 py-4 sm:items-center sm:px-6">
      <Thumbnail src={getPhotos(product).all[0]} className={cn('h-16 w-14', isHidden && 'opacity-60')} />
      <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-6">
        <div className="min-w-0 flex-1">
          <Link
            to={`/admin/products/edit/${id}`}
            className="focus-ring rounded text-[17px] font-semibold leading-snug text-sage-900 underline-offset-4 hover:underline"
          >
            {name}
          </Link>
          {about && <p className="mt-0.5 text-[15px] leading-snug text-stone-600">{about}</p>}
        </div>
        <div className="mt-1.5 sm:mt-0 sm:w-36 sm:text-right">
          <p className="text-base font-semibold text-sage-900">{describePrice(product)}</p>
          <p className={cn('text-[15px]', stock > 0 ? 'text-stone-600' : 'text-saffron-900')}>{stock > 0 ? `${stock} in stock` : 'Out of stock'}</p>
        </div>
        <div className="mt-1 flex gap-5 sm:mt-0 sm:w-32 sm:justify-end">
          <Link to={`/admin/products/edit/${id}`} aria-label={`Change ${name}`} className={TEXT_BUTTON}>Change</Link>
          {onToggle && (
            <button type="button" onClick={onToggle} disabled={isBusy} aria-label={`${isHidden ? 'Show' : 'Hide'} ${name}`} className={TEXT_BUTTON}>
              {isHidden ? 'Show' : 'Hide'}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
