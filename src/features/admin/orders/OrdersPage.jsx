import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import Pagination from '@/components/Pagination';
import SearchBox from '@/components/SearchBox';
import FilterChips from '@/features/admin/components/FilterChips';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useAsyncData } from '@/hooks/useAsyncData';
import { usePagination } from '@/hooks/usePagination';
import { useQuietRefresh } from '@/hooks/useQuietRefresh';
import { cn } from '@/lib/cn';
import { isDelivered, isNew, isOnTheWay, isToSend, isUndone, isUnpaid } from '@/lib/orders';
import { isClosed, isWaiting } from '@/lib/whatsappRequests';
import { getOrders } from '@/services/orders';
import { readOr } from '@/services/query';
import { getOpenRequests } from '@/services/whatsapp';
import OrderList from './OrderList';
import { matchesRequest, matchesSearch } from './orderSearch';
import OrderTabs from './OrderTabs';
import RequestList from './whatsapp/RequestList';

const PAGE_SIZE = 25;

/** `isWork` filters show how many orders are waiting. `testRequest` picks the WhatsApp orders that are not recorded as a sale. */
const FILTERS = [
  { value: 'all', label: 'All', test: () => true, testRequest: (request) => !isClosed(request) },
  { value: 'new', label: 'New', test: isNew, testRequest: isWaiting, isWork: true, empty: 'No new orders waiting' },
  { value: 'to-send', label: 'To send', test: isToSend, isWork: true, empty: 'Nothing to pack or send' },
  { value: 'sent', label: 'On the way', test: isOnTheWay, isWork: true, empty: 'Nothing is on the way' },
  { value: 'unpaid', label: 'Not paid', test: isUnpaid, isWork: true, empty: 'Every order is paid' },
  { value: 'delivered', label: 'Delivered', test: isDelivered, empty: 'No delivered orders yet' },
  { value: 'cancelled', label: 'Cancelled', test: isUndone, testRequest: isClosed, empty: 'No cancelled or returned orders' },
];

const NONE = { orders: [], requests: [] };

async function loadOrders() {
  const [orders, requests] = await Promise.all([getOrders(), readOr(null, 'the WhatsApp orders', getOpenRequests())]);
  return { orders, requests: requests ?? [], isPartial: requests === null };
}

/** WhatsApp orders that could not be read again stay on the screen. */
const keepRequests = (before, now) => (now.isPartial ? { ...now, requests: before.requests } : now);

export default function OrdersPage() {
  const { data, loading, error, reload, refresh } = useAsyncData(loadOrders, NONE);
  const { orders, requests } = data;
  const [params, setParams] = useSearchParams();
  // The list of customers opens this page with one customer's number already typed.
  const [search, setSearch] = useState(() => params.get('find') ?? '');

  // The next WhatsApp order appears by itself. A shop that does not use this is not asked again and again.
  useQuietRefresh(refresh, requests.length > 0, { everyMs: 20000, merge: keepRequests });

  const filter = FILTERS.find(({ value }) => value === params.get('show')) ?? FILTERS[0];
  const matches = orders.filter((order) => filter.test(order) && matchesSearch(order, search));
  const shownRequests = requests.filter((request) => filter.testRequest?.(request) && matchesRequest(request, search));
  const countWork = ({ test, testRequest }) => orders.filter(test).length + (testRequest ? requests.filter(testRequest).length : 0);
  const pages = usePagination(matches, PAGE_SIZE, `${filter.value} ${search}`);

  // The bell opens a WhatsApp order this way: the original website has the same bell, and only knows this page.
  const requestId = params.get('request');
  if (requestId) return <Navigate to={`/admin/orders/request/${requestId}`} replace />;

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
            options={FILTERS.map((item) => ({ value: item.value, label: item.label, count: item.isWork ? countWork(item) : 0 }))}
            value={filter.value}
            onChange={(value) => setParams(value === 'all' ? {} : { show: value }, { replace: true })}
          />
          <div className={cn(CARD, 'overflow-hidden')}>
            {shownRequests.length > 0 && <RequestList requests={shownRequests} />}
            {matches.length > 0 && <OrderList orders={pages.visible} />}
            {matches.length + shownRequests.length === 0 && (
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
