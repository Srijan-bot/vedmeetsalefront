import Button from '@/components/Button';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { t } from '@/i18n/language';
import { formatMoney } from '@/lib/format';
import { getOrderTotals } from '@/lib/shopOrder';

/** What the order costs, and the button that sends it. `isOpened` is true once WhatsApp was opened with it. */
export default function CartSummary({ items, hasPrescription, isOpened, onSent }) {
  const totals = getOrderTotals(items);
  const count = items.reduce((sum, { quantity }) => sum + quantity, 0);

  return (
    <section aria-labelledby="order-total" className="rounded-2xl bg-sage-100/60 p-5 sm:p-7 lg:sticky lg:top-28">
      <h2 id="order-total" className="text-[1.75rem] font-semibold leading-tight">{t('Your order')}</h2>
      <dl className="mt-4 space-y-2.5 text-base text-stone-700">
        <Row label={count === 1 ? t('1 item') : t('{count} items', { count })} value={formatMoney(totals.items)} />
        {totals.gstByRate.map(({ rate, amount }) => (
          <Row key={rate} label={t('GST {rate}%, included in the price', { rate })} value={formatMoney(amount)} isQuiet />
        ))}
        <Row label={t('Delivery')} value={formatMoney(totals.delivery)} />
        <div className="flex items-baseline justify-between gap-4 border-t border-sage-300/70 pt-3 text-xl font-semibold text-sage-900">
          <dt>{t('Total amount')}</dt>
          <dd className="tabular-nums">{formatMoney(totals.total)}</dd>
        </div>
      </dl>
      {totals.hasUnpriced && (
        <p className="mt-3 text-[15px] leading-relaxed text-stone-700">{t('We will tell you the price of the products marked “Price on request”.')}</p>
      )}

      <Button type="submit" variant="whatsapp" size="lg" className="mt-6 w-full">
        <WhatsAppIcon className="h-5 w-5" /> {isOpened ? t('Open WhatsApp again') : t('Order on WhatsApp')}
      </Button>

      <div role="status">
        {isOpened && (
          <div className="mt-4 rounded-xl bg-white p-4">
            <p className="text-base font-semibold text-sage-900">{t('Now press send in WhatsApp')}</p>
            <p className="mt-1 text-[15px] leading-relaxed text-stone-700">
              {t('Your order reaches us only when you send the message.')}
              {hasPrescription && ` ${t('Then tap the paper clip or the + button in the chat and add a photo of your prescription.')}`}
            </p>
            <Button type="button" variant="outline" onClick={onSent} className="mt-3 w-full">{t('I have sent it')}</Button>
          </div>
        )}
      </div>
      {!isOpened && (
        <p className="mt-3 text-[15px] leading-relaxed text-stone-600">
          {t('WhatsApp opens with your products and address filled in. We confirm the order and payment with you there.')}
        </p>
      )}
    </section>
  );
}

function Row({ label, value, isQuiet = false }) {
  return (
    <div className={isQuiet ? 'flex justify-between gap-4 text-[15px] text-stone-600' : 'flex justify-between gap-4'}>
      <dt>{label}</dt>
      <dd className="shrink-0 tabular-nums">{value}</dd>
    </div>
  );
}
