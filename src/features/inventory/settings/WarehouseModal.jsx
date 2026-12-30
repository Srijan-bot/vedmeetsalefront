import { lazy, Suspense, useState } from 'react';
import Button from '@/components/Button';
import Skeleton, { Bone } from '@/components/Skeleton';
import { INPUT, LABEL } from '@/features/admin/components/formStyles';
import { InputField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { useForm } from '@/hooks/useForm';
import { cn } from '@/lib/cn';
import { addWarehouse, updateWarehouse } from '@/services/warehouses';

const LocationPicker = lazy(() => import('@/components/LocationPicker'));

/** Adds a storeroom, or edits it when it has an id. */
export default function WarehouseModal({ warehouse, onSaved, onClose }) {
  const { values, change, field } = useForm(warehouse);
  const [isPicking, setIsPicking] = useState(false);
  const address = field('address');

  function handleAddressPicked({ full_address: fullAddress, city, state, coordinates }) {
    change({
      address: fullAddress,
      location: city || state || values.location,
      coordinates: coordinates ? `(${coordinates[0]},${coordinates[1]})` : null,
    });
    setIsPicking(false);
  }

  if (isPicking) {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-sage-900/50 dark:bg-black/60 p-4">
        <Suspense fallback={<Skeleton label="Loading the map…" className="w-full max-w-2xl"><Bone className="h-[60vh] rounded-2xl" /></Skeleton>}>
          <LocationPicker onSelectAddress={handleAddressPicked} onCancel={() => setIsPicking(false)} />
        </Suspense>
      </div>
    );
  }

  return (
    <FormModal
      title={warehouse.id ? 'Change storeroom' : 'Add a storeroom'}
      failure="The storeroom was not saved."
      save={() => (warehouse.id ? updateWarehouse(warehouse.id, values) : addWarehouse(values))}
      onSaved={onSaved}
      onClose={onClose}
    >
      <InputField label="Name" {...field('name')} required />
      <div>
        <label htmlFor={address.id} className={LABEL}>Address</label>
        <textarea {...address} rows="3" className={cn(INPUT, 'py-3')} />
        <Button type="button" variant="outline" size="sm" onClick={() => setIsPicking(true)} className="mt-2">Pick on a map</Button>
      </div>
      <InputField label="City" {...field('location')} required />
    </FormModal>
  );
}
