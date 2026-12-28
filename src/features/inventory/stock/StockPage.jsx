import { ClipboardCheck, FilePlus2, ListChecks, PackagePlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import SearchBox from '@/components/SearchBox';
import { useAccess } from '@/features/admin/access/accessContext';
import FilterChips from '@/features/admin/components/FilterChips';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';

import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { countOf, formatMoney } from '@/lib/format';
import { getAllBatches } from '@/services/stock';
import { getAllVariants } from '@/services/variants';
import { getWarehouses } from '@/services/warehouses';
import FixCountModal from './FixCountModal';
import ReorderLevelModal from './ReorderLevelModal';
import StockArrivedModal from './StockArrivedModal';
import { CSV_HEADERS, FILTERS, matchesSearch, toCsvRow, toStockItems } from './stockItems';
import StockRow from './StockRow';
import TransferStockModal from './TransferStockModal';

const TEXT_BUTTON = 'focus-ring min-h-9 rounded text-[15px] font-medium text-sage-700 underline underline-offset-4 hover:text-sage-900';
const NOTHING_LOADED = { variants: [], batches: [], warehouses: [] };

async function loadStock() {
  const [variants, batches, warehouses] = await Promise.all([getAllVariants(), getAllBatches(), getWarehouses()]);
  return { variants, batches, warehouses };
}

export default function StockPage() {
  const { data, loading, error, reload } = useAsyncData(loadStock, NOTHING_LOADED);
  const { isOn } = useAccess();

  const [params, setParams] = useSearchParams();
  // The product form opens this page with its new product already found.
  const [search, setSearch] = useState(() => params.get('find') ?? '');
  const [openModal, setOpenModal] = useState(null); // { name, item }

  const { variants, batches } = data;
  const items = useMemo(() => toStockItems(variants, batches), [variants, batches]);
  // One storeroom is chosen silently. More are offered only while that extra screen is on.
  const warehouses = isOn('warehouses') ? data.warehouses : [];

  const filter = FILTERS.find(({ value }) => value === params.get('show')) ?? FILTERS[0];
  // A search looks through every product, hidden ones too.
  const shown = items.filter((item) => (search.trim() ? matchesSearch(item, search) : filter.test(item)));


  const open = (name) => (item) => setOpenModal({ name, item });
  const modal = { variants, warehouses, item: openModal?.item, onSaved: reload, onClose: () => setOpenModal(null) };


  return (
    <>
      <PageHeader title="Stock">
        <Link to="/admin/suppliers/purchase" className={buttonClass()}>
          <FilePlus2 className="h-5 w-5" aria-hidden="true" /> New purchase
        </Link>
        <Button type="button" variant="outline" onClick={() => open('arrived')()}>
          <PackagePlus className="h-5 w-5" aria-hidden="true" /> Stock without a bill
        </Button>
        <Link to="/admin/stock/plan" className={buttonClass({ variant: 'outline' })}>
          <ListChecks className="h-5 w-5" aria-hidden="true" /> What to order
        </Link>
        <Link to="/admin/stock/count" className={buttonClass({ variant: 'outline' })}>
          <ClipboardCheck className="h-5 w-5" aria-hidden="true" /> Count the shelf
        </Link>
      </PageHeader>

      {loading && <Loading text="Loading stock…" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <>
          <SearchBox value={search} onChange={setSearch} label="Search stock" placeholder="Product, brand or batch number" className="max-w-xl" />
          <FilterChips
            label="Show stock"
            className="my-4"
            options={FILTERS.map(({ value, label, test, isWork }) => ({ value, label, count: isWork ? items.filter(test).length : 0 }))}
            value={search.trim() ? null : filter.value}
            onChange={(value) => {
              setSearch('');
              setParams(value === 'on-sale' ? {} : { show: value }, { replace: true });
            }}
          />

          <div className={cn(CARD, 'overflow-hidden')}>
            <ul className="divide-y divide-sage-200">
              {shown.map((item) => (
                <StockRow
                  key={item.id}
                  item={item}
                  onArrived={open('arrived')}
                  onFix={open('fix')}
                  onSetLevel={open('level')}
                  onChanged={reload}
                />
              ))}
            </ul>
            {shown.length === 0 && <Empty title={search.trim() ? `Nothing found for “${search.trim()}”` : (filter.empty ?? 'No products yet')} />}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <StockValue items={shown} />
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              <Link to="/admin/stock/register" className={cn(TEXT_BUTTON, 'inline-flex items-center')}>Stock register</Link>
              <Link to="/admin/stock/history" className={cn(TEXT_BUTTON, 'inline-flex items-center')}>See every change</Link>
              {warehouses.length > 1 && <button type="button" onClick={() => open('move')()} className={TEXT_BUTTON}>Move between storerooms</button>}
              <button type="button" onClick={() => downloadCsv('stock', CSV_HEADERS, shown.map(toCsvRow))} className={TEXT_BUTTON}>Download</button>
            </div>
          </div>
        </>
      )}

      {openModal?.name === 'arrived' && <StockArrivedModal {...modal} batches={batches} />}
      {openModal?.name === 'fix' && <FixCountModal {...modal} />}
      {openModal?.name === 'level' && <ReorderLevelModal {...modal} />}
      {openModal?.name === 'move' && <TransferStockModal {...modal} />}
    </>
  );
}

/** Cost is often not filled in, so this says how much of the stock it covers. */
function StockValue({ items }) {
  const units = items.reduce((sum, { stock }) => sum + Math.max(0, stock), 0);
  const costed = items.filter(({ variant }) => variant.cost_price > 0);
  const value = costed.reduce((sum, { stock, variant }) => sum + Math.max(0, stock) * variant.cost_price, 0);
  const missing = items.length - costed.length;
  return (
    <p className="text-[15px] text-stone-600">
      {countOf(units, 'unit')} in stock
      {value > 0 && `, bought for ${formatMoney(value)}`}
      {value > 0 && missing > 0 && ` (${countOf(missing, 'product')} without a cost price not included)`}
    </p>
  );
}
