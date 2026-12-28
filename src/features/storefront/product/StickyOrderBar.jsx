import Price from '@/features/storefront/Price';
import WhatsAppButton from '@/features/storefront/WhatsAppButton';
import { getPricing } from '@/lib/products';

/** Phones: keeps the price and the order button in reach while reading. */
export default function StickyOrderBar({ product, variant, variantName }) {
  return (
    <div className="order-bar fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-sage-200 bg-cream px-4 py-3 md:hidden">
      <Price {...getPricing(product, variant)} />
      <div className="min-w-0 flex-1">
        <WhatsAppButton productId={product.id} productName={product.name} variantName={variantName} size="lg" />
      </div>
    </div>
  );
}
