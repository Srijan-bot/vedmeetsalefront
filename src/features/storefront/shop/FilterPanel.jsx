import { X } from 'lucide-react';
import { useId } from 'react';
import Button from '@/components/Button';
import { useScrollLock } from '@/hooks/useScrollLock';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';
import { ALL } from './shopFilters';

/** The filter lists. Used in the desktop sidebar and inside FilterSheet. */
export function FilterLists({ groups, filters, onChange }) {
  const id = useId();
  return (
    <div className="space-y-8">
      {groups.map(({ key, title, options }) => (
        <fieldset key={key}>
          <legend className="font-serif text-xl font-semibold text-sage-900">{t(title)}</legend>
          <div className="mt-2">
            {[{ id: ALL, name: 'All' }, ...options].map((option) => (
              <FilterOption
                key={option.id}
                group={`${id}-${key}`}
                option={option}
                checked={String(filters[key]) === String(option.id)}
                onChange={() => onChange(key, option.id)}
              />
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

function FilterOption({ group, option, checked, onChange }) {
  const { id, name, count } = option;
  return (
    <label className="group flex min-h-[44px] cursor-pointer items-center gap-3 md:min-h-[36px]">
      <input type="radio" name={group} value={id} checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        aria-hidden="true"
        className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-sage-400 bg-white transition-colors after:h-2 after:w-2 after:rounded-full peer-checked:after:bg-paper group-hover:border-sage-700 peer-checked:border-sage-800 peer-checked:bg-sage-800 peer-focus-visible:ring-2 peer-focus-visible:ring-sage-600 peer-focus-visible:ring-offset-2"
      />
      <span className={cn('text-[15px] text-stone-700 peer-checked:font-medium peer-checked:text-sage-900', count === 0 && 'text-stone-500')}>
        {t(name)}
      </span>
      {count !== undefined && <span className="ml-auto text-sm text-stone-500">{count}</span>}
    </label>
  );
}

/** Phones: the filters as a full-screen sheet. */
export function FilterSheet({ resultCount, onClear, onClose, ...lists }) {
  useScrollLock();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Filters')}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="fixed inset-0 z-[60] flex flex-col bg-cream md:hidden"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-sage-200 pl-4 pr-1.5">
        <h2 className="text-2xl font-semibold leading-none">{t('Filters')}</h2>
        <button type="button" onClick={onClose} autoFocus aria-label={t('Close filters')} className="focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-sage-900">
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <FilterLists {...lists} />
      </div>
      <div className="grid shrink-0 grid-cols-2 gap-3 border-t border-sage-200 p-4">
        <Button variant="outline" size="lg" onClick={onClear}>{t('Clear all')}</Button>
        <Button size="lg" onClick={onClose}>
          {resultCount === 1 ? t('Show 1 result') : t('Show {count} results', { count: resultCount })}
        </Button>
      </div>
    </div>
  );
}
