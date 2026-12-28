import { useId } from 'react';
import { cn } from '@/lib/cn';

/** An on/off setting that takes effect at once. */
export default function Switch({ label, text, checked, disabled, onChange }) {
  const textId = useId();
  return (
    <label className={cn('flex items-center justify-between gap-6 py-4', disabled ? 'cursor-wait' : 'cursor-pointer')}>
      <span>
        <span className="block text-[17px] font-semibold text-sage-900">{label}</span>
        {text && <span id={textId} className="mt-0.5 block text-[15px] leading-snug text-stone-600">{text}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        aria-describedby={text ? textId : undefined}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-7 w-12 shrink-0 rounded-full bg-stone-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:bg-sage-700 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-sage-600 peer-focus-visible:ring-offset-2"
      />
    </label>
  );
}