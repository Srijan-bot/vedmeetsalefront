import { useState } from 'react';
import Button from '@/components/Button';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { cn } from '@/lib/cn';
import { formatDate, formatMoney } from '@/lib/format';
import { isNew, isToSend, isUndone } from '@/lib/orders';
import { updateOrder } from '@/services/orders';
import { removePayment } from '@/services/payments';
import AdvanceModal from './AdvanceModal';
import PaymentModal from './PaymentModal';

const TEXT_BUTTON = 'focus-ring rounded text-[15px] font-medium text-stone-700 underline underline-offset-4 hover:text-sage-900 disabled:opacity-50';

/** What was paid and what is still to come. `state` comes from getPaymentState. */
export default function PaymentCard({ order, payments, state, whatsapp, onChanged }) {
  const { notify, notifyError, ask } = useFeedback();
  const [openModal, setOpenModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const isOver = isUndone(order);

  async function save(action, message) {
    setSaving(true);
    try {
      await action();
      notify(message);
    } catch (error) {
      console.error('Error changing a payment:', error);
      notifyError(`This could not be saved. ${error.message}`);
    }
    await onChanged();
    setSaving(false);
  }

  async function handleRemove(payment) {
    const amount = formatMoney(payment.debit_amount > 0 ? payment.debit_amount : payment.credit_amount);
    const isSure = await ask({
      title: `Remove ${amount}?`,
      text: 'Only for something written down by mistake. It disappears from this order and from the accounts.',
      confirmLabel: 'Remove it',
      danger: true,
    });
    if (isSure) await save(() => removePayment(order, payment), `${amount} removed.`);
  }

  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>Payment</h2>
      <dl className="mt-3 space-y-2 text-base">
        <Line label="Order total">{formatMoney(state.total)}</Line>
        {order.returns.map(({ id, number, value }) => <Line key={id} label={`Return invoice ${number}`}>−{formatMoney(value)}</Line>)}
        {payments.map((payment) => {
          const isRefund = payment.credit_amount > 0;
          return (
            <Line
              key={payment.id}
              label={(
                <>
                  {isRefund ? 'Given back' : 'Received'} {formatDate(payment.transaction_date)}, {payment.account_name}{' '}
                  <button type="button" disabled={saving} onClick={() => handleRemove(payment)} className={TEXT_BUTTON}>Remove</button>
                </>
              )}
            >
              {isRefund ? formatMoney(payment.credit_amount) : `−${formatMoney(payment.debit_amount)}`}
            </Line>
          );
        })}
        {state.unlisted > 0 && (
          <Line label={order.payment_method ? `Received, ${order.payment_method}` : 'Received'}>−{formatMoney(state.unlisted)}</Line>
        )}
        {state.toRefund > 0 && <Line label="Still to give back to the customer" isStrong>{formatMoney(state.toRefund)}</Line>}
        {state.toRefund === 0 && !isOver && (
          <Line label={state.balance > 0 ? 'Still to pay' : 'Paid in full'} isStrong>{formatMoney(state.balance)}</Line>
        )}
        {state.toRefund === 0 && order.status === 'Returned' && <Line label="Nothing left to give back" isStrong>{formatMoney(0)}</Line>}
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        {state.balance > 0 && <Button type="button" variant="outline" disabled={saving} onClick={() => setOpenModal('payment')}>Payment received</Button>}
        {state.balance > 0 && (isNew(order) || isToSend(order)) && (
          <Button type="button" variant="outline" disabled={saving} onClick={() => setOpenModal('advance')}>Ask for an advance</Button>
        )}
        {state.toRefund > 0 && <Button type="button" variant="outline" disabled={saving} onClick={() => setOpenModal('refund')}>Money given back</Button>}
        {state.unlisted > 0 && !isOver && (
          <button
            type="button"
            disabled={saving}
            onClick={() => save(() => updateOrder(order.id, { payment_status: 'Pending' }), 'Marked as not paid.')}
            className={TEXT_BUTTON}
          >
            Not paid after all?
          </button>
        )}
      </div>

      {openModal === 'advance' && <AdvanceModal order={order} balance={state.balance} whatsapp={whatsapp} onClose={() => setOpenModal(null)} onChanged={onChanged} />}
      {(openModal === 'payment' || openModal === 'refund') && (
        <PaymentModal order={order} state={state} isRefund={openModal === 'refund'} whatsapp={whatsapp} onClose={() => setOpenModal(null)} onChanged={onChanged} />
      )}
    </section>
  );
}

function Line({ label, isStrong, children }) {
  return (
    <div className={cn('flex justify-between gap-4', isStrong && 'border-t border-sage-200 pt-2 font-semibold text-sage-900')}>
      <dt className={isStrong ? undefined : 'text-stone-600'}>{label}</dt>
      <dd className="shrink-0 tabular-nums text-sage-900">{children}</dd>
    </div>
  );
}
