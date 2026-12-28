import { InputField, SelectField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { AmountAndDate, MethodField } from '@/features/admin/components/moneyFields';
import { readAmount, useEntryId } from '@/features/admin/components/moneyForms';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useForm } from '@/hooks/useForm';
import { formatMoney, toDateInput } from '@/lib/format';
import { addExpense } from '@/services/accounting';
import { EXPENSE_KINDS } from './accounts';

export default function ExpenseModal({ onSaved, onClose }) {
  const { notify } = useFeedback();
  const id = useEntryId();
  const { values, field } = useForm({ amount: '', date: toDateInput(new Date()), kind: EXPENSE_KINDS[0], method: 'UPI', note: '' });

  async function save() {
    const amount = readAmount(values.amount);
    await addExpense({ id, amount, kind: values.kind, method: values.method, date: values.date, note: values.note.trim() });
    notify(`Expense of ${formatMoney(amount)} added.`);
  }

  return (
    <FormModal title="Add an expense" failure="The expense was not saved." save={save} onSaved={onSaved} onClose={onClose}>
      <AmountAndDate field={field} />
      <SelectField {...field('kind')} label="What was it for?" hint="Goods for the shop go under Suppliers, not here.">
        {EXPENSE_KINDS.map((kind) => <option key={kind}>{kind}</option>)}
      </SelectField>
      <MethodField field={field} />
      <InputField {...field('note')} label="Note, if you like" />
    </FormModal>
  );
}
