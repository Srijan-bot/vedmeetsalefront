import { useCallback, useState } from 'react';
import Button from '@/components/Button';
import FilterChips from '@/features/admin/components/FilterChips';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import DateRangeFields from '@/features/admin/components/DateRangeFields';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { getAllBatches, getInventoryLedger } from '@/services/stock';
import { getAllVariants } from '@/services/variants';
import AgingReport from './AgingReport';
import GstReport from './GstReport';
import PurchasesReport from './PurchasesReport';

const MAX_LEDGER_ROWS = 1000;
const REPORTS = [
  { value: 'purchases', label: 'Purchases by month', Report: PurchasesReport },
  { value: 'gst', label: 'GST paid on purchases', Report: GstReport },
  { value: 'aging', label: 'Stock that is not moving', Report: AgingReport },
];

/** Extra screen "Purchase and expiry reports". Sales have their own report under Business. */
export default function ReportsPage() {
  const [chosen, setChosen] = useState(REPORTS[0].value);
  const [range, setRange] = useState({ startDate: '', endDate: '' });

  const loadReportData = useCallback(async () => {
    const [variants, batches, ledger] = await Promise.all([
      getAllVariants(),
      getAllBatches(),
      getInventoryLedger({ ...range, limit: MAX_LEDGER_ROWS }),
    ]);
    return { variants, batches, ledger };
  }, [range]);
  const { data, loading, error, reload } = useAsyncData(loadReportData);
  const { Report } = REPORTS.find(({ value }) => value === chosen);

  return (
    <>
      <PageHeader title="Purchase reports" text="Made from the deliveries you added under Stock. For sales, open the sales report.">
        <Button type="button" variant="outline" onClick={() => window.print()}>Print</Button>
      </PageHeader>
      <div className="mb-4 space-y-3 print:hidden">
        <FilterChips label="Report" options={REPORTS} value={chosen} onChange={setChosen} />
        {chosen !== 'aging' && <DateRangeFields {...range} onChange={(changes) => setRange((current) => ({ ...current, ...changes }))} />}
      </div>
      {loading && <Loading />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && <section className={cn(CARD, 'p-5 sm:p-7')}><Report data={data} /></section>}
    </>
  );
}
