import { ChevronRight, Plus } from 'lucide-react';
import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import { useAccess } from '@/features/admin/access/accessContext';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { getNavGroups, SALES_ROLES } from '@/features/admin/layout/adminNav';
import OrderList from '@/features/admin/orders/OrderList';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { attachReturns } from '@/lib/returns';
import { getSuppliers } from '@/lib/suppliers';
import { getSupplierEntries } from '@/services/accounting';
import { getLeads } from '@/services/leads';
import { getOrders } from '@/services/orders';
import { readOr } from '@/services/query';
import { getAllReturns } from '@/services/returns';
import { getAllBatches } from '@/services/stock';
import { getAllVariants } from '@/services/variants';
import { getOpenRequests } from '@/services/whatsapp';
import { describeChange, describeSales, getMonthSales, getTasks } from './homeTasks';

const RECENT_ORDERS = 5;
const TEXT_LINK = 'focus-ring rounded text-[15px] font-medium text-sage-700 underline underline-offset-4 hover:text-sage-900';

const getToday = () => new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

/** The first screen after signing in: what is waiting, how sales are going, and the latest orders. */
export default function AdminHomePage() {
  const { role } = useAccess();
  return SALES_ROLES.includes(role) ? <SalesHome /> : <OtherHome />;
}

function SalesHome() {
  const { isAdmin } = useAccess();

  // Agents handle orders. Stock, suppliers and call requests are for admins.
  const loadHome = useCallback(async () => {
    const [orders, returns, requests, leads, variants, batches, supplierEntries] = await Promise.all([
      getOrders(),
      readOr([], 'the returns', getAllReturns()),
      readOr([], 'the WhatsApp orders', getOpenRequests()),
      ...(isAdmin ? [getLeads(), getAllVariants(), getAllBatches(), readOr([], 'the suppliers', getSupplierEntries())] : [[], [], [], []]),
    ]);
    return { orders: attachReturns(orders, returns), returns, requests, leads, variants, batches, suppliers: getSuppliers(supplierEntries) };
  }, [isAdmin]);
  const { data, loading, error, reload } = useAsyncData(loadHome);

  return (
    <>
      <PageHeader title="Today" text={getToday()}>
        <Link to="/admin/orders/new" className={buttonClass({ size: 'lg' })}>
          <Plus className="h-5 w-5" aria-hidden="true" /> New sale
        </Link>
      </PageHeader>

      {loading && <Loading shape="figures" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-8">
          <TaskList tasks={getTasks(data)} className="lg:col-span-7" />
          <MonthCard orders={data.orders} returns={data.returns} hasReport={isAdmin} className="lg:col-span-5" />
          <section className={cn(CARD, 'overflow-hidden lg:col-span-12')}>
            <div className="flex items-baseline justify-between gap-4 px-4 pb-1 pt-5 sm:px-6">
              <h2 className={CARD_TITLE}>Latest orders</h2>
              {data.orders.length > RECENT_ORDERS && <Link to="/admin/orders" className={TEXT_LINK}>All orders</Link>}
            </div>
            {data.orders.length > 0 ? (
              <OrderList orders={data.orders.slice(0, RECENT_ORDERS)} />
            ) : (
              <Empty title="No orders yet" text="When a customer agrees to buy on WhatsApp or by phone, press New sale. The stock goes down by itself." />
            )}
          </section>
        </div>
      )}
    </>
  );
}

function TaskList({ tasks, className }) {
  return (
    <section className={cn(CARD, 'overflow-hidden', className)}>
      <h2 className={cn(CARD_TITLE, 'px-4 pb-1 pt-5 sm:px-6')}>To do</h2>
      {tasks.length === 0 && <Empty title="Nothing is waiting" text="New orders, unpaid orders and products that run low show up here." />}
      <ul className="divide-y divide-sage-200">
        {tasks.map(({ path, count, label, note }) => (
          <li key={path}>
            <Link
              to={path}
              className="flex min-h-[4.5rem] items-center gap-4 px-4 py-3 transition-colors hover:bg-sage-50 focus-visible:bg-sage-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sage-600 sm:px-6"
            >
              <span className="flex h-11 min-w-11 shrink-0 items-center justify-center rounded-lg bg-saffron-100 px-2 text-xl font-semibold tabular-nums text-sage-900">
                {count}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold leading-snug text-sage-900">{label}</span>
                {note && <span className="block text-[15px] text-stone-600">{note}</span>}
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-sage-600" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MonthCard({ orders, returns, hasReport, className }) {
  const sales = getMonthSales(orders, returns);
  const change = describeChange(sales);
  return (
    <section className={cn(CARD, 'p-5 sm:p-7', className)}>
      <h2 className={CARD_TITLE}>Sales this month</h2>
      <p className="mt-4 text-[2.75rem] font-semibold leading-none tabular-nums text-sage-900">
        {formatPrice(sales.current.total)}
      </p>
      <p className="mt-2 text-base text-stone-600">{describeSales(sales.current)}</p>
      {change && <p className="mt-1 text-base text-stone-600">{change}</p>}
      {hasReport && <p className="mt-5"><Link to="/admin/sales" className={TEXT_LINK}>Open the sales report</Link></p>}
    </section>
  );
}

/** Writers and doctors do not see orders: their Home is a list of their own screens. */
function OtherHome() {
  const access = useAccess();
  const screens = getNavGroups(access).flatMap(({ items }) => items).filter(({ path }) => path !== '/admin/dashboard');

  return (
    <>
      <PageHeader title="Today" text={getToday()} />
      <section className={cn(CARD, 'overflow-hidden')}>
        {screens.length === 0 && (
          <Empty title="No screens are open for you yet" text="The screens for your work are switched off at the moment. Ask an admin to switch them on in Settings, under Extra screens." />
        )}
        <ul className="divide-y divide-sage-200">
          {screens.map(({ path, label, icon: Icon }) => (
            <li key={path}>
              <Link to={path} className="flex min-h-[4.5rem] items-center gap-4 px-4 py-3 text-[17px] font-semibold text-sage-900 hover:bg-sage-50 focus-visible:bg-sage-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sage-600 sm:px-6">
                <Icon className="h-6 w-6 shrink-0 text-sage-600" aria-hidden="true" />
                <span className="flex-1">{label}</span>
                <ChevronRight className="h-5 w-5 shrink-0 text-sage-600" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
