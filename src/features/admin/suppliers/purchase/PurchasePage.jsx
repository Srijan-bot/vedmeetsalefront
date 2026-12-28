import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { CARD, NOTE_BOX } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { PrintButton } from '@/features/orders/billParts';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/format';
import { describeBill, describeCreditRisk, describeDue, findBill, getSentBackUnits, getSupplierPath, getSuppliers } from '@/lib/suppliers';
import { getSupplierEntries } from '@/services/accounting';
import { toCompany } from '@/services/invoices';
import { removePurchase } from '@/services/purchases';
import { getSiteSettings } from '@/services/settings';
import ReturnGoodsModal from '../ReturnGoodsModal';
import { SupplierPaymentModal } from '../supplierModals';
import PurchaseBill from './PurchaseBill';

async function loadPurchase(id) {
  const [entries, settings] = await Promise.all([getSupplierEntries(), getSiteSettings()]);
  const found = findBill(getSuppliers(entries), id);
  return found && { ...found, company: toCompany(settings) };
}

/** /admin/suppliers/bills/:billId: a purchase invoice, to look at, print, pay, or send goods back. */
export default function PurchasePage() {
  const { billId } = useParams();
  const loader = useCallback(() => loadPurchase(billId), [billId]);
  const { data, loading, error, reload } = useAsyncData(loader);
  const [openModal, setOpenModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const { notify, notifyError, ask } = useFeedback();
  const navigate = useNavigate();

  const { bill, supplier, company } = data ?? {};
  const modal = { onSaved: reload, onClose: () => setOpenModal(null) };

  async function handleRemove() {
    const isSure = await ask({
      title: 'Remove this bill?',
      text: `Only for a bill typed by mistake.${bill.purchase ? ' Its goods are taken out of stock again.' : ''} Payments stay with the supplier.`,
      confirmLabel: 'Remove it',
      danger: true,
    });
    if (!isSure) return;
    setSaving(true);
    try {
      await removePurchase(bill);
    } catch (removeError) {
      console.error('Error removing a purchase:', removeError);
      notifyError(`It was not removed completely. ${removeError.message}`);
      setSaving(false);
      return;
    }
    notify('The bill is removed.');
    navigate(getSupplierPath(supplier.name), { replace: true });
  }

  const sentBack = bill ? getSentBackUnits(bill) : new Map();
  const canSendBack = bill?.lines.some(({ units }, index) => units > (sentBack.get(index) ?? 0));
  const risk = bill && describeCreditRisk(bill);

  return (
    <>
      <PageHeader
        title={bill ? describeBill({ number: bill.number }) : 'Purchase invoice'}
        text={bill && [bill.supplier, bill.left > 0 && `${formatMoney(bill.left)} to pay`, describeDue(bill)].filter(Boolean).join('. ')}
        back={supplier ? { to: getSupplierPath(supplier.name), label: supplier.name } : { to: '/admin/suppliers', label: 'Suppliers' }}
      >
        {bill && (
          <>
            {bill.left > 0 && <Button type="button" onClick={() => setOpenModal('pay')}>Paid</Button>}
            {canSendBack && <Button type="button" variant="outline" onClick={() => setOpenModal('return')}>Send goods back</Button>}
            {bill.purchase && <PrintButton variant="outline" />}
          </>
        )}
      </PageHeader>

      {loading && !bill && <Loading text="Loading the purchase…" shape="page" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && !bill && (
        <div className={CARD}>
          <Empty title="This bill was not found" text="It may have been removed.">
            <Link to="/admin/suppliers" className={buttonClass()}>See all suppliers</Link>
          </Empty>
        </div>
      )}
      {bill && !error && (
        <>
          {risk && <p className={cn(NOTE_BOX, 'mb-5 print:hidden')}>{risk}</p>}
          <PurchaseBill bill={bill} supplier={supplier} company={company} />
          <div className="mt-5 print:hidden">
            {bill.returns.length > 0 ? (
              <p className="text-[15px] text-stone-600">Goods of this bill were sent back, so it can no longer be removed.</p>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleRemove}
                className="focus-ring min-h-11 rounded text-[15px] font-medium text-stone-700 underline underline-offset-4 hover:text-sage-900 disabled:opacity-50"
              >
                {saving ? 'Removing…' : 'Typed by mistake? Remove this bill'}
              </button>
            )}
          </div>
        </>
      )}

      {openModal === 'pay' && <SupplierPaymentModal supplier={supplier} bill={bill} {...modal} />}
      {openModal === 'return' && <ReturnGoodsModal bill={bill} {...modal} />}
    </>
  );
}
