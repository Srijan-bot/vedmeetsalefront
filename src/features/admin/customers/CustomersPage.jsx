import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import Pagination from '@/components/Pagination';
import SearchBox from '@/components/SearchBox';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useAsyncData } from '@/hooks/useAsyncData';
import { usePagination } from '@/hooks/usePagination';
import { cn } from '@/lib/cn';
import { findCustomers, getCustomers } from '@/lib/customers';
import { countOf, formatDate, formatMoney } from '@/lib/format';
import { attachReturns } from '@/lib/returns';
import { getOrderContacts } from '@/services/orders';
import { readOr } from '@/services/query';
import { getAllReturns } from '@/services/returns';

const PAGE_SIZE = 25;
const LINK = 'focus-ring rounded underline-offset-4 hover:underline';

async function loadCustomers() {
  const [orders, returns] = await Promise.all([getOrderContacts(), readOr([], 'the returns', getAllReturns())]);
  return getCustomers(attachReturns(orders, returns));
}

/** Everyone who ordered, put together from the orders. The latest order comes first. */
export default function CustomersPage() {
  const { data: customers, loading, error, reload } = useAsyncData(loadCustomers, []);
  const [search, setSearch] = useState('');
  const matches = search.trim() ? findCustomers(customers, search) : customers;
  const pages = usePagination(matches, PAGE_SIZE, search);

  return (
    <>
      <PageHeader title="Customers" text="Saved by themselves with every order." />
      {loading && <Loading text="Loading customers…" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <>
          <SearchBox value={search} onChange={setSearch} label="Search customers" placeholder="Name, phone or city" className="mb-4 max-w-xl" />
          <div className={cn(CARD, 'overflow-hidden')}>
            {matches.length > 0 ? (
              <ul className="divide-y divide-sage-200">
                {pages.visible.map((customer) => <Customer key={customer.key} customer={customer} />)}
              </ul>
            ) : (
              <Empty
                title={search ? `Nothing found for “${search.trim()}”` : 'No customers yet'}
                text={search ? undefined : 'They appear here with their first order.'}
              />
            )}
            <Pagination pages={pages} noun="customers" />
          </div>
        </>
      )}
    </>
  );
}

function Customer({ customer }) {
  const { name, phone, city, buyer, orders, spent, lastOrder } = customer;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
      <div className="min-w-0 flex-1 basis-60">
        <p className="text-[17px] font-semibold text-sage-900">
          <Link to={`/admin/orders?find=${encodeURIComponent(phone || name)}`} className={LINK}>{name || phone}</Link>
        </p>
        <p className="text-[15px] text-stone-600">
          {phone ? <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className={LINK}>{phone}</a> : 'No number'}
          {city && `, ${city}`}
        </p>
        {buyer.businessName && <p className="text-[15px] text-stone-600">{buyer.businessName}</p>}
      </div>
      <div className="tabular-nums sm:w-52">
        <p className="text-base font-semibold text-sage-900">{formatMoney(spent)}</p>
        <p className="text-[15px] text-stone-600">{countOf(orders, 'order')}, last {formatDate(lastOrder)}</p>
      </div>
      <Link to="/admin/orders/new" state={{ customer }} className={buttonClass({ variant: 'outline' })}>
        <Plus className="h-5 w-5" aria-hidden="true" /> New sale
      </Link>
    </li>
  );
}
