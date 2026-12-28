import { useEffect, useSyncExternalStore } from 'react';

/** Data made with lib/sharedData.js. `loading` is true only while there is nothing at all to show yet. */
export function useSharedData(shared, empty) {
  const { data, error } = useSyncExternalStore(shared.subscribe, shared.get);

  useEffect(() => {
    shared.refresh();
  }, [shared]);

  return { data: data ?? empty, error, loading: !data && !error, reload: shared.refresh };
}
