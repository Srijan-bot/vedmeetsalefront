import { cn } from '@/lib/cn';

/** One choice out of a row of filters. Options are { value, label, count }. Scrolls sideways on phones. */
export default function FilterChips({ options, value, onChange, label, className }) {
  return (
    <div role="group" aria-label={label} className={cn('no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0', className)}>
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={isActive}
            className={cn(
              'focus-ring flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3.5 text-[15px] font-medium transition-colors',
              isActive ? 'border-sage-800 bg-sage-800 text-white' : 'border-sage-300 bg-white text-sage-900 hover:border-sage-500',
            )}
          >
            {option.label}
            {option.count > 0 && (
              <span className={cn('tabular-nums', isActive ? 'text-sage-200' : 'text-stone-600')}>{option.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
