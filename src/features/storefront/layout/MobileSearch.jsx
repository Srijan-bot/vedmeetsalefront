
import { ArrowLeft, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useScrollLock } from '@/hooks/useScrollLock';
import { t } from '@/i18n/language';
import SearchResults from './SearchResults';
import { useProductSearch } from './useProductSearch';

/** Full-screen search on phones. */
export default function MobileSearch({ query, onQueryChange, onSubmit, onClose, categories }) {
  const { active, searching, results } = useProductSearch(query);
  useScrollLock();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Search')}

      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="fixed inset-0 z-[70] flex animate-rise flex-col bg-cream md:hidden"
    >
      <div className="flex items-center gap-1 border-b border-sage-200 py-2 pl-1 pr-4">
        <button type="button" onClick={onClose} aria-label={t('Close search')} className="focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-sage-900">
          <ArrowLeft className="h-6 w-6" aria-hidden="true" />
        </button>
        <form role="search" onSubmit={onSubmit} className="relative flex-1">
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={t('Search medicines or brands')}
            aria-label={t('Search medicines or brands')}
            autoComplete="off"
            autoFocus
            className="field pr-11"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label={t('Clear search')}
              className="absolute right-0 top-0 flex h-12 w-11 items-center justify-center text-stone-600"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </form>
      </div>

      <div className="flex-1 overflow-y-auto">
        {active ? (
          <SearchResults query={query} searching={searching} results={results} onSelect={onClose} />
        ) : (
          categories.length > 0 && (
            <div className="p-4">
              <h2 className="text-2xl font-semibold">{t('Shop by health need')}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {categories.map(({ id, name }) => (
                  <li key={id}>
                    <Link
                      to={`/shop?category=${encodeURIComponent(id)}`}
                      onClick={onClose}
                      className="flex min-h-[44px] items-center rounded-full border border-sage-300 bg-white px-4 text-[15px] text-sage-900"
                    >
                      {t(name)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )
        )}
      </div>
    </div>
  );
}
