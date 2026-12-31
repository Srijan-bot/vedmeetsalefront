import { Minus, Plus } from 'lucide-react';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';
import { MAX_QUANTITY } from './cart';

const STEP_BUTTON =
  'focus-ring flex h-[42px] w-11 items-center justify-center rounded-lg text-sage-900 transition-colors hover:bg-sage-100 disabled:pointer-events-none disabled:text-stone-400';

/** How many to order, between a minus and a plus button. With min={0} the minus also takes the product out. */
export default function QuantityPicker({ value, onChange, min = 1, label = t('Quantity'), className }) {
  return (
    <div role="group" aria-label={label} className={cn('inline-flex shrink-0 items-center justify-between rounded-lg border border-sage-300 bg-white', className)}>
      <button type="button" aria-label={t('One less')} disabled={value <= min} onClick={() => onChange(value - 1)} className={STEP_BUTTON}>
        <Minus className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
      <output className="w-8 text-center text-base font-semibold tabular-nums text-sage-900">{value}</output>
      <button type="button" aria-label={t('One more')} disabled={value >= MAX_QUANTITY} onClick={() => onChange(value + 1)} className={STEP_BUTTON}>
        <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
    </div>
  );
}
