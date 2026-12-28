import { Minus, Plus, X } from 'lucide-react';
import Thumbnail from '@/components/Thumbnail';
import { countOf, formatMoney } from '@/lib/format';
import { getItemName, getStock } from '@/lib/inventory';
import { isShort } from './saleDraft';

const STEP = 'focus-ring flex h-11 w-11 items-center justify-center text-sage-900 hover:bg-sage-100 disabled:opacity-40';

/** The products chosen so far, with their quantity and price. */
export default function SaleLines({ lines, onChange, onRemove }) {
  return (
    <ul className="mb-5 divide-y divide-sage-200 border-y border-sage-200">
      {lines.map((line) => {
        const { variant, variantId, quantity, price } = line;
        const name = getItemName(variant);
        return (
          <li key={variantId} className="py-4">
            <div className="flex items-start gap-3">
              <Thumbnail src={variant.products?.image} />
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-semibold leading-snug text-sage-900">{name}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2.5">
                  <div className="flex items-center overflow-hidden rounded-lg border border-sage-300">
                    <button type="button" className={STEP} disabled={quantity <= 1} onClick={() => onChange(variantId, { quantity: quantity - 1 })} aria-label={`One less ${name}`}>
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={`How many ${name}`}
                      value={quantity}
                      onFocus={(event) => event.target.select()}
                      onChange={(event) => onChange(variantId, { quantity: Math.min(9999, Math.max(1, parseInt(event.target.value.replace(/\D/g, '')) || 1)) })}
                      className="h-11 w-12 border-x border-sage-300 text-center text-base font-semibold tabular-nums text-sage-900 focus:bg-sage-50 focus:outline-none"
                    />
                    <button type="button" className={STEP} onClick={() => onChange(variantId, { quantity: quantity + 1 })} aria-label={`One more ${name}`}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <label className="flex items-center gap-2 text-[15px] text-stone-600">
                    Price each ₹
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={`Price of one ${name}`}
                      value={price}
                      onFocus={(event) => event.target.select()}
                      onChange={(event) => onChange(variantId, { price: event.target.value.replace(/[^\d.]/g, '') })}
                      className="field min-h-11 w-24 px-3 py-1 tabular-nums"
                    />
                  </label>
                  <span className="ml-auto text-[17px] font-semibold tabular-nums text-sage-900">{formatMoney(quantity * price)}</span>
                </div>
                {isShort(line) && (
                  <p className="mt-2 text-[15px] text-saffron-900">
                    {getStock(variant) > 0 ? `Only ${countOf(getStock(variant), 'unit')} counted in stock.` : 'None counted in stock.'} You can still save the sale.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onRemove(variantId)}
                aria-label={`Remove ${name}`}
                className="focus-ring -mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-sage-100 hover:text-sage-900"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
