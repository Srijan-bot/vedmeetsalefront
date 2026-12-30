import { Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import Thumbnail from '@/components/Thumbnail';
import { t } from '@/i18n/language';
import { formatMoney } from '@/lib/format';
import { removeFromCart, setCartQuantity } from './cart';
import QuantityPicker from './QuantityPicker';

/** The products in the cart. `items` come from getCartItems. */
export default function CartItems({ items }) {
  return (
    <ul aria-label={t('Products in your cart')} className="divide-y divide-sage-200 border-y border-sage-200">
      {items.map((item) => (
        <CartItem key={`${item.line.productId}-${item.line.variantId}`} {...item} />
      ))}
    </ul>
  );
}

function CartItem({ product, size, price, quantity, line }) {
  const productName = t(product.name);
  const name = size ? `${productName}, ${size}` : productName;

  return (
    <li className="flex gap-4 py-5">
      <Thumbnail src={product.image} className="h-[104px] w-[84px] rounded-xl" />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to={`/product/${product.id}`}
              className="focus-ring line-clamp-2 rounded text-[17px] font-semibold leading-snug text-sage-900 decoration-sage-400 underline-offset-4 hover:underline"
            >
              {productName}
            </Link>
            <p className="mt-0.5 text-[15px] text-stone-600">
              {[size, price > 0 && t('{price} each', { price: formatMoney(price) })].filter(Boolean).join(' · ')}
            </p>
          </div>
          <p className="shrink-0 text-[17px] font-semibold tabular-nums text-sage-900">
            {price > 0 ? formatMoney(price * quantity) : t('Price on request')}
          </p>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <QuantityPicker
            value={quantity}
            onChange={(next) => setCartQuantity(line.productId, line.variantId, next)}
            label={t('Quantity of {name}', { name })}
          />
          <button
            type="button"
            onClick={() => removeFromCart([line])}
            aria-label={t('Remove {name}', { name })}
            className="focus-ring -mr-2 inline-flex h-11 items-center gap-1.5 rounded-lg px-2 text-[15px] font-medium text-stone-600 hover:text-red-700"
          >
            <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
            {t('Remove')}
          </button>
        </div>
      </div>
    </li>
  );
}
