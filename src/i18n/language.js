import { useSyncExternalStore } from 'react';
import { fade } from '@/lib/fade';
import { formatWhen } from '@/lib/format';
import { isStaffPath } from '@/lib/staffPath';

/**
 * The language of the public pages. The admin and the bills are always in English.
 *
 * The English text is the key: t('Add to cart') gives the Hindi from hi.js, or the English when there is none.
 * Call t() while rendering, never in a constant at the top of a file: the language can change.
 */
const KEY = 'vedmeet-language-1';

export const LANGUAGES = [
  { id: 'hi', name: 'हिंदी' },
  { id: 'en', name: 'English' },
];

const isLanguage = (id) => LANGUAGES.some((language) => language.id === id);

/** `chosenAt` is when the shopper picked it: 0 for someone who closed the question, null for someone who was never asked. */
const NOT_CHOSEN = { language: 'en', chosenAt: null };

function readSaved() {
  try {
    const { language, chosenAt } = JSON.parse(localStorage.getItem(KEY));
    return isLanguage(language) ? { language, chosenAt: Number(chosenAt) || 0 } : NOT_CHOSEN;
  } catch {
    // Nothing saved yet, or the browser does not allow it.
    return NOT_CHOSEN;
  }
}

let state = NOT_CHOSEN;
let hindi = {};
const listeners = new Set();

/** Staff screens share some parts with the public pages, but are always in English. */
const isHindiHere = () => state.language === 'hi' && !isStaffPath(window.location.pathname);

/** English shoppers never download the Hindi texts. */
async function load(language) {
  if (language === 'hi') hindi = (await import('./hi')).default;
}

function apply(next) {
  state = next;
  listeners.forEach((listener) => listener());
}

async function show(next) {
  await load(next.language);
  apply(next);
}

/** Called once, before the first page is drawn. */
export async function startLanguage() {
  try {
    await show(readSaved());
  } catch (error) {
    // The page then opens in English.
    console.error('Could not load the Hindi texts:', error);
  }
  // The same language in every open tab.
  window.addEventListener('storage', ({ key }) => {
    if (key === KEY || key === null) show(readSaved()).catch(console.error);
  });
}

/** Later than the choice before it, even when that was made on a device whose clock is ahead. */
const getChoiceTime = () => Math.max(Date.now(), (state.chosenAt ?? 0) + 1);

/** Shows the website in this language from now on, and remembers it on this device. */
export async function setLanguage(language, chosenAt = getChoiceTime()) {
  const next = { language, chosenAt };
  try {
    await load(language);
  } catch (error) {
    console.error('Could not change the language:', error);
    return;
  }
  if (language === state.language) apply(next);
  else fade(() => apply(next));
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage is full or blocked: the choice lasts until the page is closed.
  }
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** { language, chosenAt } */
export const useLanguageChoice = () => useSyncExternalStore(subscribe, () => state);

export const useLanguage = () => useLanguageChoice().language;

const reported = new Set();

function reportMissing(text) {
  if (!import.meta.env.DEV || reported.has(text)) return;
  reported.add(text);
  console.warn(`No Hindi for: ${text}`);
}

/**
 * This text in the shopper's language. {name} in the text is replaced by values.name.
 * Also for texts from the database, such as a category: whatever has no Hindi stays as it is.
 */
export function t(text, values) {
  let found = text;
  if (typeof text === 'string' && text.trim() && isHindiHere()) {
    found = hindi[text.trim().replace(/\s+/g, ' ')];
    if (!found) {
      reportMissing(text);
      found = text;
    }
  }
  return values ? found.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '') : found;
}

/** "Today, 2:30 pm" or "28 Dec 2026" */
export const sayWhen = (value) =>
  isHindiHere() ? formatWhen(value, { locale: 'hi-IN', month: 'long', today: 'आज', yesterday: 'कल' }) : formatWhen(value);
