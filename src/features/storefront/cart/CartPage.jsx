import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { PageSkeleton } from '@/components/Skeleton';
import { getOrderMessage, getQuestionUrl, getWhatsAppUrl } from '@/config/contact';
import { useCatalog } from '@/features/storefront/catalog';
import Notice from '@/features/storefront/Notice';
import { countOf } from '@/lib/format';
import { getCartItems } from '@/lib/shopOrder';
import { emptyCart, removeFromCart, useCart } from './cart';
import CartItems from './CartItems';
import CartSummary from './CartSummary';
import { getProblems, rememberDetails, tidyDetails } from './deliveryDetails';
import DeliveryForm from './DeliveryForm';
import { useDeliveryDetails } from './useDeliveryDetails';

/** Everything the shopper wants, their address, and the button that sends both on WhatsApp. */
export default function CartPage() {
  const lines = useCart();
  const { data: catalog, error, loading, reload } = useCatalog();
  const [isSent, setIsSent] = useState(false);

  if (lines.length === 0) return isSent ? <OrderSent /> : <EmptyCart />;
  if (loading) return <PageSkeleton label="Loading your cart…" />;
  if (error && catalog.products.length === 0) {
    return (
      <Notice as="h1" title="We could not load your cart" text="Your products are still in it. Check your connection and try again.">
        <Button onClick={reload}>Try again</Button>
      </Notice>
    );
  }

  const { items, missing } = getCartItems(lines, catalog.products);
  return (
    <div className="page-width py-8 sm:py-12">
      <h1 className="text-[2.75rem] font-semibold leading-none sm:text-5xl sm:leading-none">Your cart</h1>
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
  const form = useDeliveryDetails();
  const [wasTried, setWasTried] = useState(false);
  const [isOpened, setIsOpened] = useState(false);
  const problems = getProblems(form.values);

  /** Opens WhatsApp with the whole order typed. The website itself stores and sends nothing. */
  function handleSubmit(event) {
    event.preventDefault();
    const [firstProblem] = Object.keys(problems);
    if (firstProblem) {
      setWasTried(true);
      document.getElementById(form.field(firstProblem).id).focus();
      return;
    }
    rememberDetails(form.values);
    window.open(getWhatsAppUrl(getOrderMessage(items, tidyDetails(form.values))), '_blank', 'noopener');
    setIsOpened(true);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-7 grid gap-10 lg:grid-cols-12 lg:gap-16">
      <div className="space-y-10 lg:col-span-7">
        <div>
          <CartItems items={items} />
          <Link to="/shop" className={buttonClass({ variant: 'outline', className: 'mt-5' })}>Add more medicines</Link>
        </div>
        <DeliveryForm form={form} problems={wasTried ? problems : {}} />
      </div>
      <div className="lg:col-span-5">
        <CartSummary items={items} isOpened={isOpened} onSent={onSent} />
      </div>
    </form>
  );
}

function MissingNotice({ lines }) {
  return (
    <div role="status" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-saffron-100 px-4 py-3">
      <p className="text-base text-sage-900">
        {countOf(lines.length, 'product')} in your cart {lines.length === 1 ? 'is' : 'are'} no longer on sale and will not be ordered.
      </p>
      <Button type="button" variant="outline" onClick={() => removeFromCart(lines)}>Remove</Button>
    </div>
  );
}

function EmptyCart() {
  return (
    <Notice as="h1" title="Your cart is empty" text="Add as many medicines as you need, then send them to us as one order.">
      <Link to="/shop" className={buttonClass({ size: 'lg' })}>Shop medicines</Link>
    </Notice>
  );
}

function OrderSent() {
  return (
    <Notice as="h1" title="Thank you for your order" text="We will reply in WhatsApp to confirm it with you.">
      <Link to="/shop" className={buttonClass()}>Back to the shop</Link>
      <a href={getQuestionUrl()} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'outline' })}>
        Ask on WhatsApp
      </a>
    </Notice>
  );
}
