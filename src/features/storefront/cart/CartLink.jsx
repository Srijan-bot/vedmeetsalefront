import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { countOf } from '@/lib/format';
import { useCartCount } from './cart';

/** The cart in the header, with how many items are in it: an icon on phones, a button on larger screens. */
export default function CartLink() {
  const count = useCartCount();

  return (
    <Link
      to="/cart"
      aria-label={`Cart, ${countOf(count, 'item')}`}
      className={cn(
        'focus-ring relative inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-lg text-[15px] font-semibold text-sage-900 transition-colors hover:text-sage-600',
        'md:bg-sage-800 md:px-4 md:text-white md:hover:bg-sage-900 md:hover:text-white',
      )}
    >
      <ShoppingBag className="h-[22px] w-[22px] md:h-5 md:w-5" aria-hidden="true" />
      <span className="hidden md:inline">Cart</span>
      {count > 0 && (
        <span className="absolute -right-0.5 top-0 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-saffron-300 px-1.5 text-[13px] font-semibold tabular-nums text-sage-900 md:static">
          {count}
        </span>
      )}
    </Link>
  );
}
