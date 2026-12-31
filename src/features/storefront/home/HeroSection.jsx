import { ArrowRight, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import herbsImage from '@/assets/herbs.jpg';
import { buttonClass } from '@/components/buttonStyles';
import Photo from '@/components/Photo';
import { getTopCategories, useStore } from '@/features/storefront/catalog';
import { t } from '@/i18n/language';

const MAX_CATEGORIES = 5;
/** The focus ring of the buttons is dark green, which cannot be seen on the photo. */
const ON_PHOTO = 'focus-visible:ring-white focus-visible:ring-offset-0';

/**
 * A photo from edge to edge with the headline from the admin Settings page on it, and the fullest categories below.
 * It looks the same in both themes, so its colours are the ones that do not change.
 */
export default function HeroSection({ categories }) {
  const { data: store } = useStore();

  return (
    <section className="relative isolate flex min-h-[35rem] flex-col justify-end overflow-hidden bg-night lg:min-h-[36rem] lg:justify-center">
      <Photo isMain src={herbsImage} className="absolute inset-x-0 top-0 -z-10 h-[62%] w-full object-cover object-[40%_50%] lg:h-full lg:object-[50%_60%]" />
      {/* Phones: dark from below. Wide screens: dark from the left, where the text is. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-t from-[#16211a] from-45% via-[#16211a]/75 via-65% to-[#16211a]/5 lg:bg-gradient-to-r lg:from-[#16211a]/95 lg:from-20% lg:via-[#16211a]/80 lg:via-45% lg:to-transparent lg:to-85%"
      />

      <div className="page-width w-full pb-8 pt-48 text-white sm:pb-12 lg:py-16">
        <h1 className="max-w-2xl text-[3.25rem] font-semibold leading-[0.96] tracking-[-0.015em] text-white sm:text-[4.5rem] xl:text-[5.5rem]">
          {t(store.heroTitle)}
        </h1>
        <p className="mt-4 max-w-md text-lg leading-relaxed text-white/90 sm:mt-5 sm:text-xl sm:leading-relaxed">{t(store.heroSubtitle)}</p>
        <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row">
          <Link to="/shop" className={buttonClass({ size: 'lg', className: `bg-saffron-400 text-ink hover:bg-saffron-300 dark:bg-saffron-400 dark:hover:bg-[#ffd27a] ${ON_PHOTO}` })}>
            {t('Shop medicines')}
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
          <Link to="/prescription" className={buttonClass({ variant: 'outline', size: 'lg', className: `border-white/60 bg-black/20 text-white hover:border-white hover:bg-black/40 ${ON_PHOTO}` })}>
            <FileText className="h-5 w-5" aria-hidden="true" />
            {t('Send a prescription')}
          </Link>
        </div>

        {/* The row keeps its height while the categories load, so that nothing below it moves. */}
        <nav aria-label={t('Shop by health need')} className="mt-7 min-h-[44px] lg:mt-10">
          <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:max-w-2xl lg:flex-wrap lg:overflow-visible lg:px-0">
            {getTopCategories(categories, MAX_CATEGORIES).map(({ id, name }) => (
              <li key={id} className="shrink-0">
                <Link
                  to={`/shop?category=${encodeURIComponent(id)}`}
                  className="flex h-11 items-center rounded-full bg-[rgb(255_255_255/0.16)] px-4 text-[15px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
                >
                  {t(name)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}
