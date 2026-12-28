import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { getCustomerChatUrl } from '@/config/contact';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { cn } from '@/lib/cn';
import { formatMoney, shortId } from '@/lib/format';
import {
  getNextStep, getStatusLabel, getStatusMessage, isDelivered, isNew, isOnTheWay, isToSend, toWhatsAppNumber,
} from '@/lib/orders';
import { updateOrderStatus } from '@/services/orders';
import { returnOrderStock, takeOrderStock } from '@/services/stock';
import PaymentModal from './PaymentModal';
import SendOrderModal from './SendOrderModal';

const TEXT_BUTTON = 'focus-ring min-h-9 rounded text-[15px] font-medium text-stone-700 underline underline-offset-4 hover:text-sage-900 disabled:opacity-50';

function describeState(order, { balance, toRefund }) {
  const refund = toRefund > 0 ? `Give ${formatMoney(toRefund)} back to the customer, then press “Money given back” under Payment.` : null;
  if (order.status === 'Cancelled') return ['This order was cancelled', refund];
  if (order.status === 'Returned') {
    return ['The customer returned this order', order.returns.length ? refund : 'It has no return invoice yet. Make one to put the accounts right.'];
  }
  if (isNew(order)) return ['Check this order with the customer', 'Confirm it once the products, address and price are agreed.'];
  if (isToSend(order)) return ['Pack this order and send it', 'Pick the batch that expires first.'];
  if (isOnTheWay(order)) return ['On its way to the customer', order.delivery_code ? `Tracking number ${order.delivery_code}` : 'No tracking number was added.'];
  if (refund) return ['Some products came back', refund];
  if (isDelivered(order) && balance > 0) return ['Delivered, but not fully paid', `${formatMoney(balance)} is still to come.`];
  return ['Delivered and paid', 'There is nothing left to do.'];
}

/** The step before, for a button pressed by mistake. */
function getStepBack(order) {
  if (order.returns.length) return null;
  if (order.status === 'Cancelled') return { status: 'Confirmed', label: 'Open this order again' };
  if (isOnTheWay(order)) return { status: 'Confirmed', label: 'Not sent yet? Go back' };
  if (isDelivered(order)) return { status: 'Shipped', label: 'Not delivered yet? Go back' };
  return null;
}

/** What to do with the order now, with one main button. `payment` comes from getPaymentState. */
export default function NextStepCard({ order, lines, taken, payment, onChanged }) {
  const { notify, notifyError, ask } = useFeedback();
  const [saving, setSaving] = useState(false);
  const [openModal, setOpenModal] = useState(null);

  const number = shortId(order.id);
  const [title, text] = describeState(order, payment);
  const next = getNextStep(order);
  const back = getStepBack(order);
  const chatNumber = toWhatsAppNumber(order.phone);
  const returnPath = `/admin/orders/${order.id}/return`;
  const unitsTaken = [...(taken?.values() ?? [])].reduce((sum, units) => sum + Math.max(0, units), 0);

  async function save(action, message) {
    setSaving(true);
    try {
      await action();
      notify(message);
      setOpenModal(null);
    } catch (error) {
      console.error('Error changing the order:', error);
      notifyError(`This could not be saved. ${error.message}`);
    }
    await onChanged();
    setSaving(false);
  }

  const changeStatus = (status, changes) =>
    save(() => updateOrderStatus(order, status, changes), `Order is now: ${getStatusLabel(status).toLowerCase()}.`);


  async function handleCancel() {
    const isSure = await ask({
      title: 'Cancel this order?',
      text: [
        unitsTaken > 0 && 'Its products go back into stock.',
        payment.received > 0 && `The customer paid ${formatMoney(payment.received)}, so return the money yourself.`,
        'You can open the order again later.',
      ].filter(Boolean).join(' '),
      confirmLabel: 'Cancel the order',
      cancelLabel: 'Keep it',
      danger: true,
    });
    if (!isSure) return;
    await save(async () => {
      // The order changes first. If the stock step then fails, the order page offers it again.
      await updateOrderStatus(order, 'Cancelled');
      await returnOrderStock(order.id, { reason: `Order #${number} was cancelled` });
    }, 'The order is cancelled.');
  }

  function handleBack() {
    if (order.status !== 'Cancelled') return changeStatus(back.status);
    return save(async () => {
      await updateOrderStatus(order, back.status);
      // Only what this order had taken before. An order of the older website never did.
      if (taken?.size) await takeOrderStock(order.id, number, lines);
    }, 'The order is open again.');
  }

  return (
    <section className={cn(CARD, 'mb-5 p-5 sm:p-7 print:hidden')}>
      <h2 className={CARD_TITLE}>{title}</h2>
      {text && <p className="mt-1.5 text-base text-stone-700">{text}</p>}

      <div className="mt-5 flex flex-wrap gap-3">
        {next && (
          <Button
            type="button"
            size="lg"
            disabled={saving}
            onClick={() => (next.status === 'Shipped' ? setOpenModal('send') : changeStatus(next.status))}
          >
            {next.label}
          </Button>
        )}
        {order.status === 'Returned' && order.returns.length === 0 && (
          <Link to={returnPath} className={buttonClass({ size: 'lg' })}>Make the return invoice</Link>
        )}
        {payment.balance > 0 && (
          <Button type="button" size="lg" variant={next ? 'outline' : 'primary'} disabled={saving} onClick={() => setOpenModal('payment')}>
            Payment received
          </Button>
        )}
        {chatNumber && (
          <a
            href={getCustomerChatUrl(chatNumber, getStatusMessage(order, { orderNumber: number, total: formatMoney(order.total_amount) }))}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass({ variant: 'whatsapp', size: 'lg' })}
          >
            <WhatsAppIcon className="h-5 w-5" /> Tell the customer
          </a>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
        {back && <button type="button" disabled={saving} onClick={handleBack} className={TEXT_BUTTON}>{back.label}</button>}
        {(isNew(order) || isToSend(order)) && (
          <button type="button" disabled={saving} onClick={handleCancel} className={TEXT_BUTTON}>Cancel order</button>
        )}
        {(isOnTheWay(order) || isDelivered(order)) && (
          <Link to={returnPath} className={cn(TEXT_BUTTON, 'inline-flex items-center')}>Products came back</Link>
        )}
      </div>

      {openModal === 'send' && (
        <SendOrderModal
          saving={saving}
          onClose={() => setOpenModal(null)}
          onSubmit={(code) => changeStatus('Shipped', code ? { delivery_code: code } : {})}
        />
      )}
      {openModal === 'payment' && <PaymentModal order={order} state={payment} onClose={() => setOpenModal(null)} onChanged={onChanged} />}

    </section>
  );
}
