import { Check } from 'lucide-react';
import BrandLogo from '@/features/storefront/BrandLogo';
import { sayWhen, t } from '@/i18n/language';
import { splitItems, stripHtml, tidyMeasure } from '@/lib/products';
import Stars from './Stars';

/** Longer "ingredients" are sentences rather than a list. */
const MAX_INGREDIENT_LENGTH = 60;

/** Everything about the product, one section under another. Sections without content are left out. */
export default function ProductDetails({ product, item, brand, reviews }) {
  const benefits = splitItems(product.benefits);
  const features = splitItems(product.features);
  const ingredients = splitItems(product.ingredients);
  const specs = getSpecs(product, item);
  const description = stripHtml(product.description);
  const translated = t(description);

  return (
    <div className="mt-14 border-b border-sage-200 lg:mt-20">
      {description && (
        <Section title={t('About this medicine')}>
          {translated !== description ? (
            <p className="text-[17px] leading-relaxed text-stone-700">{translated}</p>
          ) : (
            // HTML from the admin rich text editor
            <div
              className="rich-text prose prose-stone dark:prose-invert max-w-none text-stone-700 prose-headings:mb-2 prose-headings:mt-7 prose-headings:font-serif prose-headings:font-semibold prose-headings:text-sage-900 prose-h1:text-2xl prose-h2:text-2xl prose-h3:text-2xl prose-a:text-sage-800 prose-strong:text-sage-900 [&>*:first-child]:mt-0"
              dangerouslySetInnerHTML={{ __html: product.description }}
            />
          )}
        </Section>
      )}

      {benefits.length > 0 && (
        <Section title={t('Benefits')}>
          <CheckList items={benefits} />
        </Section>
      )}

      {product.usage && (
        <Section title={t('How to use')}>
          <p className="whitespace-pre-line text-[17px] leading-relaxed text-stone-700">{t(product.usage)}</p>
        </Section>
      )}

      {ingredients.length > 0 && (
        <Section title={t('Ingredients')}>
          {ingredients.every((text) => text.length <= MAX_INGREDIENT_LENGTH) ? (
            <ul className="flex flex-wrap gap-2">
              {ingredients.map((ingredient) => (
                <li key={ingredient} className="rounded-full border border-sage-300 bg-white px-3.5 py-1.5 text-[15px] text-sage-900">
                  {t(ingredient)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="whitespace-pre-line text-[17px] leading-relaxed text-stone-700">{t(product.ingredients)}</p>
          )}
        </Section>
      )}

      {features.length > 0 && (
        <Section title={t('Good to know')}>
          <CheckList items={features} />
        </Section>
      )}

      {specs.length > 0 && (
        <Section title={t('Pack details')}>
          <dl className="divide-y divide-sage-200">
            {specs.map(({ label, value }) => (
              <div key={`${label}${value}`} className="flex gap-6 py-2.5 text-base first:pt-0 last:pb-0">
                {label && <dt className="w-32 shrink-0 text-stone-600 sm:w-44">{label}</dt>}
                <dd className="text-sage-900">{value}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      {brand?.description && (
        <Section title={t('About {name}', { name: brand.name.trim() })}>
          <div className="flex flex-col items-start gap-5 sm:flex-row">
            <BrandLogo logo={brand.logo} className="h-20 w-20 shrink-0 rounded-xl border border-sage-200 bg-paper object-contain p-2" />
            <div className="text-base leading-relaxed text-stone-700">
              <p>{t(brand.description)}</p>
              {brand.origin_country && <p className="mt-2 text-stone-600">{t('Made in {country}', { country: t(brand.origin_country) })}</p>}
            </div>
          </div>
        </Section>
      )}

      {reviews.length > 0 && (
        <Section title={t('Reviews ({count})', { count: reviews.length })}>
          <ul className="divide-y divide-sage-200">
            {reviews.map((review) => (
              <li key={review.id} className="py-5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold text-sage-900">{review.profiles?.full_name || t('Customer')}</span>
                  <Stars rating={review.rating} size={16} />
                  <span className="text-sm text-stone-600">{sayWhen(review.created_at)}</span>
                </div>
                {review.review_text && <p className="mt-2 text-base leading-relaxed text-stone-700">{review.review_text}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="grid gap-4 border-t border-sage-200 py-8 sm:py-10 lg:grid-cols-12 lg:gap-16">
      <h2 className="text-[1.75rem] font-semibold leading-tight lg:col-span-4">{title}</h2>
      <div className="max-w-2xl lg:col-span-8">{children}</div>
    </section>
  );
}

function CheckList({ items }) {
  return (
    <ul className="space-y-3">
      {items.map((text) => (
        <li key={text} className="flex items-start gap-3 text-[17px] leading-relaxed text-stone-700">
          <Check className="mt-1 h-5 w-5 shrink-0 text-saffron-600" aria-hidden="true" />
          {t(text)}
        </li>
      ))}
    </ul>
  );
}

/** Measurements of the chosen size, then the lines typed under "specifications". */
function getSpecs(product, item) {
  const pieces = Number(item.pieces) || 0;
  const physical = [
    { label: t('Net quantity'), value: tidyMeasure(item.volume) },
    { label: t('Weight'), value: tidyMeasure(item.weight) },
    { label: t('Dimensions'), value: tidyMeasure(item.dimensions) },
    { label: t('Pieces'), value: pieces > 0 ? String(pieces) : null },
  ];
  // "Shelf life: 24 months" becomes a label and a value.
  const typed = (product.specifications ?? '').split('\n').map((line) => {
    const [label, ...rest] = line.split(':');
    const value = rest.join(':').trim();
    return value ? { label: t(label.trim()), value: t(value) } : { label: null, value: t(line.trim()) };
  });
  return [...physical, ...typed].filter(({ value }) => value);
}
