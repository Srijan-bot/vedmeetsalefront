import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { InputField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { useForm } from '@/hooks/useForm';
import { getMinStock } from '@/lib/inventory';
import { updateVariant } from '@/services/variants';

/** When to order again, and how much. */
export default function ReorderLevelModal({ item, onSaved, onClose }) {
  const { notify } = useFeedback();
  const { values, field } = useForm({
    min_stock_level: String(getMinStock(item.variant)),
    reorder_quantity: item.variant.reorder_quantity ? String(item.variant.reorder_quantity) : '',
  });

  async function save() {
    await updateVariant(item.id, {
      min_stock_level: Number(values.min_stock_level),
      ...(values.reorder_quantity && { reorder_quantity: Number(values.reorder_quantity) }),
    });
    notify('Reorder level saved.');
  }

  return (
    <FormModal title="Reorder level" subtitle={item.name} failure="The reorder level was not saved." save={save} onSaved={onSaved} onClose={onClose}>
      <InputField
        {...field('min_stock_level')}
        label="Warn me at this many units or fewer"
        type="number"
        inputMode="numeric"
        min="1"
        step="1"
        required
        autoFocus
        inputClassName="max-w-40"
      />
      <InputField
        {...field('reorder_quantity')}
        label="Units I usually order"
        hint="Used in the list you can copy for the supplier."
        type="number"
        inputMode="numeric"
        min="1"
        step="1"
        inputClassName="max-w-40"
      />
    </FormModal>
  );
}
