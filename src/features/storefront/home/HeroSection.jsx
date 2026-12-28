import { Link } from 'react-router-dom';
import herbsImage from '@/assets/herbs.jpg';
import { buttonClass } from '@/components/buttonStyles';
import { getGeneralOrderUrl } from '@/config/contact';
import { useStore } from '@/features/storefront/catalog';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { getPhotos, getPricing } from '@/lib/products';
import { getHeroProducts } from './homeSections';

/** Headline from the admin Settings page beside photos of three products that can be opened. */
export default function HeroSection({ products, loading }) {
  const { data: store } = useStore();

  return (
    <section className="bg-sage-100/60">
      <div className="page-width grid items-center gap-8 py-8 sm:py-12 lg:grid-cols-12 lg:gap-12 lg:py-14">
        <div className="lg:col-span-5">
          <h1 className="text-[3rem] font-semibold leading-[0.98] tracking-[-0.015em] sm:text-[4rem] xl:text-[4.75rem]">
            {store.heroTitle}
          </h1>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-stone-700 sm:mt-6 sm:text-xl sm:leading-relaxed">
            {store.heroSubtitle}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row">
            <Link to="/shop" className={buttonClass({ size: 'lg' })}>Shop medicines</Link>
            <a
              href={getGeneralOrderUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass({ variant: 'outline', size: 'lg' })}
            >
              <WhatsAppIcon className="h-5 w-5 text-green-700" />
              Order on WhatsApp
            </a>
          </div>
        </div>

        <div className="lg:col-span-7">
          <HeroPhotos products={getHeroProducts(products)} loading={loading} />
        </div>
      </div>
    </section>
  );
}

function HeroPhotos({ products, loading }) {
  if (!loading && products.length < 3) {
    return <img src={herbsImage} alt="" className="aspect-[3/2] w-full rounded-2xl object-cover" />;
  }

  // One tall photo and two stacked ones, in a frame whose height never changes while loading.
  return (
    <ul className="grid aspect-[5/4] grid-cols-5 grid-rows-2 gap-3 sm:gap-4">
      {(loading ? [null, null, null] : products).map((product, index) => (
        <li key={product?.id ?? index} className={cn('min-h-0', index === 0 ? 'col-span-3 row-span-2' : 'col-span-2')}>
          {product ? (
            <HeroPhoto product={product} isLarge={index === 0} />
          ) : (
            <div className="h-full animate-pulse rounded-2xl bg-sage-200/60" />
          )}
        </li>
      ))}
    </ul>
  );
}

function HeroPhoto({ product, isLarge }) {
  const { price } = getPricing(product);
  return (
    <Link
      to={`/product/${product.id}`}
      className="focus-ring group relative block h-full overflow-hidden rounded-2xl bg-sage-200/60"
    >
      <img
        src={getPhotos(product).styled}
        alt=""
        fetchPriority={isLarge ? 'high' : 'auto'}
        decoding="async"
        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
      />
      <span
        className={cn(
          'absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-baseline gap-2.5 rounded-lg bg-white px-3 py-1.5 text-[15px] leading-snug sm:bottom-3 sm:left-3 sm:max-w-[calc(100%-1.5rem)]',
          !isLarge && 'max-sm:sr-only',
        )}
      >
        <span className="min-w-0 truncate font-medium text-sage-900">{product.name}</span>
        {price > 0 && <span className="shrink-0 text-stone-600">{formatPrice(price)}</span>}
      </span>
    </Link>
  );
}
