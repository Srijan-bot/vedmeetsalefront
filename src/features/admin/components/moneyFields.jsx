import { InputField, SelectField } from '@/features/admin/components/fields';
import { toDateInput } from '@/lib/format';
import { PAYMENT_METHODS } from '@/lib/orders';

/** Fields that every window about money has. `field` comes from useForm. */

export function AmountAndDate({ field, label = 'Amount (₹)' }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <InputField {...field('amount')} label={label} inputMode="decimal" required autoFocus />
      <InputField {...field('date')} label="Date" type="date" max={toDateInput(new Date())} required />
    </div>
  );
}

export function MethodField({ field, label = 'Paid by' }) {
  return (
    <SelectField {...field('method')} label={label}>
      {PAYMENT_METHODS.filter((method) => method !== 'Cash on delivery').map((method) => <option key={method}>{method}</option>)}
    </SelectField>
  );
}
