import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import ChoiceButtons from '@/features/admin/components/ChoiceButtons';
import { InputField, SelectField } from '@/features/admin/components/fields';
import { CARD, CARD_TITLE, ERROR_BOX } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import Stepper from '@/features/admin/components/Stepper';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { useForm } from '@/hooks/useForm';
import { cn } from '@/lib/cn';
import { formatMoney, shortId, toDateInput } from '@/lib/format';
import { makeId } from '@/lib/id';
import { getCustomerName, isDelivered, isOnTheWay, PAYMENT_METHODS, toPaise } from '@/lib/orders';
import { getReturnedUnits, getReturnedValue, getReturnLines, getReturnTotals, RETURN_REASONS } from '@/lib/returns';
import { addReturn, finishReturn, getReturnForm } from '@/services/returnInvoices';

const REFUND_METHODS = PAYMENT_METHODS.filter((name) => name !== 'Cash on delivery');

const canReturn = (order) => isOnTheWay(order) || isDelivered(order) || order.status === 'Returned';

/** /admin/orders/:orderId/return: which products came back. Saving makes the return invoice. */
export default function ReturnFormPage() {
  const { orderId } = useParams();
  const loader = useCallback(() => getReturnForm(orderId), [orderId]);
  const { data, loading, error, reload } = useAsyncData(loader);

  return (
    <>
      <PageHeader
        title="Products came back"
        text={data ? `Order #${shortId(orderId)}, ${getCustomerName(data.order)}. The invoice of the order stays as it is: the return gets an invoice of its own.` : undefined}
        back={{ to: `/admin/orders/${orderId}`, label: `Order #${shortId(orderId)}` }}
      />
      {loading && <Loading text="Loading the order…" shape="form" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && <ReturnScreen data={data} />}
    </>
  );
}

function ReturnScreen({ data }) {
  const returned = getReturnedUnits(data?.order.returns);
  if (!data) return <Stop title="This order was not found" text="The link may be wrong." to="/admin/orders" label="See all orders" />;
  const { order, bill } = data;
  const back = { to: `/admin/orders/${order.id}`, label: 'Open the order' };
  if (!canReturn(order)) return <Stop title="This order has not been sent yet" text="Cancel the order instead: nothing has to come back." {...back} />;
  if (bill.lines.every(({ id, quantity }) => (returned.get(id) ?? 0) >= quantity)) {
    return <Stop title="Everything has come back already" text="The return invoice is on the page of the order." {...back} />;
  }
  return <ReturnForm data={data} returned={returned} />;
}

function Stop({ title, text, to, label }) {
  return (
    <div className={CARD}>
      <Empty title={title} text={text}><Link to={to} className={buttonClass()}>{label}</Link></Empty>
    </div>
  );
}

function ReturnForm({ data: { order, items, bill, state }, returned }) {
  const navigate = useNavigate();
  const { notify, notifyError } = useFeedback();
  const [ids] = useState(() => ({ id: makeId(), refundId: makeId() }));
  const today = toDateInput(new Date());
  const { values, field } = useForm({ reason: '', note: '', date: today });
  const open = bill.lines.map((line) => ({ ...line, left: line.quantity - (returned.get(line.id) ?? 0) })).filter(({ left }) => left > 0);
  const takeAll = () => Object.fromEntries(open.map(({ id, left }) => [id, { units: left, isDamaged: null }]));
  // An order that was marked as returned without a return invoice came back whole.
  const [chosen, setChosen] = useState(() => (order.status === 'Returned' ? takeAll() : {}));
  const [givesDelivery, setGivesDelivery] = useState(false);
  const [isRefunded, setIsRefunded] = useState(null);
  const [method, setMethod] = useState(() => REFUND_METHODS.find((name) => name.toLowerCase() === order.payment_method?.toLowerCase()) ?? null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');

  const choose = (id, changes) => {
    setChosen((current) => ({ ...current, [id]: { units: 0, isDamaged: null, ...current[id], ...changes } }));
    setProblem('');
  };

  const deliveryLeft = toPaise(bill.totals.delivery - order.returns.reduce((sum, { delivery }) => sum + delivery, 0));
  const delivery = givesDelivery ? deliveryLeft : 0;
  const lines = getReturnLines(bill.lines, chosen, returned);
  const isEveryUnit = open.every(({ id, left }) => chosen[id]?.units === left);
  const left = toPaise(bill.totals.total - getReturnedValue(order));
  const totals = getReturnTotals({ lines, delivery, left, isAll: isEveryUnit && delivery === deliveryLeft });
  const due = toPaise(left - totals.value);
  const toRefund = Math.max(0, toPaise(state.received - due));

  function findProblem() {
    if (!lines.length) return 'Choose how many units came back.';
    if (lines.some(({ itemId }) => chosen[itemId].isDamaged === null)) return 'Say for each product whether it can be sold again.';
    if (!values.reason) return 'Choose why it came back.';
    if (!values.date) return 'Choose the date of the return.';
    if (toRefund > 0 && isRefunded === null) return 'Say whether you have given the money back.';
    if (toRefund > 0 && isRefunded && !method) return 'Choose how you gave the money back.';
    return '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    const found = findProblem();
    setProblem(found);
    if (found) return;

    setSaving(true);
    let saved;
    try {
      saved = await addReturn({
        id: ids.id, order, state, lines, delivery, date: values.date, reason: values.reason, note: values.note.trim(),
        value: totals.value, gst: totals.gst, rounding: totals.rounding,
      });
    } catch (error) {
      console.error('Error saving a return:', error);
      setProblem(`Nothing was saved. ${error.message}`);
      setSaving(false);
      return;
    }
    const refund = toRefund > 0 && isRefunded ? { id: ids.refundId, amount: toRefund, method, date: values.date } : null;
    const failures = await finishReturn({ saved, order, items, refund });
    if (failures.length) notifyError(`Return invoice ${saved.number} is saved, but ${failures.join(', and ')}. Check it on this page.`);
    else notify(`Return invoice ${saved.number} is ready.`);
    navigate(`/admin/orders/${order.id}`, { replace: true });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-8">
      <div className="space-y-5 lg:col-span-7">
        <section className={cn(CARD, 'p-5 sm:p-7')}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className={CARD_TITLE}>What came back?</h2>
            <Button type="button" variant="outline" disabled={isEveryUnit} onClick={() => setChosen(takeAll())}>Everything</Button>
          </div>
          <ul className="mt-3 divide-y divide-sage-200">
            {open.map((line) => (
              <ReturnedLine key={line.id} line={line} choice={chosen[line.id]} onChange={(changes) => choose(line.id, changes)} />
            ))}
          </ul>
          {deliveryLeft > 0 && (
            <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 border-t border-sage-200 pt-4 text-base text-sage-900">
              <input type="checkbox" checked={givesDelivery} onChange={(event) => setGivesDelivery(event.target.checked)} className="h-5 w-5 shrink-0 accent-sage-800" />
              Give back the delivery charge of {formatMoney(deliveryLeft)} too
            </label>
          )}
        </section>

        <section className={cn(CARD, 'grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 sm:p-7')}>
          <SelectField {...field('reason')} label="Why did it come back?">
            <option value="">Choose</option>
            {RETURN_REASONS.map((reason) => <option key={reason}>{reason}</option>)}
          </SelectField>
          <InputField {...field('date')} label="Date" type="date" max={today} />
          <InputField {...field('note')} label="Note, if you like" className="sm:col-span-2" hint="Printed on the return invoice" />
        </section>
      </div>

      <section className={cn(CARD, 'p-5 sm:p-7 lg:sticky lg:top-24 lg:col-span-5')}>
        <h2 className={CARD_TITLE}>Return invoice</h2>
        <dl className="mt-4 space-y-2 text-base">
          <Line label="Products that came back" amount={toPaise(totals.value - delivery - totals.rounding)} />
          {delivery > 0 && <Line label="Delivery charge" amount={delivery} />}
          {totals.rounding !== 0 && <Line label="Rounding" amount={totals.rounding} />}
          <Line label="Total" amount={totals.value} isStrong />
          {bill.showsGst && totals.gst > 0 && <p className="text-right text-[15px] text-stone-600">includes {formatMoney(totals.gst)} GST</p>}
        </dl>

        {lines.length > 0 && (
          <div className="mt-5 space-y-5 border-t border-sage-200 pt-5">
            <dl className="space-y-2 text-base">
              <Line label="The customer paid" amount={state.received} />
              <Line label="They keep products for" amount={due} />
              {toRefund > 0 && <Line label="To give back" amount={toRefund} isStrong />}
              {toRefund === 0 && <Line label="Still to pay" amount={toPaise(due - state.received)} isStrong />}
            </dl>
            {toRefund > 0 && (
              <ChoiceButtons
                legend={`Have you given back the ${formatMoney(toRefund)}?`}
                options={[{ value: true, label: 'Yes' }, { value: false, label: 'Not yet' }]}
                value={isRefunded}
                onChange={(value) => { setIsRefunded(value); setProblem(''); }}
              />
            )}
            {toRefund > 0 && isRefunded && (
              <ChoiceButtons
                legend="How did you give it back?"
                options={REFUND_METHODS.map((name) => ({ value: name, label: name }))}
                value={method}
                onChange={(value) => { setMethod(value); setProblem(''); }}
              />
            )}
          </div>
        )}

        {problem && <p role="alert" className={cn(ERROR_BOX, 'mt-5')}>{problem}</p>}
        <Button type="submit" size="lg" disabled={saving} className="mt-5 w-full">{saving ? 'Saving…' : 'Make the return invoice'}</Button>
        <p className="mt-3 text-[15px] leading-snug text-stone-600">Saving also puts the products back in stock and corrects the accounts.</p>
      </section>
    </form>
  );
}

/** One product of the order: how many units came back, and whether they can go on the shelf again. */
function ReturnedLine({ line, choice, onChange }) {
  const { name, size, quantity, left, price } = line;
  const units = choice?.units ?? 0;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-52">
          <p className="text-[17px] font-semibold leading-snug text-sage-900">{[name, size].filter(Boolean).join(', ')}</p>
          <p className="text-[15px] text-stone-600">
            {quantity} × {formatMoney(price)}{left < quantity && `. ${quantity - left} came back before`}
          </p>
        </div>
        <Stepper value={units} min={0} max={left} name={name} onChange={(value) => onChange({ units: value })} />
      </div>
      {units > 0 && (
        <ChoiceButtons
          className="mt-3"
          legend={units === 1 ? 'Can it be sold again?' : 'Can they be sold again?'}
          options={[{ value: false, label: 'Yes, back in stock' }, { value: true, label: 'No, opened or damaged' }]}
          value={choice.isDamaged}
          onChange={(isDamaged) => onChange({ isDamaged })}
        />
      )}
    </li>
  );
}

function Line({ label, amount, isStrong }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4', isStrong && 'border-t border-sage-200 pt-2 font-semibold text-sage-900')}>
      <dt className={isStrong ? undefined : 'text-stone-600'}>{label}</dt>
      <dd className={cn('tabular-nums text-sage-900', isStrong && 'text-xl')}>{amount < 0 ? `−${formatMoney(-amount)}` : formatMoney(amount)}</dd>
    </div>
  );
}
