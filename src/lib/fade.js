import { flushSync } from 'react-dom';

const wantsLessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let current = null;

/**
 * Makes a change to the whole page, such as another theme or language, and fades from the old look to the new one.
 * `change` runs a moment later. Browsers that cannot fade show the new look at once. How long it takes is in index.css.
 */
export function fade(change) {
  if (!document.startViewTransition || wantsLessMotion.matches || document.hidden) {
    change();
    return;
  }
  const root = document.documentElement;
  // Buttons and links have colour transitions of their own, which would trail behind the page.
  root.classList.add('is-fading');
  const transition = document.startViewTransition(() => flushSync(change));
  current = transition;
  // The browser skips the fade when another one starts.
  transition.ready.catch(() => {});
  transition.finished.finally(() => {
    if (current === transition) root.classList.remove('is-fading');
  });
}
