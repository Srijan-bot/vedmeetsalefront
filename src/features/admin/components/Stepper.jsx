import { Minus, Plus } from 'lucide-react';

const STEP = 'focus-ring flex h-11 w-11 items-center justify-center text-sage-900 hover:bg-sage-100 disabled:opacity-40';

/** A number with a button on each side. `name` says what is counted, for screen readers. */
export default function Stepper({ value, onChange, name, min = 1, max = 9999 }) {
  const set = (number) => onChange(Math.min(max, Math.max(min, number)));
  return (
    <div className="flex w-fit items-center overflow-hidden rounded-lg border border-sage-300">
      <button type="button" className={STEP} disabled={value <= min} onClick={() => set(value - 1)} aria-label={`One less ${name}`}>
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        aria-label={`How many ${name}`}
        value={value}
        onFocus={(event) => event.target.select()}
        onChange={(event) => set(parseInt(event.target.value.replace(/\D/g, '')) || min)}
        className="h-11 w-12 border-x border-sage-300 text-center text-base font-semibold tabular-nums text-sage-900 focus:bg-sage-50 focus:outline-none"
      />
      <button type="button" className={STEP} disabled={value >= max} onClick={() => set(value + 1)} aria-label={`One more ${name}`}>
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
