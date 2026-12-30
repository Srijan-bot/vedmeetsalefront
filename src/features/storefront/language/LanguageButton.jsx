import { setLanguage, useLanguage } from '@/i18n/language';

/** In the header: shows the other language, and switches to it. */
export default function LanguageButton() {
  const isHindi = useLanguage() === 'hi';
  const label = isHindi ? 'See the website in English' : 'वेबसाइट हिंदी में देखें';

  return (
    <button
      type="button"
      lang={isHindi ? 'en' : 'hi'}
      onClick={() => setLanguage(isHindi ? 'en' : 'hi')}
      aria-label={label}
      title={label}
      className="focus-ring inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-lg px-1 text-[15px] font-medium text-sage-900 transition-colors hover:bg-sage-100 touch-manipulation md:px-2"
    >
      {isHindi ? 'EN' : 'हिंदी'}
    </button>
  );
}
