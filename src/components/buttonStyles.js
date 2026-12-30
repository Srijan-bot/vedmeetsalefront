import { cn } from '@/lib/cn';

const BASE =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[15px] font-semibold transition touch-manipulation active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50';

const VARIANTS = {
  primary: 'bg-sage-800 text-white hover:bg-sage-900 dark:bg-leaf dark:text-ink dark:hover:bg-leaf-light',
  whatsapp: 'bg-green-800 text-white hover:bg-green-900',
  secondary: 'bg-earth-200 text-earth-900 hover:bg-earth-300',
  outline: 'border border-sage-400 bg-white text-sage-900 hover:border-sage-600 hover:bg-sage-50',
  ghost: 'hover:bg-sage-100 text-sage-700',
  link: 'text-sage-700 underline-offset-4 hover:underline',
};

const SIZES = {
  default: 'h-11 px-4',
  sm: 'h-9 px-3 text-sm',
  lg: 'h-[52px] px-5 text-base xl:px-6',
  icon: 'h-11 w-11',
};

/** Button styling for anything that is not a <button>, such as a Link. */
export function buttonClass({ variant = 'primary', size = 'default', className } = {}) {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}
