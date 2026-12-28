import { useEffect, useState } from 'react';
import { searchProducts } from '@/services/products';

const MIN_LENGTH = 2;
const TYPING_PAUSE_MS = 300;

/** Searches as the shopper types. `active` is false until the text is long enough. */
export function useProductSearch(query) {
  const [answer, setAnswer] = useState({ query: '', results: [] });
  const active = query.length >= MIN_LENGTH;

  useEffect(() => {
    if (!active) return undefined;
    let current = true;
    const timer = setTimeout(async () => {
      const results = await searchProducts(query);
      if (current) setAnswer({ query, results });
    }, TYPING_PAUSE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, active]);

  return { active, searching: answer.query !== query, results: answer.results };
}
