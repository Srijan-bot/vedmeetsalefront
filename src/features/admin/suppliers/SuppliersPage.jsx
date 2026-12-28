import { FilePlus2, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import SearchBox from '@/components/SearchBox';
import FilterChips from '@/features/admin/components/FilterChips';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { countOf, formatDate, formatMoney } from '@/lib/format';
import { describeBalance, describeDue, getBillsDueSoon, getSupplierPath, getSuppliers, getUnpaidBills, searchSuppliers } from '@/lib/suppliers';
import { getSupplierEntries } from '@/services/accounting';
import { SupplierModal } from './supplierModals';

const FILTERS = [
  { value: 'all', label: 'All', test: () => true },
  { value: 'owed', label: 'To pay', test: ({ balance }) => balance > 0 },
  { value: 'due', label: 'Due this week or late', test: (supplier) => getBillsDueSoon([supplier]).length > 0 },
];

const loadSuppliers = async () => getSuppliers(await getSupplierEntries());

/** Everyone the shop buys from, with what is owed. The largest debt comes first. */
export default function SuppliersPage() {
  const { data: suppliers, loading, error, reload } = useAsyncData(loadSuppliers, []);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const navigate = useNavigate();

  const filter = FILTERS.find(({ value }) => value === params.get('show')) ?? FILTERS[0];
  const shown = search.trim() ? searchSuppliers(suppliers, search) : suppliers.filter(filter.test);

  return (
    <>
      <PageHeader title="Suppliers">
        <Link to="/admin/suppliers/purchase" className={buttonClass()}>
          <FilePlus2 className="h-5 w-5" aria-hidden="true" /> New purchase
        </Link>
        <Button type="button" variant="outline" onClick={() => setIsAdding(true)}>
          <Plus className="h-5 w-5" aria-hidden="true" /> Add a supplier
        </Button>
      </PageHeader>

      {loading && <Loading text="Loading suppliers…" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && suppliers.length === 0 && (
        <div className={CARD}>
          <Empty title="No suppliers yet" text="Type in the next bill that comes with goods. The supplier, the products and their costs are remembered for the next time.">
            <Link to="/admin/suppliers/purchase" className={buttonClass()}>New purchase</Link>
          </Empty>
        </div>
      )}
      {!loading && !error && suppliers.length > 0 && (
        <>
          <Owed suppliers={suppliers} />
          <SearchBox value={search} onChange={setSearch} label="Search suppliers" placeholder="Name, phone, bill number or product" className="max-w-xl" />
          <FilterChips
            label="Show suppliers"
            className="my-4"
            options={FILTERS.map(({ value, label, test }) => ({ value, label, count: value === 'all' ? 0 : suppliers.filter(test).length }))}
            value={search.trim() ? null : filter.value}
            onChange={(value) => {
              setSearch('');
              setParams(value === 'all' ? {} : { show: value }, { replace: true });
            }}
          />
          <div className={cn(CARD, 'overflow-hidden')}>
            <ul className="divide-y divide-sage-200">
              {shown.map((supplier) => <SupplierRow key={supplier.key} supplier={supplier} />)}
            </ul>
            {shown.length === 0 && <Empty title={search.trim() ? `Nothing found for “${search.trim()}”` : 'Nothing to pay here'} />}
          </div>
        </>
      )}

      {isAdding && <SupplierModal suppliers={suppliers} onSaved={(name) => navigate(getSupplierPath(name))} onClose={() => setIsAdding(false)} />}
    </>
  );
}

function Owed({ suppliers }) {
  const owing = suppliers.filter(({ balance }) => balance > 0);
  const total = owing.reduce((sum, { balance }) => sum + balance, 0);
  const late = suppliers.reduce((sum, supplier) => sum + supplier.late, 0);
  return (
    <div className="mb-5">
      <p className="font-display text-3xl font-semibold tabular-nums text-sage-900">{total > 0 ? formatMoney(total) : 'All paid'}</p>
      {total > 0 && (
        <p className="text-base text-stone-600">
          to pay to {countOf(owing.length, 'supplier')}
          {late > 0 && <span className="font-medium text-red-800">, {formatMoney(late)} of it is late</span>}
        </p>
      )}
    </div>
  );
}

function SupplierRow({ supplier }) {
  const { name, details, bills, balance } = supplier;
  const [urgent] = getUnpaidBills(supplier);
  return (
    <li>
      <Link
        to={getSupplierPath(name)}
        className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-4 transition-colors hover:bg-sage-50 focus-visible:bg-sage-100 focus-visible:outline-none sm:px-6"
      >
        <span className="min-w-0 flex-1 basis-60">
          <span className="block text-[17px] font-semibold text-sage-900">{name}</span>
          <span className="block text-[15px] text-stone-600">
            {[details.phone, bills.length > 0 ? `last bill ${formatDate(bills[0].date)}` : 'no bills yet'].filter(Boolean).join(', ')}
          </span>
        </span>
        <span className="tabular-nums sm:text-right">
          <span className={cn('block text-base', balance > 0 ? 'font-semibold text-sage-900' : 'text-stone-600')}>{describeBalance(balance)}</span>
          {urgent && balance > 0 && (
            <span className={cn('block text-[15px]', urgent.isLate ? 'font-medium text-red-800' : 'text-stone-600')}>{describeDue(urgent)}</span>
          )}
        </span>
      </Link>
    </li>
  );
}
