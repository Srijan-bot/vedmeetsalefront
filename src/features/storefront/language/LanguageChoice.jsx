import { useEffect } from 'react';
import Modal from '@/components/Modal';
import { useAuth } from '@/features/auth/authContext';
import { setLanguage, useLanguageChoice } from '@/i18n/language';
import { getAccountLanguage, saveAccountLanguage } from '@/services/auth';

const CHOICES = [
  { id: 'hi', name: 'हिंदी', text: 'वेबसाइट हिंदी में देखें' },
  { id: 'en', name: 'English', text: 'See the website in English' },
];

/**
 * Asks for a language on the first visit, and keeps the account of a signed-in person and this
 * device on the same one: whichever was chosen last goes to the other.
 */
export default function LanguageChoice() {
  const { user, loading } = useAuth();
  const { language, chosenAt } = useLanguageChoice();

  useEffect(() => {
    if (!user) return;
    const saved = getAccountLanguage(user);
    const chosenHere = chosenAt ?? 0;
    if (saved && saved.chosenAt >= chosenHere) {
      if (saved.language !== language || saved.chosenAt !== chosenAt) setLanguage(saved.language, saved.chosenAt);
    } else if (chosenHere > 0) {
      // This device keeps the language either way, and the next visit tries again.
      saveAccountLanguage(language, chosenHere).catch((error) => console.error('Could not save the language in the account:', error));
    }
  }, [user, language, chosenAt]);

  if (loading || chosenAt !== null || getAccountLanguage(user)) return null;

  // Closing the question means English, without counting as a choice that is worth saving in an account.
  return (
    <Modal title="अपनी भाषा चुनें" onClose={() => setLanguage('en', 0)}>
      <p className="text-[17px] text-stone-600">Choose your language</p>
      <ul className="mt-5 grid gap-3">
        {CHOICES.map(({ id, name, text }) => (
          <li key={id}>
            <button
              type="button"
              lang={id}
              onClick={() => setLanguage(id)}
              className="focus-ring flex w-full flex-col items-start rounded-xl border border-sage-300 px-5 py-4 text-left transition-colors hover:border-sage-600 hover:bg-sage-50"
            >
              <span className="text-xl font-semibold text-sage-900">{name}</span>
              <span className="mt-0.5 text-[15px] text-stone-600">{text}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
