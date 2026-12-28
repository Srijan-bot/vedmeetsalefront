import { useState } from 'react';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { cn } from '@/lib/cn';
import { remakeInvoice } from '@/services/invoices';

const TEXT_LINK = 'focus-ring min-h-9 rounded text-[15px] font-medium text-sage-700 underline underline-offset-4 hover:text-sage-900 disabled:opacity-50';

/** The saved invoice of an order. Shown once there is one. */
export default function BillCard({ order, invoiceNumber, onChanged }) {
  const { notify, notifyError, ask } = useFeedback();
  const [saving, setSaving] = useState(false);

  async function handleRemake() {
    const isSure = await ask({
      title: 'Update this bill?',
      text: 'It takes the customer, products and company details as they are now. The number and date stay. Send the new bill to the customer if they have the old one.',
      confirmLabel: 'Update the bill',
    });
    if (!isSure) return;
    setSaving(true);
    try {
      await remakeInvoice(order);
      notify('The bill is up to date.');
    } catch (error) {
      console.error('Error making the bill again:', error);
      notifyError(`The bill was not changed. ${error.message}`);
    }
    await onChanged();
    setSaving(false);
  }

  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>Bill</h2>
      <p className="mt-2 text-base text-stone-700">
        <span className="font-semibold text-sage-900">{invoiceNumber}</span> is saved.{' '}
        {order.returns.length > 0
          ? 'It stays as it is, because a return invoice belongs to it.'
          : 'Later changes to the order do not alter it by themselves.'}
      </p>
      {order.returns.length === 0 && (
        <button type="button" disabled={saving} onClick={handleRemake} className={cn(TEXT_LINK, 'mt-2')}>
          {saving ? 'Updating…' : 'Update the bill with the details as they are now'}
        </button>
      )}
    </section>
  );
}
