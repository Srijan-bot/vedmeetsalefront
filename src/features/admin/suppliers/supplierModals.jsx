import { InputField, SelectField, TextAreaField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { AmountAndDate, MethodField } from '@/features/admin/components/moneyFields';
import { readAmount, useEntryId } from '@/features/admin/components/moneyForms';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useForm } from '@/hooks/useForm';
import { formatMoney, toDateInput } from '@/lib/format';
import { getGstinState, isGstNumber, STATE_NAMES } from '@/lib/gst';
import { toPaise } from '@/lib/orders';
import { describeBill, findSupplier, getUnpaidBills } from '@/lib/suppliers';
import { addSupplierPayment, saveSupplierBill } from '@/services/accounting';
import { saveSupplier } from '@/services/purchases';

const EMPTY_DETAILS = { person: '', phone: '', gstin: '', state: '', address: '', days: '', notes: '' };
const getToday = () => toDateInput(new Date());

/** Adds a supplier, or changes one. `onSaved` gets the name, because the address of their page follows from it. */
export function SupplierModal({ supplier, suppliers, onSaved, onClose }) {
  const { notify } = useFeedback();
  const newId = useEntryId();
  const { values, change, field } = useForm({ name: supplier?.name ?? '', ...EMPTY_DETAILS, ...supplier?.details });

  async function save() {
    const { name: typed, ...rest } = values;
    const name = typed.trim().replace(/\s+/g, ' ');
    const details = Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, String(value).trim()]));
    if (!name) throw new Error('Enter a name.');
    const other = findSupplier(suppliers, name);
    if (other && other.key !== supplier?.key) throw new Error(`${other.name} is in your list already.`);
    if (details.gstin && !isGstNumber(details.gstin)) throw new Error('A GST number has 15 characters, like 09ABCDE1234F1Z5.');
    await saveSupplier({ id: supplier?.cardId ?? newId, name, details, names: supplier?.names });
    notify(`${name} is saved.`);
    onSaved(name);
  }

  return (
    <FormModal
      title={supplier ? 'Details of the supplier' : 'Add a supplier'}
      failure="Nothing was saved."
      save={save}
      onSaved={() => {}}
      onClose={onClose}
      className="sm:max-w-lg"
    >
      <InputField {...field('name')} label="Name of the business" required autoFocus={!supplier} />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <InputField {...field('person')} label="Whom do you talk to?" />
        <InputField {...field('phone')} label="Phone number" type="tel" />
        <InputField
          {...field('gstin')}
          label="GST number"
          maxLength={15}
          onChange={(event) => {
            const gstin = event.target.value.toUpperCase().replace(/\s/g, '');
            change({ gstin, state: getGstinState(gstin) ?? values.state });
          }}
        />
        <SelectField {...field('state')} label="State">
          <option value="">Choose</option>
          {STATE_NAMES.map((name) => <option key={name}>{name}</option>)}
        </SelectField>
        <InputField {...field('address')} label="Address" className="sm:col-span-2" />
        <InputField {...field('days')} label="Days you have to pay" inputMode="numeric" hint="30 fills in the due date of each new bill" />
      </div>
      <TextAreaField {...field('notes')} label="Notes" rows={2} hint="No bank details or passwords here" />
    </FormModal>
  );
}

/** Writes down money that went to a supplier, or with `isRefund` money that came back. `bill` when it is for that bill. */
export function SupplierPaymentModal({ supplier, bill, isRefund = false, onSaved, onClose }) {
  const { notify } = useFeedback();
  const id = useEntryId();
  const unpaid = getUnpaidBills(supplier);
  const open = isRefund ? -supplier.balance : (bill?.left ?? supplier.balance);
  const { values, change, field } = useForm({ billId: bill?.id ?? '', amount: open > 0 ? String(open) : '', date: getToday(), method: 'Bank transfer', note: '' });

  function handleBill(event) {
    const chosen = unpaid.find(({ id: billId }) => billId === event.target.value);
    change({ billId: event.target.value, amount: String(chosen?.left ?? supplier.balance) });
  }

  async function save() {
    const amount = readAmount(values.amount);
    await addSupplierPayment({ id, supplier: supplier.name, amount, billId: values.billId, method: values.method, date: values.date, note: values.note.trim(), isRefund });
    notify(isRefund ? `${formatMoney(amount)} back from ${supplier.name}.` : `${formatMoney(amount)} paid to ${supplier.name}.`);
  }

  return (
    <FormModal
      title={isRefund ? `Money back from ${supplier.name}` : `Paid ${supplier.name}`}
      subtitle={isRefund ? undefined : 'This only writes it down. Send the money yourself.'}
      failure="It was not saved."
      save={save}
      onSaved={onSaved}
      onClose={onClose}
    >
      {!isRefund && unpaid.length > 1 && (
        <SelectField {...field('billId')} label="For which bill?" onChange={handleBill}>
          <option value="">All of them, the most urgent first</option>
          {unpaid.map((row) => <option key={row.id} value={row.id}>{describeBill({ number: row.number })}, {formatMoney(row.left)} left</option>)}
        </SelectField>
      )}
      <AmountAndDate field={field} />
      <MethodField field={field} label={isRefund ? 'It came by' : 'Paid by'} />
      <InputField {...field('note')} label="Note, if you like" hint={isRefund ? undefined : 'Such as the UPI or cheque number'} />
    </FormModal>
  );
}

/** A bill without its products, such as for transport or an old debt. It does not change the stock. */
export function PlainBillModal({ supplier, onSaved, onClose }) {
  const { notify } = useFeedback();
  const id = useEntryId();
  const { values, field } = useForm({ amount: '', date: getToday(), gst: '', number: '', due: '', note: '' });

  async function save() {
    const amount = readAmount(values.amount);
    const gst = values.gst.trim() ? toPaise(Number(values.gst)) : 0;
    if (!(gst >= 0 && gst < amount)) throw new Error('The GST must be less than the total of the bill.');
    await saveSupplierBill({ id, supplier: supplier.name, amount, gst, number: values.number.trim(), date: values.date, due: values.due, note: values.note.trim() });
    notify(`Bill of ${formatMoney(amount)} added.`);
  }

  return (
    <FormModal
      title="Bill without products"
      subtitle="For an old debt, transport and so on. It does not change the stock."
      failure="The bill was not saved."
      save={save}
      onSaved={onSaved}
      onClose={onClose}
    >
      <AmountAndDate field={field} label="Total with GST (₹)" />
      <div className="grid grid-cols-2 gap-4">
        <InputField {...field('gst')} label="GST in it (₹)" inputMode="decimal" />
        <InputField {...field('due')} label="Pay before" type="date" min={values.date} />
      </div>
      <InputField {...field('number')} label="Bill number" />
      <InputField {...field('note')} label="What is it for?" />
    </FormModal>
  );
}
