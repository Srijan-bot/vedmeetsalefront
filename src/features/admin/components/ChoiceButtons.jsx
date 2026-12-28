import { cn } from '@/lib/cn';

/** A question with a few answers, as large buttons. Options are { value, label }. */
export default function ChoiceButtons({ legend, options, value, onChange, className }) {
  return (
    <fieldset className={className}>
      <legend className="field-label">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const isChosen = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              onClick={() => onChange(option.value)}
              aria-pressed={isChosen}
              className={cn(
                'focus-ring min-h-12 rounded-lg border bg-white px-4 text-base font-medium text-sage-900 transition-colors',
                isChosen ? 'border-sage-800 bg-sage-100 ring-1 ring-sage-800' : 'border-sage-300 hover:border-sage-600',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
