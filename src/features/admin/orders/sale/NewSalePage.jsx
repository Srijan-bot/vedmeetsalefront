import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Button from '@/components/Button';
import ChoiceButtons from '@/features/admin/components/ChoiceButtons';
import { CARD, CARD_TITLE, ERROR_BOX, NOTE_BOX } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import SuggestInput from '@/features/admin/components/SuggestInput';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { findByName, findByPhone, findCustomers } from '@/lib/customers';
import { countOf, formatDate, formatMoney, formatWhen, shortId, toDateInput } from '@/lib/format';
import { getSaleTotals, isUndone, PAYMENT_METHODS, toWhatsAppNumber } from '@/lib/orders';
import { updateLeadStatus } from '@/services/leads';
import { createOrder, getOrdersBetween } from '@/services/orders';
import { insertPayment } from '@/services/payments';
import { takeOrderStock } from '@/services/stock';
import { getAllVariants } from '@/services/variants';
import ProductPicker from './ProductPicker';
import {
  fillCustomer, findProblem, forgetOther, getShopPrice, joinLines, loadCustomers, openDraft, PAID, saleStorage, toOrder, toPayment,
} from './saleDraft';
import SaleLines from './SaleLines';

const DAY_MS = 24 * 60 * 60 * 1000;
const SUGGESTIONS = 6;

const toSuggestion = (customer) => ({
  key: customer.key,
  title: customer.name || customer.phone,
  text: [customer.phone || 'No number', customer.city].filter(Boolean).join(', '),
  customer,
});

const PAID_CHOICES = [
  { value: PAID.full, label: 'Yes, all of it' },
  { value: PAID.part, label: 'An advance' },
  { value: PAID.none, label: 'Not yet' },
];

/** An order for the same number and amount in the last day: probably this sale, saved already. */
async function findSimilarOrder({ id, phone, total_amount: total }) {
  const number = toWhatsAppNumber(phone);
  if (!number) return null;
  try {
    const recent = await getOrdersBetween(new Date(Date.now() - DAY_MS), new Date(Date.now() + DAY_MS));
    return recent.find(
      (order) =>
        order.id !== id && !isUndone(order) && toWhatsAppNumber(order.phone) === number && Math.abs(order.total_amount - total) < 1,
    );
  } catch (error) {
    console.error('Could not look for a similar order:', error);
    return null;
  }
}

/** Records a sale agreed on WhatsApp, by phone or in person, and takes it out of stock. */
export default function NewSalePage() {
  const { data: variants, loading, error, reload } = useAsyncData(getAllVariants, []);
  // Comes a moment later. The sale can be typed without it.
  const { data: customers } = useAsyncData(loadCustomers, []);
  const { notify, notifyError, ask } = useFeedback();
  const navigate = useNavigate();
  const location = useLocation();
  // A call request opens this page with the caller's name and number.
  const [draft, setDraft] = useState(() => openDraft(location.state?.customer));
  const [problem, setProblem] = useState(null);
  const [saving, setSaving] = useState(false);
  const form = useRef(null);

  useEffect(() => saleStorage.write(draft), [draft]);

  const change = (changes) => {
    setDraft((current) => ({ ...current, ...changes }));
    setProblem(null);
  };
  const field = (name) => ({
    id: `sale-${name}`,
    value: draft[name],
    onChange: (event) => change({ [name]: event.target.value }),
    'aria-invalid': problem?.field === name || undefined,
  });

  /** The name brings the number, and the number brings the name. */
  const suggest = (name) => ({
    ...field(name),
    listLabel: 'Customers who ordered before',
    options: findCustomers(customers, draft[name]).slice(0, SUGGESTIONS).map(toSuggestion),
    onPick: ({ customer }) => change(fillCustomer(draft, customer)),
  });

  function handleName(event) {
    setDraft((current) => forgetOther({ ...current, name: event.target.value }));
    setProblem(null);
  }

  function handleNameDone() {
    const customer = draft.phone.trim() ? null : findByName(customers, draft.name);
    if (customer?.phone) change(fillCustomer(draft, customer));
  }

  function handlePhone(event) {
    const phone = event.target.value;
    const customer = findByPhone(customers, phone);
    const isFree = !draft.name.trim() || draft.name === draft.known?.name; // a name typed by hand stays
    if (customer && isFree) change({ ...fillCustomer(draft, customer), phone });
    else setDraft((current) => forgetOther({ ...current, phone }));
    setProblem(null);
  }

  const lines = joinLines(draft.lines, variants);
  const totals = getSaleTotals({ lines, delivery: draft.delivery, discount: draft.discount });
  const onSale = variants
    .filter(({ products }) => products && !products.is_archived)
    .sort((a, b) => a.products.name.trim().localeCompare(b.products.name.trim()));

  function addProduct(variant) {
    const existing = draft.lines.find(({ variantId }) => variantId === variant.id);
    if (existing) changeLine(variant.id, { quantity: existing.quantity + 1 });
    else change({ lines: [...draft.lines, { variantId: variant.id, quantity: 1, price: String(getShopPrice(variant)) }] });
  }

  const changeLine = (variantId, changes) =>
    change({ lines: draft.lines.map((line) => (line.variantId === variantId ? { ...line, ...changes } : line)) });

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    const found = findProblem(draft, lines, totals.total);
    setProblem(found);
    if (found) {
      form.current.querySelector(`[data-part="${found.field}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }

    setSaving(true);
    const order = toOrder(draft, lines);
    const similar = await findSimilarOrder(order);
    if (similar) {
      const isNewSale = await ask({
        title: 'Is this a second order?',
        text: `An order for ${formatMoney(similar.total_amount)} with this phone number was saved ${formatWhen(similar.created_at).toLowerCase()}.`,
        confirmLabel: 'Yes, save this one too',
        cancelLabel: 'No, go back',
      });
      if (!isNewSale) {
        setSaving(false);
        return;
      }
    }

    try {
      await createOrder(order);
    } catch (saveError) {
      console.error('Error saving the sale:', saveError);
      setProblem({ field: 'save', text: 'The sale could not be saved. What you typed is still here: check your internet connection and press Save again.' });
      setSaving(false);
      return;
    }

    saleStorage.reset();
    if (draft.leadId) updateLeadStatus(draft.leadId, 'Success').catch(console.error);
    const payment = toPayment(draft, order.total_amount);
    try {
      if (payment) await insertPayment(payment);
    } catch (paymentError) {
      console.error('Error writing down the payment:', paymentError);
      // Paid in full is kept with the order itself. An advance is not.
      if (draft.isPaid === PAID.part) {
        notifyError(`The sale is saved, but not the advance of ${formatMoney(payment.amount)}. Press “Payment received” on this order.`);
      }
    }
    try {
      await takeOrderStock(order.id, shortId(order.id), order.lines);
      notify(`Sale saved: ${formatMoney(order.total_amount)}. Stock updated.`);
    } catch (stockError) {
      console.error('Error taking the sale from stock:', stockError);
      notifyError('The sale is saved, but the stock count did not change. Press “Take from stock” on this order.');
    }
    navigate(`/admin/orders/${order.id}`, { replace: true });
  }

  async function startAgain() {
    const isSure = await ask({ title: 'Clear this sale?', text: 'What you typed on this page will be removed.', confirmLabel: 'Clear it' });
    if (!isSure) return;
    setDraft(saleStorage.reset());
    setProblem(null);
  }

  const hasContent = draft.lines.length > 0 || draft.name || draft.phone;

  return (
    <>
      <PageHeader title="New sale" back={{ to: '/admin/orders', label: 'Orders' }}>
        {hasContent && <Button type="button" variant="outline" onClick={startAgain}>Start again</Button>}
      </PageHeader>

      {loading && <Loading text="Loading products…" shape="form" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <form ref={form} onSubmit={handleSubmit} noValidate className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-5 lg:col-span-8">
            <section data-part="products" className={cn(CARD, 'p-5 sm:p-7')}>
              <h2 className={cn(CARD_TITLE, 'mb-4')}>What did they buy?</h2>
              {lines.length > 0 && (
                <SaleLines
                  lines={lines}
                  onChange={changeLine}
                  onRemove={(variantId) => change({ lines: draft.lines.filter((line) => line.variantId !== variantId) })}
                />
              )}
              {problem?.field === 'products' && <p role="alert" className={cn(ERROR_BOX, 'mb-4')}>{problem.text}</p>}
              <ProductPicker variants={onSale} onPick={addProduct} />
            </section>

            <section className={cn(CARD, 'p-5 sm:p-7')}>
              <h2 className={cn(CARD_TITLE, 'mb-4')}>Who bought it?</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Field name="name" label="Customer's name" problem={problem}>
                  <SuggestInput {...suggest('name')} onChange={handleName} onBlur={handleNameDone} />
                </Field>
                <Field name="phone" label="Phone number" hint="So you can send updates on WhatsApp" problem={problem}>
                  <SuggestInput {...suggest('phone')} onChange={handlePhone} type="tel" placeholder="10 digits" />
                </Field>
              </div>
              {draft.known && <KnownCustomer customer={draft.known} address={[draft.address, draft.city, draft.zip]} />}

              <MoreDetails>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <Field name="address" label="Delivery address" className="sm:col-span-2">
                    <textarea rows={2} className="field py-3" {...field('address')} />
                  </Field>
                  <Field name="city" label="City"><input type="text" autoComplete="off" className="field" {...field('city')} /></Field>
                  <Field name="zip" label="PIN code"><input type="text" inputMode="numeric" autoComplete="off" className="field" {...field('zip')} /></Field>
                  <Field name="delivery" label="Delivery charge (₹)"><input type="text" inputMode="decimal" placeholder="0" className="field" {...field('delivery')} /></Field>
                  <Field name="discount" label="Discount on the order (₹)"><input type="text" inputMode="decimal" placeholder="0" className="field" {...field('discount')} /></Field>
                  <Field name="date" label="Date of the sale" problem={problem}>
                    <input type="date" max={toDateInput(new Date())} className="field" {...field('date')} />
                  </Field>
                  <Field name="notes" label="Note for the team" className="sm:col-span-2">
                    <textarea rows={2} className="field py-3" {...field('notes')} />
                  </Field>
                </div>
              </MoreDetails>
            </section>
          </div>

          <section className={cn(CARD, 'p-5 sm:p-7 lg:sticky lg:top-24 lg:col-span-4')}>
            <h2 className={CARD_TITLE}>Payment</h2>
            <dl className="mt-4 space-y-2 text-base">
              {(totals.delivery > 0 || totals.discount > 0) && <Amount label="Products" value={totals.items} />}
              {totals.discount > 0 && <Amount label="Discount" value={-totals.discount} />}
              {totals.delivery > 0 && <Amount label="Delivery" value={totals.delivery} />}
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 font-semibold text-sage-900">
                <dt className="text-lg">Total</dt>
                <dd className="text-[1.75rem] leading-none tabular-nums">{formatMoney(totals.total)}</dd>
              </div>
            </dl>

            <div data-part="paid" className="mt-6 space-y-5">
              <ChoiceButtons
                legend="Has the customer paid?"
                options={PAID_CHOICES}
                value={draft.isPaid}
                onChange={(isPaid) => change({ isPaid })}
              />
              {draft.isPaid === PAID.part && (
                <Field
                  name="advance"
                  label="Advance received (₹)"
                  hint={Number(draft.advance) > 0 && Number(draft.advance) < totals.total ? `${formatMoney(totals.total - Number(draft.advance))} still to pay` : undefined}
                  problem={problem}
                >
                  <input type="text" inputMode="decimal" autoComplete="off" className="field" {...field('advance')} />
                </Field>
              )}
              {draft.isPaid && (
                <div>
                  <label htmlFor="sale-paymentMethod" className="field-label">Paid by</label>
                  <select className="field" {...field('paymentMethod')}>
                    {PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}
                  </select>
                </div>
              )}
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-sage-900">
                <input
                  type="checkbox"
                  checked={draft.isHandedOver}
                  onChange={(event) => change({ isHandedOver: event.target.checked })}
                  className="h-5 w-5 shrink-0 accent-sage-800"
                />
                The customer already has the products
              </label>
            </div>

            {problem && problem.field !== 'products' && <p role="alert" className={cn(ERROR_BOX, 'mt-4')}>{problem.text}</p>}
            <Button type="submit" size="lg" disabled={saving} className="mt-5 w-full">{saving ? 'Saving…' : 'Save the sale'}</Button>
            <p className="mt-3 text-[15px] leading-snug text-stone-600">Saving also takes these products out of stock.</p>
          </section>
        </form>
      )}
    </>
  );
}

function Field({ name, label, hint, problem, className, children }) {
  return (
    <div data-part={name} className={className}>
      <label htmlFor={`sale-${name}`} className="field-label">{label}</label>
      {children}
      {problem?.field === name ? (
        <p className="mt-1.5 text-[15px] text-red-800">{problem.text}</p>
      ) : (
        hint && <p className="mt-1.5 text-[15px] text-stone-600">{hint}</p>
      )}
    </div>
  );
}

/** Shows what was filled in, because the address itself is folded away. */
function KnownCustomer({ customer, address }) {
  const { buyer, orders, lastOrder } = customer;
  const place = address.filter((part) => part?.trim()).join(', ');
  const billName = [buyer?.businessName, buyer?.gstin].filter(Boolean).join(', ');
  return (
    <div className={cn(NOTE_BOX, 'mt-4')}>
      <p>{orders > 0 ? `${countOf(orders, 'order')} before, the last on ${formatDate(lastOrder)}.` : `Ordered before, on ${formatDate(lastOrder)}.`}</p>
      {place && <p>Address: {place}</p>}
      {billName && <p>Bill for: {billName}</p>}
    </div>
  );
}

function MoreDetails({ children }) {
  return (
    <details className="group mt-5 border-t border-sage-200 pt-2">
      <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded text-base font-medium text-sage-800 [&::-webkit-details-marker]:hidden">
        Address, delivery charge, discount, date or note
        <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pt-4">{children}</div>
    </details>
  );
}

function Amount({ label, value }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-stone-600">{label}</dt>
      <dd className="tabular-nums text-sage-900">{value < 0 ? `−${formatMoney(-value)}` : formatMoney(value)}</dd>
    </div>
  );
}
