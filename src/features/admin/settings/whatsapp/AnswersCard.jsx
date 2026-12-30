import { useState } from 'react';
import Button from '@/components/Button';
import ChoiceButtons from '@/features/admin/components/ChoiceButtons';
import { TextAreaField } from '@/features/admin/components/fields';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import Switch from '@/features/admin/components/Switch';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useForm } from '@/hooks/useForm';
import { cn } from '@/lib/cn';
import { ANSWER_CHOICES } from '@/lib/whatsappSettings';

const toWords = (text) => [...new Set(text.split(/[\n,]/).map((word) => word.trim()).filter(Boolean))];

/** Whom the website answers by itself, and how it says hello. */
export default function AnswersCard({ settings, onSave }) {
  const { notify, notifyError } = useFeedback();
  const [saving, setSaving] = useState(false);
  const [answers, setAnswers] = useState(settings.answers);
  const [showOtherChats, setShowOtherChats] = useState(settings.showOtherChats);
  const { values, field } = useForm({ greeting: settings.greeting, startWords: settings.startWords.join('\n') });

  async function handleSubmit(event) {
    event.preventDefault();
    const startWords = toWords(values.startWords);
    if (!values.greeting.trim() || values.greeting.length > 900) return notifyError('Enter a greeting with up to 900 characters.');
    if (!startWords.length) return notifyError('Enter at least one start word.');
    setSaving(true);
    if (await onSave({ answers, showOtherChats, startWords, greeting: values.greeting.trim() })) notify('Saved.');
    setSaving(false);
    return undefined;
  }

  return (
    <form onSubmit={handleSubmit} className={cn(CARD, 'space-y-5 p-5 sm:p-7')}>
      <div>
        <h2 className={CARD_TITLE}>Answering customers</h2>
        <p className="mt-1 text-base text-stone-600">Orders sent from the website are always taken in, whatever you choose here.</p>
      </div>
      <div>
        <ChoiceButtons legend="Who is answered automatically?" options={ANSWER_CHOICES} value={answers} onChange={setAnswers} />
        <p className="mt-2 text-[15px] text-stone-600">{ANSWER_CHOICES.find(({ value }) => value === answers).text}</p>
      </div>
      <TextAreaField {...field('startWords')} rows="4" label="Words that start an order" hint="One on each line. A customer who writes one of them is asked your questions." />
      <TextAreaField {...field('greeting')} rows="3" label="Greeting" hint="The first message, before the questions." />
      <div className="border-y border-sage-200">
        <Switch
          label="Show other chats in the admin"
          text="Messages that are not about an order appear as questions in your list of orders. Useful when nobody reads this number on a phone."
          checked={showOtherChats}
          onChange={setShowOtherChats}
        />
      </div>
      <Button type="submit" size="lg" disabled={saving || !settings.isInstalled}>{saving ? 'Saving…' : 'Save'}</Button>
    </form>
  );
}
