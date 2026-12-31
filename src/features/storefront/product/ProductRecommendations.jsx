import { useCallback } from 'react';
import { loadCatalog } from '@/features/storefront/catalog';
import ProductCard from '@/features/storefront/ProductCard';
import SectionHeader from '@/features/storefront/SectionHeader';
import { useAsyncData } from '@/hooks/useAsyncData';
import { t } from '@/i18n/language';
import { toList } from '@/lib/products';

const LIMIT = 4;

const shareAny = (a, b) => {
  const values = toList(a);
  return toList(b).some((value) => values.includes(value));
};

function shuffle(items) {
  return items
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}

/** Same category first, then the same health concern, then random products to fill the row. */
async function loadRecommendations(product) {
  const others = (await loadCatalog()).products.filter(({ id }) => id !== product.id);
  const ranked = [
    ...others.filter((other) => shareAny(other.category, product.category)),
    ...others.filter((other) => shareAny(other.concern, product.concern)),
    ...shuffle(others),
  ];
  return [...new Set(ranked)].slice(0, LIMIT);
}

export default function ProductRecommendations({ product }) {
  const loader = useCallback(() => loadRecommendations(product), [product]);
  const { data: products } = useAsyncData(loader, []);

  if (products.length === 0) return null;

  return (
    <section aria-labelledby="more-medicines" className="page-width py-14 sm:py-20">
      <SectionHeader id="more-medicines" title={t('You may also like')} linkTo="/shop" linkLabel={t('See all')} />
      <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
        {products.map((item) => (
          <li key={item.id} className="min-w-0">
            <ProductCard product={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}
