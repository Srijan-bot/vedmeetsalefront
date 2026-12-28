import { X } from 'lucide-react';
import Thumbnail from '@/components/Thumbnail';
import { cn } from '@/lib/cn';
import { countOf, formatMoney, toDateInput } from '@/lib/format';

const GST_RATES = ['0', '3', '5', '12', '18', '28', '40'];

/** The products on a supplier's bill. Those from the last bill only ask for a quantity until one is typed. */
export default function PurchaseLines({ lines, onChange, onRemove }) {
  return (
    <ul className="mb-5 divide-y divide-sage-200 border-y border-sage-200">
      {lines.map((line) => (
        <PurchaseLine key={line.key} line={line} onChange={(changes) => onChange(line.key, changes)} onRemove={() => onRemove(line.key)} />
      ))}
    </ul>
  );
}

function PurchaseLine({ line, onChange, onRemove }) {
  const { variant, name, units, cost, rate, lastUnits, isSuggested } = line;
  const isOpen = !isSuggested || units !== '';
  const rates = GST_RATES.includes(rate) ? GST_RATES : [...GST_RATES, rate];
  const input = (field, clean = (text) => text) => ({
    value: line[field],
    'aria-label': `${LABELS[field]}, ${name}`,
    onChange: (event) => onChange({ [field]: clean(event.target.value) }),
  });

  return (
    <li className="py-4">
      <div className="flex items-start gap-3">
        <Thumbnail src={variant.products?.image} />
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-semibold leading-snug text-sage-900">{name}</p>
          <p className="text-[15px] text-stone-600">
            {[variant.sku && `SKU ${variant.sku}`, lastUnits && `last time ${countOf(lastUnits, 'unit')}`].filter(Boolean).join(', ')}
          </p>
        </div>
        {isOpen && <span className="pt-0.5 text-[17px] font-semibold tabular-nums text-sage-900">{formatMoney(units * cost)}</span>}
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${name}`}
          className="focus-ring -mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-sage-100 hover:text-sage-900"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
        <Cell label={LABELS.units}><Text {...input('units', toDigits)} inputMode="numeric" /></Cell>
        {isOpen && (
          <>
            <Cell label={LABELS.cost}><Text {...input('cost', toDecimal)} inputMode="decimal" /></Cell>
            <Cell label={LABELS.rate}>
              <select {...input('rate')} className={FIELD}>
                {rates.map((value) => <option key={value} value={value}>{value}%</option>)}
              </select>
            </Cell>
            <Cell label={LABELS.free}><Text {...input('free', toDigits)} inputMode="numeric" placeholder="0" /></Cell>
            <Cell label={LABELS.batch}><Text {...input('batch')} placeholder="On the pack" /></Cell>
            <Cell label={LABELS.expiry}><input type="date" min={toDateInput(new Date())} {...input('expiry')} className={FIELD} /></Cell>
            <Cell label={LABELS.hsn}><Text {...input('hsn', toDigits)} inputMode="numeric" /></Cell>
          </>
        )}
      </div>
    </li>
  );
}

const FIELD = 'field min-h-11 px-3 py-1 tabular-nums';
const LABELS = {
  units: 'Quantity', free: 'Free units', cost: 'Cost of one (₹)', rate: 'GST', batch: 'Batch number', expiry: 'Expiry date', hsn: 'HSN code',
};

const toDigits = (text) => text.replace(/\D/g, '').slice(0, 8);
const toDecimal = (text) => text.replace(/[^\d.]/g, '');

const Text = ({ className, ...props }) => (
  <input type="text" autoComplete="off" onFocus={(event) => event.target.select()} className={cn(FIELD, className)} {...props} />
);

/** The fields carry their own full label for screen readers, so this one is only for the eye. */
function Cell({ label, children }) {
  return (
    <div className="min-w-0">
      <p aria-hidden="true" className="mb-1 text-[15px] text-stone-600">{label}</p>
      {children}
    </div>
  );
}
