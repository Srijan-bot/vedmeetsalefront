import { Leaf } from 'lucide-react';
import { Link } from 'react-router-dom';
import Photo from '@/components/Photo';
import Skeleton, { RowBones } from '@/components/Skeleton';
import Price from '@/features/storefront/Price';
import { t } from '@/i18n/language';
import { getPricing } from '@/lib/products';

/** Matches for the search box, on desktop and phones. */
export default function SearchResults({ query, searching, results, onSelect }) {
  if (searching) return <Skeleton label={t('Searching…')}><RowBones count={4} hasPhoto /></Skeleton>;
  if (results.length === 0) {
    return (
      <p role="status" className="px-4 py-5 text-[15px] text-stone-600">
        {t('Nothing matches “{query}”. Check the spelling, or press Enter to search by symptom.', { query })}
      </p>
    );
  }

  return (
    <ul>
      {results.map((product) => (
        <li key={product.id} className="border-b border-sage-100 last:border-0">
          <Link
            to={`/product/${product.id}`}
            onClick={onSelect}
            className="flex items-center gap-4 px-4 py-3 hover:bg-sage-50 focus-visible:bg-sage-50 focus-visible:outline-none"
          >
            <span className="flex h-14 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-sage-100/70 text-sage-400">
              {product.image ? (
                <Photo src={product.image} className="h-full w-full object-cover mix-blend-multiply" />
              ) : (
                <Leaf className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-sage-900">{t(product.name)}</span>
              <span className="block truncate text-sm text-stone-600">{product.brand}</span>
            </span>
            <Price {...getPricing(product)} size="sm" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
