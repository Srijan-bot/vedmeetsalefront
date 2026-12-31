import { Star } from 'lucide-react';
import { t } from '@/i18n/language';

export default function Stars({ rating, size }) {
  return (
    <span role="img" aria-label={t('{rating} out of 5 stars', { rating })} className="inline-flex gap-0.5 text-saffron-500">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} size={size} className={star <= rating ? 'fill-current' : 'text-stone-300'} />
      ))}
    </span>
  );
}
