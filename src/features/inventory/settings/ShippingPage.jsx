import PageHeader from '@/features/admin/components/PageHeader';
import EditableTableCard from './EditableTableCard';
import { PACKAGING_TABLE, SHIPPING_RATES_TABLE } from './shippingTables';

/** Extra screen "Courier cost calculator". The estimate itself is on each order. */
export default function ShippingPage() {
  return (
    <>
      <PageHeader title="Courier costs" text="Used for the cost estimate shown on each order. Customers do not see these prices." />
      <div className="space-y-5">
        <EditableTableCard {...SHIPPING_RATES_TABLE} />
        <EditableTableCard {...PACKAGING_TABLE} />
      </div>
    </>
  );
}
