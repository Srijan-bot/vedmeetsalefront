import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import Modal from '@/components/Modal';
import { getCustomerChatUrl } from '@/config/contact';
import { InputField } from '@/features/admin/components/fields';
import { NOTE_BOX } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { useAsyncData } from '@/hooks/useAsyncData';
import { useForm } from '@/hooks/useForm';
import { formatMoney, shortId } from '@/lib/format';
import { toWhatsAppNumber } from '@/lib/orders';
import { toPayTo } from '@/services/invoices';
import { getSiteSettings } from '@/services/settings';
import { tellCustomer } from '@/services/whatsapp';

const getMessage = ({ order, amount, balance, upiId }) =>
  [
    `Namaste ${order.first_name?.trim() || ''}`.trim() + ',',
    `please pay ${formatMoney(amount)}${amount < balance ? ' in advance' : ''} for your Vedmeet order #${shortId(order.id)}.`,
    upiId && `UPI: ${upiId}.`,
    amount < balance && `${formatMoney(balance - amount)} will be left to pay after that.`,
  ].filter(Boolean).join(' ');

/** Asks for money before the goods go out: a bill to print or save, and a WhatsApp message. */
export default function AdvanceModal({ order, balance, whatsapp, onClose, onChanged }) {
  const { notify, notifyError } = useFeedback();
  const [sending, setSending] = useState(false);
  const loader = useCallback(async () => toPayTo(await getSiteSettings()), []);
  const { data: payTo } = useAsyncData(loader);
  const { values, field } = useForm({ amount: String(Math.round(balance / 2)) });
  const amount = Math.round(Number(values.amount) * 100) / 100;
  const isValid = amount > 0 && amount <= balance;
  const chatNumber = toWhatsAppNumber(order.phone);

  async function handleSend() {
    setSending(true);
    try {
      await tellCustomer({ orderId: order.id, key: 'payment_request', amount });
      notify(`The customer was asked for ${formatMoney(amount)} on WhatsApp.`);
      onClose();
    } catch (error) {
      console.error('Error asking for the payment:', error);
      notifyError(`The message was not sent. ${error.message}`);
      setSending(false);
    }
    await onChanged();
  }

  return (
    <Modal title="Ask for an advance" onClose={onClose}>
      <InputField
        {...field('amount')}
        label="How much now? (₹)"
        inputMode="decimal"
        hint={isValid ? `${formatMoney(balance - amount)} will be left to pay after that.` : `Between ₹1 and ${formatMoney(balance)}.`}
      />
      {payTo && !payTo.upiId && (
        <p className={`${NOTE_BOX} mt-4`}>
          The bill has no UPI code yet. Add your UPI ID in <Link to="/admin/settings" className="font-medium underline underline-offset-4">Settings</Link>.
        </p>
      )}
      <div className={isValid ? 'mt-6 grid gap-3' : 'pointer-events-none mt-6 grid gap-3 opacity-50'}>
        <a
          href={isValid ? `/invoice/${order.id}?type=advance&ask=${amount}` : undefined}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass({ size: 'lg' })}
        >
          Open the advance bill
        </a>
        {whatsapp && (
          <Button type="button" size="lg" variant="whatsapp" disabled={!isValid || sending} onClick={handleSend}>
            <WhatsAppIcon className="h-5 w-5" /> {sending ? 'Sending…' : 'Send on WhatsApp now'}
          </Button>
        )}
        {chatNumber && (
          <a
            href={isValid ? getCustomerChatUrl(chatNumber, getMessage({ order, amount, balance, upiId: payTo?.upiId })) : undefined}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass({ variant: whatsapp ? 'outline' : 'whatsapp', size: 'lg' })}
          >
            <WhatsAppIcon className="h-5 w-5" /> {whatsapp ? 'Write it myself in WhatsApp' : 'Ask on WhatsApp'}
          </a>
        )}
      </div>
      <p className="mt-4 text-[15px] leading-relaxed text-stone-600">
        Save the bill as a PDF to send it with the message. When the money arrives, press “Payment received” on the order.
      </p>
    </Modal>
  );
}
