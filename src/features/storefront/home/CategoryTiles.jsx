import { Leaf } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import Photo from '@/components/Photo';
import SectionHeader from '@/features/storefront/SectionHeader';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';
import { getCategoryTiles } from './homeSections';

const TINTS = ['bg-sage-100', 'bg-saffron-100', 'bg-earth-100', 'bg-sage-200/70', 'bg-clay-100'];

/** Shop by health need: one tile for each category that has products. */
export default function CategoryTiles({ categories, products }) {
  const tiles = useMemo(
    () => getCategoryTiles(categories, products).map((tile, index) => ({ ...tile, tint: TINTS[index % TINTS.length] })),
    [categories, products],
  );

  return (
    <section aria-labelledby="health-needs">
      <SectionHeader id="health-needs" title={t('Shop by health need')} />
      {/* Phones: one swipeable row that runs to the edge of the screen */}
      <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 sm:-mx-6 sm:scroll-px-6 sm:gap-4 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
        {tiles.map(({ id, name, count, image, tint }) => (
          <li key={id} className="w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-auto">
            <Link
              to={`/shop?category=${encodeURIComponent(id)}`}
              className={cn('focus-ring group flex h-full flex-col overflow-hidden rounded-2xl', tint)}
            >
              <span className="block px-4 pb-1 pt-4 dark:pb-4 sm:px-5 sm:pt-5">
                <span className="block font-serif text-[1.375rem] font-semibold leading-[1.1] text-sage-900 underline-offset-4 group-hover:underline sm:text-2xl sm:leading-[1.1]">
                  {t(name)}
                </span>
                <span className="mt-1 block text-sm text-stone-700">
                  {count === 1 ? t('1 medicine') : t('{count} medicines', { count })}
                </span>
              </span>
              {/* The photo fades in at the top, so its backdrop has no hard edge against the tint. In the dark theme it has a frame instead. */}
              <span className={cn('mt-auto block aspect-[4/5] overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_14%)] dark:mx-2 dark:mb-2 dark:rounded-xl dark:[mask-image:none]', tint)}>
                {image ? (
                  <Photo
                    src={image}
                    className="h-full w-full object-cover mix-blend-multiply transition duration-500 ease-out group-hover:scale-105"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-sage-500">
                    <Leaf className="h-10 w-10" aria-hidden="true" />
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
