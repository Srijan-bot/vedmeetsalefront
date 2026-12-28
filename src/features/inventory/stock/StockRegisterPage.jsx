import { useCallback } from 'react';
import Button from '@/components/Button';
import { CARD, TABLE_HEAD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import PeriodPicker from '@/features/admin/components/PeriodPicker';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { usePeriod } from '@/features/admin/components/usePeriod';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { formatMoney } from '@/lib/format';
import { getMovementsSince } from '@/services/stock';
import { getAllVariants } from '@/services/variants';
import { toStockItems } from './stockItems';
import { COLUMNS, getRegister, getRegisterTotals, REGISTER_HEADERS, toRegisterCsv } from './stockRegister';

const showNumber = (value, isChange) => {
  if (value === 0) return isChange ? '' : '0';
  return isChange && value > 0 ? `+${value}` : String(value).replace('-', '−');
};

/** Count at the start of a period, every kind of change, and count at the end: one row for each product. */
export default function StockRegisterPage() {
  const period = usePeriod();
  const { from, to, range } = period;
  const loader = useCallback(async () => {
    if (!from || !to) return [];
    const [variants, movements] = await Promise.all([getAllVariants(), getMovementsSince(from)]);
    return getRegister(toStockItems(variants, []), movements, to);
  }, [from, to]);
  const { data: rows, loading, error, reload } = useAsyncData(loader, []);
  const totals = getRegisterTotals(rows);

  return (
    <>
      <PageHeader title="Stock register" text="What was on the shelf, what came and went, and what is left." back={{ to: '/admin/stock', label: 'Stock' }}>
        {rows.length > 0 && (
          <Button type="button" variant="outline" onClick={() => downloadCsv(`stock_register_${range.startDate}_to_${range.endDate}`, REGISTER_HEADERS, toRegisterCsv(rows))}>
            Download
          </Button>
        )}
      </PageHeader>
      <PeriodPicker period={period} className="mb-5" />

      {loading && <Loading text="Going through the changes…" shape="figures" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <div className={cn(CARD, 'overflow-hidden')}>
          {rows.length === 0 && <Empty title={from && to ? 'No stock in this period' : 'Choose both dates'} />}
          {rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[15px] tabular-nums">
                <thead>
                  <tr className={cn(TABLE_HEAD, 'align-bottom')}>
                    <th className="sticky left-0 min-w-40 bg-white py-3 pl-4 pr-3 sm:min-w-56 sm:pl-6">Product</th>
                    {COLUMNS.map(({ key, label }) => <th key={key} className="px-3 py-3 text-right">{label}</th>)}
                    <th className="py-3 pl-3 pr-4 text-right sm:pr-6">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sage-200 text-stone-700">
                  {rows.map((row) => (
                    <tr key={row.item.id}>
                      <th scope="row" className="sticky left-0 bg-white py-3 pl-4 pr-3 font-medium text-sage-900 sm:pl-6">{row.item.name}</th>
                      <Cells row={row} />
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-sage-200 font-semibold text-sage-900">
                    <th scope="row" className="sticky left-0 bg-white py-3.5 pl-4 pr-3 font-semibold sm:pl-6">Together</th>
                    <Cells row={totals} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}
      {!loading && rows.length > 0 && (
        <p className="mt-3 text-[15px] text-stone-600">The value is the count at the end times the cost price of today. Products without a cost price count as nothing.</p>
      )}
    </>
  );
}

function Cells({ row }) {
  return (
    <>
      {COLUMNS.map(({ key, isChange }) => (
        <td key={key} className={cn('px-3 py-3 text-right', !isChange && 'font-medium text-sage-900')}>{showNumber(row[key], isChange)}</td>
      ))}
      <td className="py-3 pl-3 pr-4 text-right sm:pr-6">{row.value > 0 ? formatMoney(row.value) : ''}</td>
    </>
  );
}
