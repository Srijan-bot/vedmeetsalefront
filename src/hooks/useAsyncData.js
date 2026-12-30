import { useCallback, useEffect, useRef, useState } from 'react';

const takeNew = (before, now) => now;

/**
 * Loads data when the component mounts and again whenever `loader` changes.
 * Pass a module-level function or one wrapped in useCallback.
 *
 * reload() fetches again and keeps the old data on screen meanwhile.
 * setData() is for optimistic updates after a save.
 * refresh() is for useQuietRefresh: whatever happened on the screen meanwhile wins over its answer.
 */
export function useAsyncData(loader, initialData = null) {
  const [state, setState] = useState({ data: initialData, error: null, loadedBy: null });
  const latestRequest = useRef(0);
  const changes = useRef(0); // everything that a refresh must not overwrite

  const reload = useCallback(async () => {
    const request = ++latestRequest.current;
    changes.current += 1;
    try {
      const data = await loader();
      // A newer request, or unmounting, makes this answer stale.
      if (request === latestRequest.current) setState({ data, error: null, loadedBy: loader });
    } catch (error) {
      console.error(error);
      if (request === latestRequest.current) setState((prev) => ({ ...prev, error, loadedBy: loader }));
    }
  }, [loader]);

  useEffect(() => {
    reload();
    return () => {
      latestRequest.current += 1;
      changes.current += 1;
    };
  }, [reload]);

  /** Throws when it fails. `merge` gets the data on screen and the new data, and returns what to show. */
  const refresh = useCallback(async (merge = takeNew) => {
    const start = changes.current;
    const data = await loader();
    if (data == null || start !== changes.current) return;
    setState((prev) => ({ ...prev, data: merge(prev.data, data) }));
  }, [loader]);

  const setData = useCallback((update) => {
    changes.current += 1;
    setState((prev) => ({ ...prev, data: typeof update === 'function' ? update(prev.data) : update }));
  }, []);

  return { data: state.data, error: state.error, loading: state.loadedBy !== loader, reload, refresh, setData };
}
