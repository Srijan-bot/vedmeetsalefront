import { useState } from 'react';
import { InputField, SelectField, TextAreaField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import Switch from '@/features/admin/components/Switch';
import { useForm } from '@/hooks/useForm';
import { findQuestionProblem, getQuestionType, makeKey, QUESTION_TYPES } from '@/lib/whatsappQuestions';

const noop = () => {};
const toLines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);

/** Adds or changes one question. `question` is {} for a new one; `others` are the rest of the list. */
export default function QuestionModal({ question, others, onSave, onClose }) {
  const isNew = !question.key;
  const [isRequired, setIsRequired] = useState(question.isRequired ?? true);
  const { values, field } = useForm({
    label: question.label ?? '',
    key: question.key ?? '',
    question: question.question ?? '',
    example: question.example ?? '',
    type: question.type ?? 'text',
    options: (question.options ?? []).join('\n'),
  });
  // Types that can only be there once are left out when another question has them.
  const types = QUESTION_TYPES.filter(({ value, isSingle }) => !isSingle || !others.some(({ type }) => type === value));

  async function save() {
    const changed = {
      key: values.key.trim() || makeKey(values.label, others),
      label: values.label.trim(),
      question: values.question.trim(),
      example: values.example.trim(),
      type: values.type,
      isRequired,
      isOn: question.isOn ?? true,
      options: values.type === 'choice' ? toLines(values.options) : [],
    };
    const problem = findQuestionProblem(changed, others);
    if (problem) throw new Error(problem);
    return onSave(changed);
  }

  return (
    <FormModal title={isNew ? 'Add a question' : 'Change this question'} failure="This was not saved." save={save} onSaved={noop} onClose={onClose} className="sm:max-w-lg">
      <InputField {...field('label')} label="Label" hint="What your team sees next to the answer" placeholder="Delivery time" />
      <TextAreaField {...field('question')} rows="3" label="Question on WhatsApp" placeholder="When should we deliver?" />
      <SelectField {...field('type')} label="Type of answer" hint={getQuestionType(values.type).text}>
        {types.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
      </SelectField>
      {values.type === 'choice' && <TextAreaField {...field('options')} rows="4" label="Options" hint="One on each line, 9 at most, each with up to 24 characters" />}
      <InputField {...field('example')} label="Example answer" hint="Shown under the question. Can stay empty." placeholder="After 5 pm" />
      <InputField {...field('key')} label="Field name" hint="Small letters, digits and _. It is made from the label while this is empty." placeholder={makeKey(values.label || 'delivery time', others)} />
      <div className="border-y border-sage-200">
        <Switch label="Required" text="Off: the customer can skip this question." checked={isRequired} onChange={setIsRequired} />
      </div>
    </FormModal>
  );
}
