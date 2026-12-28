import { useState } from 'react';
import { InputField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { useEntryId } from '@/features/admin/components/moneyForms';
import Stepper from '@/features/admin/components/Stepper';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useForm } from '@/hooks/useForm';
import { formatMoney, toDateInput } from '@/lib/format';
import { toPaise } from '@/lib/orders';
import { getSentBackLines } from '@/lib/purchase';
import { getSentBackUnits } from '@/lib/suppliers';
import { sendGoodsBack } from '@/services/purchases';

/** Goods of one bill that go back to the supplier, such as damaged or expired ones. */
export default function ReturnGoodsModal({ bill, onSaved, onClose }) {
  const { notify } = useFeedback();
  const id = useEntryId();
  const today = toDateInput(new Date());
  const { values, field } = useForm({ date: today, note: '' });
  const [chosen, setChosen] = useState(() => new Map());
  const gone = getSentBackUnits(bill);
  const open = bill.lines.map((line, index) => ({ ...line, index, left: line.units - (gone.get(index) ?? 0) })).filter(({ left }) => left > 0);
  const total = toPaise(getSentBackLines(bill.purchase, chosen).reduce((sum, { amount }) => sum + amount, 0));

  async function save() {
    if (!(total > 0)) throw new Error('Choose how many units go back.');
    await sendGoodsBack({ id, bill, chosen, date: values.date, note: values.note.trim() });
    notify(`Goods for ${formatMoney(total)} sent back to ${bill.supplier}.`);
  }

  return (
    <FormModal
      title="Send goods back"
      subtitle="They leave your stock, and you owe the supplier less."
      failure="Nothing was saved."
      save={save}
      onSaved={onSaved}
      onClose={onClose}
      className="sm:max-w-lg"
    >
      <ul className="divide-y divide-sage-200 border-y border-sage-200">
        {open.map(({ index, name, batch, left }) => (
          <li key={index} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
            <div className="min-w-0 flex-1 basis-44">
              <p className="text-base font-medium leading-snug text-sage-900">{name}</p>
              <p className="text-[15px] text-stone-600">{[batch && `Batch ${batch}`, `${left} bought`].filter(Boolean).join(', ')}</p>
            </div>
            <Stepper value={chosen.get(index) ?? 0} min={0} max={left} name={name} onChange={(units) => setChosen(new Map(chosen).set(index, units))} />
          </li>
        ))}
      </ul>
      <p className="flex justify-between gap-4 text-lg font-semibold text-sage-900">
        <span>Less to pay, with GST</span>
        <span className="tabular-nums">{formatMoney(total)}</span>
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <InputField {...field('date')} label="Date" type="date" max={today} required />
        <InputField {...field('note')} label="Why?" placeholder="Damaged, expired" />
      </div>
    </FormModal>
  );
}
