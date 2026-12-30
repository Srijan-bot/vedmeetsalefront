import { useState } from 'react';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import Modal from '@/components/Modal';
import { getCustomerChatUrl } from '@/config/contact';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { formatMoney, shortId } from '@/lib/format';
import { getStatusMessage, toWhatsAppNumber } from '@/lib/orders';
import { fillText, getOrderValues, getStatusEvent } from '@/lib/whatsappTexts';
import { tellCustomer } from '@/services/whatsapp';

/** Opens WhatsApp with the message typed, to send by hand. Null without a usable phone number. */
function getChatUrl(order) {
  const number = toWhatsAppNumber(order.phone);
  return number && getCustomerChatUrl(number, getStatusMessage(order, { orderNumber: shortId(order.id), total: formatMoney(order.total_amount) }));
}

/**
 * Tells the customer how the order stands. The website can send it by itself when WhatsApp is switched on
 * (`whatsapp`). Otherwise, and for stages without a message of their own, it opens WhatsApp as before.
 */
export default function TellCustomerButton({ order, whatsapp, onChanged }) {
  const [isOpen, setIsOpen] = useState(false);
  const url = getChatUrl(order);
  const key = whatsapp ? getStatusEvent(order.status) : undefined;
  const label = <><WhatsAppIcon className="h-5 w-5" /> Tell the customer</>;

  if (!key) {
    return url && <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'whatsapp', size: 'lg' })}>{label}</a>;
  }
  return (
    <>
      <Button type="button" size="lg" variant="whatsapp" onClick={() => setIsOpen(true)}>{label}</Button>
      {isOpen && (
        <TellModal order={order} messageKey={key} text={whatsapp.messages[key].text} url={url} onClose={() => setIsOpen(false)} onChanged={onChanged} />
      )}
    </>
  );
}

function TellModal({ order, messageKey, text, url, onClose, onChanged }) {
  const { notify, notifyError } = useFeedback();
  const [sending, setSending] = useState(false);

  async function handleSend() {
    setSending(true);
    try {
      await tellCustomer({ orderId: order.id, key: messageKey });
      notify('The message is on its way.');
      onClose();
    } catch (error) {
      console.error('Error telling the customer:', error);
      notifyError(`The message was not sent. ${error.message}`);
      setSending(false);
    }
    await onChanged();
  }

  return (
    <Modal title="Tell the customer" onClose={onClose}>
      <p className="whitespace-pre-wrap rounded-xl bg-sage-100 px-4 py-3 text-base leading-relaxed text-sage-900">{fillText(text, getOrderValues(order))}</p>
      <div className="mt-6 grid gap-3">
        <Button type="button" size="lg" variant="whatsapp" disabled={sending} onClick={handleSend}>
          <WhatsAppIcon className="h-5 w-5" /> {sending ? 'Sending…' : 'Send on WhatsApp now'}
        </Button>
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'outline', size: 'lg' })}>Write it myself in WhatsApp</a>
        )}
      </div>
    </Modal>
  );
}
