import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/cn';
import { setTheme, useTheme } from '@/lib/theme';

/** Switches between light and dark colours. The labels say what a press does. */
export default function ThemeToggle({ toDark = 'Use dark colours', toLight = 'Use light colours', className }) {
  const isDark = useTheme() === 'dark';
  const Icon = isDark ? Sun : Moon;
  const label = isDark ? toLight : toDark;

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={label}
      title={label}
      className={cn(
        'focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-sage-900 transition-colors hover:bg-sage-100 touch-manipulation',
        className,
      )}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
