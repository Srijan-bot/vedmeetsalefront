import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { getCallOrderUrl, getGeneralOrderUrl } from '@/config/contact';
import { useCatalog } from '@/features/storefront/catalog';
import Notice from '@/features/storefront/Notice';
import ProductGrid, { ProductGridSkeleton } from '@/features/storefront/ProductGrid';
import SectionHeader from '@/features/storefront/SectionHeader';

import BrandRow from './BrandRow';
import CategoryTiles from './CategoryTiles';
import HeroSection from './HeroSection';
import { getHeroProducts, getSliders, PAGE_SIZE } from './homeSections';
import HowToOrder from './HowToOrder';
import ProductSlider from './ProductSlider';
import TrustStrip from './TrustStrip';

export default function HomePage() {
  const { data: catalog, error, loading, reload } = useCatalog();

  return (
    <>
      <HeroSection products={catalog.products} loading={loading} />
      <TrustStrip />
      {loading && (
        <div className="page-width py-14 sm:py-20">
          <ProductGridSkeleton />
        </div>
      )}
      {!loading && catalog.products.length > 0 && <Catalog {...catalog} />}
      {!loading && catalog.products.length === 0 && (
        <Notice
          title={error ? 'We could not load the medicines' : 'No medicines are listed right now'}
          text={error ? 'Check your connection and try again, or order by phone or WhatsApp.' : 'Message or call us to check what is available.'}
        >
          {error && <Button onClick={reload}>Try again</Button>}
          <a href={getGeneralOrderUrl()} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'whatsapp' })}>
            Message on WhatsApp
          </a>
          <a href={getCallOrderUrl()} className={buttonClass({ variant: 'outline' })}>Call us</a>
        </Notice>
      )}
    </>
  );
}

function Catalog({ products, categories, brands }) {
  const sliders = useMemo(() => getSliders(products), [products]);
  const [example = products[0]] = useMemo(() => getHeroProducts(products), [products]);

  return (
    <>
      <div className="page-width space-y-16 py-14 sm:space-y-20 sm:py-20">
        {categories.length > 0 && <CategoryTiles categories={categories} products={products} />}

        {sliders.map((slider) => (
          <ProductSlider key={slider.id} {...slider} />
        ))}

        <section aria-labelledby="medicines">
          <SectionHeader id="medicines" title="Our medicines" linkTo="/shop" linkLabel="Open the shop" />
          <ProductGrid products={products.slice(0, PAGE_SIZE)} />
          {products.length > PAGE_SIZE && (
            <div className="mt-12 text-center">
              <Link to="/shop" className={buttonClass({ size: 'lg' })}>See all {products.length} medicines</Link>
            </div>
          )}
        </section>
      </div>

      <HowToOrder product={example} />

      {brands.length > 0 && (
        <div className="page-width py-14 sm:py-20">
          <BrandRow brands={brands} />
        </div>
      )}
    </>
  );
}
