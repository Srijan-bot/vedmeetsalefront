import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { addToCart, useCartQuantity } from '@/features/storefront/cart/cart';
import Price from '@/features/storefront/Price';
import { t } from '@/i18n/language';
import { getPricing } from '@/lib/products';
import AskAvailability from './AskAvailability';

/** Phones: keeps the price and the cart in reach while reading. */
export default function StickyOrderBar({ product, variant, quantity }) {
  const pricing = getPricing(product, variant);
  const inCart = useCartQuantity(product.id, variant?.id);
  const count = inCart || quantity;
  const showsCount = count > 1 && pricing.price > 0;

  return (
    <div className="order-bar fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-sage-200 bg-cream px-4 py-3 md:hidden">
      <span className="flex items-baseline gap-x-1.5">
        <Price {...pricing} original={showsCount ? null : pricing.original} />
        {showsCount && <span className="text-base text-stone-600">× {count}</span>}
      </span>
      <div className="min-w-0 flex-1">
        <BarButton product={product} variant={variant} quantity={quantity} inCart={inCart} />
      </div>
    </div>
  );
}

function BarButton({ product, variant, quantity, inCart }) {
  if (product.is_archived) return <AskAvailability product={product} />;
  if (inCart > 0) return <Link to="/cart" className={buttonClass({ size: 'lg', className: 'w-full' })}>{t('Open cart')}</Link>;
  return (
    <Button type="button" size="lg" onClick={() => addToCart(product.id, variant?.id, quantity)} className="w-full">
      <ShoppingBag className="h-5 w-5 shrink-0" aria-hidden="true" /> {t('Add to cart')}
    </Button>
  );
}
