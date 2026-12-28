import { FilePlus2, Phone } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { getCustomerChatUrl } from '@/config/contact';
import { CARD, CARD_TITLE, NOTE_BOX } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { countOf, formatDate, formatMoney, formatSigned } from '@/lib/format';
import { toWhatsAppNumber } from '@/lib/orders';
import {
  describeBalance, describeBill, describeCreditRisk, describeDue, findSupplier, getBillPath, getStatement, getSupplied, getSupplierPath, getSuppliers,
  getUnpaidBills, STATEMENT_HEADERS, toStatementCsv,
} from '@/lib/suppliers';
import { getSupplierEntries, removeEntry } from '@/services/accounting';
import { removeSentBack } from '@/services/purchases';
import { PlainBillModal, SupplierModal, SupplierPaymentModal } from './supplierModals';

const LINK = 'focus-ring rounded font-medium text-sage-900 underline-offset-4 hover:underline';
const TEXT_BUTTON = 'focus-ring min-h-9 rounded text-[15px] font-medium text-stone-700 underline underline-offset-4 hover:text-sage-900';

const loadSuppliers = async () => getSuppliers(await getSupplierEntries());

/** /admin/suppliers/:supplierKey: bills to pay, everything that was bought and paid, and the supplier's details. */
export default function SupplierPage() {
  const { supplierKey } = useParams();
  const { data: suppliers, loading, error, reload } = useAsyncData(loadSuppliers, []);
  const [openModal, setOpenModal] = useState(null); // { name, bill }
  const navigate = useNavigate();
  const { notify, notifyError, ask } = useFeedback();
  const supplier = findSupplier(suppliers, supplierKey);

  const open = (name, bill) => setOpenModal({ name, bill });
  const modal = { supplier, onSaved: reload, onClose: () => setOpenModal(null) };

  async function handleRemove({ kind, source, what }) {
    const isSure = await ask({
      title: 'Remove this entry?',
      text: `${what}, ${formatMoney(Math.abs(source.amount))}. Only for something written down by mistake.${kind === 'return' ? ' The goods go back into your stock.' : ''}`,
      confirmLabel: 'Remove it',
      danger: true,
    });
    if (!isSure) return;
    try {
      if (kind === 'return') await removeSentBack(source, supplier.bills.find(({ id }) => id === source.billId));
      else await removeEntry(source.id);
      notify('The entry is removed.');
    } catch (removeError) {
      console.error('Error removing an entry of a supplier:', removeError);
      notifyError(`It was not removed. ${removeError.message}`);
    }
    reload();
  }

  async function handleSaved(name) {
    if (getSupplierPath(name) !== getSupplierPath(supplier.name)) navigate(getSupplierPath(name), { replace: true });
    await reload();
  }

  return (
    <>
      <PageHeader
        title={supplier?.name ?? 'Supplier'}
        text={supplier && describeBalance(supplier.balance)}
        back={{ to: '/admin/suppliers', label: 'Suppliers' }}
      >
        {supplier && (
          <>
            <Link to={`/admin/suppliers/purchase?supplier=${encodeURIComponent(supplier.key)}`} className={buttonClass()}>
              <FilePlus2 className="h-5 w-5" aria-hidden="true" /> New purchase
            </Link>
            {supplier.balance > 0 && <Button type="button" variant="outline" onClick={() => open('pay')}>Paid them</Button>}
            {supplier.balance < 0 && <Button type="button" variant="outline" onClick={() => open('refund')}>They paid it back</Button>}
          </>
        )}
      </PageHeader>

      {loading && !supplier && <Loading text="Loading the supplier…" shape="details" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && !supplier && (
        <div className={CARD}>
          <Empty title="This supplier was not found" text="The name may have changed.">
            <Link to="/admin/suppliers" className={buttonClass()}>See all suppliers</Link>
          </Empty>
        </div>
      )}
      {supplier && !error && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-5 lg:col-span-7">
            <UnpaidBills supplier={supplier} onPay={(bill) => open('pay', bill)} />
            <Statement supplier={supplier} onRemove={handleRemove} onAddBill={() => open('bill')} />
          </div>
          <div className="space-y-5 lg:col-span-5">
            <Details supplier={supplier} onEdit={() => open('details')} />
            <Supplied supplier={supplier} />
          </div>
        </div>
      )}

      {openModal?.name === 'details' && <SupplierModal {...modal} suppliers={suppliers} onSaved={handleSaved} />}
      {openModal?.name === 'pay' && <SupplierPaymentModal {...modal} bill={openModal.bill} />}
      {openModal?.name === 'refund' && <SupplierPaymentModal {...modal} isRefund />}
      {openModal?.name === 'bill' && <PlainBillModal {...modal} />}
    </>
  );
}

function UnpaidBills({ supplier, onPay }) {
  const bills = getUnpaidBills(supplier);
  if (!bills.length) return null;
  return (
    <section className={cn(CARD, 'overflow-hidden')}>
      <h2 className={cn(CARD_TITLE, 'px-5 pb-1 pt-5 sm:px-7 sm:pt-6')}>{countOf(bills.length, 'bill')} to pay</h2>
      <ul className="divide-y divide-sage-200">
        {bills.map((bill) => {
          const risk = describeCreditRisk(bill);
          return (
            <li key={bill.id} className="px-5 py-4 sm:px-7">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <div className="min-w-0">
                  <p className="text-base font-semibold text-sage-900"><Link to={getBillPath(bill.id)} className={LINK}>{describeBill(bill)}</Link></p>
                  <p className={cn('text-[15px]', bill.isLate ? 'font-medium text-red-800' : 'text-stone-600')}>{describeDue(bill)}</p>
                </div>
                <div className="flex flex-1 items-center justify-between gap-5 sm:flex-none">
                  <div className="tabular-nums sm:text-right">
                    <p className="text-[17px] font-semibold text-sage-900">{formatMoney(bill.left)}</p>
                    {bill.left < bill.amount && <p className="text-[15px] text-stone-600">of {formatMoney(bill.amount)}</p>}
                  </div>
                  <Button type="button" variant="outline" onClick={() => onPay(bill)}>Paid</Button>
                </div>
              </div>
              {risk && <p className={cn(NOTE_BOX, 'mt-3')}>{risk}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Statement({ supplier, onRemove, onAddBill }) {
  const rows = getStatement(supplier);
  return (
    <section className={cn(CARD, 'overflow-hidden')}>
      <h2 className={cn(CARD_TITLE, 'px-5 pb-1 pt-5 sm:px-7 sm:pt-6')}>Bills and payments</h2>
      {rows.length === 0 && <Empty title="Nothing yet" text="Bills, payments and goods you send back are listed here." />}
      <ul className="divide-y divide-sage-200">
        {rows.map((row) => (
          <li key={row.id} className="flex items-start justify-between gap-4 px-5 py-3.5 sm:px-7">
            <div className="min-w-0">
              <p className="text-base text-sage-900">{row.kind === 'bill' ? <Link to={getBillPath(row.id)} className={LINK}>{row.what}</Link> : row.what}</p>
              <p className="text-[15px] text-stone-600">{formatDate(row.date)}</p>
              {row.kind === 'return' && <p className="text-[15px] text-stone-600">{row.source.lines.map(({ units, name }) => `${units} × ${name}`).join(', ')}</p>}
              {row.kind !== 'bill' && <button type="button" onClick={() => onRemove(row)} className={TEXT_BUTTON}>Remove</button>}
            </div>
            <div className="shrink-0 text-right tabular-nums">
              <p className="text-base font-medium text-sage-900">{formatSigned(row.change)}</p>
              <p className="text-[15px] text-stone-600">{row.owed === 0 ? 'nothing owed' : describeBalance(row.owed)}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-sage-200 px-5 py-3 sm:px-7">
        <button type="button" onClick={onAddBill} className={TEXT_BUTTON}>Add a bill without products</button>
        {rows.length > 0 && (
          <button type="button" onClick={() => downloadCsv(`supplier-${supplier.key.replace(/[^\p{L}\p{N}]+/gu, '-')}`, STATEMENT_HEADERS, toStatementCsv(supplier))} className={TEXT_BUTTON}>
            Download
          </button>
        )}
      </div>
    </section>
  );
}

function Details({ supplier: { details, billed, paid, returned }, onEdit }) {
  const number = toWhatsAppNumber(details.phone);
  const lines = [
    ['Contact', details.person],
    ['Phone', details.phone],
    ['GST number', details.gstin],
    ['Address', [details.address, details.state].filter(Boolean).join(', ')],
    ['Days to pay', details.days],
    ['Notes', details.notes],
    ['Bought in all', billed > 0 && formatMoney(billed)],
    ['Paid in all', paid > 0 && formatMoney(paid)],
    ['Sent back', returned > 0 && formatMoney(returned)],
  ].filter(([, value]) => value);
  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <div className="flex items-center justify-between gap-3">
        <h2 className={CARD_TITLE}>Details</h2>
        <button type="button" onClick={onEdit} className={TEXT_BUTTON}>{details.phone || details.gstin ? 'Change' : 'Add phone and GST number'}</button>
      </div>
      {lines.length > 0 && (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-base">
          {lines.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-stone-600">{label}</dt>
              <dd className="min-w-0 break-words text-sage-900">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {details.phone && (
        <div className="mt-5 flex flex-wrap gap-3">
          <a href={`tel:${details.phone.replace(/[^\d+]/g, '')}`} className={buttonClass({ variant: 'outline' })}>
            <Phone className="h-5 w-5" aria-hidden="true" /> Call
          </a>
          {number && (
            <a href={getCustomerChatUrl(number, '')} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'whatsapp' })}>
              <WhatsAppIcon className="h-5 w-5" /> WhatsApp
            </a>
          )}
        </div>
      )}
    </section>
  );
}

/** Every product they brought, with its last cost, so that a higher price is noticed. */
function Supplied({ supplier }) {
  const products = getSupplied(supplier);
  if (!products.length) return null;
  return (
    <section className={cn(CARD, 'overflow-hidden')}>
      <h2 className={cn(CARD_TITLE, 'px-5 pb-1 pt-5 sm:px-7 sm:pt-6')}>What they supply</h2>
      <ul className="divide-y divide-sage-200">
        {products.map(({ id, name, sku, cost, costBefore, date, lastUnits, units, times }) => (
          <li key={id} className="flex items-start justify-between gap-4 px-5 py-3.5 sm:px-7">
            <div className="min-w-0">
              <p className="text-base font-medium leading-snug text-sage-900">{name}</p>
              <p className="text-[15px] text-stone-600">{[sku && `SKU ${sku}`, `last ${lastUnits} on ${formatDate(date)}`].filter(Boolean).join(', ')}</p>
              {times > 1 && <p className="text-[15px] text-stone-600">{countOf(units, 'unit')} in all</p>}
            </div>
            <div className="shrink-0 text-right tabular-nums">
              <p className="text-base font-semibold text-sage-900">{formatMoney(cost)}</p>
              {costBefore !== undefined && <p className={cn('text-[15px]', cost > costBefore ? 'text-red-800' : 'text-stone-600')}>was {formatMoney(costBefore)}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
