import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import { getQuestionUrl } from '@/config/contact';
import Breadcrumb from '@/features/storefront/Breadcrumb';
import { useCatalog } from '@/features/storefront/catalog';
import Notice from '@/features/storefront/Notice';
import { useAsyncData } from '@/hooks/useAsyncData';
import { t } from '@/i18n/language';
import { isInCategory, tidyProduct } from '@/lib/products';
import { getProduct } from '@/services/products';
import { getProductReviews } from '@/services/reviews';
import { getBrandByName, getCategories } from '@/services/taxonomy';
import { getVariants } from '@/services/variants';
import ProductDetails from './ProductDetails';
import ProductGallery from './ProductGallery';
import ProductRecommendations from './ProductRecommendations';
import ProductSummary from './ProductSummary';
import StickyOrderBar from './StickyOrderBar';

/** The size chosen for the shopper when a product has one by this name. */
const PREFERRED_SIZE = '200g';

async function loadProduct(id) {
  const [product, categories, variants, reviews] = await Promise.all([
    getProduct(id),
    getCategories(),
    getVariants(id),
    getProductReviews(id),
  ]);
  if (!product) return null;
  // Looked up by the name exactly as saved, before stray spaces are removed.
  const brand = product.brand ? await getBrandByName(product.brand) : null;
  return {
    product: tidyProduct(product),
    categories: categories.filter((category) => isInCategory(product, category)),
    variants,
    reviews,
    brand,
  };
}

/** The product as the product list knows it: everything but the reviews. Undefined when it is not in the list. */
function getPreview({ products, categories, brands }, id) {
  const product = products.find((item) => String(item.id) === id);
  return product && {
    product,
    categories: categories.filter((category) => isInCategory(product, category)),
    variants: [...product.product_variants].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))),
    reviews: [],
    brand: brands.find(({ name }) => name.toLowerCase() === product.brand.toLowerCase()) ?? null,
  };
}

export default function ProductPage() {
  const { id } = useParams();
  const loader = useCallback(() => loadProduct(id), [id]);
  const { data, loading } = useAsyncData(loader, null);
  const { data: catalog } = useCatalog();
  // A shopper who comes from a list sees the product straight away. The full answer replaces it.
  const view = (!loading && data) || getPreview(catalog, id);

  if (!view) return loading ? <ProductSkeleton /> : <ProductNotFound />;
  // The key starts each product with its own default size and photo.
  return <ProductView key={view.product.id} {...view} isComplete={!loading} />;
}

function ProductView({ product, categories, variants, reviews, brand, isComplete }) {
  const [chosenId, setChosenId] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const variant =
    variants.find(({ id }) => id === chosenId) ??
    variants.find(({ name }) => name.toLowerCase().includes(PREFERRED_SIZE)) ??
    variants[0] ??
    null;
  // A lone size, usually called "Standard", is not a choice worth naming.
  const variantName = variants.length > 1 ? variant?.name : undefined;
  const [category] = categories;

  return (
    <div className="pb-24 md:pb-0">
      <div className="page-width py-6 sm:py-8">
        <Breadcrumb
          items={[
            { label: t('Shop'), to: '/shop' },
            ...(category ? [{ label: t(category.name), to: `/shop?category=${encodeURIComponent(category.id)}` }] : []),
            { label: t(product.name) },
          ]}
        />

        <div className="mt-5 grid gap-8 md:grid-cols-2 md:gap-10 lg:mt-7 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <ProductGallery product={product} />
          </div>
          <div className="lg:col-span-5">
            <ProductSummary
              product={product}
              categories={categories}
              variants={variants}
              variant={variant}
              variantName={variantName}
              onSelectVariant={({ id }) => setChosenId(id)}
              quantity={quantity}
              onChangeQuantity={setQuantity}
            />
          </div>
        </div>

        <ProductDetails product={product} item={variant ?? product} brand={brand} reviews={reviews} />
      </div>

      {isComplete && <ProductRecommendations product={product} />}
      <StickyOrderBar product={product} variant={variant} quantity={quantity} />
    </div>
  );
}

function ProductNotFound() {
  return (
    <Notice as="h1" title={t("We can't find that medicine")} text={t('It may have been removed, or the link may be wrong.')}>
      <Link to="/shop" className={buttonClass()}>{t('See all medicines')}</Link>
      <a href={getQuestionUrl()} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'outline' })}>
        {t('Ask on WhatsApp')}
      </a>
    </Notice>
  );
}

function ProductSkeleton() {
  return (
    <div role="status" aria-label={t('Loading medicine')} className="page-width animate-pulse py-6 sm:py-8">
      <div className="h-5 w-48 rounded bg-sage-100" />
      <div className="mt-5 grid gap-8 md:grid-cols-2 md:gap-10 lg:mt-7 lg:grid-cols-12 lg:gap-16">
        <div className="aspect-[4/5] rounded-2xl bg-sage-100/70 lg:col-span-7" />
        <div className="space-y-4 lg:col-span-5">
          <div className="h-4 w-1/4 rounded bg-sage-100" />
          <div className="h-12 w-4/5 rounded bg-sage-100" />
          <div className="h-4 w-full rounded bg-sage-100" />
          <div className="h-4 w-3/4 rounded bg-sage-100" />
          <div className="!mt-8 h-9 w-1/3 rounded bg-sage-100" />
          <div className="!mt-6 h-[52px] rounded-lg bg-sage-100" />
        </div>
      </div>
    </div>
  );
}
