import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { getQuestionUrl } from '@/config/contact';
import { useCatalog } from '@/features/storefront/catalog';
import Notice from '@/features/storefront/Notice';
import ProductGrid, { ProductGridSkeleton } from '@/features/storefront/ProductGrid';
import SectionHeader from '@/features/storefront/SectionHeader';
import { t } from '@/i18n/language';

import BrandRow from './BrandRow';
import CategoryTiles from './CategoryTiles';
import HeroSection from './HeroSection';
import { getExampleProducts, getSliders, PAGE_SIZE } from './homeSections';
import HowToOrder from './HowToOrder';
import ProductSlider from './ProductSlider';
import TrustStrip from './TrustStrip';

export default function HomePage() {
  const { data: catalog, error, loading, reload } = useCatalog();

  return (
    <>
      <HeroSection categories={catalog.categories} />
      <TrustStrip />
      {loading && (
        <div className="page-width py-14 sm:py-20">
          <ProductGridSkeleton />
        </div>
      )}
      {!loading && catalog.products.length > 0 && <Catalog {...catalog} />}
      {!loading && catalog.products.length === 0 && (
        <Notice
          title={error ? t('We could not load the medicines') : t('No medicines are listed right now')}
          text={error ? t('Check your connection and try again, or order on WhatsApp.') : t('Message us to check what is available.')}
        >
          {error && <Button onClick={reload}>{t('Try again')}</Button>}
          <a href={getQuestionUrl()} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'whatsapp' })}>
            {t('Message on WhatsApp')}
          </a>
        </Notice>
      )}
    </>
  );
}

function Catalog({ products, categories, brands }) {
  const sliders = useMemo(() => getSliders(products), [products]);
  const examples = useMemo(() => getExampleProducts(products), [products]);

  return (
    <>
      <div className="page-width space-y-16 py-14 sm:space-y-20 sm:py-20">
        {categories.length > 0 && <CategoryTiles categories={categories} products={products} />}

        {sliders.map((slider) => (
          <ProductSlider key={slider.id} {...slider} />
        ))}

        <section aria-labelledby="medicines">
          <SectionHeader id="medicines" title={t('Our medicines')} linkTo="/shop" linkLabel={t('Open the shop')} />
          <ProductGrid products={products.slice(0, PAGE_SIZE)} />
          {products.length > PAGE_SIZE && (
            <div className="mt-12 text-center">
              <Link to="/shop" className={buttonClass({ size: 'lg' })}>{t('See all {count} medicines', { count: products.length })}</Link>
            </div>
          )}
        </section>
      </div>

      {examples.length > 0 && <HowToOrder products={examples} />}

      {brands.length > 0 && (
        <div className="page-width py-14 sm:py-20">
          <BrandRow brands={brands} />
        </div>
      )}
    </>
  );
}
