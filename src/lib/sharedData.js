/** How long one answer is used before the database is asked again. */
const FRESH_MS = 60_000;
/** How long the browser keeps the last answer, to show at once on the next visit. */
const KEEP_MS = 24 * 60 * 60 * 1000;

function readSaved(name) {
  try {
    const { savedAt, data } = JSON.parse(localStorage.getItem(name));
    return Date.now() - savedAt < KEEP_MS ? data : null;
  } catch {
    // Nothing saved yet, or the browser does not allow it.
    return null;
  }
}

function save(name, data) {
  try {
    localStorage.setItem(name, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Storage is full or blocked: the next visit only starts slower.
  }
}

/**
 * Data that several parts of a page need, such as the product list for the header, the page and the footer.
 * They share one request. The last answer is kept in the browser: the next visit shows it straight away
 * and replaces it when the new one arrives. Only for data every visitor may see.
 *
 * refresh() returns a promise of up-to-date data. Use it in React through hooks/useSharedData.js.
 */
export function createSharedData(name, load) {
  let state = { data: readSaved(name), error: null };
  let latest = null;
  const listeners = new Set();

  function setState(next) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function receive(data) {
    save(name, data);
    // The same answer again is not passed on, so nothing on the page is drawn twice.
    const isSame = JSON.stringify(data) === JSON.stringify(state.data);
    setState({ data: isSame ? state.data : data, error: null });
  }

  function refresh() {
    if (latest && Date.now() - latest.startedAt < FRESH_MS) return latest.promise;
    const request = { startedAt: Date.now(), promise: load() };
    latest = request;
    if (state.error) setState({ ...state, error: null });
    request.promise.then(receive, (error) => {
      console.error(`Error loading ${name}:`, error);
      latest = null;
      setState({ ...state, error });
    });
    return request.promise;
  }

  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    refresh,
  };
}
