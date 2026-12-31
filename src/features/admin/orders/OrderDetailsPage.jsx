import { FileText } from 'lucide-react';
import { useCallback, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import { useAccess } from '@/features/admin/access/accessContext';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useAsyncData } from '@/hooks/useAsyncData';
import { useQuietRefresh } from '@/hooks/useQuietRefresh';
import { cn } from '@/lib/cn';
import { formatWhen, shortId } from '@/lib/format';
import { getStatusLabel } from '@/lib/orders';
import { getOrderSource } from '@/lib/orderSource';
import { getPaymentState } from '@/lib/payments';
import { getInvoiceNumber } from '@/services/invoices';
import { findOrder, getOrderLines, getStatusHistory } from '@/services/orders';
import { getOrderPayments } from '@/services/payments';
import { withReturns } from '@/services/returns';
import { getTakenByOrder } from '@/services/stock';
import { getOrderChat, getWhatsAppSettings, markRequestRead } from '@/services/whatsapp';
import BillCard from './BillCard';
import CustomerCard from './CustomerCard';
import NextStepCard from './NextStepCard';
import OrderItemsCard from './OrderItemsCard';
import OrderStatusBadge from './OrderStatusBadge';
import PaymentCard from './PaymentCard';
import ReturnsCard from './returns/ReturnsCard';
import ShippingCard from './ShippingCard';
import SourceBadge from './SourceBadge';
import ChatCard from './whatsapp/ChatCard';
import FilesCard from './whatsapp/FilesCard';

const BACK = { to: '/admin/orders', label: 'Orders' };
const NO_CHAT = { request: null, messages: [] };

const withState = (data) => ({ ...data, state: getPaymentState(data.order, data.payments) });

/**
 * The order still opens for someone who may not read stock movements, payments, returns or WhatsApp messages.
 * `failed` names the parts that could not be read.
 */
async function loadOrder(id) {
  const found = await findOrder(id);
  if (!found) return null;
  const failed = [];
  const readOr = (fallback, part, reading) =>
    reading.catch((error) => {
      console.error(`Error reading the ${part} of an order:`, error);
      failed.push(part);
      return fallback;
    });
  const [returns, lines, history, invoiceNumber, taken, payments, chat, settings] = await Promise.all([
    readOr([], 'returns', withReturns([found]).then(([order]) => order.returns)),
    getOrderLines(id),
    getStatusHistory(id),
    getInvoiceNumber(id),
    readOr(null, 'taken', getTakenByOrder(id)),
    readOr([], 'payments', getOrderPayments(id)),
    readOr(NO_CHAT, 'chat', getOrderChat(id)),
    readOr(null, 'whatsapp', getWhatsAppSettings()),
  ]);
  return withState({ order: { ...found, returns }, returns, lines, history, invoiceNumber, taken, payments, chat, whatsapp: settings?.isOn ? settings : null, failed });
}

/** After a look in the background, the parts that could not be read this time stay as they were. */
function keepParts(before, now) {
  if (!now.failed.length) return now;
  const kept = { ...now, ...Object.fromEntries(now.failed.map((part) => [part, before[part]])) };
  return withState({ ...kept, order: { ...now.order, returns: kept.returns } });
}

export default function OrderDetailsPage() {
  const { orderId } = useParams();
  const { isOn } = useAccess();
  const loader = useCallback(() => loadOrder(orderId), [orderId]);
  const { data, loading, error, reload, refresh } = useAsyncData(loader);
  // The customer's answer appears without reloading the page.
  useQuietRefresh(refresh, Boolean(data?.whatsapp && data.chat.messages.length), { merge: keepParts });

  // Every time the request is loaded, because the customer can write again while the page is open.
  const request = data?.chat.request;
  useEffect(() => {
    if (request?.is_unread) markRequestRead(request.id).catch(console.error);
  }, [request]);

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

  const { order, lines, history, invoiceNumber, taken, payments, state, chat, whatsapp } = data;
  return (
    <>
      <PageHeader
        title={`Order #${shortId(order.id)}`}
        text={formatWhen(order.created_at)}
        back={BACK}
        badge={<span className="flex flex-wrap gap-2"><OrderStatusBadge order={order} /><SourceBadge source={getOrderSource(order)} /></span>}
      >
        <a href={`/invoice/${order.id}`} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'outline' })}>
          <FileText className="h-[18px] w-[18px]" aria-hidden="true" /> Invoice
        </a>
      </PageHeader>

      <NextStepCard order={order} lines={lines} taken={taken} payment={state} messages={chat.messages} whatsapp={whatsapp} onChanged={reload} />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-8">
        <div className="min-w-0 space-y-5 lg:col-span-7">
          <OrderItemsCard order={order} lines={lines} taken={taken} onChanged={reload} />
          {chat.request && <FilesCard requestId={chat.request.id} files={chat.request.files} />}
          {order.returns.length > 0 && <ReturnsCard order={order} onChanged={reload} />}
          {isOn('shipping') && <ShippingCard order={order} lines={lines} />}
        </div>
        <div className="min-w-0 space-y-5 lg:col-span-5 lg:row-span-2">
          <CustomerCard order={order} onChanged={reload} />
          <PaymentCard order={order} payments={payments} state={state} whatsapp={whatsapp} onChanged={reload} />
          {invoiceNumber && <BillCard order={order} invoiceNumber={invoiceNumber} onChanged={reload} />}
          {history.length > 0 && <History history={history} />}
        </div>
        {/* On a phone the chat comes last, because it can be long. */}
        <div className="min-w-0 lg:col-span-7 lg:col-start-1 lg:row-start-2">
          <ChatCard request={chat.request} messages={chat.messages} isOn={Boolean(whatsapp)} onChanged={reload} />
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
