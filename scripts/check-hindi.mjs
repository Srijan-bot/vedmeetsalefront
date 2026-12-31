/**
 * Lists the English texts that have no Hindi yet: npm run check:hindi
 * It reads the texts written as t('…'). Texts that come from a constant or the database show up
 * in the browser console as "No Hindi for: …" while the website runs with npm run dev in Hindi.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = join(dirname(fileURLToPath(import.meta.url)), '../src');
const CALL = /\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g;

const texts = new Map();
for (const file of readdirSync(SOURCE, { recursive: true })) {
  if (!/\.jsx?$/.test(file) || /language\.js$/.test(file)) continue;
  for (const [, single, double] of readFileSync(join(SOURCE, file), 'utf8').matchAll(CALL)) {
    texts.set((single ?? double).replace(/\\(.)/g, '$1'), file);
  }
}

const { default: hindi } = await import('../src/i18n/hi.js').catch(() => ({ default: {} }));
const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();

const missing = [...texts].filter(([text]) => !hindi[text]);
const different = Object.entries(hindi).filter(([english, translated]) => placeholders(english) !== placeholders(translated));

missing.forEach(([text, file]) => console.log(`No Hindi: ${text}   (${file})`));
different.forEach(([text]) => console.log(`Other {names} in the Hindi: ${text}`));
if (missing.length + different.length > 0) process.exitCode = 1;
else console.log(`All ${texts.size} texts have Hindi.`);
