const KEY = 'vedmeet-reloaded-at';
/** A second failure this soon is a lost connection rather than an update, so the page is left alone. */
const PAUSE_MS = 60_000;

/**
 * A new version of the website removes the old files. Someone who still has the old version open would
 * then not be able to open another page, so the page is loaded again, once, with the new version.
 */
export function reloadAfterUpdate() {
  window.addEventListener('vite:preloadError', (event) => {
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY)) < PAUSE_MS) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      // Without storage there is no telling whether this is the second time: never reload in circles.
      return;
    }
    event.preventDefault();
    window.location.reload();
  });
}
