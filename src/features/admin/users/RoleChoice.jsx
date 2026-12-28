import { useId } from 'react';
import { ROLE_OPTIONS } from '@/config/roles';
import { cn } from '@/lib/cn';

/** Picks a role, with what each one can do. */
export default function RoleChoice({ value, onChange }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="field-label">What can this person do?</legend>
      <div className="space-y-2">
        {ROLE_OPTIONS.map((option) => (
          <label
            key={option.value}
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 transition-colors',
              option.value === value ? 'border-sage-800 bg-sage-50 ring-1 ring-sage-800' : 'border-sage-300 hover:border-sage-600',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="mt-1 h-[18px] w-[18px] shrink-0 accent-sage-800"
            />
            <span>
              <span className="block text-base font-semibold text-sage-900">{option.label}</span>
              <span className="block text-[15px] leading-snug text-stone-600">{option.text}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}