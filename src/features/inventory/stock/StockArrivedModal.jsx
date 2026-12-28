import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import Modal from '@/components/Modal';
import { ERROR_BOX, NOTE_BOX } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { InputField } from '@/features/admin/components/fields';
import { VariantField, WarehouseField } from '@/features/inventory/components/stockOptions';
import { useForm } from '@/hooks/useForm';
import { countOf, toDateInput } from '@/lib/format';
import { getItemName } from '@/lib/inventory';
import { receiveStock } from '@/services/stock';
import { describeExpiry } from './stockItems';

/** For packs without a printed number: the day they arrived. */
const makeBatchNumber = () => `ARRIVED-${toDateInput(new Date())}`;

const toCost = (variant) => (variant?.cost_price > 0 ? String(variant.cost_price) : '');

/** Adds goods that came without a bill, such as own production. Goods with a bill go through a purchase, which counts them too. */
export default function StockArrivedModal({ variants, warehouses, batches, item, onSaved, onClose }) {
  const { notify } = useFeedback();
  const { values, change, field } = useForm({
    variantId: item?.id ?? '',
    units: '',
    costPrice: toCost(item?.variant),
    expiryDate: '',
    batchNumber: '',
    warehouseId: warehouses[0]?.id ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const variant = variants.find(({ id }) => id === values.variantId);
  const batchNumber = values.batchNumber.trim() || makeBatchNumber();
  const existing = batches.find((batch) => batch.variant_id === values.variantId && batch.batch_number === batchNumber);

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    const isMoreToCome = event.nativeEvent.submitter?.value === 'more';
    setSaving(true);
    setError('');
    const units = parseInt(values.units);
    try {
      await receiveStock({
        lines: [{
          variantId: values.variantId,
          units,
          costPrice: values.costPrice === '' ? null : parseFloat(values.costPrice),
          batchNumber,
          expiryDate: values.expiryDate,
        }],
        warehouseId: values.warehouseId || undefined,
      });
    } catch (saveError) {
      console.error('Error receiving stock:', saveError);
      setError(`Nothing was added. ${saveError.message}`);
      setSaving(false);
      return;
    }

    notify(`${countOf(units, 'unit')} of ${getItemName(variant)} added.`);
    onSaved();
    if (isMoreToCome) {

      change({ variantId: '', units: '', costPrice: '', expiryDate: '', batchNumber: '' });
      setSaving(false);
    } else {
      onClose();
    }
  }

  return (
    <Modal title="Stock arrived" onClose={onClose} className="sm:max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-5">
        <p className={NOTE_BOX}>
          Did a bill come with the goods? Then use{' '}
          <Link to="/admin/suppliers/purchase" className="focus-ring rounded font-medium text-sage-900 underline underline-offset-4">New purchase</Link>.
          It counts the goods too, and keeps what you owe.
        </p>
        <VariantField
          {...field('variantId')}
          variants={variants}
          onChange={(event) => {
            const chosen = variants.find(({ id }) => id === event.target.value);
            change({ variantId: event.target.value, costPrice: toCost(chosen) });
          }}
        />
        <div className="grid grid-cols-2 gap-4">
          <InputField {...field('units')} label="How many units?" type="number" inputMode="numeric" min="1" step="1" required autoFocus={Boolean(item)} />
          <InputField {...field('costPrice')} label="Cost of one (₹)" type="number" inputMode="decimal" min="0" step="any" />
          <InputField {...field('expiryDate')} label="Expiry date" type="date" />
          <InputField {...field('batchNumber')} label="Batch number" placeholder="On the pack" />
        </div>
        {warehouses.length > 1 && <WarehouseField {...field('warehouseId')} label="Put them in" warehouses={warehouses} />}

        {existing && (
          <p className={NOTE_BOX}>
            Batch {batchNumber} is already on record ({describeExpiry(existing).toLowerCase()}). These units will be added to it.
          </p>
        )}
        {error && <p role="alert" className={ERROR_BOX}>{error}</p>}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button type="submit" size="lg" disabled={saving} className="sm:order-2">{saving ? 'Saving…' : 'Add to stock'}</Button>
          <Button type="submit" value="more" size="lg" variant="outline" disabled={saving}>Add, then another</Button>
        </div>
      </form>
    </Modal>
  );
}
