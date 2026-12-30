import { useEffect, useState } from 'react';
import { loadCatalog } from '@/features/storefront/catalog';
import { hasHindi, matchesHindi } from '@/i18n/hindiSearch';
import { searchProducts } from '@/services/products';

const MIN_LENGTH = 2;
const TYPING_PAUSE_MS = 300;
const MAX_RESULTS = 8;

/** The database has only the English names, so a search in Hindi looks through the product list instead. */
async function search(query) {
  if (!hasHindi(query)) return searchProducts(query);
  try {
    return (await loadCatalog()).products.filter((product) => matchesHindi(product, query)).slice(0, MAX_RESULTS);
  } catch (error) {
    console.error('Could not search the product list:', error);
    return [];
  }
}

/** Searches as the shopper types. `active` is false until the text is long enough. */
export function useProductSearch(query) {
  const [answer, setAnswer] = useState({ query: '', results: [] });
  const active = query.length >= MIN_LENGTH;

  useEffect(() => {
    if (!active) return undefined;
    let current = true;
    const timer = setTimeout(async () => {
      const results = await search(query);
      if (current) setAnswer({ query, results });
    }, TYPING_PAUSE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, active]);

  return { active, searching: answer.query !== query, results: answer.results };
}
