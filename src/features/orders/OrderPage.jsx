import { FileText } from 'lucide-react';
import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import { PageSkeleton } from '@/components/Skeleton';
import Thumbnail from '@/components/Thumbnail';
import Breadcrumb from '@/features/storefront/Breadcrumb';
import Notice from '@/features/storefront/Notice';
import { useAsyncData } from '@/hooks/useAsyncData';
import { sayWhen, t } from '@/i18n/language';
import { cn } from '@/lib/cn';
import { formatMoney, shortId } from '@/lib/format';
import { getSizeName } from '@/lib/inventory';
import { describeTotals, getCustomerName, getStatusLabel, isDelivered, isOnTheWay, isPaid, isUndone } from '@/lib/orders';
import { getPhotos } from '@/lib/products';
import { getOrder, getOrderItems } from '@/services/orders';
import OrderTimeline from './OrderTimeline';

const CARD = 'rounded-2xl border border-sage-200 bg-white p-5 sm:p-7';
const CARD_TITLE = 'text-[1.625rem] font-semibold leading-tight';

/** Older orders say how they were paid in one of these words. */
const PAYMENT_METHOD_LABELS = { cod: 'Cash on delivery', upi: 'UPI', card: 'Card' };

const UNDONE_NOTICES = {
  Cancelled: {
    title: 'This order was cancelled',
    text: 'It will not be sent. If you have already paid, contact us about your refund.',
  },
  Returned: {
    title: 'This order was returned',
    text: 'We have received the products back. Contact us if you have a question about your refund.',
  },
};

async function loadOrder(id) {
  const order = await getOrder(id);
  return order && { order, items: await getOrderItems(id) };
}

/** A customer's view of one order. */
export default function OrderPage() {
  const { orderId } = useParams();
  const loader = useCallback(() => loadOrder(orderId), [orderId]);
  const { data, loading } = useAsyncData(loader);

  if (loading) return <PageSkeleton label={t('Loading your order…')} />;
  if (!data) return <OrderNotFound />;

  const { order, items } = data;
  return (
    <div className="page-width py-6 sm:py-8">
      <Breadcrumb items={[{ label: t('My account'), to: '/profile' }, { label: t('Order #{number}', { number: shortId(order.id) }) }]} />
      <OrderHeader order={order} />

      <div className="mt-8 grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-8">
        <div className="space-y-5 lg:col-span-8">
          {isUndone(order) ? <UndoneNotice {...UNDONE_NOTICES[order.status]} /> : <OrderTimeline order={order} />}
          <OrderItems items={items} />
        </div>
        <div className="space-y-5 lg:col-span-4">
          <CostSummary order={order} items={items} />
          <DeliveryAddress order={order} />
          <div className="rounded-2xl bg-sage-100/70 p-5 sm:p-7">
            <h2 className={CARD_TITLE}>{t('Need help with this order?')}</h2>
            <Link to="/contact" className={buttonClass({ variant: 'outline', className: 'mt-4 w-full' })}>{t('Contact us')}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function OrderHeader({ order }) {
  return (
    <div className="mt-5 flex flex-wrap items-end justify-between gap-5">
      <div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-[2.5rem] font-semibold leading-none sm:text-5xl sm:leading-none">{t('Order #{number}', { number: shortId(order.id) })}</h1>
          <span
            className={cn(
              'rounded-md bg-saffron-200 px-2.5 py-1 text-[15px] font-medium text-sage-900',
              isUndone(order) && 'bg-red-100 text-red-800',
              isDelivered(order) && 'bg-sage-200 text-sage-900',
            )}
          >
            {t(getStatusLabel(order.status))}
          </span>
        </div>
        <p className="mt-2 text-base text-stone-600">{t('Placed: {date}', { date: sayWhen(order.created_at) })}</p>
      </div>
      {(isOnTheWay(order) || isDelivered(order)) && (
        <a href={`/invoice/${order.id}`} target="_blank" rel="noopener noreferrer" className={buttonClass()}>
          <FileText className="h-[18px] w-[18px]" aria-hidden="true" /> {t('See the invoice')}
        </a>
      )}
    </div>
  );
}

function UndoneNotice({ title, text }) {
  return (
    <div className="rounded-2xl bg-red-50 p-5 text-red-900 sm:p-7">
      <h2 className={cn(CARD_TITLE, 'text-red-900')}>{t(title)}</h2>
      <p className="mt-2 text-base leading-relaxed">{t(text)}</p>
    </div>
  );
}

function OrderItems({ items }) {
  return (
    <section className={CARD}>
      <h2 className={CARD_TITLE}>{items.length === 1 ? t('1 item') : t('{count} items', { count: items.length })}</h2>
      <ul className="mt-3 divide-y divide-sage-200">
        {items.map((item) => {
          const details = [getSizeName(item.variant), t('Quantity {count}', { count: item.quantity })].filter(Boolean).join(', ');
          return (
            <li key={item.id} className="flex gap-4 py-4 last:pb-0">
              <Thumbnail src={getPhotos(item.product ?? {}).all[0]} className="h-24 w-20" />
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <div className="min-w-0">
                  <Link
                    to={`/product/${item.product_id}`}
                    className="focus-ring rounded text-[17px] font-semibold leading-snug text-sage-900 underline-offset-4 hover:underline"
                  >
                    {t(item.product?.name?.trim() || 'Product no longer listed')}
                  </Link>
                  <p className="mt-0.5 text-[15px] text-stone-600">{details}</p>
                </div>
                <p className="shrink-0 text-[17px] font-semibold tabular-nums text-sage-900">{formatMoney(item.price * item.quantity)}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CostSummary({ order, items }) {
  const totals = describeTotals(order, items);
  const { payment_method: method } = order;

  return (
    <section className={CARD}>
      <h2 className={CARD_TITLE}>{t('Summary')}</h2>
      <dl className="mt-4 space-y-2.5 text-base">
        <Line label={t('Products')}>{formatMoney(totals.items)}</Line>
        {totals.discount > 0 && <Line label={t('Discount')}>−{formatMoney(totals.discount)}</Line>}
        <Line label={t('Delivery')}>{totals.delivery > 0 ? formatMoney(totals.delivery) : t('Free')}</Line>
        {!totals.isGstIncluded && totals.gst > 0 && <Line label="GST">{formatMoney(totals.gst)}</Line>}
        <div className="flex items-baseline justify-between gap-4 border-t border-sage-200 pt-3 font-semibold text-sage-900">
          <dt className="text-lg">{t('Total')}</dt>
          <dd className="text-xl tabular-nums">{formatMoney(totals.total)}</dd>
        </div>
      </dl>
      {totals.isGstIncluded && totals.gst > 0 && <p className="mt-1.5 text-[15px] text-stone-600">{t('Includes {amount} GST', { amount: formatMoney(totals.gst) })}</p>}
      <dl className="mt-5 space-y-2.5 rounded-lg bg-sage-50 p-4 text-[15px]">
        <Line label={t('Payment')}>{isPaid(order) ? t('Paid') : t('Not paid yet')}</Line>
        {method && <Line label={t('Paid by')}>{t(PAYMENT_METHOD_LABELS[method.toLowerCase()] ?? method)}</Line>}
      </dl>
    </section>
  );
}

function Line({ label, children }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-stone-600">{label}</dt>
      <dd className="text-right font-medium tabular-nums text-sage-900">{children}</dd>
    </div>
  );
}

function DeliveryAddress({ order }) {
  const place = [order.city, order.zip].filter(Boolean).join(', ');
  return (
    <section className={CARD}>
      <h2 className={CARD_TITLE}>{t('Delivery address')}</h2>
      <div className="mt-3 space-y-0.5 text-base leading-relaxed text-stone-700">
        <p className="font-semibold text-sage-900">{getCustomerName(order)}</p>
        {order.address && <p>{order.address}</p>}
        {place && <p>{place}</p>}
        {!order.address && !place && <p>{t('As agreed with you on WhatsApp.')}</p>}
        {order.phone && <p className="pt-3">{order.phone}</p>}
        {order.email && <p className="break-words">{order.email}</p>}
      </div>
    </section>
  );
}

function OrderNotFound() {
  return (
    <Notice as="h1" title={t("We couldn't find this order")} text={t("Check the link, or contact us with your order number and we'll look it up.")}>
      <Link to="/profile" className={buttonClass()}>{t('Go to my account')}</Link>
      <Link to="/contact" className={buttonClass({ variant: 'outline' })}>{t('Contact us')}</Link>
    </Notice>
  );
}
