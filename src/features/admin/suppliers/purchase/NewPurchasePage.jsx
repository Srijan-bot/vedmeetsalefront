import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Button from '@/components/Button';
import { useAccess } from '@/features/admin/access/accessContext';
import ChoiceButtons from '@/features/admin/components/ChoiceButtons';
import { CARD, CARD_TITLE, ERROR_BOX, NOTE_BOX } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import SuggestInput from '@/features/admin/components/SuggestInput';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import ProductPicker from '@/features/admin/orders/sale/ProductPicker';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { countOf, formatDate, formatMoney, formatSigned, toDateInput } from '@/lib/format';
import { getGstinState } from '@/lib/gst';
import { PAYMENT_METHODS } from '@/lib/orders';
import { getPurchaseTotals } from '@/lib/purchase';
import { describeBalance, findSameBill, findSupplier, getBillPath, getLastSupply, getSuppliers, searchSuppliers } from '@/lib/suppliers';
import { getSupplierEntries } from '@/services/accounting';
import { toCompany } from '@/services/invoices';
import { savePurchase, saveSupplier } from '@/services/purchases';
import { getSiteSettings } from '@/services/settings';
import { getAllVariants } from '@/services/variants';
import { getWarehouses } from '@/services/warehouses';
import {
  addProduct, changeSupplierName, fillSupplier, findProblem, getDueDay, getNewHsn, getUsedLines, joinLines, openDraft, PAID, purchaseStorage,
  toPayment, toPurchase, withLastQuantities,
} from './purchaseDraft';
import PurchaseLines from './PurchaseLines';

const SUGGESTIONS = 6;
const METHODS = PAYMENT_METHODS.filter((method) => method !== 'Cash on delivery');
const PAID_CHOICES = [
  { value: PAID.none, label: 'Not yet' },
  { value: PAID.full, label: 'Yes, all of it' },
  { value: PAID.part, label: 'A part' },
];

async function loadForm() {
  const [variants, entries, settings, warehouses] = await Promise.all([getAllVariants(), getSupplierEntries(), getSiteSettings(), getWarehouses()]);
  return { variants, suppliers: getSuppliers(entries), isRegistered: Boolean(toCompany(settings).gstin), warehouses };
}

/** /admin/suppliers/purchase: types in a supplier's bill. Saving counts the goods into stock and adds the bill to the expenses. */
export default function NewPurchasePage() {
  const { data, loading, error, reload } = useAsyncData(loadForm);
  return (
    <>
      <PageHeader title="New purchase" text="Type in the bill that came with the goods." back={{ to: '/admin/suppliers', label: 'Suppliers' }} />
      {loading && <Loading text="Loading products and suppliers…" shape="form" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && <PurchaseForm data={data} />}
    </>
  );
}

function PurchaseForm({ data }) {
  const { variants, suppliers, isRegistered } = data;
  const [params] = useSearchParams();
  const { isOn } = useAccess();
  const { notify, notifyError, ask } = useFeedback();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => openDraft(params.get('supplier'), data));
  const [problem, setProblem] = useState(null);
  const [saving, setSaving] = useState(false);
  const form = useRef(null);

  useEffect(() => purchaseStorage.write(draft), [draft]);

  /** `next` is a function from the draft to the changed draft. */
  const update = (next) => {
    setDraft(next);
    setProblem(null);
  };
  const change = (changes) => update((current) => ({ ...current, ...changes }));
  const field = (name) => ({
    id: `purchase-${name}`,
    value: draft[name],
    onChange: (event) => change({ [name]: event.target.value }),
    'aria-invalid': problem?.field === name || undefined,
  });

  const supplier = findSupplier(suppliers, draft.supplier);
  const due = getDueDay(draft, supplier);
  const lines = joinLines(draft.lines, variants);
  const used = getUsedLines(lines);
  const purchase = toPurchase(draft, used, supplier, isRegistered);
  const totals = getPurchaseTotals(purchase);
  const warehouses = isOn('warehouses') ? data.warehouses : [];
  const canUseLast = lines.some(({ units, lastUnits }) => units === '' && lastUnits);
  const products = variants
    .filter(({ products: product }) => product)
    .sort((a, b) => Number(a.products.is_archived) - Number(b.products.is_archived) || a.products.name.trim().localeCompare(b.products.name.trim()));

  const changeLine = (key, changes) =>
    update((current) => ({ ...current, lines: current.lines.map((line) => (line.key === key ? { ...line, ...changes } : line)) }));

  /** A known name typed in full counts as chosen. */
  function handleNameDone() {
    if (supplier && draft.filledFrom !== supplier.key) update((current) => fillSupplier(current, supplier, variants));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    const found = findProblem(draft, used, { total: totals.total, due });
    setProblem(found);
    if (found) {
      form.current.querySelector(`[data-part="${found.field}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    const same = findSameBill(supplier, draft.number, draft.id);
    if (same) {
      const isNew = await ask({
        title: 'Is this another bill?',
        text: `Bill ${same.number} of ${supplier.name} over ${formatMoney(same.amount)} from ${formatDate(same.date)} was added before.`,
        confirmLabel: 'Yes, save this one too',
        cancelLabel: 'No, go back',
      });
      if (!isNew) return;
    }

    setSaving(true);
    const name = supplier?.name ?? draft.supplier.trim();
    const payment = toPayment(draft, totals.total);
    let isPaymentSaved;
    try {
      isPaymentSaved = await savePurchase({
        bill: {
          id: draft.id, date: draft.date, due, supplier: name, number: draft.number.trim(), note: draft.note.trim(),
          amount: totals.total, gst: totals.gst, purchase,
        },
        warehouseId: draft.warehouseId || undefined,
        newHsn: getNewHsn(used),
        payment,
      });
    } catch (saveError) {
      console.error('Error saving the purchase:', saveError);
      setProblem({ field: 'save', text: `Nothing was saved. ${saveError.message} What you typed is still here.` });
      setSaving(false);
      return;
    }

    purchaseStorage.reset();
    if (!supplier && (draft.phone.trim() || draft.gstin.trim())) {
      const details = { phone: draft.phone.trim(), gstin: draft.gstin.trim(), state: getGstinState(draft.gstin.trim()) ?? '' };
      await saveSupplier({ id: draft.cardId, name, details }).catch((cardError) => {
        console.error('Error saving the details of a supplier:', cardError);
        notifyError(`The purchase is saved, but not the phone and GST number of ${name}. Add them on the supplier’s page.`);
      });
    }
    if (isPaymentSaved) notify(`Purchase of ${formatMoney(totals.total)} saved. The goods are in stock.`);
    else notifyError(`The purchase is saved, but not your payment of ${formatMoney(payment.amount)}. Press “Paid” on this page.`);
    navigate(getBillPath(draft.id), { replace: true });
  }

  async function startAgain() {
    const isSure = await ask({ title: 'Clear this purchase?', text: 'What you typed on this page will be removed.', confirmLabel: 'Clear it' });
    if (!isSure) return;
    setDraft(purchaseStorage.reset());
    setProblem(null);
  }

  return (
    <form ref={form} onSubmit={handleSubmit} noValidate className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-8">
      <div className="space-y-5 lg:col-span-8">
        <section className={cn(CARD, 'p-5 sm:p-7')}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className={CARD_TITLE}>Whose bill is it?</h2>
            {(draft.supplier || draft.lines.length > 0) && <Button type="button" variant="ghost" onClick={startAgain}>Start again</Button>}
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field name="supplier" label="Supplier" problem={problem}>
              <SuggestInput
                {...field('supplier')}
                listLabel="Suppliers you bought from"
                options={searchSuppliers(suppliers, draft.supplier).slice(0, SUGGESTIONS).map((known) => ({
                  key: known.key, title: known.name, text: describeBalance(known.balance), supplier: known,
                }))}
                onPick={(option) => update((current) => fillSupplier(current, option.supplier, variants))}
                onChange={(event) => update((current) => changeSupplierName(current, event.target.value))}
                onBlur={handleNameDone}
              />
            </Field>
            <Field name="number" label="Bill number" hint="As printed on their bill">
              <input type="text" autoComplete="off" className="field" {...field('number')} />
            </Field>
            <Field name="date" label="Date on the bill" problem={problem}>
              <input type="date" max={toDateInput(new Date())} className="field" {...field('date')} />
            </Field>
            <Field name="due" label="Pay before" hint={due ? undefined : 'Leave it empty when there is no fixed day'} problem={problem}>
              <input type="date" className="field" {...field('due')} value={due} />
            </Field>
            {!supplier && draft.supplier.trim() && (
              <>
                <Field name="phone" label="Their phone number" hint="A new supplier. You can add more later.">
                  <input type="tel" autoComplete="off" className="field" {...field('phone')} />
                </Field>
                <Field name="gstin" label="Their GST number" problem={problem}>
                  <input
                    type="text"
                    autoComplete="off"
                    maxLength={15}
                    className="field"
                    {...field('gstin')}
                    onChange={(event) => change({ gstin: event.target.value.toUpperCase().replace(/\s/g, '') })}
                  />
                </Field>
              </>
            )}
          </div>
          {supplier && <KnownSupplier supplier={supplier} />}
        </section>

        <section data-part="products" className={cn(CARD, 'p-5 sm:p-7')}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className={CARD_TITLE}>What came?</h2>
            {canUseLast && <Button type="button" variant="outline" onClick={() => update(withLastQuantities)}>Same quantities as last time</Button>}
          </div>
          {lines.length > 0 && (
            <PurchaseLines
              lines={lines}
              onChange={changeLine}
              onRemove={(key) => update((current) => ({ ...current, lines: current.lines.filter((line) => line.key !== key) }))}
            />
          )}
          {lines.length > used.length && (
            <p className="-mt-1 mb-4 text-[15px] text-stone-600">
              {countOf(lines.length - used.length, 'product')} from the last bill without a quantity will be left out.
            </p>
          )}
          {problem?.field === 'products' && <p role="alert" className={cn(ERROR_BOX, 'mb-4')}>{problem.text}</p>}
          <ProductPicker
            variants={products}
            onPick={(variant) => update((current) => addProduct(current, variant, supplier))}
            getPrice={({ cost_price: cost }) => (cost > 0 ? cost : null)}
            emptyText="No product has that name."
          />
          <p className="mt-3 text-[15px] text-stone-600">
            Two batches of one product? Add it twice. Not in the list?{' '}
            <Link to="/admin/products/new" className="focus-ring rounded font-medium text-sage-900 underline underline-offset-4">Add the product first</Link>, this page
            waits for you.
          </p>
        </section>

        <section className={cn(CARD, 'px-5 py-3 sm:px-7')}>
          <details className="group">
            <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded text-base font-medium text-sage-800 [&::-webkit-details-marker]:hidden">
              Discount, delivery charge{warehouses.length > 1 && ', storeroom'} or note
              <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="grid grid-cols-1 gap-5 pb-4 pt-4 sm:grid-cols-2">
              <Field name="discount" label="Discount on the bill (₹)" hint="Taken off before GST">
                <input type="text" inputMode="decimal" placeholder="0" className="field" {...field('discount')} />
              </Field>
              <Field name="charges" label="Delivery and other charges (₹)" hint="With their GST">
                <input type="text" inputMode="decimal" placeholder="0" className="field" {...field('charges')} />
              </Field>
              {warehouses.length > 1 && (
                <Field name="warehouseId" label="Put the goods in">
                  <select className="field" {...field('warehouseId')}>
                    {warehouses.map(({ id, name }, index) => <option key={id} value={index === 0 ? '' : id}>{name}</option>)}
                  </select>
                </Field>
              )}
              <Field name="note" label="Note" className="sm:col-span-2">
                <textarea rows={2} className="field py-3" {...field('note')} />
              </Field>
            </div>
          </details>
        </section>
      </div>

      <section className={cn(CARD, 'p-5 sm:p-7 lg:sticky lg:top-24 lg:col-span-4 lg:p-5 2xl:p-7')}>
        <h2 className={CARD_TITLE}>Total</h2>
        <ChoiceButtons
          className="mt-4"
          legend="The costs you typed are"
          options={[{ value: false, label: 'without GST' }, { value: true, label: 'with GST' }]}
          value={draft.isGstIncluded}
          onChange={(isGstIncluded) => change({ isGstIncluded })}
        />
        <dl className="mt-5 space-y-2 text-base">
          <Amount label="Products" value={totals.items} />
          {totals.discount > 0 && <Amount label="Discount" value={-totals.discount} />}
          {!draft.isGstIncluded && <Amount label="GST" value={totals.gst} />}
          {totals.charges > 0 && <Amount label="Delivery and other charges" value={totals.charges} />}
          {totals.rounding !== 0 && <Amount label="Rounding" value={totals.rounding} />}
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 font-semibold text-sage-900">
            <dt className="text-lg">Total</dt>
            <dd className="text-[1.75rem] leading-none tabular-nums">{formatMoney(totals.total)}</dd>
          </div>
          {draft.isGstIncluded && totals.gst > 0 && <p className="text-right text-[15px] text-stone-600">includes {formatMoney(totals.gst)} GST</p>}
        </dl>

        <div className="mt-6 space-y-5">
          <Field name="printed" label="Total on the paper bill (₹)" hint="If you like, to check what you typed" problem={problem}>
            <input type="text" inputMode="decimal" autoComplete="off" className="field" {...field('printed')} />
          </Field>
          <div data-part="paid">
            <ChoiceButtons legend="Have you paid it?" options={PAID_CHOICES} value={draft.paid} onChange={(paid) => change({ paid })} />
          </div>
          {draft.paid === PAID.part && (
            <Field name="amountPaid" label="Paid so far (₹)" problem={problem}>
              <input type="text" inputMode="decimal" autoComplete="off" className="field" {...field('amountPaid')} />
            </Field>
          )}
          {(draft.paid === PAID.full || draft.paid === PAID.part) && (
            <Field name="method" label="Paid by">
              <select className="field" {...field('method')}>
                {METHODS.map((method) => <option key={method}>{method}</option>)}
              </select>
            </Field>
          )}
        </div>

        {problem && problem.field !== 'products' && <p role="alert" className={cn(ERROR_BOX, 'mt-5')}>{problem.text}</p>}
        <Button type="submit" size="lg" disabled={saving} className="mt-5 w-full">{saving ? 'Saving…' : 'Save the purchase'}</Button>
        <p className="mt-3 text-[15px] leading-snug text-stone-600">Saving puts the goods in stock and adds the bill to your expenses.</p>
      </section>
    </form>
  );
}

function Field({ name, label, hint, problem, className, children }) {
  return (
    <div data-part={name} className={className}>
      <label htmlFor={`purchase-${name}`} className="field-label">{label}</label>
      {children}
      {problem?.field === name ? (
        <p className="mt-1.5 text-[15px] text-red-800">{problem.text}</p>
      ) : (
        hint && <p className="mt-1.5 text-[15px] text-stone-600">{hint}</p>
      )}
    </div>
  );
}

function KnownSupplier({ supplier }) {
  const last = getLastSupply(supplier);
  return (
    <div className={cn(NOTE_BOX, 'mt-5')}>
      {supplier.balance > 0 && <p>You owe them {formatMoney(supplier.balance)}{supplier.late > 0 && `, ${formatMoney(supplier.late)} of it is late`}.</p>}
      {supplier.balance <= 0 && <p>{describeBalance(supplier.balance)}.</p>}
      {last && <p>Last supply on {formatDate(last.date)}: {countOf(last.lines.length, 'product')} for {formatMoney(last.amount)}. Its products and costs are filled in below.</p>}
    </div>
  );
}

function Amount({ label, value }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-stone-600">{label}</dt>
      <dd className="tabular-nums text-sage-900">{formatSigned(value)}</dd>
    </div>
  );
}
