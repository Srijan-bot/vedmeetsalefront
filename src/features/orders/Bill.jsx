import { buildBill } from '@/lib/bill';
import { cn } from '@/lib/cn';
import { formatDate, shortId } from '@/lib/format';
import { getStateCode } from '@/lib/gst';
import { getCustomerName } from '@/lib/orders';
import { getPaymentState } from '@/lib/payments';
import { amountInWords } from '@/lib/words';
import { HeaderLine, Party, Sheet, SheetFooter, TotalLine } from './billParts';
import { SHEET_HEADING, SHEET_STRONG, SHEET_TOTAL } from './billStyles';
import { ItemsTable, TaxTable } from './BillTables';
import PayBox from './PayBox';

const USUAL_TERMS = 'Goods once sold will not be taken back.\nInterest at 18% a year if not paid by the due date.';

/** The invoice or advance bill. `data` comes from getBill; `asked` is what an advance bill asks for now, 0 for everything. */
export default function Bill({ data, isAdvance, asked }) {
  const { order, company, buyer, payments, payTo } = data;
  const bill = buildBill(data);
  const { totals, showsGst } = bill;
  const { received, balance } = getPaymentState(order, payments);
  // A return has an invoice of its own, which also says what is still to pay. This one stays as it was sent.
  const hasReturn = order.status === 'Returned' || order.returns.length > 0;
  const payNow = isAdvance && asked > 0 ? Math.min(asked, balance) : balance;
  const number = shortId(order.id);

  return (
    <Sheet
      title={isAdvance ? 'Advance bill' : showsGst ? 'Tax invoice' : 'Invoice'}
      company={company}
      details={(
        <>
          {!isAdvance && <HeaderLine label="Invoice number">{data.number}</HeaderLine>}
          <HeaderLine label="Date">{formatDate(data.date)}</HeaderLine>
          <HeaderLine label="Order">#{number}</HeaderLine>
          {showsGst && <HeaderLine label="Place of supply">{bill.placeOfSupply} ({getStateCode(bill.placeOfSupply)})</HeaderLine>}
        </>
      )}
    >
      {order.status === 'Cancelled' && (
        <p className="mt-5 rounded-lg bg-red-50 px-4 py-3 font-semibold text-red-800">This order is cancelled.</p>
      )}

      <Party
        heading={isAdvance ? 'For' : 'Billed and sent to'}
        name={buyer.businessName || getCustomerName(order)}
        lines={[
          buyer.businessName && getCustomerName(order),
          order.address,
          [order.city, buyer.state, order.zip].filter(Boolean).join(', '),
          order.phone && `Phone: ${order.phone}`,
        ]}
        gstin={buyer.gstin}
      />

      <ItemsTable lines={bill.lines} showsGst={showsGst} hasDiscount={totals.discount > 0} />

      <div className="mt-6 grid grid-cols-1 items-start gap-6 sm:grid-cols-2 print:mt-4 print:grid-cols-2 print:gap-5">
        <div className="space-y-5 sm:order-1 print:order-1">
          <div>
            <p className={SHEET_HEADING}>Total in words</p>
            <p className="mt-0.5 font-medium text-sage-900">{amountInWords(totals.total)}</p>
          </div>
          {payNow > 0 && !hasReturn && <PayBox payTo={payTo} name={company.name} amount={payNow} note={`Order ${number}`} />}
        </div>

        <dl className="order-first space-y-1.5 sm:order-2 print:order-2">
          <TotalLine label="Products" amount={totals.items} />
          {totals.discount > 0 && <TotalLine label="Discount" amount={-totals.discount} />}
          {totals.delivery > 0 && <TotalLine label="Delivery" amount={totals.delivery} />}
          {!totals.isGstIncluded && totals.gst > 0 && <TotalLine label="GST" amount={totals.gst} />}
          {Math.abs(bill.rounding) >= 0.01 && <TotalLine label="Rounding" amount={bill.rounding} />}
          <TotalLine label="Total" amount={totals.total} className={SHEET_TOTAL} />
          {showsGst && totals.isGstIncluded && <TotalLine label="GST included in the total" amount={bill.gst} />}
          {!hasReturn && (
            <PaymentLines isAdvance={isAdvance} payments={payments} received={received} balance={balance} payNow={payNow} isOver={order.status === 'Cancelled'} />
          )}
        </dl>
      </div>

      {showsGst && <div className="mt-6 print:mt-4"><TaxTable bill={bill} /></div>}

      <SheetFooter company={company}>
        {isAdvance ? (
          <p>This is not a tax invoice. You get the invoice with the order.</p>
        ) : (
          <>
            <p className="font-semibold text-sage-900">Terms and conditions</p>
            <p className="whitespace-pre-line">{company.terms || USUAL_TERMS}</p>
            {showsGst && <p className="mt-2">Tax is not payable on reverse charge.</p>}
          </>
        )}
      </SheetFooter>
    </Sheet>
  );
}

/** What came in so far, and what is still to pay. */
function PaymentLines({ isAdvance, payments, received, balance, payNow, isOver }) {
  const listed = payments.reduce((sum, row) => sum + (Number(row.debit_amount) || 0) - (Number(row.credit_amount) || 0), 0);
  return (
    <>
      {payments.map((row) => (
        <TotalLine
          key={row.id}
          label={`${row.credit_amount > 0 ? 'Returned' : 'Received'} ${formatDate(row.transaction_date)}, ${row.account_name}`}
          amount={row.credit_amount > 0 ? Number(row.credit_amount) : -row.debit_amount}
        />
      ))}
      {received - listed >= 0.01 && <TotalLine label="Received" amount={-(received - listed)} />}
      {balance > 0 && isAdvance && <TotalLine label="Please pay now" amount={payNow} className={cn(SHEET_STRONG, 'text-lg print:text-[15px]')} />}
      {balance - payNow >= 0.01 && <TotalLine label="Left to pay after that" amount={balance - payNow} />}
      {balance > 0 && !isAdvance && <TotalLine label="Still to pay" amount={balance} className={SHEET_STRONG} />}
      {balance === 0 && !isOver && (
        <div className={SHEET_STRONG}>
          <dt className="sr-only">Payment</dt>
          <dd className="text-right">Paid in full</dd>
        </div>
      )}
    </>
  );
}
