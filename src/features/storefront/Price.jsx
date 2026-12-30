import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';

const SIZES = {
  sm: { price: 'text-[15px]', original: 'text-[13px]' },
  md: { price: 'text-lg', original: 'text-sm' },
  lg: { price: 'text-[2rem] leading-none', original: 'text-lg' },
};

/** Takes the result of getPricing. A product saved without a price is sold on request. */
export default function Price({ price, original, size = 'md' }) {
  const styles = SIZES[size];
  if (price <= 0) return <span className={cn('font-semibold text-sage-900', styles.price)}>{t('Price on request')}</span>;

  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className={cn('font-semibold text-sage-900', styles.price)}>{formatPrice(price)}</span>
      {original && (
        <s className={cn('text-stone-500', styles.original)}>
          <span className="sr-only">{t('Usual price')} </span>
          {formatPrice(original)}
        </s>
      )}
    </span>
  );
}
