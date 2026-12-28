import { useState } from 'react';
import ChoiceButtons from '@/features/admin/components/ChoiceButtons';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { InputField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { WarehouseField } from '@/features/inventory/components/stockOptions';
import { useForm } from '@/hooks/useForm';
import { isSurprisingCount } from '@/lib/inventory';
import { setStockCount } from '@/services/stock';

/** Values are the movement types the database accepts. */
const REASONS = [
  { value: 'audit', label: 'I counted them', note: 'Counted by hand' },
  { value: 'damaged', label: 'Some were damaged', note: 'Damaged' },
  { value: 'expired', label: 'Some had expired', note: 'Expired' },
  { value: 'adjustment', label: 'Another reason', note: 'Corrected by hand' },
];

/** Asks for the number on the shelf, not for a plus or minus. */
export default function FixCountModal({ item, warehouses, onSaved, onClose }) {
  const { notify, ask } = useFeedback();
  const [reason, setReason] = useState(REASONS[0].value);
  const { values, field } = useForm({ counted: '', note: '', warehouseId: warehouses[0]?.id ?? '' });
  const isSplit = warehouses.length > 1;

  async function save() {
    const counted = parseInt(values.counted);
    if (!isSplit && isSurprisingCount(item.stock, counted)) {
      const isSure = await ask({
        title: `Is ${counted} right?`,
        text: `The count now is ${item.stock}. Check that no digit was added or left out.`,
        confirmLabel: `Yes, there are ${counted}`,
        cancelLabel: 'No, change it',
      });
      if (!isSure) return false;
    }
    await setStockCount({
      variantId: item.id,
      counted,
      // More than before cannot be explained by damage or expiry.
      type: counted > item.stock && !isSplit ? 'audit' : reason,
      reason: values.note.trim() || REASONS.find(({ value }) => value === reason).note,
      warehouseId: isSplit ? values.warehouseId : undefined,
    });
    notify(`${item.name}: the count is now ${isSplit ? 'corrected' : counted}.`);
    return true;
  }

  return (
    <FormModal title="Fix the count" subtitle={item.name} failure="The count did not change." save={save} onSaved={onSaved} onClose={onClose}>
      {isSplit && <WarehouseField {...field('warehouseId')} label="Which storeroom did you count?" warehouses={warehouses} />}
      <InputField
        {...field('counted')}
        label="How many are on the shelf now?"
        hint={`The shop shows ${item.stock}${isSplit ? ' in all storerooms together' : ''}.`}
        type="number"
        inputMode="numeric"
        min="0"
        step="1"
        required
        autoFocus
        inputClassName="max-w-40 text-xl font-semibold tabular-nums"
      />
      <ChoiceButtons legend="Why did it change?" options={REASONS} value={reason} onChange={setReason} />
      <InputField {...field('note')} label="Note, if you want to add one" />
    </FormModal>
  );
}
