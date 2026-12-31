import { useSyncExternalStore } from 'react';
import { fade } from './fade';

/**
 * Light or dark colours. Follows the device until someone picks one, which is then remembered in this browser.
 * The colours themselves are in tailwind.dark.js. index.html sets the same class before the first paint:
 * change the key and the page colours there as well.
 */
const KEY = 'vedmeet-theme-1';
const PAGE_COLORS = { light: '#fcfbf7', dark: '#0e1410' };

const deviceIsDark = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set();

function readSaved() {
  try {
    const saved = localStorage.getItem(KEY);
    return saved in PAGE_COLORS ? saved : null;
  } catch {
    // The browser does not allow storage.
    return null;
  }
}

let chosen = readSaved();

const getTheme = () => chosen ?? (deviceIsDark.matches ? 'dark' : 'light');

function show() {
  const theme = getTheme();
  document.documentElement.classList.toggle('dark', theme === 'dark');
  // The bar around the page on phones.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PAGE_COLORS[theme]);
  listeners.forEach((listener) => listener());
}

show();
deviceIsDark.addEventListener('change', () => chosen ?? fade(show));

// The same theme in every open tab.
window.addEventListener('storage', ({ key }) => {
  if (key !== KEY && key !== null) return;
  chosen = readSaved();
  show();
});

export function setTheme(theme) {
  chosen = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Storage is full or blocked: the choice lasts until the page is closed.
  }
  fade(show);
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** 'light' or 'dark' */
export const useTheme = () => useSyncExternalStore(subscribe, getTheme);
