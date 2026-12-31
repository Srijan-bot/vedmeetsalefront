import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useId, useRef, useState } from 'react';
import ProductCard from '@/features/storefront/ProductCard';
import SectionHeader from '@/features/storefront/SectionHeader';
import { t } from '@/i18n/language';
import { useCarousel } from './useCarousel';

const ARROW =
  'focus-ring inline-flex h-11 w-11 items-center justify-center rounded-full border border-sage-300 bg-white text-sage-900 transition-colors hover:border-sage-600 disabled:cursor-not-allowed disabled:opacity-40';

/** Swipeable row of products with arrows and screen reader announcements. */
export default function ProductSlider({ title: englishTitle, items, viewAllTo }) {
  const title = t(englishTitle);
  const headingId = useId();
  const previousButton = useRef(null);
  const nextButton = useRef(null);
  const [announcement, setAnnouncement] = useState('');

  const handleSettle = useCallback(
    (page, pageCount) => {
      setAnnouncement(t('{title}: showing group {page} of {pageCount}', { title, page: page + 1, pageCount }));
      // A focused arrow that becomes disabled would drop keyboard focus.
      if (page === 0 && document.activeElement === previousButton.current) nextButton.current?.focus();
      if (page === pageCount - 1 && document.activeElement === nextButton.current) previousButton.current?.focus();
    },
    [title],
  );
  const { trackRef, page, pageCount, goToPage } = useCarousel({ itemCount: items.length, onSettle: handleSettle });

  return (
    <section aria-roledescription="carousel" aria-labelledby={headingId}>
      <SectionHeader id={headingId} title={title} linkTo={viewAllTo} linkLabel={t('See all')}>
        {pageCount > 1 && (
          <div className="hidden items-center gap-2 sm:flex">
            <button ref={previousButton} type="button" onClick={() => goToPage(page - 1)} disabled={page === 0} aria-label={t('Previous: {title}', { title })} className={ARROW}>
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button ref={nextButton} type="button" onClick={() => goToPage(page + 1)} disabled={page === pageCount - 1} aria-label={t('Next: {title}', { title })} className={ARROW}>
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}
      </SectionHeader>

      {/* The next card always peeks in, so people see the row can be swiped */}
      <div
        ref={trackRef}
        tabIndex={0}
        role="group"
        aria-label={title}
        className="carousel-track no-scrollbar focus-ring -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 sm:-mx-6 sm:scroll-px-6 sm:gap-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0"
      >
        {items.map((item, index) => (
          <div
            key={item.id}
            role="group"
            aria-roledescription="slide"
            aria-label={t('{number} of {count}', { number: index + 1, count: items.length })}
            className="w-[44%] min-w-[150px] flex-none snap-start sm:w-[30%] lg:w-[23.2%]"
          >
            <ProductCard product={item} />
          </div>
        ))}
      </div>

      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
    </section>
  );
}
