import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { CARD, CARD_TITLE, NOTE_BOX, TABLE_HEAD } from '@/features/admin/components/formStyles';
import { Empty } from '@/features/admin/components/ScreenState';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { countOf, formatMoney, formatSigned } from '@/lib/format';
import { RETURN_HEADERS, toReturnsCsv } from '@/lib/returns';
import { getGstReport, GST_HEADERS, toGstCsv } from './accounts';

const listNames = (names) => (names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', '));

/** GST of a period for the accountant: what customers paid, by HSN code and by state, and what suppliers charged. */
export default function GstView({ data }) {
  const { company, invoices, returns } = data;
  const report = getGstReport(data);
  const { totals, onBills, toPay, lines } = report;
  if (!lines.length && !returns.length && !onBills) return <div className={CARD}><Empty title="No sales in this period" /></div>;

  const hints = [
    !company.gstin && <>Your GST number is not filled in, so your bills do not show GST. Add it in <Link to="/admin/settings" className="font-medium underline underline-offset-4">Settings</Link>.</>,
    report.unrated.length > 0 && `No GST rate was chosen for ${listNames(report.unrated)}, so 18% is used. Choose the right rate on the product’s page.`,
    report.uncoded.length > 0 && `No HSN code for ${listNames(report.uncoded)}.`,
    report.placeless > 0 && `${countOf(report.placeless, 'order')} without a known state, counted as sold in your own state.`,
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      <section className={cn(CARD, 'p-5 sm:p-7')}>
        <h2 className={CARD_TITLE}>{toPay >= 0 ? `About ${formatMoney(toPay)} GST to pay` : `About ${formatMoney(-toPay)} GST to get back`}</h2>
        <dl className="mt-4 max-w-md space-y-2.5 text-base">
          <Line label="In your sales" amount={report.onSales} />
          {report.onReturns !== 0 && <Line label="On return invoices" amount={-report.onReturns} />}
          <Line label="On your suppliers’ bills" amount={-onBills} />
        </dl>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-stone-600">
          Worked out from your orders and the bills you added under Suppliers. Let your accountant check it before you file the return.
        </p>
      </section>

      {hints.length > 0 && (
        <div className={cn(NOTE_BOX, 'space-y-1.5')}>
          {hints.map((hint, index) => <p key={index}>{hint}</p>)}
        </div>
      )}

      {(lines.length > 0 || returns.length > 0) && (
        <>
          <TaxCard title="By HSN code and rate" rows={report.byRate} totals={totals} label="HSN" getLabel={({ hsn }) => hsn || 'None'} hasRate />
          <TaxCard title="By state" rows={report.byState} totals={totals} label="State" getLabel={({ state }) => state} />
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="outline" onClick={() => downloadCsv('gst', GST_HEADERS, toGstCsv(lines, invoices))}>
              Download every sale for the accountant
            </Button>
            {returns.length > 0 && (
              <Button type="button" variant="outline" onClick={() => downloadCsv('returns', RETURN_HEADERS, toReturnsCsv(returns))}>
                Download the return invoices
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Line({ label, amount }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-stone-700">{label}</dt>
      <dd className="tabular-nums text-sage-900">{formatSigned(amount)}</dd>
    </div>
  );
}

function TaxCard({ title, rows, totals, label, getLabel, hasRate }) {
  const cells = ['taxable', 'cgst', 'sgst', 'igst'];
  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>{title}</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-[15px] tabular-nums">
          <thead>
            <tr className={cn(TABLE_HEAD, '[&_th]:whitespace-nowrap')}>
              <th className="py-2.5 pr-3">{label}</th>
              {hasRate && <th className="px-3 py-2.5 text-right">Rate</th>}
              <th className="px-3 py-2.5 text-right">Without GST</th>
              <th className="px-3 py-2.5 text-right">CGST</th>
              <th className="px-3 py-2.5 text-right">SGST</th>
              <th className="py-2.5 pl-3 text-right">IGST</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sage-200 text-stone-700">
            {rows.map((row) => (
              <tr key={`${getLabel(row)} ${row.rate}`}>
                <td className="py-3 pr-3 font-medium text-sage-900">{getLabel(row)}</td>
                {hasRate && <td className="px-3 py-3 text-right">{row.rate}%</td>}
                {cells.map((cell) => <td key={cell} className="px-3 py-3 text-right last:pr-0">{formatSigned(row[cell])}</td>)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-sage-200 font-semibold text-sage-900">
              <td className="py-3 pr-3" colSpan={hasRate ? 2 : 1}>Total</td>
              {cells.map((cell) => <td key={cell} className="px-3 py-3 text-right last:pr-0">{formatSigned(totals[cell])}</td>)}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
