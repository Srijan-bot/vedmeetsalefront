import { lazy } from 'react';

/** A page that is downloaded when it is first opened, or earlier with preload(). */
export function lazyPage(load) {
  const Page = lazy(load);
  Page.preload = load;
  return Page;
}

/** Downloads pages while the visitor reads the first one, so that they open at once later. */
export function preloadWhenIdle(pages) {
  if (navigator.connection?.saveData) return;
  const whenIdle = window.requestIdleCallback ?? ((run) => setTimeout(run, 1500));
  // A page that fails here is simply fetched again when somebody opens it.
  whenIdle(() => pages.forEach((page) => page.preload().catch(() => {})));
}
