import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { InputField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { VariantField, WarehouseField } from '@/features/inventory/components/stockOptions';
import { useForm } from '@/hooks/useForm';
import { transferStock } from '@/services/stock';

/** Only offered while the shop has more than one storeroom. */
export default function TransferStockModal({ variants, warehouses, onSaved, onClose }) {
  const { notify } = useFeedback();
  const { values, field } = useForm({
    variantId: '',
    fromId: warehouses[0]?.id ?? '',
    toId: warehouses[1]?.id ?? '',
    units: '',
    reason: '',
  });

  async function save() {
    if (values.fromId === values.toId) throw new Error('Choose two different storerooms.');
    await transferStock({ ...values, units: parseInt(values.units), reason: values.reason.trim() || 'Moved between storerooms' });
    notify('Stock moved.');
  }

  return (
    <FormModal title="Move between storerooms" submitLabel="Move" failure="Nothing was moved." save={save} onSaved={onSaved} onClose={onClose}>
      <VariantField {...field('variantId')} variants={variants} />
      <div className="grid grid-cols-2 gap-4">
        <WarehouseField {...field('fromId')} label="From" warehouses={warehouses} />
        <WarehouseField {...field('toId')} label="To" warehouses={warehouses} />
      </div>
      <InputField {...field('units')} label="How many units?" type="number" inputMode="numeric" min="1" step="1" required />
      <InputField {...field('reason')} label="Note, if you want to add one" />
    </FormModal>
  );
}
