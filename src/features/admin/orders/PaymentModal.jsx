import { useState } from 'react';
import ChoiceButtons from '@/features/admin/components/ChoiceButtons';
import { InputField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useForm } from '@/hooks/useForm';
import { formatMoney, shortId, toDateInput } from '@/lib/format';
import { makeId } from '@/lib/id';
import { PAYMENT_METHODS } from '@/lib/orders';
import { savePayment } from '@/services/payments';
import { tellAutomatically } from './whatsapp/tellAutomatically';

/** Money received for an order, all of it or a part, or money given back. `state` comes from getPaymentState. */
export default function PaymentModal({ order, state, isRefund = false, whatsapp, onClose, onChanged }) {
  const { notify, notifyError } = useFeedback();
  const [id] = useState(makeId);
  const known = PAYMENT_METHODS.find((method) => method.toLowerCase() === order.payment_method?.toLowerCase());
  const [method, setMethod] = useState(isRefund && known === 'Cash on delivery' ? null : (known ?? null));
  const limit = isRefund ? state.toRefund : state.balance;
  const today = toDateInput(new Date());
  const { values, field } = useForm({ amount: String(limit), date: today });

  async function save() {
    const amount = Math.round(Number(values.amount) * 100) / 100;
    if (!(amount > 0)) throw new Error('Enter an amount above zero.');
    if (amount > limit) throw new Error(`The most it can be is ${formatMoney(limit)}.`);
    if (!method) throw new Error(isRefund ? 'Choose how you gave the money back.' : 'Choose how the customer paid.');
    await savePayment({ id, order, orderNumber: shortId(order.id), state, amount, method, date: values.date, isRefund });
    notify(isRefund ? `${formatMoney(amount)} given back.` : `${formatMoney(amount)} received.`);
    if (!isRefund) await tellAutomatically({ settings: whatsapp, orderId: order.id, key: 'payment_received', amount, notifyError });
  }

  return (
    <FormModal
      title={isRefund ? 'Money given back' : 'Payment received'}
      subtitle={isRefund ? 'This only writes it down. Send the money yourself.' : undefined}
      failure="This was not saved."
      save={save}
      onSaved={onChanged}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-4">
        <InputField {...field('amount')} label="Amount (₹)" inputMode="decimal" required />
        <InputField {...field('date')} label="Date" type="date" max={today} required />
      </div>
      <ChoiceButtons
        legend={isRefund ? 'How did you give it back?' : 'How did the customer pay?'}
        options={PAYMENT_METHODS.filter((name) => !isRefund || name !== 'Cash on delivery').map((value) => ({ value, label: value }))}
        value={method}
        onChange={setMethod}
      />
    </FormModal>
  );
}
