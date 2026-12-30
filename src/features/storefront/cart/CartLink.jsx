import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';
import { useCartCount } from './cart';

/** The cart in the header, with how many items are in it: an icon on phones, a button on larger screens. */
export default function CartLink() {
  const count = useCartCount();

  return (
    <Link
      to="/cart"
      aria-label={count === 1 ? t('Cart, 1 item') : t('Cart, {count} items', { count })}
      className={cn(
        'focus-ring relative inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-lg text-[15px] font-semibold text-sage-900 transition-colors hover:text-sage-600',
        'md:bg-sage-800 md:px-4 md:text-white md:hover:bg-sage-900 md:hover:text-white',
        'md:dark:bg-leaf md:dark:text-ink md:dark:hover:bg-leaf-light md:dark:hover:text-ink',
      )}
    >
      <ShoppingBag className="h-[22px] w-[22px] md:h-5 md:w-5" aria-hidden="true" />
      <span className="hidden md:inline">{t('Cart')}</span>
      {count > 0 && (
        <span className="absolute -right-0.5 top-0 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-saffron-300 px-1.5 text-[13px] font-semibold tabular-nums text-sage-900 dark:bg-saffron-400 dark:text-ink md:static">
          {count}
        </span>
      )}
    </Link>
  );
}
