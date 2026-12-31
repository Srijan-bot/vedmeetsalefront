import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { PageSkeleton } from '@/components/Skeleton';
import { getOrderMessage, getQuestionUrl } from '@/config/contact';
import { useCatalog } from '@/features/storefront/catalog';
import Notice from '@/features/storefront/Notice';
import { t } from '@/i18n/language';
import { getCartItems } from '@/lib/shopOrder';
import { emptyCart, removeFromCart, useCart } from './cart';
import CartItems from './CartItems';
import CartSummary from './CartSummary';
import DeliveryForm from './DeliveryForm';
import { useWhatsAppOrder } from './useWhatsAppOrder';

/** Everything the shopper wants, their address, and the button that sends both on WhatsApp. */
export default function CartPage() {
  const lines = useCart();
  const { data: catalog, error, loading, reload } = useCatalog();
  const [isSent, setIsSent] = useState(false);

  if (lines.length === 0) return isSent ? <OrderSent /> : <EmptyCart />;
  if (loading) return <PageSkeleton label={t('Loading your cart…')} />;
  if (error && catalog.products.length === 0) {
    return (
      <Notice as="h1" title={t('We could not load your cart')} text={t('Your products are still in it. Check your connection and try again.')}>
        <Button onClick={reload}>{t('Try again')}</Button>
      </Notice>
    );
  }

  const { items, missing } = getCartItems(lines, catalog.products);
  return (
    <div className="page-width py-8 sm:py-12">
      <h1 className="text-[2.75rem] font-semibold leading-none sm:text-5xl sm:leading-none">{t('Your cart')}</h1>
      {missing.length > 0 && <MissingNotice lines={missing} />}
      {items.length > 0 && (
        <OrderForm
          items={items}
          onSent={() => {
            setIsSent(true);
            emptyCart();
          }}
        />
      )}
    </div>
  );
}

function OrderForm({ items, onSent }) {
  const [hasPrescription, setHasPrescription] = useState(false);
  const { form, problems, isOpened, handleSubmit } = useWhatsAppOrder((details) => getOrderMessage(items, details, { hasPrescription }));

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-7 grid gap-10 lg:grid-cols-12 lg:gap-16">
      <div className="space-y-10 lg:col-span-7">
        <div>
          <CartItems items={items} />
          <Link to="/shop" className={buttonClass({ variant: 'outline', className: 'mt-5' })}>{t('Add more medicines')}</Link>
          <label className="mt-5 flex min-h-[44px] cursor-pointer items-center gap-3 text-base text-stone-700">
            <input
              type="checkbox"
              checked={hasPrescription}
              onChange={(event) => setHasPrescription(event.target.checked)}
              className="focus-ring h-5 w-5 shrink-0 accent-sage-800"
            />
            {t("I also have a doctor's prescription to send")}
          </label>
        </div>
        <DeliveryForm form={form} problems={problems} />
      </div>
      <div className="lg:col-span-5">
        <CartSummary items={items} hasPrescription={hasPrescription} isOpened={isOpened} onSent={onSent} />
      </div>
    </form>
  );
}

function MissingNotice({ lines }) {
  return (
    <div role="status" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-saffron-100 px-4 py-3">
      <p className="text-base text-sage-900">
        {lines.length === 1
          ? t('1 product in your cart is no longer on sale and will not be ordered.')
          : t('{count} products in your cart are no longer on sale and will not be ordered.', { count: lines.length })}
      </p>
      <Button type="button" variant="outline" onClick={() => removeFromCart(lines)}>{t('Remove')}</Button>
    </div>
  );
}

function EmptyCart() {
  return (
    <Notice as="h1" title={t('Your cart is empty')} text={t('Add as many medicines as you need, then send them to us as one order.')}>
      <Link to="/shop" className={buttonClass({ size: 'lg' })}>{t('Shop medicines')}</Link>
    </Notice>
  );
}

function OrderSent() {
  return (
    <Notice as="h1" title={t('Thank you for your order')} text={t('We will reply in WhatsApp to confirm it with you.')}>
      <Link to="/shop" className={buttonClass()}>{t('Back to the shop')}</Link>
      <a href={getQuestionUrl()} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'outline' })}>
        {t('Ask on WhatsApp')}
      </a>
    </Notice>
  );
}
