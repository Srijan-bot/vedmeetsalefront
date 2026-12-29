import { ShoppingBag } from 'lucide-react';
import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { setCartQuantity, useCartQuantity } from './cart';
import QuantityPicker from './QuantityPicker';

/** On product cards. Turns into a quantity picker once the product is in the cart. */
export default function AddToCartButton({ product }) {
  const wrapper = useRef(null);
  const sizes = product.product_variants ?? [];
  const variantId = sizes[0]?.id;
  const quantity = useCartQuantity(product.id, variantId);

  function change(next) {
    const isSwapped = (next === 0) !== (quantity === 0);
    flushSync(() => setCartQuantity(product.id, variantId, next));
    // The button and the picker replace each other: keyboard focus goes to the new one.
    if (isSwapped) wrapper.current.querySelector('button:last-of-type').focus();
  }

  if (sizes.length > 1) {
    return (
      <Link to={`/product/${product.id}`} aria-label={`Choose a size of ${product.name}`} className={buttonClass({ variant: 'outline', className: 'w-full px-2' })}>
        Choose size
      </Link>
    );
  }

  return (
    <div ref={wrapper}>
      {quantity > 0 ? (
        <QuantityPicker value={quantity} onChange={change} min={0} label={`${product.name} in your cart`} className="flex w-full border-sage-700" />
      ) : (
        <Button
          type="button"
          variant="outline"
          aria-label={`Add ${product.name} to cart`}
          onClick={() => change(1)}
          className="w-full px-2 hover:border-sage-800 hover:bg-sage-800 hover:text-white"
        >
          <ShoppingBag className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          Add to cart
        </Button>
      )}
    </div>
  );
}
