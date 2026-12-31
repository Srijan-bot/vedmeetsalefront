import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '@/components/Button';
import SearchBox from '@/components/SearchBox';
import DeleteButton from '@/features/admin/components/DeleteButton';
import FilterChips from '@/features/admin/components/FilterChips';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import BrandLogo from '@/features/storefront/BrandLogo';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { getProducts } from '@/services/products';
import { deleteTaxonomy, getTaxonomy } from '@/services/taxonomy';
import TaxonomyModal from './TaxonomyModal';
import { describeDelete, describeUse, getUsers, KINDS } from './taxonomyKinds';

/** Each kind's rows by table name, and all products to see which rows are used. */
async function loadLists() {
  const [products, ...lists] = await Promise.all([getProducts(), ...KINDS.map(({ value }) => getTaxonomy(value))]);
  return { products, lists: Object.fromEntries(KINDS.map(({ value }, index) => [value, lists[index]])) };
}

/** Categories, health concerns and brands in one place. `?show=` picks the list. */
export default function CategoriesPage() {
  const { data, loading, error, reload } = useAsyncData(loadLists);
  const { notify, notifyError, ask } = useFeedback();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  /** null, or { item }: the row being changed, or no item when adding one. */
  const [editing, setEditing] = useState(null);

  const kind = KINDS.find(({ value }) => value === params.get('show')) ?? KINDS[0];
  const items = data?.lists[kind.value] ?? [];
  const query = search.trim().toLowerCase();
  const shown = items.filter(({ name }) => name.toLowerCase().includes(query));

  async function handleDelete(item) {
    const isSure = await ask({
      title: `Delete ${item.name.trim()}?`,
      text: `${describeDelete(kind.value, getUsers(kind.value, item, data.products))} This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!isSure) return;
    try {
      await deleteTaxonomy(kind.value, item.id);
      notify(`${item.name.trim()} deleted.`);
      reload();
    } catch (deleteError) {
      console.error(`Error deleting the ${kind.noun}:`, deleteError);
      notifyError(`${item.name.trim()} was not deleted. ${deleteError.message}`);
    }
  }

  return (
    <>
      <PageHeader title="Categories and brands" text={kind.text}>
        <Button type="button" onClick={() => setEditing({})} disabled={!data}>
          <Plus className="h-[18px] w-[18px]" aria-hidden="true" /> Add a {kind.noun}
        </Button>
      </PageHeader>

      <FilterChips
        label="Choose a list"
        className="mb-4"
        options={KINDS.map(({ value, label }) => ({ value, label, count: data?.lists[value].length ?? 0 }))}
        value={kind.value}
        onChange={(value) => {
          setSearch('');
          setParams(value === KINDS[0].value ? {} : { show: value }, { replace: true });
        }}
      />

      {loading && !data && <Loading />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {data && !error && (
        <>
          <SearchBox value={search} onChange={setSearch} label={`Search ${kind.label.toLowerCase()}`} placeholder="Name" className="mb-4 max-w-xl" />
          <div className={cn(CARD, 'overflow-hidden')}>
            <ul className="divide-y divide-sage-200">
              {shown.map((item) => (
                <TaxonomyRow
                  key={item.id}
                  item={item}
                  isBrand={kind.value === 'brands'}
                  users={getUsers(kind.value, item, data.products)}
                  onEdit={() => setEditing({ item })}
                  onDelete={() => handleDelete(item)}
                />
              ))}
            </ul>
            {shown.length === 0 && (
              <Empty title={query ? `Nothing found for “${search.trim()}”` : `No ${kind.label.toLowerCase()} yet`} />
            )}
          </div>
        </>
      )}

      {editing && (
        <TaxonomyModal
          kind={kind}
          item={editing.item}
          items={items}
          products={data.products}
          onSaved={reload}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function TaxonomyRow({ item, isBrand, users, onEdit, onDelete }) {
  const isShown = users.some((product) => !product.is_archived);
  return (
    <li className="flex items-center gap-4 px-4 py-3.5 sm:px-6">
      {isBrand && <BrandLogo logo={item.logo} className="h-14 w-14 shrink-0 rounded-lg border border-sage-200 bg-paper object-contain p-1" />}
      <div className="min-w-0 flex-1">
        <p className="text-[17px] font-semibold leading-snug text-sage-900">{item.name.trim()}</p>
        <p className={cn('mt-0.5 text-[15px]', isShown ? 'text-stone-600' : 'text-saffron-900')}>{describeUse(users)}</p>
      </div>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Change ${item.name.trim()}`}
        className="focus-ring min-h-9 rounded text-[15px] font-medium text-sage-700 underline underline-offset-4 hover:text-sage-900"
      >
        Change
      </button>
      <DeleteButton label={`Delete ${item.name.trim()}`} onClick={onDelete} />
    </li>
  );
}