import { useState } from 'react';
import Button from '@/components/Button';
import DeleteButton from '@/features/admin/components/DeleteButton';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { deleteWarehouse, getWarehouses } from '@/services/warehouses';
import WarehouseModal from './WarehouseModal';

const NEW_WAREHOUSE = { name: '', location: '', address: '' };

/** Extra screen "More than one storeroom". */
export default function WarehousesPage() {
  const { data: warehouses, loading, error, reload } = useAsyncData(getWarehouses, []);
  const { ask, notify, notifyError } = useFeedback();
  const [openWarehouse, setOpenWarehouse] = useState(null);

  async function handleDelete({ id, name }) {
    const isSure = await ask({
      title: `Delete ${name}?`,
      text: 'Move its stock to another storeroom first. A storeroom with stock history cannot be deleted.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!isSure) return;
    try {
      await deleteWarehouse(id);
      notify('Storeroom deleted.');
      reload();
    } catch (deleteError) {
      console.error('Error deleting storeroom:', deleteError);
      notifyError(`${name} was not deleted. It probably has stock history.`);
    }
  }

  return (
    <>
      <PageHeader title="Storerooms" text="Stock is counted in each storeroom. The shop shows the total.">
        <Button type="button" onClick={() => setOpenWarehouse(NEW_WAREHOUSE)}>Add a storeroom</Button>
      </PageHeader>

      {loading && <Loading />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <div className={cn(CARD, 'overflow-hidden')}>
          <ul className="divide-y divide-sage-200">
            {warehouses.map((warehouse) => (
              <li key={warehouse.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 sm:px-6">
                <div className="min-w-0 flex-1">
                  <p className="text-[17px] font-semibold text-sage-900">{warehouse.name}</p>
                  <p className="text-[15px] text-stone-600">{[warehouse.address, warehouse.location].filter(Boolean).join(', ')}</p>
                </div>
                <Button type="button" variant="outline" onClick={() => setOpenWarehouse(warehouse)}>Change</Button>
                {warehouses.length > 1 && <DeleteButton label={`Delete ${warehouse.name}`} onClick={() => handleDelete(warehouse)} />}
              </li>
            ))}
          </ul>
          {warehouses.length === 0 && <Empty title="No storerooms yet" />}
        </div>
      )}
      {openWarehouse && <WarehouseModal warehouse={openWarehouse} onSaved={reload} onClose={() => setOpenWarehouse(null)} />}
    </>
  );
}
