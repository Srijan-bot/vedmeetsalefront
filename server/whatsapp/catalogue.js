import { getStock } from '@/lib/inventory';
import { toOrderItem } from '@/lib/shopOrder';

/** The products a customer can order in the chat, and finding them by the name they type. No database calls. */

export function toEntry(product, variant) {
  const { size, price } = toOrderItem({ product, variant });
  return { productId: product.id, variantId: variant.id, name: product.name, size: size || null, price: price || null, stock: getStock(variant) };
}

/** One entry for each size that is in stock. `products` come from getPublishedProducts. */
export const toCatalogue = (products) =>
  products
    .flatMap((product) => (product.product_variants ?? []).map((variant) => toEntry(product, variant)))
    .filter(({ name, stock }) => name && stock > 0)
    .sort((a, b) => a.name.localeCompare(b.name) || a.price - b.price);

export const toLine = ({ productId, variantId, name, size, price }, quantity) => ({ productId, variantId, name, size, price, quantity });

/** Something the shop does not list. Staff see it as the customer wrote it. */
export const toUnknownLine = (text, quantity = 1) => ({ productId: null, variantId: null, name: text.slice(0, 200), size: null, price: null, quantity });

const FILLER = new Set(['i', 'want', 'need', 'to', 'order', 'buy', 'please', 'pls', 'a', 'an', 'the', 'of', 'me', 'send', 'give', 'and', 'some', 'bottle', 'bottles', 'pack', 'packs', 'packet', 'chahiye', 'hai', 'ka', 'ki', 'ke', 'mujhe']);

const toTokens = (text) => String(text ?? '').toLowerCase().replace(/(\d)\s+(ml|g|gm|kg|l)\b/g, '$1$2').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

/** True when the words are the same but for one letter. */
function isOneOff(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  const rest = (x, y) => x.slice(i + 1) === y.slice(i + 1) || x.slice(i + 1) === y.slice(i) || x.slice(i) === y.slice(i + 1);
  return rest(a, b);
}

const isMatch = (typed, known) => typed === known || (typed.length >= 4 && known.startsWith(typed)) || (typed.length >= 5 && known.length >= 5 && isOneOff(typed, known));

/** The entries that fit the typed words best: all of them when several fit alike, and none when it is only a guess. */
export function findProducts(text, catalogue) {
  const words = toTokens(text).filter((word) => !FILLER.has(word));
  if (!words.length) return [];
  const scored = catalogue.map((item) => {
    const known = toTokens(`${item.name} ${item.size ?? ''}`);
    return { item, score: words.filter((word) => known.some((other) => isMatch(word, other))).length / words.length };
  });
  const best = Math.max(0, ...scored.map(({ score }) => score));
  return best > 0.5 ? scored.filter(({ score }) => score === best).map(({ item }) => item) : [];
}

const QUANTITY = /^(\d{1,2})\s*(?:x|×|\*)?\s+(?=\p{L})(.+)$|^(.+?)\s*(?:x|×|\*)\s*(\d{1,2})$/iu;

/** "2 x neem soap" is { text: 'neem soap', quantity: 2 }. Without a number, quantity is null. */
export function readQuantity(text) {
  const match = text.trim().match(QUANTITY);
  if (!match) return { text: text.trim(), quantity: null };
  const quantity = Number(match[1] ?? match[4]);
  // "50 ml neem oil" starts with a size, not with a quantity.
  const isSize = match[1] && /^(ml|g|gm|gram|grams|kg|l|litre|mg|tablets?|capsules?)\b/i.test(match[2]);
  return quantity > 0 && !isSize ? { text: match[2] ?? match[3], quantity } : { text: text.trim(), quantity: null };
}

/** What a typed message asks for: [{ text, quantity, found }], one for each product named in it. */
export function readProducts(text, catalogue) {
  const read = (part) => {
    const { text: name, quantity } = readQuantity(part);
    return { text: name, quantity, found: findProducts(name, catalogue) };
  };
  const whole = read(text);
  if (whole.found.length === 1) return [whole];
  const parts = text.split(/\n|,|\+|&|\band\b|\baur\b/i).map((part) => part.trim()).filter((part) => /\p{L}/u.test(part)).map(read);
  return parts.length > 1 && parts.every(({ found }) => found.length === 1) ? parts : [whole];
}
