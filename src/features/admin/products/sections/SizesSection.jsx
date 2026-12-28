import { Plus } from 'lucide-react';
import { useId } from 'react';
import Button from '@/components/Button';
import { InputField } from '@/features/admin/components/fields';
import { INPUT, LABEL } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { createSize, isUnsaved } from '@/features/admin/products/productForm';
import { cn } from '@/lib/cn';
import { countOf, formatPrice } from '@/lib/format';
import { getPricing } from '@/lib/products';
import { isVariantUsed } from '@/services/variants';
import Section, { MoreFields } from './Section';

const NET_UNITS = ['g', 'ml', 'kg', 'l', 'mg', 'tabs', 'caps', 'pcs', 'strips', 'pack', 'jar', 'bottle', 'box', 'oz', 'fl oz', 'lb'];
const WEIGHT_UNITS = ['g', 'kg', 'mg', 'lb', 'oz'];
const LENGTH_UNITS = ['cm', 'in', 'm'];

/** The sizes a product is sold in, each with its own price. */
export default function SizesSection({ sizes, onChange, onRemoveSaved, canRemoveSaved, problem }) {
  const { notifyError, ask } = useFeedback();
  const changeSize = (id, changes) => onChange(sizes.map((size) => (size.id === id ? { ...size, ...changes } : size)));

  /** True when the saved size may go. Otherwise says why it has to stay. */
  async function mayRemove(size) {
    const name = size.name || 'This size';
    if (size.stock > 0) {
      notifyError(`${name} still has ${countOf(size.stock, 'unit')} in stock. Set the count to 0 under Stock first.`);
      return false;
    }
    try {
      if (await isVariantUsed(size.id)) {
        notifyError(`${name} has to stay: earlier orders or stock changes use it.`);
        return false;
      }
    } catch (error) {
      console.error('Could not check whether the size is used:', error);
      notifyError('This size could not be checked. Try again.');
      return false;
    }
    return ask({ title: `Remove ${name}?`, text: 'It is deleted when you save the product.', confirmLabel: 'Remove', danger: true });
  }

  async function remove(size) {
    if (!isUnsaved(size)) {
      if (!(await mayRemove(size))) return;
      onRemoveSaved(size.id);
    }
    onChange(sizes.filter(({ id }) => id !== size.id));
  }

  return (
    <Section part="sizes" title="Sizes and prices" text="Prices include GST. Leave a price empty to show “Price on request”.">
      {sizes.map((size, index) => (
        <SizeFields
          key={size.id}
          size={size}
          title={sizes.length > 1 ? `Size ${index + 1}` : null}
          onChange={(changes) => changeSize(size.id, changes)}
          onRemove={sizes.length > 1 && (canRemoveSaved || isUnsaved(size)) ? () => remove(size) : null}
        />
      ))}
      {problem}
      <Button type="button" variant="outline" onClick={() => onChange([...sizes, createSize()])}>
        <Plus className="h-[18px] w-[18px]" aria-hidden="true" /> Add another size
      </Button>
    </Section>
  );
}

function SizeFields({ size, title, onChange, onRemove }) {
  const id = useId();
  const field = (name) => ({
    id: `${id}-${name}`,
    value: size[name],
    onChange: (event) => onChange({ [name]: event.target.value }),
  });
  const number = (name) => ({ ...field(name), type: 'number', inputMode: 'decimal', min: '0', step: 'any' });
  /** An amount and its unit are two fields of the size. */
  const measure = (value, unit) => ({
    id: `${id}-${value}`,
    value: size[value],
    unit: size[unit],
    onValue: (text) => onChange({ [value]: text }),
    onUnit: (text) => onChange({ [unit]: text }),
  });
  const { price, percent } = getPricing({}, size);

  return (
    <div className={cn(title && 'rounded-xl border border-sage-200 p-4 sm:p-5')}>
      {title && (
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 className="font-sans text-[17px] font-semibold">{title}</h3>
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${size.name || title}`}
              className="focus-ring min-h-9 rounded text-[15px] font-medium text-sage-700 underline underline-offset-4 hover:text-sage-900"
            >
              Remove
            </button>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <InputField {...field('name')} label="Name of the size" placeholder="100 g" hint={title ? null : 'Customers see this once there are two or more sizes'} />
        <Measure {...measure('net_qty', 'net_unit')} label="What the pack holds" placeholder="100" units={NET_UNITS} />
        <InputField {...number('price')} label="Your price (₹)" />
        <InputField {...number('mrp')} label="MRP on the pack (₹)" hint="Optional. Shown crossed out when it is higher than your price." />
      </div>
      {(percent > 0 || size.stock > 0) && (
        <p className="mt-3 text-[15px] text-stone-600">
          {percent > 0 && `Customers see ${formatPrice(price)}, ${percent}% off. `}
          {size.stock > 0 && `${countOf(size.stock, 'unit')} in stock.`}
        </p>
      )}
      <div className="mt-5">
        <MoreFields title="Pieces, packed weight, box size and product code">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <InputField {...number('pieces')} step="1" label="Pieces in the pack" />
            <Measure {...measure('shipping_weight_value', 'shipping_weight_unit')} label="Weight when packed" units={WEIGHT_UNITS} />
            <Measure {...measure('dimensions_value', 'dimensions_unit')} label="Box size" placeholder="10 x 5 x 5" units={LENGTH_UNITS} />
            <InputField {...field('sku')} label="Product code (SKU)" hint="Only for your own use" />
          </div>
        </MoreFields>
      </div>
    </div>
  );
}

/** An amount with its unit, such as 100 ml. */
function Measure({ id, label, placeholder, value, unit, units, onValue, onUnit }) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <div className="flex gap-2">
        <input id={id} type="text" autoComplete="off" placeholder={placeholder} value={value} onChange={(event) => onValue(event.target.value)} className={INPUT} />
        <select
          value={unit}
          onChange={(event) => onUnit(event.target.value)}
          aria-label={`Unit for ${label.toLowerCase()}`}
          className={cn(INPUT, 'w-28 shrink-0')}
        >
          {units.map((option) => <option key={option}>{option}</option>)}
          {!units.includes(unit) && <option>{unit}</option>}
        </select>
      </div>
    </div>
  );
}
