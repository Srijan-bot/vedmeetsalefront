import { getTaxSummary, splitGst } from '@/lib/bill';
import { formatDate, shortId } from '@/lib/format';
import { getStateCode } from '@/lib/gst';
import { toPaise } from '@/lib/orders';
import { amountInWords } from '@/lib/words';
import { HeaderLine, Party, Sheet, SheetFooter, TotalLine } from './billParts';
import { SHEET_HEADING, SHEET_STRONG, SHEET_TOTAL } from './billStyles';
import { ItemsTable, TaxTable } from './BillTables';

/** The invoice for products that came back, called a credit note in the GST rules. `data` comes from getReturnBill. */
export default function ReturnBill({ data }) {
  const { lines, company, buyer, customer, invoice, isOtherState, placeOfSupply, showsGst, gst, value, delivery, rounding, payments, state } = data;
  const taxable = toPaise(lines.reduce((sum, line) => sum + line.taxable, 0));
  const tax = { summary: getTaxSummary(lines, isOtherState), isOtherState, taxable, ...splitGst(gst, isOtherState) };
  const hasDiscount = lines.some(({ price, quantity, amount }) => price * quantity - amount >= 0.01);
  const refunds = payments.filter(({ credit_amount: amount }) => amount > 0);

  return (
    <Sheet
      title="Return invoice"
      subtitle="Credit note"
      company={company}
      details={(
        <>
          <HeaderLine label="Number">{data.number}</HeaderLine>
          <HeaderLine label="Date">{formatDate(data.date)}</HeaderLine>
          <HeaderLine label="For invoice">{invoice.number}</HeaderLine>
          <HeaderLine label="Invoice date">{formatDate(invoice.date)}</HeaderLine>
          <HeaderLine label="Order">#{shortId(data.orderId)}</HeaderLine>
          {showsGst && <HeaderLine label="Place of supply">{placeOfSupply} ({getStateCode(placeOfSupply)})</HeaderLine>}
        </>
      )}
    >
      <Party
        heading="Returned by"
        name={buyer.businessName || customer.name}
        lines={[
          buyer.businessName && customer.name,
          customer.address,
          [customer.city, buyer.state, customer.zip].filter(Boolean).join(', '),
          customer.phone && `Phone: ${customer.phone}`,
        ]}
        gstin={buyer.gstin}
      />

      <ItemsTable lines={lines} showsGst={showsGst} hasDiscount={hasDiscount} />

      <div className="mt-6 grid grid-cols-1 items-start gap-6 sm:grid-cols-2 print:mt-4 print:grid-cols-2 print:gap-5">
        <div className="space-y-5 sm:order-1 print:order-1">
          <div>
            <p className={SHEET_HEADING}>Total in words</p>
            <p className="mt-0.5 font-medium text-sage-900">{amountInWords(value)}</p>
          </div>
          <div>
            <p className={SHEET_HEADING}>Why it came back</p>
            <p className="mt-0.5 font-medium text-sage-900">{data.reason}</p>
            {data.note && <p>{data.note}</p>}
          </div>
        </div>

        <dl className="order-first space-y-1.5 sm:order-2 print:order-2">
          <TotalLine label="Products" amount={toPaise(value - delivery - rounding)} />
          {delivery > 0 && <TotalLine label="Delivery" amount={delivery} />}
          {Math.abs(rounding) >= 0.01 && <TotalLine label="Rounding" amount={rounding} />}
          <TotalLine label="Total" amount={value} className={SHEET_TOTAL} />
          {showsGst && <TotalLine label="GST included in the total" amount={gst} />}
          {refunds.map((row) => (
            <TotalLine key={row.id} label={`Given back ${formatDate(row.transaction_date)}, ${row.account_name}`} amount={Number(row.credit_amount)} />
          ))}
          {state.toRefund > 0 && <TotalLine label="Still to give back" amount={state.toRefund} className={SHEET_STRONG} />}
          {state.balance > 0 && <TotalLine label={`Still to pay on invoice ${invoice.number}`} amount={state.balance} className={SHEET_STRONG} />}
        </dl>
      </div>

      {showsGst && <div className="mt-6 print:mt-4"><TaxTable bill={tax} /></div>}

      <SheetFooter company={company}>
        <p>For the products listed here only. Invoice {invoice.number} stays as it is.</p>
      </SheetFooter>
    </Sheet>
  );
}
