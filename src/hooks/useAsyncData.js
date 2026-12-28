import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Loads data when the component mounts and again whenever `loader` changes.
 * Pass a module-level function or one wrapped in useCallback.
 *
 * reload() fetches again and keeps the old data on screen meanwhile.
 * setData() is for optimistic updates after a save.
 */
export function useAsyncData(loader, initialData = null) {
  const [state, setState] = useState({ data: initialData, error: null, loadedBy: null });
  const latestRequest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latestRequest.current;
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
    };
  }, [reload]);

  const setData = useCallback((update) => {
    setState((prev) => ({ ...prev, data: typeof update === 'function' ? update(prev.data) : update }));
  }, []);

  return { data: state.data, error: state.error, loading: state.loadedBy !== loader, reload, setData };
}
