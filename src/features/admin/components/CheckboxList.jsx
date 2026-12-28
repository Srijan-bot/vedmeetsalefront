import { useState } from 'react';
import { HINT, INPUT, LABEL } from '@/features/admin/components/formStyles';
import { cn } from '@/lib/cn';

/** Lists longer than this get a box to search in. */
const SEARCH_FROM = 10;

/** Pick any number of { id, name } options. `value` is the list of chosen ids. */
export default function CheckboxList({ label, hint, options, value, onChange, disabled, className }) {
  const [search, setSearch] = useState('');
  // Chosen ones first, as they were when the list opened: a row must not jump away when it is clicked.
  const [chosenFirst] = useState(() => [...options].sort((a, b) => value.includes(b.id) - value.includes(a.id)));

  const query = search.trim().toLowerCase();
  const shown = chosenFirst.filter(({ name }) => name.toLowerCase().includes(query));
  const chosen = options.filter(({ id }) => value.includes(id));
  const toggle = (id) => onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);

  return (
    <fieldset disabled={disabled} className={className}>
      <legend className={LABEL}>{label}</legend>
      <div className="overflow-hidden rounded-lg border border-sage-300 bg-white">
        {options.length > SEARCH_FROM && (
          <input
            type="text"
            inputMode="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Find in this list"
            aria-label={`Find in ${label.toLowerCase()}`}
            className={cn(INPUT, 'rounded-none border-0 border-b')}
          />
        )}
        <ul className="max-h-60 overflow-y-auto py-1">
          {shown.map(({ id, name }) => (
            <li key={id}>
              <label className={cn('flex min-h-11 items-center gap-3 px-4 py-1.5 text-base text-sage-900', disabled ? 'text-stone-500' : 'cursor-pointer hover:bg-sage-50')}>
                <input type="checkbox" checked={value.includes(id)} onChange={() => toggle(id)} className="h-5 w-5 shrink-0 accent-sage-700" />
                {name.trim()}
              </label>
            </li>
          ))}
          {shown.length === 0 && <li className="px-4 py-3 text-[15px] text-stone-600">Nothing found</li>}
        </ul>
      </div>
      <p className={HINT}>{chosen.length ? `Chosen: ${chosen.map(({ name }) => name.trim()).join(', ')}` : hint}</p>
    </fieldset>
  );
}