import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import Thumbnail from '@/components/Thumbnail';
import FilterChips from '@/features/admin/components/FilterChips';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import DateRangeFields from '@/features/admin/components/DateRangeFields';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { formatWhen } from '@/lib/format';
import { getItemName } from '@/lib/inventory';
import { getStockMovements } from '@/services/stock';

const LIMIT = 200;

/** The database's movement types in plain words. */
const TYPE_LABELS = {
  purchase: 'Arrived',
  opening_stock: 'Opening stock',
  import: 'Imported',
  sale: 'Sold',
  return: 'Returned',
  audit: 'Counted',
  adjustment: 'Corrected',
  damaged: 'Damaged',
  expired: 'Expired',
  transfer_in: 'Moved in',
  transfer_out: 'Moved out',
};

const GROUPS = [
  { value: 'all', label: 'Everything', types: [] },
  { value: 'arrived', label: 'Arrived', types: ['purchase', 'opening_stock', 'import'] },
  { value: 'sold', label: 'Sold and returned', types: ['sale', 'return'] },
  { value: 'corrected', label: 'Counted and corrected', types: ['audit', 'adjustment'] },
  { value: 'lost', label: 'Damaged and expired', types: ['damaged', 'expired'] },
];

const getItem = ({ product_variants: variant }) => getItemName(variant ?? {});
const getPerson = ({ performer }) => performer?.full_name || performer?.email?.split('@')[0] || '';
const isOrder = ({ transaction_type: type, reference_id: id }) => ['sale', 'return'].includes(type) && id;

const toCsvRow = (movement) => [
  new Date(movement.created_at).toLocaleString('en-IN'),
  getItem(movement),
  TYPE_LABELS[movement.transaction_type] ?? movement.transaction_type,
  movement.quantity_change,
  movement.reason,
  getPerson(movement),
];

export default function StockHistoryPage() {
  const [group, setGroup] = useState('all');
  const [dates, setDates] = useState({ startDate: '', endDate: '' });
  const loader = useCallback(
    () => getStockMovements({ types: GROUPS.find(({ value }) => value === group).types, limit: LIMIT, ...dates }),
    [group, dates],
  );
  const { data: movements, loading, error, reload } = useAsyncData(loader, []);

  return (
    <>
      <PageHeader title="Stock history" text="Every change to a count, with who made it." back={{ to: '/admin/stock', label: 'Stock' }}>
        <Button
          type="button"
          variant="outline"
          disabled={!movements.length}
          onClick={() => downloadCsv('stock_history', ['When', 'Product', 'What', 'Units', 'Note', 'Who'], movements.map(toCsvRow))}
        >
          Download
        </Button>
      </PageHeader>

      <div className="mb-4 space-y-3">
        <FilterChips label="Show changes" options={GROUPS} value={group} onChange={setGroup} />
        <DateRangeFields {...dates} onChange={(changes) => setDates((current) => ({ ...current, ...changes }))} />
      </div>

      {loading && <Loading />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <div className={cn(CARD, 'overflow-hidden')}>
          <ul className="divide-y divide-sage-200">
            {movements.map((movement) => <Movement key={movement.id} movement={movement} />)}
          </ul>
          {movements.length === 0 && <Empty title="No changes found" text="Sales, deliveries and corrections are listed here as they happen." />}
          {movements.length === LIMIT && (
            <p className="border-t border-sage-200 px-4 py-3 text-[15px] text-stone-600 sm:px-6">
              The latest {LIMIT} changes are shown. Choose dates to see older ones.
            </p>
          )}
        </div>
      )}
    </>
  );
}

function Movement({ movement }) {
  const { quantity_change: change, transaction_type: type, reason, created_at: createdAt, product_variants: variant } = movement;
  const person = getPerson(movement);
  const label = TYPE_LABELS[type] ?? type;
  // "Counted by hand" already says what happened, so "Counted: " is left out.
  const isRepeated = reason?.startsWith(label);
  return (
    <li className="flex items-center gap-4 px-4 py-3.5 sm:px-6">
      <Thumbnail src={variant?.products?.image} className="hidden sm:flex" />
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold leading-snug text-sage-900">{getItem(movement)}</p>
        <p className="mt-0.5 text-[15px] leading-snug text-stone-600">
          {!isRepeated && label}
          {reason && !isRepeated && ': '}
          {isOrder(movement) ? (
            <Link to={`/admin/orders/${movement.reference_id}`} className="font-medium text-sage-700 underline underline-offset-4">{reason}</Link>
          ) : (
            reason
          )}
        </p>
        <p className="text-[15px] text-stone-600">{[formatWhen(createdAt), person].filter(Boolean).join(', by ')}</p>
      </div>
      <p className={cn('text-xl font-semibold tabular-nums', change > 0 ? 'text-sage-700' : 'text-sage-900')}>
        {change > 0 ? `+${change}` : `−${Math.abs(change)}`}
      </p>
    </li>
  );
}
