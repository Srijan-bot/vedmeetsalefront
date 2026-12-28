import { FileText } from 'lucide-react';
import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import { useAccess } from '@/features/admin/access/accessContext';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { formatWhen, shortId } from '@/lib/format';
import { getStatusLabel } from '@/lib/orders';
import { getPaymentState } from '@/lib/payments';
import { getInvoiceNumber } from '@/services/invoices';
import { getOrder, getOrderLines, getStatusHistory } from '@/services/orders';
import { getOrderPayments } from '@/services/payments';
import { readOr } from '@/services/query';
import { withReturnsIfAllowed } from '@/services/returns';
import { getTakenByOrder } from '@/services/stock';
import BillCard from './BillCard';
import CustomerCard from './CustomerCard';
import NextStepCard from './NextStepCard';
import OrderItemsCard from './OrderItemsCard';
import OrderStatusBadge from './OrderStatusBadge';
import PaymentCard from './PaymentCard';
import ReturnsCard from './returns/ReturnsCard';
import ShippingCard from './ShippingCard';

const BACK = { to: '/admin/orders', label: 'Orders' };

/** The order still opens for someone who may not read stock movements, payments or returns. */
async function loadOrder(id) {
  const found = await getOrder(id);
  if (!found) return null;
  const [[order], lines, history, invoiceNumber, taken, payments] = await Promise.all([
    withReturnsIfAllowed([found]),
    getOrderLines(id),
    getStatusHistory(id),
    getInvoiceNumber(id),
    readOr(null, 'the stock movements of an order', getTakenByOrder(id)),
    readOr([], 'the payments of an order', getOrderPayments(id)),
  ]);
  return { order, lines, history, invoiceNumber, taken, payments, state: getPaymentState(order, payments) };
}

export default function OrderDetailsPage() {
  const { orderId } = useParams();
  const { isOn } = useAccess();
  const loader = useCallback(() => loadOrder(orderId), [orderId]);
  const { data, loading, error, reload } = useAsyncData(loader);

  if (loading) return <Loading text="Loading the order…" shape="details" />;
  if (!data) {
    return (
      <>
        <PageHeader title="Order" back={BACK} />
        {error ? <LoadFailed onRetry={reload} /> : (
          <div className={CARD}>
            <Empty title="This order was not found" text="It may have been removed, or the link may be wrong.">
              <Link to="/admin/orders" className={buttonClass()}>See all orders</Link>
            </Empty>
          </div>
        )}
      </>
    );
  }

  const { order, lines, history, invoiceNumber, taken, payments, state } = data;
  return (
    <>
      <PageHeader
        title={`Order #${shortId(order.id)}`}
        text={formatWhen(order.created_at)}
        back={BACK}
        badge={<OrderStatusBadge order={order} />}
      >
        <a href={`/invoice/${order.id}`} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'outline' })}>
          <FileText className="h-[18px] w-[18px]" aria-hidden="true" /> Invoice
        </a>
      </PageHeader>

      <NextStepCard order={order} lines={lines} taken={taken} payment={state} onChanged={reload} />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-8">
        <div className="space-y-5 lg:col-span-7">
          <OrderItemsCard order={order} lines={lines} taken={taken} onChanged={reload} />
          {order.returns.length > 0 && <ReturnsCard order={order} onChanged={reload} />}
          {isOn('shipping') && <ShippingCard order={order} lines={lines} />}
        </div>
        <div className="space-y-5 lg:col-span-5">
          <CustomerCard order={order} onChanged={reload} />
          <PaymentCard order={order} payments={payments} state={state} onChanged={reload} />
          {invoiceNumber && <BillCard order={order} invoiceNumber={invoiceNumber} onChanged={reload} />}
          {history.length > 0 && <History history={history} />}
        </div>
      </div>
    </>
  );
}

function History({ history }) {
  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>History</h2>
      <ol className="mt-3 space-y-1.5 text-base">
        {history.map((entry) => (
          <li key={entry.id ?? `${entry.new_status}${entry.changed_at}`} className="flex justify-between gap-4">
            <span className="text-sage-900">{getStatusLabel(entry.new_status)}</span>
            <span className="text-right text-stone-600">{formatWhen(entry.changed_at)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
