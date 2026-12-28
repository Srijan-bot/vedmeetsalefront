import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { EXTRA_SCREENS } from '@/config/features';
import { useAccess } from '@/features/admin/access/accessContext';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import Switch from '@/features/admin/components/Switch';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { cn } from '@/lib/cn';

const ID = 'extra-screens';

/** Turns the screens on and off that a shop selling by WhatsApp does not need. */
export default function ExtraScreensCard() {
  const { isOn, setFeature } = useAccess();
  const { notifyError } = useFeedback();
  const [savingKey, setSavingKey] = useState(null);
  const { hash } = useLocation();
  const card = useRef(null);

  // This card appears after the settings have loaded, too late for the browser to scroll to it.
  useEffect(() => {
    if (hash === `#${ID}`) card.current.scrollIntoView();
  }, [hash]);

  async function handleChange(key, on) {
    setSavingKey(key);
    try {
      await setFeature(key, on);
    } catch (error) {
      console.error('Error saving the extra screens:', error);
      notifyError(`That was not saved. ${error.message}`);
    }
    setSavingKey(null);
  }

  return (
    <section ref={card} id={ID} className={cn(CARD, 'scroll-mt-24 p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>Extra screens</h2>
      <p className="mt-1 text-base leading-relaxed text-stone-600">
        You do not need these to run the shop, so they are off. Turn one on and it appears in the menu. Nothing is lost when you turn it off again.
      </p>
      <ul className="mt-5 divide-y divide-sage-200 border-t border-sage-200">
        {EXTRA_SCREENS.map(({ key, label, text }) => (
          <li key={key}>
            <Switch label={label} text={text} checked={isOn(key)} disabled={savingKey !== null} onChange={(on) => handleChange(key, on)} />
          </li>
        ))}
      </ul>
    </section>
  );
}