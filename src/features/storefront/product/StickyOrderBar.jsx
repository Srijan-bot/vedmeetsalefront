import Price from '@/features/storefront/Price';
import WhatsAppButton from '@/features/storefront/WhatsAppButton';
import { getPricing } from '@/lib/products';

/** Phones: keeps the price and the order button in reach while reading. */
export default function StickyOrderBar({ product, variant, variantName, quantity }) {
  const pricing = getPricing(product, variant);
  const showsQuantity = quantity > 1 && pricing.price > 0;

  return (
    <div className="order-bar fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-sage-200 bg-cream px-4 py-3 md:hidden">
      <span className="flex items-baseline gap-x-1.5">
        <Price {...pricing} original={showsQuantity ? null : pricing.original} />
        {showsQuantity && <span className="text-base text-stone-600">× {quantity}</span>}
      </span>
      <div className="min-w-0 flex-1">
        <WhatsAppButton product={product} variant={variant} variantName={variantName} quantity={quantity} size="lg" />
      </div>
    </div>
  );
}
