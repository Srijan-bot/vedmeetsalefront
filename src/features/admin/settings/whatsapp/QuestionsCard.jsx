import { ArrowDown, ArrowUp, Plus } from 'lucide-react';
import { useState } from 'react';
import Button from '@/components/Button';
import DeleteButton from '@/features/admin/components/DeleteButton';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { cn } from '@/lib/cn';
import { findListProblem, getQuestionType } from '@/lib/whatsappQuestions';
import QuestionModal from './QuestionModal';

const ICON_BUTTON = 'focus-ring inline-flex h-10 w-10 items-center justify-center rounded-lg text-stone-600 hover:bg-sage-100 hover:text-sage-900 disabled:opacity-30';

/** What a customer is asked when they order in the chat. Every change is saved at once. */
export default function QuestionsCard({ questions, onSave }) {
  const { notifyError, ask } = useFeedback();
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null); // a question, or {} for a new one

  async function save(changed) {
    const problem = findListProblem(changed);
    if (problem) {
      notifyError(problem);
      return false;
    }
    setSaving(true);
    const isSaved = await onSave(changed);
    setSaving(false);
    return isSaved;
  }

  function move(index, step) {
    const changed = [...questions];
    const [question] = changed.splice(index, 1);
    changed.splice(index + step, 0, question);
    save(changed);
  }

  const toggle = ({ key, isOn }) => save(questions.map((item) => (item.key === key ? { ...item, isOn: !isOn } : item)));

  async function remove({ key, label }) {
    const isSure = await ask({
      title: `Remove “${label}”?`,
      text: 'New customers are no longer asked this. Answers you already have stay.',
      confirmLabel: 'Remove it',
      danger: true,
    });
    if (isSure) await save(questions.filter((item) => item.key !== key));
  }

  /** Puts a new question at the end and an edited one back in its place. */
  const saveQuestion = (question) =>
    save(editing.key ? questions.map((item) => (item.key === editing.key ? question : item)) : [...questions, question]);

  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>Questions for an order</h2>
      <p className="mt-1 text-base leading-relaxed text-stone-600">
        A customer who orders in the chat gets these one after the other, from top to bottom. Changes apply at once.
      </p>
      <ol className="mt-5 divide-y divide-sage-200 border-y border-sage-200">
        {questions.map((question, index) => (
          <li key={question.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <div className={cn('min-w-0 flex-1 basis-60', !question.isOn && 'opacity-60')}>
              <p className="text-[17px] font-semibold text-sage-900">{question.label}</p>
              <p className="text-[15px] leading-snug text-stone-600">{question.question}</p>
              <p className="text-[15px] text-stone-600">
                {[getQuestionType(question.type).label, question.isRequired ? 'required' : 'can be skipped', !question.isOn && 'switched off'].filter(Boolean).join(', ')}
              </p>
            </div>
            <div className="flex items-center">
              <button type="button" className={ICON_BUTTON} disabled={saving || index === 0} onClick={() => move(index, -1)} aria-label={`Ask “${question.label}” earlier`}>
                <ArrowUp className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
              <button type="button" className={ICON_BUTTON} disabled={saving || index === questions.length - 1} onClick={() => move(index, 1)} aria-label={`Ask “${question.label}” later`}>
                <ArrowDown className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
              <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => toggle(question)} aria-label={`Switch “${question.label}” ${question.isOn ? 'off' : 'on'}`}>
                {question.isOn ? 'Switch off' : 'Switch on'}
              </Button>
              <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => setEditing(question)} aria-label={`Change “${question.label}”`}>Change</Button>
              <DeleteButton label={`Remove “${question.label}”`} onClick={() => remove(question)} />
            </div>
          </li>
        ))}
      </ol>
      <Button type="button" variant="outline" className="mt-5" disabled={saving} onClick={() => setEditing({})}>
        <Plus className="h-5 w-5" aria-hidden="true" /> Add a question
      </Button>
      {editing && (
        <QuestionModal
          question={editing}
          others={questions.filter(({ key }) => key !== editing.key)}
          onSave={saveQuestion}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}
