import { Leaf, Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Photo from '@/components/Photo';
import { t } from '@/i18n/language';
import { getDiscountPercent, getPackSize, getPhotos, getPricing } from '@/lib/products';
import AddToCartButton from './cart/AddToCartButton';
import Price from './Price';

/** One product in any grid or slider of the shop. */
export default function ProductCard({ product }) {
  const { all, styled } = getPhotos(product);
  const discount = getDiscountPercent(product);
  const packSize = getPackSize(product);
  // The second photo only shows under a mouse, so it is only downloaded then.
  const [wasHovered, setWasHovered] = useState(false);

  return (
    <article className="group flex h-full min-w-0 flex-col">
      <Link to={`/product/${product.id}`} onMouseEnter={() => setWasHovered(true)} className="focus-ring flex flex-1 flex-col rounded-2xl">
        <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-sage-100/70">
          {all.length > 0 ? (
            // Multiply lets the tile colour through the plain backdrop, so every pack shot matches.
            <Photo src={all[0]} alt={t(product.name)} className="h-full w-full object-cover mix-blend-multiply" />
          ) : (
            <div className="flex h-full items-center justify-center text-sage-400">
              <Leaf className="h-10 w-10" aria-hidden="true" />
            </div>
          )}
          {styled && wasHovered && (
            <img
              src={styled}
              alt=""
              decoding="async"
              className="absolute inset-0 hidden h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100 [@media(hover:hover)]:block"
            />
          )}
          {discount > 0 && discount < 100 && (
            <span className="absolute left-3 top-3 rounded-md bg-saffron-300 px-2 py-0.5 text-[13px] font-semibold text-sage-900 dark:bg-saffron-400 dark:text-ink">
              {t('{discount}% off', { discount })}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col pt-3.5">
          {product.brand && <p className="truncate text-sm text-stone-600">{product.brand}</p>}
          <h3 className="mt-0.5 line-clamp-2 font-sans text-base font-semibold leading-snug text-sage-900 decoration-sage-400 underline-offset-4 group-hover:underline">
            {t(product.name)}
          </h3>
          {product.rating > 0 && product.reviews > 0 && (
            <p className="mt-1 flex items-center gap-1 text-sm text-stone-600">
              <Star className="h-3.5 w-3.5 fill-saffron-500 text-saffron-500" aria-hidden="true" />
              {Number(product.rating).toFixed(1)} ({product.reviews})
            </p>
          )}
          <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 pt-2">
            <Price {...getPricing(product)} />
            {packSize && <span className="text-sm text-stone-600">{packSize}</span>}
          </div>
        </div>
      </Link>

      <div className="mt-3">
        <AddToCartButton product={product} />
      </div>
    </article>
  );
}
