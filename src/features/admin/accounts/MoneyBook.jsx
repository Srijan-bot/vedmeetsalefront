import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { CARD, TABLE_HEAD } from '@/features/admin/components/formStyles';
import { Empty } from '@/features/admin/components/ScreenState';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { formatDate, formatMoney, formatSigned } from '@/lib/format';
import { getMoneyRows, getMoneyTotals, MONEY_HEADERS, toMoneyCsv } from './accounts';

const LINK = 'focus-ring rounded font-medium text-sage-900 underline-offset-4 hover:underline';

/** Every payment in and out, and how much went through each way of paying. */
export default function MoneyBook({ data, onRemove }) {
  const rows = getMoneyRows(data);
  const totals = getMoneyTotals(rows);
  if (!rows.length) {
    return (
      <div className={CARD}>
        <Empty title="No money in or out in this period" text="Payments you add to orders, expenses and supplier payments are listed here." />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className={cn(CARD, 'p-5 sm:p-7')}>
        <h2 className="sr-only">Totals</h2>
        <div className="overflow-x-auto">
          <table className="w-full max-w-2xl text-left text-base tabular-nums">
            <thead>
              <tr className={TABLE_HEAD}>
                <th className="py-2 pr-3">Paid by</th>
                <th className="px-3 py-2 text-right">In</th>
                <th className="px-3 py-2 text-right">Out</th>
                <th className="py-2 pl-3 text-right">Difference</th>
              </tr>
            </thead>
            <tbody>
              {totals.methods.map((row) => <TotalRow key={row.method} label={row.method} {...row} />)}
              {totals.methods.length > 1 && <TotalRow label="Together" {...totals} isStrong />}
            </tbody>
          </table>
        </div>
      </section>

      <section className={cn(CARD, 'overflow-hidden')}>
        <h2 className="sr-only">Every payment</h2>
        <ul className="divide-y divide-sage-200">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start justify-between gap-4 px-5 py-4 sm:px-7">
              <div className="min-w-0">
                <p className="text-base font-medium text-sage-900">{row.to ? <Link to={row.to} className={LINK}>{row.what}</Link> : row.what}</p>
                <p className="text-[15px] text-stone-600">{formatDate(row.date)}, {row.method}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-base font-semibold tabular-nums text-sage-900">
                  {row.moneyIn > 0 ? `+${formatMoney(row.moneyIn)}` : `−${formatMoney(row.moneyOut)}`}
                </p>
                {row.canRemove && (
                  <button
                    type="button"
                    onClick={() => onRemove({ id: row.id, what: row.what, amount: row.moneyOut || row.moneyIn })}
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
      <Button type="button" variant="outline" onClick={() => downloadCsv('money', MONEY_HEADERS, toMoneyCsv(rows))}>Download this list</Button>
    </div>
  );
}

function TotalRow({ label, moneyIn, moneyOut, isStrong }) {
  return (
    <tr className={cn('text-stone-700', isStrong && 'border-t border-sage-200 font-semibold text-sage-900')}>
      <td className="py-2 pr-3">{label}</td>
      <td className="px-3 py-2 text-right">{formatMoney(moneyIn)}</td>
      <td className="px-3 py-2 text-right">{formatMoney(moneyOut)}</td>
      <td className="py-2 pl-3 text-right">{formatSigned(moneyIn - moneyOut)}</td>
    </tr>
  );
}
