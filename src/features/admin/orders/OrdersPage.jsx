import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import Pagination from '@/components/Pagination';
import SearchBox from '@/components/SearchBox';
import FilterChips from '@/features/admin/components/FilterChips';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useAsyncData } from '@/hooks/useAsyncData';
import { usePagination } from '@/hooks/usePagination';
import { cn } from '@/lib/cn';
import { isDelivered, isNew, isOnTheWay, isToSend, isUndone, isUnpaid } from '@/lib/orders';
import { getOrders } from '@/services/orders';
import OrderList from './OrderList';
import { matchesSearch } from './orderSearch';
import OrderTabs from './OrderTabs';

const PAGE_SIZE = 25;

/** `isWork` filters show how many orders are waiting. */
const FILTERS = [
  { value: 'all', label: 'All', test: () => true },
  { value: 'new', label: 'New', test: isNew, isWork: true, empty: 'No new orders waiting' },
  { value: 'to-send', label: 'To send', test: isToSend, isWork: true, empty: 'Nothing to pack or send' },
  { value: 'sent', label: 'On the way', test: isOnTheWay, isWork: true, empty: 'Nothing is on the way' },
  { value: 'unpaid', label: 'Not paid', test: isUnpaid, isWork: true, empty: 'Every order is paid' },
  { value: 'delivered', label: 'Delivered', test: isDelivered, empty: 'No delivered orders yet' },
  { value: 'cancelled', label: 'Cancelled', test: isUndone, empty: 'No cancelled or returned orders' },
];


export default function OrdersPage() {
  const { data: orders, loading, error, reload } = useAsyncData(getOrders, []);
  const [params, setParams] = useSearchParams();
  // The list of customers opens this page with one customer's number already typed.
  const [search, setSearch] = useState(() => params.get('find') ?? '');

  const filter = FILTERS.find(({ value }) => value === params.get('show')) ?? FILTERS[0];
  const matches = orders.filter((order) => filter.test(order) && matchesSearch(order, search));
  const pages = usePagination(matches, PAGE_SIZE, `${filter.value} ${search}`);

  return (
    <>
      <PageHeader title="Orders">
        <Link to="/admin/orders/new" className={buttonClass()}>
          <Plus className="h-5 w-5" aria-hidden="true" /> New sale
        </Link>
      </PageHeader>
      <OrderTabs />

      {loading && <Loading text="Loading orders…" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <>
          <SearchBox value={search} onChange={setSearch} label="Search orders" placeholder="Name, phone or product" className="max-w-xl" />
          <FilterChips
            label="Show orders"
            className="my-4"
            options={FILTERS.map(({ value, label, test, isWork }) => ({ value, label, count: isWork ? orders.filter(test).length : 0 }))}
            value={filter.value}
            onChange={(value) => setParams(value === 'all' ? {} : { show: value }, { replace: true })}
          />
          <div className={cn(CARD, 'overflow-hidden')}>
            {matches.length > 0 ? (
              <OrderList orders={pages.visible} />
            ) : (
              <NoOrders isFirst={orders.length === 0} title={search ? `Nothing found for “${search.trim()}”` : filter.empty} />
            )}
            <Pagination pages={pages} noun="orders" />
          </div>
        </>
      )}
    </>
  );
}

function NoOrders({ isFirst, title }) {
  if (!isFirst) return <Empty title={title} />;
  return (
    <Empty title="No orders yet" text="When a customer agrees to buy on WhatsApp or by phone, record it here. The stock goes down by itself.">
      <Link to="/admin/orders/new" className={buttonClass()}>Record the first sale</Link>
    </Empty>
  );
}
