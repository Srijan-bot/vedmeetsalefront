import { useState } from 'react';
import Button from '@/components/Button';
import { InputField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useForm } from '@/hooks/useForm';
import { cn } from '@/lib/cn';
import { updateSiteSettings } from '@/services/settings';

/**
 * Asked before closing the website, to prevent accidents. It is not a secret:
 * like everything in this app, it can be read in the public JavaScript.
 */
const CLOSE_CODE = '5825';

const saveClosed = (isClosed) => updateSiteSettings({ maintenance_mode: String(isClosed) });

/** Closes the public website for a while, or opens it again. Saved at once. */
export default function OpenClosedCard({ initiallyClosed }) {
  const { notify, notifyError } = useFeedback();
  const [isClosed, setIsClosed] = useState(initiallyClosed);
  const [isAsking, setIsAsking] = useState(false);
  const [saving, setSaving] = useState(false);

  async function open() {
    setSaving(true);
    try {
      await saveClosed(false);
      setIsClosed(false);
      notify('The website is open again.');
    } catch (error) {
      console.error('Error opening the website:', error);
      notifyError(`The website is still closed. ${error.message}`);
    }
    setSaving(false);
  }

  return (
    <section className={cn(CARD, 'flex flex-col items-start justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-7')}>
      <div>
        <h2 className={CARD_TITLE}>{isClosed ? 'The website is closed' : 'The website is open'}</h2>
        <p className="mt-1 max-w-md text-base leading-relaxed text-stone-600">
          {isClosed
            ? 'Shoppers see a message that you will be back soon, with your WhatsApp and phone number. This admin still works.'
            : 'You can close it for a while. Shoppers then see a message that you will be back soon.'}
        </p>
      </div>
      {isClosed ? (
        <Button type="button" onClick={open} disabled={saving}>{saving ? 'Opening…' : 'Open the website'}</Button>
      ) : (
        <Button type="button" variant="outline" onClick={() => setIsAsking(true)}>Close the website</Button>
      )}
      {isAsking && <CloseModal onSaved={() => setIsClosed(true)} onClose={() => setIsAsking(false)} />}
    </section>
  );
}

function CloseModal({ onSaved, onClose }) {
  const { notify } = useFeedback();
  const { values, field } = useForm({ code: '' });

  async function save() {
    if (values.code.trim() !== CLOSE_CODE) throw new Error('That code is not right.');
    await saveClosed(true);
    notify('The website is closed. Open it again on this page.');
  }

  return (
    <FormModal
      title="Close the website?"
      subtitle="Shoppers cannot see any products until you open it again."
      submitLabel="Close the website"
      failure="The website is still open."
      save={save}
      onSaved={onSaved}
      onClose={onClose}
    >
      <InputField {...field('code')} label="Type the admin code" inputMode="numeric" required autoFocus inputClassName="max-w-40" />
    </FormModal>
  );
}