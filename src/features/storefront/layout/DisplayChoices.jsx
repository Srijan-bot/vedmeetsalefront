import { LANGUAGES, setLanguage, t, useLanguage } from '@/i18n/language';
import { cn } from '@/lib/cn';
import { setTheme, useTheme } from '@/lib/theme';

/** The phone menu's choices for how the website looks: its language and its colours. */
export default function DisplayChoices() {
  return (
    <section aria-label={t('Language and colours')} className="mt-8 space-y-4">
      <Choice label={t('Language')} value={useLanguage()} onChange={setLanguage} options={LANGUAGES} />
      <Choice
        label={t('Colours')}
        value={useTheme()}
        onChange={setTheme}
        options={[{ id: 'light', name: t('Light') }, { id: 'dark', name: t('Dark') }]}
      />
    </section>
  );
}

function Choice({ label, value, onChange, options }) {
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-4">
      <span className="text-[17px] font-medium text-sage-900">{label}</span>
      <div className="flex rounded-lg border border-sage-300 bg-white p-0.5">
        {options.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === value}
            onClick={() => id !== value && onChange(id)}
            className={cn(
              'focus-ring flex h-11 min-w-[84px] items-center justify-center rounded-md px-3 text-base',
              id === value ? 'bg-sage-800 font-medium text-white' : 'text-sage-900',
            )}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
