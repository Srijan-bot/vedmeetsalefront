import { useEffect, useRef, useState } from 'react';
import Button from '@/components/Button';
import { CARD, CARD_TITLE, NOTE_BOX } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { cn } from '@/lib/cn';
import { formatWhen } from '@/lib/format';
import { replyToCustomer } from '@/services/whatsapp';

const DAY_MS = 24 * 60 * 60 * 1000;
const SENDERS = { customer: 'Customer', site: 'Automatic', staff: 'Vedmeet', phone: 'Vedmeet, from the phone' };
const STATES = { sent: 'sent', delivered: 'delivered', read: 'read', failed: 'not delivered' };

const canWrite = (contact) => contact?.last_message_at && Date.now() - new Date(contact.last_message_at).getTime() < DAY_MS;

/** The WhatsApp conversation about an order, with a box to answer. `request` is null when the order did not start on WhatsApp. */
export default function ChatCard({ request, messages, isOn, onChanged }) {
  const list = useRef(null);
  const lastId = messages.at(-1)?.id;

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [lastId]);

  if (!messages.length && !request) return null;
  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>WhatsApp messages</h2>
      {messages.length === 0 && <p className="mt-3 text-base text-stone-600">No messages yet.</p>}
      {messages.length > 0 && (
        <ol ref={list} tabIndex={0} aria-label="Messages, oldest first" className="focus-ring mt-4 max-h-[28rem] space-y-3 overflow-y-auto rounded-lg pr-1">
          {messages.map((message) => <Message key={message.id} message={message} />)}
        </ol>
      )}
      {request && isOn && <Reply request={request} onChanged={onChanged} />}
    </section>
  );
}

function Message({ message: { sender, body, status, error, created_at: at } }) {
  const isCustomer = sender === 'customer';
  return (
    <li className={cn('flex flex-col', isCustomer ? 'items-start' : 'items-end')}>
      <p className={cn('max-w-[85%] whitespace-pre-wrap break-words rounded-xl px-3.5 py-2.5 text-[15px] leading-relaxed text-sage-900', isCustomer ? 'bg-stone-100' : 'bg-sage-100')}>
        {body}
      </p>
      <p className={cn('mt-1 text-sm', status === 'failed' ? 'text-red-800' : 'text-stone-600')}>
        {[SENDERS[sender], formatWhen(at), STATES[status]].filter(Boolean).join(', ')}
        {status === 'failed' && error && `: ${error}`}
      </p>
    </li>
  );
}

function Reply({ request, onChanged }) {
  const { notifyError } = useFeedback();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const { contact } = request;

  if (contact?.stopped_at) return <p className={cn(NOTE_BOX, 'mt-4')}>This customer asked for no more WhatsApp messages. Please call them.</p>;
  if (!canWrite(contact)) {
    return <p className={cn(NOTE_BOX, 'mt-4')}>The customer last wrote more than 24 hours ago. WhatsApp allows a free answer again when they write.</p>;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      await replyToCustomer(request.id, text);
      setText('');
    } catch (error) {
      console.error('Error answering on WhatsApp:', error);
      notifyError(`The message was not sent. ${error.message}`);
    }
    await onChanged();
    setSending(false);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4">
      <label htmlFor="whatsapp-reply" className="field-label">Answer the customer</label>
      <textarea id="whatsapp-reply" rows={2} maxLength={4000} value={text} onChange={(event) => setText(event.target.value)} className="field py-3" />
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" variant="whatsapp" disabled={sending || !text.trim()}>{sending ? 'Sending…' : 'Send'}</Button>
        <p className="text-[15px] text-stone-600">The automatic questions then wait, so that you can talk.</p>
      </div>
    </form>
  );
}
