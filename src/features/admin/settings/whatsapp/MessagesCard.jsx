import { useState } from 'react';
import Button from '@/components/Button';
import { TextAreaField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import Switch from '@/features/admin/components/Switch';
import { useForm } from '@/hooks/useForm';
import { cn } from '@/lib/cn';
import { fillText, findTextProblem, getMessageInfo, MESSAGES, PLACEHOLDERS } from '@/lib/whatsappTexts';

const noop = () => {};
const EXAMPLES = Object.fromEntries(PLACEHOLDERS.map(({ name, example }) => [name, example]));

/** The messages about an order: their texts, and which ones go out by themselves. */
export default function MessagesCard({ messages, onSave }) {
  const [saving, setSaving] = useState(false);
  const [editingKey, setEditingKey] = useState(null);

  const change = (key, changes) => onSave({ [key]: changes });

  async function toggle(key, isAutomatic) {
    setSaving(true);
    await change(key, { isAutomatic });
    setSaving(false);
  }

  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>Messages to customers</h2>
      <p className="mt-1 text-base leading-relaxed text-stone-600">
        Switched on, a message goes out by itself to customers who have written to you on WhatsApp. You can send every message by hand from the order page.
      </p>
      <ul className="mt-5 divide-y divide-sage-200 border-y border-sage-200">
        {MESSAGES.map(({ key, label, when, canBeAutomatic }) => (
          <li key={key} className="py-1">
            {canBeAutomatic ? (
              <Switch label={label} text={`${when}.`} checked={messages[key].isAutomatic} disabled={saving} onChange={(isOn) => toggle(key, isOn)} />
            ) : (
              <div className="pt-4">
                <p className="text-[17px] font-semibold text-sage-900">{label}</p>
                <p className="mt-0.5 text-[15px] leading-snug text-stone-600">{when}.</p>
              </div>
            )}
            <div className="flex items-start justify-between gap-4 pb-3">
              <p className="line-clamp-2 min-w-0 whitespace-pre-line pt-1.5 text-[15px] leading-snug text-stone-700">{messages[key].text}</p>
              <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => setEditingKey(key)} aria-label={`Change the text of “${label}”`}>Change text</Button>
            </div>
          </li>
        ))}
      </ul>
      {editingKey && (
        <TextModal
          messageKey={editingKey}
          text={messages[editingKey].text}
          onSave={(text) => change(editingKey, { text })}
          onClose={() => setEditingKey(null)}
        />
      )}
    </section>
  );
}

function TextModal({ messageKey, text, onSave, onClose }) {
  const { label } = getMessageInfo(messageKey);
  const { values, field } = useForm({ text });

  async function save() {
    const problem = findTextProblem(messageKey, values.text);
    if (problem) throw new Error(problem);
    return onSave(values.text.trim());
  }

  return (
    <FormModal title={label} failure="This was not saved." save={save} onSaved={noop} onClose={onClose} className="sm:max-w-xl">
      <TextAreaField {...field('text')} rows="6" label="Message" hint="A changed text needs a new approval below before it can reach customers who last wrote more than 24 hours ago." />
      <div>
        <p className="field-label">What the customer sees</p>
        <p className="whitespace-pre-wrap rounded-xl bg-sage-100 px-4 py-3 text-[15px] leading-relaxed text-sage-900">{fillText(values.text, EXAMPLES)}</p>
      </div>
      <details className="text-[15px] text-stone-700">
        <summary className="focus-ring cursor-pointer rounded font-medium text-sage-800">Details you can use</summary>
        <ul className="mt-2 space-y-1">
          {PLACEHOLDERS.map(({ name, text: meaning }) => <li key={name}><code className="font-semibold">{`{${name}}`}</code>: {meaning}</li>)}
        </ul>
        <p className="mt-2">A line is left out when its detail is not known, such as a tracking number.</p>
      </details>
    </FormModal>
  );
}
