import { Download, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import Modal from '@/components/Modal';
import Pagination from '@/components/Pagination';
import SearchBox from '@/components/SearchBox';
import { CARD, CARD_TITLE, NOTE_BOX } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import PeriodPicker from '@/features/admin/components/PeriodPicker';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { usePeriod } from '@/features/admin/components/usePeriod';
import { useAsyncData } from '@/hooks/useAsyncData';
import { usePagination } from '@/hooks/usePagination';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { countOf, formatDate, formatMoney, shortId } from '@/lib/format';
import { getCustomerName, isDelivered, isOnTheWay } from '@/lib/orders';
import { getPaymentState, groupPayments } from '@/lib/payments';
import { attachReturns, describeReturn, getReturnPath, isBetween, RETURN_HEADERS, sumReturns, toReturnsCsv } from '@/lib/returns';
import { getOrders, getOrdersById, getReturnedOrders } from '@/services/orders';
import { getPaymentsOfOrders } from '@/services/payments';
import { getAllReturns } from '@/services/returns';
import { matchesSearch } from '../orderSearch';
import OrderTabs from '../OrderTabs';

const PAGE_SIZE = 25;
const LINK = 'focus-ring rounded font-medium text-sage-700 underline underline-offset-4 hover:text-sage-900';

/** Every return with the state of its order's money, and orders marked as returned that have no return invoice. */
async function loadReturns() {
  const returns = await getAllReturns();
  const ids = [...new Set(returns.map(({ orderId }) => orderId))];
  const [orders, payments, returnedOrders] = await Promise.all([getOrdersById(ids), getPaymentsOfOrders(ids), getReturnedOrders()]);
  const byOrder = groupPayments(payments);
  const states = new Map(attachReturns(orders, returns).map((order) => [order.id, getPaymentState(order, byOrder.get(order.id))]));
  return { returns, payments, states, uninvoiced: returnedOrders.filter(({ id }) => !states.has(id)) };
}

/** The Returns tab of the orders screen: every return invoice, and what the returns did to the accounts. */
export default function ReturnsPage() {
  const { data, loading, error, reload } = useAsyncData(loadReturns);
  const [isChoosing, setIsChoosing] = useState(false);

  return (
    <>
      <PageHeader title="Orders">
        <Button type="button" onClick={() => setIsChoosing(true)}>
          <Plus className="h-5 w-5" aria-hidden="true" /> New return
        </Button>
      </PageHeader>
      <OrderTabs />
      {loading && <Loading text="Loading returns…" shape="figures" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && <Returns data={data} />}
      {isChoosing && <ChooseOrderModal onClose={() => setIsChoosing(false)} />}
    </>
  );
}

function Returns({ data: { returns, payments, states, uninvoiced } }) {
  const period = usePeriod();
  const hasDates = Boolean(period.from && period.to);
  const shown = hasDates ? returns.filter(({ date }) => isBetween(date, period)) : [];
  const pages = usePagination(shown, PAGE_SIZE, `${period.range.startDate} ${period.range.endDate}`);
  const totals = sumReturns(shown);
  const refunds = payments.filter((row) => row.credit_amount > 0 && hasDates && isBetween(row.transaction_date, period));
  const open = [...states.values()].filter(({ toRefund }) => toRefund > 0);
  const add = (rows, getValue) => rows.reduce((sum, row) => sum + Number(getValue(row)), 0);

  return (
    <div className="space-y-5">
      {uninvoiced.length > 0 && <Uninvoiced orders={uninvoiced} />}
      <PeriodPicker period={period} />
      <section className={cn(CARD, 'p-5 sm:p-7')}>
        <h2 className="sr-only">Returns in the accounts</h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
          <Figure label="Came back" value={formatMoney(totals.value)} note={`${countOf(totals.count, 'return')}, ${countOf(totals.units, 'unit')}`} />
          <Figure label="GST in it" value={formatMoney(totals.gst)} note="Taken off your GST" />
          <Figure label="Money given back" value={formatMoney(add(refunds, (row) => row.credit_amount))} />
          <Figure label="Still to give back" value={formatMoney(add(open, ({ toRefund }) => toRefund))} note={open.length ? `On ${countOf(open.length, 'order')}, up to today` : 'Up to today'} />
        </dl>
      </section>

      <section className={cn(CARD, 'overflow-hidden')}>
        <h2 className="sr-only">Return invoices</h2>
        {shown.length > 0 ? (
          <ul className="divide-y divide-sage-200">
            {pages.visible.map((row) => <ReturnRow key={row.id} row={row} toRefund={states.get(row.orderId)?.toRefund ?? 0} />)}
          </ul>
        ) : (
          <Empty
            title={returns.length ? 'Nothing came back in this period' : 'No returns yet'}
            text="Press New return when a customer sends products back. You get a return invoice, and stock and accounts are put right."
          />
        )}
        <Pagination pages={pages} noun="returns" />
      </section>
      {shown.length > 0 && (
        <Button type="button" variant="outline" onClick={() => downloadCsv('returns', RETURN_HEADERS, toReturnsCsv(shown))}>
          <Download className="h-5 w-5" aria-hidden="true" /> Download for the accountant
        </Button>
      )}
    </div>
  );
}

function ReturnRow({ row, toRefund }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
      <div className="min-w-0 flex-1 basis-72">
        <p className="text-[17px] font-semibold text-sage-900">
          <Link to={`/admin/orders/${row.orderId}`} className="focus-ring rounded underline-offset-4 hover:underline">
            {row.buyer?.businessName || row.customer?.name || `Order #${shortId(row.orderId)}`}
          </Link>
        </p>
        <p className="text-[15px] text-stone-700">{describeReturn(row)}</p>
        <p className="text-[15px] text-stone-600">{[formatDate(row.date), `order #${shortId(row.orderId)}`, row.reason?.toLowerCase()].filter(Boolean).join(', ')}</p>
      </div>
      <div className="tabular-nums sm:w-44 sm:text-right">
        <p className="text-[17px] font-semibold text-sage-900">{formatMoney(row.value)}</p>
        <p className={cn('text-[15px]', toRefund > 0 ? 'font-medium text-red-800' : 'text-stone-600')}>
          {toRefund > 0 ? `${formatMoney(toRefund)} to give back` : 'Money settled'}
        </p>
      </div>
      <a href={getReturnPath(row)} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'outline' })}>{row.number}</a>
    </li>
  );
}

function Uninvoiced({ orders }) {
  return (
    <div className={NOTE_BOX}>
      <p>{countOf(orders.length, 'returned order')} {orders.length === 1 ? 'has' : 'have'} no return invoice yet:</p>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        {orders.map((order) => <Link key={order.id} to={`/admin/orders/${order.id}/return`} className={LINK}>#{shortId(order.id)}, {getCustomerName(order)}</Link>)}
      </p>
    </div>
  );
}

function Figure({ label, value, note }) {
  return (
    <div>
      <dt className="text-[15px] text-stone-600">{label}</dt>
      <dd className="mt-1 text-[1.75rem] font-semibold leading-none tabular-nums text-sage-900">{value}</dd>
      {note && <dd className="mt-1.5 text-[15px] text-stone-600">{note}</dd>}
    </div>
  );
}

const ORDERS_SHOWN = 8;
const loadSentOrders = async () => (await getOrders()).filter((order) => isOnTheWay(order) || isDelivered(order));

function ChooseOrderModal({ onClose }) {
  const { data: orders, loading, error, reload } = useAsyncData(loadSentOrders, []);
  const [search, setSearch] = useState('');
  const matches = orders.filter((order) => matchesSearch(order, search));

  return (
    <Modal title="Which order came back?" onClose={onClose} className="sm:max-w-xl">
      <SearchBox value={search} onChange={setSearch} label="Search orders" placeholder="Name, phone or product" className="mb-3" />
      {loading && <Loading text="Loading orders…" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && matches.length === 0 && (
        <p className="py-6 text-center text-base text-stone-600">{search ? 'No sent order matches.' : 'No order has been sent yet.'}</p>
      )}
      <ul className="divide-y divide-sage-200">
        {matches.slice(0, ORDERS_SHOWN).map((order) => (
          <li key={order.id}>
            <Link to={`/admin/orders/${order.id}/return`} className="focus-ring flex items-center justify-between gap-4 rounded px-1 py-3 hover:bg-sage-50">
              <span className="min-w-0">
                <span className="block truncate text-[17px] font-semibold text-sage-900">{getCustomerName(order)}</span>
                <span className="block text-[15px] text-stone-600">#{shortId(order.id)}, {formatDate(order.created_at)}</span>
              </span>
              <span className={cn(CARD_TITLE, 'shrink-0 font-sans text-[17px] tabular-nums text-sage-900')}>{formatMoney(order.total_amount)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {matches.length > ORDERS_SHOWN && <p className="mt-2 text-[15px] text-stone-600">{matches.length - ORDERS_SHOWN} more. Type a name to find them.</p>}
    </Modal>
  );
}
