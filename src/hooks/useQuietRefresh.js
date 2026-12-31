import { useEffect, useRef } from 'react';

/**
 * Loads again every few seconds while something is awaited, and swaps the new data in without a loading screen.
 * A failed attempt changes nothing. `refresh` is the one of useAsyncData, and `merge` is handed to it. Write `merge`
 * outside the component, so that it stays the same function.
 */
export function useQuietRefresh(refresh, isActive, { everyMs = 15000, merge } = {}) {
  const isBusy = useRef(false);

  useEffect(() => {
    if (!isActive) return undefined;
    const timer = setInterval(async () => {
      if (isBusy.current || document.hidden) return;
      isBusy.current = true;
      try {
        await refresh(merge);
      } catch (error) {
        console.error('Could not refresh:', error);
      }
      isBusy.current = false;
    }, everyMs);
    return () => clearInterval(timer);
  }, [refresh, isActive, everyMs, merge]);
}
