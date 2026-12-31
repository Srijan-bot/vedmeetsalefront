import { Search } from 'lucide-react';
import { useState } from 'react';
import { t } from '@/i18n/language';
import SearchResults from './SearchResults';
import { useProductSearch } from './useProductSearch';

export default function DesktopSearch({ query, onQueryChange, onSubmit, onClose }) {
  const { active, searching, results } = useProductSearch(query);
  const [focused, setFocused] = useState(false);

  function handleSubmit(event) {
    onSubmit(event);
    setFocused(false);
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="relative hidden max-w-xl flex-1 md:block"
    >
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-sage-700" aria-hidden="true" />
      <input
        type="search"
          spellCheck={false}
        value={query}
        onChange={(event) => {
          onQueryChange(event.target.value);
          setFocused(true);
        }}
        placeholder={t('Search medicines or brands')}
        aria-label={t('Search medicines or brands')}
        autoComplete="off"
        className="h-11 w-full rounded-lg border border-sage-300 bg-white pl-11 pr-4 text-[15px] text-sage-900 transition-colors placeholder:text-stone-600 hover:border-sage-400 focus:border-sage-600 focus:outline-none focus:ring-2 focus:ring-sage-200"
      />
      {active && focused && (
        // Keeping the focus in the field lets a click on a result land before the list closes.
        <div
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-50 mt-2 max-h-[60vh] overflow-y-auto rounded-xl border border-sage-200 bg-white shadow-xl shadow-sage-900/10"
        >
          <SearchResults query={query} searching={searching} results={results} onSelect={onClose} />
        </div>
      )}
    </form>
  );
}
