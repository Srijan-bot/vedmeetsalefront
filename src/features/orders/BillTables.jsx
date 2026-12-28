import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';

const CELL = 'py-2.5 pr-3 align-top last:pr-0';
const NUMBER = cn(CELL, 'text-right');

/** The products. The HSN column is left out when none of them has a code, and the tax columns without GST. */
export function ItemsTable({ lines, showsGst, hasDiscount }) {
  const hasHsn = lines.some(({ hsn }) => hsn);
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-y border-sage-200 text-stone-600 [&_th]:font-medium">
            <th className={CELL}>Product</th>
            {hasHsn && <th className={CELL}>HSN</th>}
            <th className={NUMBER}>Quantity</th>
            <th className={NUMBER}>Price</th>
            {showsGst && <th className={NUMBER}>Taxable value</th>}
            {showsGst && <th className={NUMBER}>GST</th>}
            <th className={NUMBER}>{hasDiscount ? 'Amount after discount' : 'Amount'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-sage-200 border-b border-sage-200 tabular-nums">
          {lines.map((line) => (
            <tr key={line.id ?? line.itemId} className="print:break-inside-avoid">
              <td className={cn(CELL, 'min-w-40 font-semibold text-sage-900')}>
                {line.name}
                {line.size && <span className="block font-normal text-stone-600">{line.size}</span>}
              </td>
              {hasHsn && <td className={CELL}>{line.hsn}</td>}
              <td className={NUMBER}>{line.quantity}</td>
              <td className={NUMBER}>{formatAmount(line.price)}</td>
              {showsGst && <td className={NUMBER}>{formatAmount(line.taxable)}</td>}
              {showsGst && (
                <td className={NUMBER}>
                  {formatAmount(line.gst)}
                  <span className="block text-stone-600">{line.rate}%</span>
                </td>
              )}
              <td className={cn(NUMBER, 'font-semibold text-sage-900')}>{formatAmount(line.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Tax for each HSN code and rate, as the GST rules ask for. */
export function TaxTable({ bill }) {
  const { summary, isOtherState } = bill;
  const taxes = isOtherState ? [['igst', 'IGST']] : [['cgst', 'CGST'], ['sgst', 'SGST']];
  return (
    <div className="overflow-x-auto print:break-inside-avoid">
      <table className="w-full border-collapse text-left tabular-nums">
        <thead>
          <tr className="border-b border-sage-200 text-stone-600 [&_th]:font-medium">
            <th className={CELL}>HSN</th>
            <th className={NUMBER}>GST rate</th>
            <th className={NUMBER}>Taxable value</th>
            {taxes.map(([key, label]) => <th key={key} className={NUMBER}>{label}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-sage-200">
          {summary.map((row) => (
            <tr key={`${row.hsn} ${row.rate}`}>
              <td className={CELL}>{row.hsn || 'None'}</td>
              <td className={NUMBER}>{row.rate}%</td>
              <td className={NUMBER}>{formatAmount(row.taxable)}</td>
              {taxes.map(([key]) => <td key={key} className={NUMBER}>{formatAmount(row[key])}</td>)}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-sage-200 font-semibold text-sage-900">
            <td className={CELL} colSpan={2}>Total</td>
            <td className={NUMBER}>{formatAmount(bill.taxable)}</td>
            {taxes.map(([key]) => <td key={key} className={NUMBER}>{formatAmount(bill[key])}</td>)}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
