import { FlaskConical, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '@/components/Button';
import { addToCart, ensureInCart, useCartQuantity } from '@/features/storefront/cart/cart';
import QuantityPicker from '@/features/storefront/cart/QuantityPicker';
import Price from '@/features/storefront/Price';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/format';
import { DELIVERY_CHARGE } from '@/lib/orders';
import { getPackSize, getPricing } from '@/lib/products';
import AskAvailability from './AskAvailability';
import Stars from './Stars';

const PROMISES = [
  { icon: ShieldCheck, text: '100% authentic, sourced directly from brands' },
  { icon: FlaskConical, text: 'Lab tested for safety' },
  { icon: Truck, text: 'Fast delivery across India' },
];

/** Name, sizes, price and the ways to order. */
export default function ProductSummary({ product, categories, variants, variant, variantName, onSelectVariant, quantity, onChangeQuantity }) {
  const intro = product.meta_description || product.short_description;
  const pricing = getPricing(product, variant);
  const packSize = variantName ?? getPackSize(product);
  const stock = (variant ?? product).stock_quantity;
  const isOutOfStock = typeof stock === 'number' && stock <= 0;

  return (
    <div className="md:sticky md:top-28">
      {product.brand && <p className="text-base text-stone-600">{product.brand}</p>}
      <h1 className="mt-1 text-[2.5rem] font-semibold leading-[1.02] tracking-[-0.01em] sm:text-5xl sm:leading-[1.02] lg:text-[3.5rem]">
        {t(product.name)}
      </h1>

      {product.reviews > 0 && product.rating > 0 && (
        <p className="mt-3 flex items-center gap-2.5 text-[15px] text-stone-600">
          <Stars rating={Math.round(product.rating)} size={18} />
          {Number(product.rating).toFixed(1)} ({t('{count} reviews', { count: product.reviews })})
        </p>
      )}

      {intro && <p className="mt-4 text-[17px] leading-relaxed text-stone-700">{t(intro)}</p>}

      {categories.length > 0 && (
        <ul aria-label={t('Health needs')} className="mt-5 flex flex-wrap gap-2">
          {categories.map(({ id, name }) => (
            <li key={id}>
              <Link
                to={`/shop?category=${encodeURIComponent(id)}`}
                className="focus-ring inline-flex min-h-[36px] items-center rounded-full bg-sage-100 px-3.5 text-[15px] text-sage-900 transition-colors hover:bg-sage-200"
              >
                {t(name)}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {variants.length > 1 && (
        <fieldset className="mt-7">
          <legend className="text-[15px] font-medium text-sage-900">{t('Size')}</legend>
          <div className="mt-2.5 flex flex-wrap gap-2.5">
            {variants.map((option) => (
              <SizeButton
                key={option.id}
                name={option.name}
                pricing={getPricing(product, option)}
                isSelected={option.id === variant?.id}
                onClick={() => onSelectVariant(option)}
              />
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-7 border-t border-sage-200 pt-6">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
          <Price {...pricing} size="lg" />
          {pricing.percent > 0 && (
            <span className="rounded-md bg-saffron-200 px-2 py-0.5 text-sm font-semibold text-sage-900">{t('{discount}% off', { discount: pricing.percent })}</span>
          )}
          {packSize && <span className="text-base text-stone-600">{t('for {size}', { size: packSize })}</span>}
        </div>
        <p className="mt-2 text-[15px] text-stone-600">
          {pricing.price > 0 && `${t('Inclusive of GST.')} `}
          <span className={cn('font-medium', isOutOfStock ? 'text-saffron-800' : 'text-sage-600')}>
            {isOutOfStock ? t('Check availability with us') : t('In stock')}
          </span>
        </p>

        {product.is_archived ? (
          <div className="mt-5"><AskAvailability product={product} /></div>
        ) : (
          <>
            <div className="mt-5 flex items-center justify-between gap-4">
              <QuantityPicker value={quantity} onChange={onChangeQuantity} />
              {pricing.price > 0 && (
                <p className="text-right text-[15px] leading-snug text-stone-600">
                  <span className="block text-lg font-semibold text-sage-900">{formatMoney(pricing.price * quantity)}</span>
                  {t('plus {amount} delivery per order', { amount: formatMoney(DELIVERY_CHARGE) })}
                </p>
              )}
            </div>
            <CartButtons product={product} variant={variant} quantity={quantity} />
          </>
        )}
      </div>

      <ul className="mt-6 space-y-2.5">
        {PROMISES.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3 text-[15px] text-stone-700">
            <Icon className="h-5 w-5 shrink-0 text-sage-600" strokeWidth={1.75} aria-hidden="true" />
            {t(text)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CartButtons({ product, variant, quantity }) {
  const navigate = useNavigate();
  const inCart = useCartQuantity(product.id, variant?.id);

  function orderNow() {
    ensureInCart(product.id, variant?.id, quantity);
    navigate('/cart');
  }

  return (
    <>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button type="button" size="lg" onClick={() => addToCart(product.id, variant?.id, quantity)}>
          <ShoppingBag className="h-5 w-5 shrink-0" aria-hidden="true" /> {t('Add to cart')}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={orderNow}>{t('Order now')}</Button>
      </div>
      <p role="status" className="mt-3 text-center text-base text-sage-900 empty:hidden">
        {inCart > 0 && (
          <>
            {t('{count} in your cart.', { count: inCart })}{' '}
            <Link to="/cart" className="focus-ring rounded font-semibold underline decoration-sage-400 underline-offset-4 hover:decoration-sage-900">
              {t('Open cart')}
            </Link>
          </>
        )}
      </p>
    </>
  );
}

function SizeButton({ name, pricing, isSelected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSelected}
      className={cn(
        'focus-ring min-h-[60px] min-w-[104px] rounded-lg border bg-white px-4 py-2 text-left transition-colors',
        isSelected ? 'border-sage-800 ring-1 ring-sage-800' : 'border-sage-300 hover:border-sage-600',
      )}
    >
      <span className="block text-[15px] font-medium text-sage-900">{name}</span>
      <Price {...pricing} size="sm" />
    </button>
  );
}
