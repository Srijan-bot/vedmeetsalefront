import { splitItems, stripHtml } from '@/lib/products';
import { t } from './language';

export const hasHindi = (text) => /[\u0900-\u097F]/.test(text);

/** The same word is typed in several ways: ज़ or ज, खाँसी or खांसी. */
const simplify = (text) => text.normalize('NFC').replace(/\u093C/g, '').replace(/\u0901/g, '\u0902').toLowerCase();

/** Whether a search typed in Hindi is in the Hindi name, description or benefits of a product. */
export function matchesHindi(product, query) {
  if (!hasHindi(query)) return false;
  const wanted = simplify(query.trim());
  const texts = [product.name, stripHtml(product.description), product.brand, ...splitItems(product.benefits)];
  return texts.some((text) => text && simplify(t(text)).includes(wanted));
}
