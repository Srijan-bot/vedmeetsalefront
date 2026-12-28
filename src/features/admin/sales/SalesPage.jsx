import { Download } from 'lucide-react';
import { useCallback } from 'react';
import Button from '@/components/Button';
import Thumbnail from '@/components/Thumbnail';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import PeriodPicker from '@/features/admin/components/PeriodPicker';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { usePeriod } from '@/features/admin/components/usePeriod';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { countOf, formatDate, formatMoney, formatSigned } from '@/lib/format';
import { getOrdersBetween } from '@/services/orders';
import { getReturnsBetween, withReturns } from '@/services/returns';
import { CSV_HEADERS, getSalesByProduct, getSalesTotals, toCsvRow } from './salesReport';

const NOTHING = { orders: [], returns: [] };

async function loadSales(from, to) {
  const [orders, returns] = await Promise.all([getOrdersBetween(from, to).then(withReturns), getReturnsBetween(from, to)]);
  return { orders, returns };
}

/** What was sold in a period, from the orders. */
export default function SalesPage() {
  const period = usePeriod();
  const { from, to, range } = period;
  const loader = useCallback(() => (from && to ? loadSales(from, to) : NOTHING), [from, to]);
  const { data, loading, error, reload } = useAsyncData(loader, NOTHING);
  const { orders, returns } = data;

  return (
    <>
      <PageHeader title="Sales report" text="Counted from the orders, without cancelled ones and less what came back.">
        <Button type="button" variant="outline" disabled={orders.length === 0} onClick={() => downloadCsv('sales', CSV_HEADERS, orders.map(toCsvRow))}>
          <Download className="h-5 w-5" aria-hidden="true" /> Download
        </Button>
      </PageHeader>

      <PeriodPicker period={period} className="mb-5" />

      {loading && <Loading text="Adding up the sales…" shape="figures" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && <Report orders={orders} returns={returns} range={range} />}
    </>
  );
}

function Report({ orders, returns, range }) {
  const totals = getSalesTotals(orders, returns);
  if (!range.startDate || !range.endDate) {
    return <div className={CARD}><Empty title="Choose both dates" /></div>;
  }
  if (totals.orders === 0 && totals.returns === 0) {
    return (
      <div className={CARD}>
        <Empty
          title="No sales in this period"
          text={`${formatDate(range.startDate)} to ${formatDate(range.endDate)}. Only sales recorded under Orders are counted.`}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className={cn(CARD, 'p-5 sm:p-7')}>
        <h2 className="sr-only">Totals</h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
          <Figure label="Sales" value={formatSigned(totals.total)} note={countOf(totals.orders, 'order')} isMain />
          <Figure label="Units sold" value={totals.units.toLocaleString('en-IN')} />
          <Figure label="GST in these sales" value={formatSigned(totals.gst)} note="Already inside the prices" />
          <Figure label="In orders not fully paid" value={formatMoney(totals.unpaid)} />
        </dl>
        {(totals.undone > 0 || totals.returns > 0) && (
          <div className="mt-5 border-t border-sage-200 pt-4 text-[15px] text-stone-600">
            {totals.returns > 0 && <p>{countOf(totals.returns, 'return invoice')} of {formatMoney(totals.returned)} subtracted.</p>}
            {totals.undone > 0 && <p>{countOf(totals.undone, 'cancelled order')} not counted.</p>}
          </div>
        )}
      </section>

      <section className={cn(CARD, 'overflow-hidden')}>
        <h2 className={cn(CARD_TITLE, 'px-5 pb-1 pt-5 sm:px-7 sm:pt-6')}>What sold</h2>
        <ul className="divide-y divide-sage-200">
          {getSalesByProduct(orders, returns).map(({ key, name, size, image, units, total }) => (
            <li key={key} className="flex items-center gap-4 px-5 py-4 sm:px-7">
              <Thumbnail src={image} className="h-14 w-14 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-base font-semibold leading-snug text-sage-900">{name}</p>
                {size && <p className="text-[15px] text-stone-600">{size}</p>}
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className="text-base font-semibold text-sage-900">{formatSigned(total)}</p>
                <p className="text-[15px] text-stone-600">{countOf(units, 'unit')}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="border-t border-sage-200 px-5 py-4 text-[15px] text-stone-600 sm:px-7">
          Product amounts are before delivery charges and discounts on a whole order.
        </p>
      </section>
    </div>
  );
}

function Figure({ label, value, note, isMain }) {
  return (
    <div className={cn(isMain && 'col-span-2 lg:col-span-1')}>
      <dt className="text-[15px] text-stone-600">{label}</dt>
      <dd className="mt-1 text-[1.75rem] font-semibold leading-none tabular-nums text-sage-900">{value}</dd>
      {note && <dd className="mt-1.5 text-[15px] text-stone-600">{note}</dd>}
    </div>
  );
}
