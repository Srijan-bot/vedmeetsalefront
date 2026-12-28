import { HeaderLine, Party, Sheet, SheetFooter, TotalLine } from '@/features/orders/billParts';
import { SHEET_HEADING, SHEET_STRONG, SHEET_TOTAL } from '@/features/orders/billStyles';
import { TaxTable } from '@/features/orders/BillTables';
import { cn } from '@/lib/cn';
import { formatAmount, formatDate } from '@/lib/format';
import { getSellerState } from '@/lib/gst';
import { buildPurchaseBill } from '@/lib/purchase';
import { amountInWords } from '@/lib/words';

const CELL = 'py-2.5 pr-3 align-top last:pr-0';
const NUMBER = cn(CELL, 'text-right');

/** A supplier's bill as the shop keeps it, for the file or the accountant. A bill without products shows its sums only. */
export default function PurchaseBill({ bill, supplier, company }) {
  const { details } = supplier;
  const known = bill.purchase?.supplier ?? {};
  const sums = bill.purchase && buildPurchaseBill(bill.purchase, getSellerState(company));
  const gstin = known.gstin || details.gstin;

  return (
    <Sheet
      title="Purchase invoice"
      subtitle="Goods bought by us"
      company={company}
      details={(
        <>
          <HeaderLine label="Their bill">{bill.number || 'No number'}</HeaderLine>
          <HeaderLine label="Date">{formatDate(bill.date)}</HeaderLine>
          {bill.due && <HeaderLine label="Pay before">{formatDate(bill.due)}</HeaderLine>}
          {sums?.supplierState && <HeaderLine label="Supplied from">{sums.supplierState}</HeaderLine>}
        </>
      )}
    >
      <Party heading="Supplier" name={bill.supplier} lines={[known.address || details.address, details.state || known.state, known.phone || details.phone]} gstin={gstin} />

      {sums && <LinesTable lines={sums.lines} />}

      <div className="mt-6 grid grid-cols-1 items-start gap-6 sm:grid-cols-2 print:mt-4 print:grid-cols-2 print:gap-5">
        <div className="space-y-5 sm:order-1 print:order-1">
          <div>
            <p className={SHEET_HEADING}>Total in words</p>
            <p className="mt-0.5 font-medium text-sage-900">{amountInWords(bill.amount)}</p>
          </div>
          {bill.note && (
            <div>
              <p className={SHEET_HEADING}>Note</p>
              <p className="mt-0.5">{bill.note}</p>
            </div>
          )}
        </div>

        <dl className="order-first space-y-1.5 sm:order-2 print:order-2">
          {sums && <TotalLine label={sums.isGstIncluded ? 'Products, with GST' : 'Products'} amount={sums.items} />}
          {sums?.discount > 0 && <TotalLine label="Discount" amount={-sums.discount} />}
          {sums && !sums.isGstIncluded && sums.gst > 0 && <TotalLine label="GST" amount={sums.gst} />}
          {sums?.charges > 0 && <TotalLine label="Delivery and other charges" amount={sums.charges} />}
          {sums && Math.abs(sums.rounding) >= 0.01 && <TotalLine label="Rounding" amount={sums.rounding} />}
          <TotalLine label="Total" amount={bill.amount} className={SHEET_TOTAL} />
          {(!sums || sums.isGstIncluded) && bill.gst > 0 && <TotalLine label="GST included in the total" amount={bill.gst} />}
          {bill.returns.map((row) => <TotalLine key={row.id} label={`Goods sent back ${formatDate(row.date)}`} amount={-row.amount} />)}
          {bill.payments.map((payment) => <TotalLine key={payment.id} label={`Paid ${formatDate(payment.date)}, ${payment.method}`} amount={-payment.amount} />)}
          <TotalLine label="Still to pay" amount={bill.left} className={SHEET_STRONG} />
        </dl>
      </div>

      {sums?.gst > 0 && <div className="mt-6 print:mt-4"><TaxTable bill={sums} /></div>}

      <SheetFooter company={company}>
        <p>Our own record of the supplier’s bill. For GST credit, keep the bill they gave you too.</p>
      </SheetFooter>
    </Sheet>
  );
}

function LinesTable({ lines }) {
  const has = (field) => lines.some((line) => line[field]);
  const hasSku = has('sku');
  const hasHsn = has('hsn');
  const hasBatch = has('batch') || has('expiry');
  const hasFree = has('free');
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-y border-sage-200 text-stone-600 [&_th]:font-medium">
            <th className={CELL}>Product</th>
            {hasSku && <th className={CELL}>SKU</th>}
            {hasHsn && <th className={CELL}>HSN</th>}
            {hasBatch && <th className={CELL}>Batch, expiry</th>}
            <th className={NUMBER}>Quantity</th>
            {hasFree && <th className={NUMBER}>Free</th>}
            <th className={NUMBER}>Cost</th>
            <th className={NUMBER}>GST</th>
            <th className={NUMBER}>Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-sage-200 border-b border-sage-200 tabular-nums">
          {lines.map((line, index) => (
            <tr key={index} className="print:break-inside-avoid">
              <td className={cn(CELL, 'min-w-40 font-semibold text-sage-900')}>{line.name}</td>
              {hasSku && <td className={CELL}>{line.sku}</td>}
              {hasHsn && <td className={CELL}>{line.hsn}</td>}
              {hasBatch && (
                <td className={cn(CELL, 'min-w-28')}>
                  {line.batch}
                  {line.expiry && <span className="block text-stone-600">{formatDate(line.expiry)}</span>}
                </td>
              )}
              <td className={NUMBER}>{line.units}</td>
              {hasFree && <td className={NUMBER}>{line.free || ''}</td>}
              <td className={NUMBER}>{formatAmount(line.cost)}</td>
              <td className={NUMBER}>
                {formatAmount(line.gst)}
                <span className="block text-stone-600">{line.rate}%</span>
              </td>
              <td className={cn(NUMBER, 'font-semibold text-sage-900')}>{formatAmount(line.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
