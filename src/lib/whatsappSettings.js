import { toQuestions } from './whatsappQuestions';
import { MESSAGES } from './whatsappTexts';

/** Everything the owner sets under Settings, WhatsApp. One row of whatsapp_settings. No React and no database calls. */

/** Whom the shop answers by itself. Orders from the website and orders in progress are always answered. */
export const ANSWER_CHOICES = [
  { value: 'words', label: 'Only people who write a start word', text: 'Choose this when you also use this number in the WhatsApp Business app.' },
  { value: 'everyone', label: 'Everyone who writes', text: 'They can choose between ordering and talking to your team.' },
];

const DEFAULTS = {
  isOn: false,
  answers: 'words',
  startWords: ['order', 'i want to order', 'new order', 'buy', 'ऑर्डर'],
  // Chats that are not about an order. Needed when nobody sees this number's chats in the WhatsApp app.
  showOtherChats: false,
  greeting: 'Namaste! Welcome to Vedmeet. I will take your order here, step by step. Write HELP at any time to talk to our team.',
};

/** The saved settings, with a sensible value for everything that is missing. */
export function toWhatsAppSettings(saved) {
  const words = Array.isArray(saved?.startWords) ? saved.startWords.map((word) => String(word).trim()).filter(Boolean) : [];
  return {
    isOn: saved?.isOn === true,
    answers: ANSWER_CHOICES.some(({ value }) => value === saved?.answers) ? saved.answers : DEFAULTS.answers,
    startWords: words.length ? words : DEFAULTS.startWords,
    showOtherChats: saved?.showOtherChats === true,
    greeting: String(saved?.greeting ?? '').trim() || DEFAULTS.greeting,
    questions: toQuestions(saved?.questions),
    messages: Object.fromEntries(
      MESSAGES.map(({ key, text, canBeAutomatic, isAutomatic }) => {
        const own = saved?.messages?.[key];
        return [key, { text: own?.text?.trim() || text, isAutomatic: Boolean(canBeAutomatic) && (own?.isAutomatic ?? isAutomatic) }];
      }),
    ),
  };
}
