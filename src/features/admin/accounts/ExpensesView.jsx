import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { Empty } from '@/features/admin/components/ScreenState';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { formatDate, formatMoney, formatSigned } from '@/lib/format';
import { getSpending, SPENDING_HEADERS, toSpendingCsv } from './accounts';

const LINK = 'focus-ring rounded font-medium text-sage-900 underline-offset-4 hover:underline';

/** Everything the shop spent in a period: expenses and purchase invoices, paid or not. */
export default function ExpensesView({ data, onRemove }) {
  const { rows, kinds, total } = getSpending(data.entries);
  if (!rows.length) {
    return (
      <div className={CARD}>
        <Empty title="No expenses in this period" text="Expenses you add and purchase invoices from suppliers are listed here." />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className={cn(CARD, 'p-5 sm:p-7')}>
        <h2 className={CARD_TITLE}>Expenses of {formatSigned(total)}</h2>
        <dl className="mt-4 max-w-md space-y-2.5 text-base">
          {kinds.map(({ name, amount }) => (
            <div key={name} className="flex justify-between gap-4">
              <dt className="text-stone-700">{name}</dt>
              <dd className="tabular-nums text-sage-900">{formatSigned(amount)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[15px] text-stone-600">With GST, whether you have paid them yet or not.</p>
      </section>

      <section className={cn(CARD, 'overflow-hidden')}>
        <h2 className="sr-only">Every expense</h2>
        <ul className="divide-y divide-sage-200">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start justify-between gap-4 px-5 py-4 sm:px-7">
              <div className="min-w-0">
                <p className="text-base font-medium text-sage-900">{row.to ? <Link to={row.to} className={LINK}>{row.what}</Link> : row.what}</p>
                <p className="text-[15px] text-stone-600">{formatDate(row.date)}, {row.note}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-base font-semibold tabular-nums text-sage-900">{formatSigned(row.amount)}</p>
                {row.gst > 0 && <p className="text-[15px] text-stone-600">{formatMoney(row.gst)} GST</p>}
                {row.canRemove && (
                  <button
                    type="button"
                    onClick={() => onRemove({ id: row.id, what: row.what, amount: row.amount })}
                    className="focus-ring min-h-9 rounded text-[15px] font-medium text-stone-700 underline underline-offset-4 hover:text-sage-900"
                  >
                    Remove
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <Button type="button" variant="outline" onClick={() => downloadCsv('expenses', SPENDING_HEADERS, toSpendingCsv(rows))}>Download this list</Button>
    </div>
  );
}
