import { PERIODS } from '@/features/admin/sales/salesReport';
import { cn } from '@/lib/cn';
import DateRangeFields from './DateRangeFields';
import FilterChips from './FilterChips';

/** Ready-made periods next to two date fields. `period` comes from usePeriod. */
export default function PeriodPicker({ period, className }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-6 gap-y-3 print:hidden', className)}>
      <FilterChips label="Period" options={PERIODS} value={period.chosen} onChange={period.choose} />
      <DateRangeFields {...period.range} onChange={period.changeDates} />
    </div>
  );
}
