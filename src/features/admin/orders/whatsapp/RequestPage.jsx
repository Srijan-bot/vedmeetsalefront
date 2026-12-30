import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { InputField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { useForm } from '@/hooks/useForm';
import { useQuietRefresh } from '@/hooks/useQuietRefresh';
import { cn } from '@/lib/cn';
import { formatWhen, shortId } from '@/lib/format';
import { isClosed, isQuestion, isUnfinished, toSaleStart } from '@/lib/whatsappRequests';
import { getOrderLines } from '@/services/orders';
import { getAllVariants } from '@/services/variants';
import { closeRequest, getMessages, getRequest, getWhatsAppSettings, markRequestRead, markRequestRecorded, reopenRequest } from '@/services/whatsapp';
import SourceBadge from '../SourceBadge';
import ChatCard from './ChatCard';
import FilesCard from './FilesCard';
import RequestBadge from './RequestBadge';
import { CustomerDetails, ProductsCard, WebsiteMessage } from './RequestCards';

const BACK = { to: '/admin/orders', label: 'Orders' };

async function loadRequest(id) {
  const request = await getRequest(id);
  if (!request) return null;
  const [messages, variants, settings] = await Promise.all([getMessages({ requestId: id }), getAllVariants(), getWhatsAppSettings()]);
  // The sale was saved, but the connection broke before the request was told: put it right now. An order without
  // products was cut short earlier than that: "Record the sale" finishes it.
  if (!request.order_id && !isUnfinished(request) && (await getOrderLines(id)).length) {
    await markRequestRecorded(id, id);
    return { request: { ...request, status: 'recorded', order_id: id }, messages, variants, settings };
  }
  return { request, messages, variants, settings };
}

/** One order or question from WhatsApp, for staff to check before they record the sale. */
export default function RequestPage() {
  const { requestId } = useParams();
  const loader = useCallback(() => loadRequest(requestId), [requestId]);
  const { data, loading, error, reload, refresh } = useAsyncData(loader);
  useQuietRefresh(refresh, Boolean(data));

  // Every time the request is loaded, because the customer can write again while the page is open.
  const loaded = data?.request;
  useEffect(() => {
    if (loaded?.is_unread) markRequestRead(loaded.id).catch(console.error);
  }, [loaded]);

  if (loading && !data) return <Loading text="Loading the order…" shape="details" />;
  if (!data) {
    return (
      <>
        <PageHeader title="WhatsApp order" back={BACK} />
        {error ? <LoadFailed onRetry={reload} /> : (
          <div className={CARD}>
            <Empty title="This order was not found" text="The link may be wrong.">
              <Link to="/admin/orders" className={buttonClass()}>See all orders</Link>
            </Empty>
          </div>
        )}
      </>
    );
  }

  const { request, messages, variants, settings } = data;
  if (request.order_id) return <Navigate to={`/admin/orders/${request.order_id}`} replace />;
  return (
    <>
      <PageHeader
        title={`${isQuestion(request) ? 'Question' : 'Order'} #${shortId(request.id)}`}
        text={formatWhen(request.submitted_at ?? request.created_at)}
        back={BACK}
        badge={<span className="flex flex-wrap gap-2"><RequestBadge request={request} /><SourceBadge source={request.source} /></span>}
      />
      <StepCard request={request} onChanged={reload} />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-8">
        <div className="min-w-0 space-y-5 lg:col-span-7">
          {request.lines.length > 0 && <ProductsCard lines={request.lines} variants={variants} />}
          <FilesCard requestId={request.id} files={request.files} />
        </div>
        <div className="min-w-0 space-y-5 lg:col-span-5 lg:row-span-2">
          <CustomerDetails request={request} />
          {request.message && <WebsiteMessage text={request.message} />}
        </div>
        {/* On a phone the chat comes last, because it can be long. */}
        <div className="min-w-0 lg:col-span-7 lg:col-start-1 lg:row-start-2">
          <ChatCard request={request} messages={messages} isOn={settings.isOn} onChanged={reload} />
        </div>
      </div>
    </>
  );
}

function describeStep(request) {
  if (isClosed(request)) return ['Closed without a sale', request.closed_reason || 'You can open it again if the customer still wants to order.'];
  if (isUnfinished(request)) return ['The customer is still answering', 'Wait until they are done. If they stop, write to them below or call.'];
  if (isQuestion(request)) return ['The customer wants to talk to you', 'Answer below or call. Record a sale here if it becomes an order.'];
  return ['Check this order', 'Look at the products, the prescription, the stock and the address. Then record the sale: prices, discount and delivery can still be changed there.'];
}

function StepCard({ request, onChanged }) {
  const navigate = useNavigate();
  const { notify, notifyError } = useFeedback();
  const [isClosing, setIsClosing] = useState(false);
  const [title, text] = describeStep(request);

  async function handleReopen() {
    try {
      await reopenRequest(request.id);
      notify('The order is open again.');
    } catch (error) {
      console.error('Error opening the request:', error);
      notifyError(`This could not be saved. ${error.message}`);
    }
    await onChanged();
  }

  return (
    <section className={cn(CARD, 'mb-5 p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>{title}</h2>
      <p className="mt-1.5 text-base text-stone-700">{text}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        {isClosed(request) && <Button type="button" size="lg" onClick={handleReopen}>Open it again</Button>}
        {!isClosed(request) && !isUnfinished(request) && (
          <Button type="button" size="lg" onClick={() => navigate('/admin/orders/new', { state: { customer: toSaleStart(request) } })}>
            <Plus className="h-5 w-5" aria-hidden="true" /> Record the sale
          </Button>
        )}
        {!isClosed(request) && <Button type="button" size="lg" variant="outline" onClick={() => setIsClosing(true)}>Close without a sale</Button>}
      </div>
      {isClosing && <CloseModal request={request} onClose={() => setIsClosing(false)} onSaved={onChanged} />}
    </section>
  );
}

function CloseModal({ request, onClose, onSaved }) {
  const { values, field } = useForm({ reason: '' });

  async function save() {
    try {
      await closeRequest(request.id, values.reason.trim());
    } catch (error) {
      // A colleague may have recorded it: the page then shows their sale.
      onSaved();
      throw error;
    }
  }

  return (
    <FormModal
      title="Close without a sale?"
      subtitle="The customer is not told. Write to them first if they should know."
      submitLabel="Close it"
      failure="This was not saved."
      save={save}
      onSaved={onSaved}
      onClose={onClose}
    >
      <InputField {...field('reason')} label="Why? For your team" placeholder="Out of stock" />
    </FormModal>
  );
}
