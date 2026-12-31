import { Check } from 'lucide-react';
import { useState } from 'react';
import Button from '@/components/Button';
import { sayWhen, t } from '@/i18n/language';
import { cn } from '@/lib/cn';

const STEPS = ['Order placed', 'Confirmed', 'Sent', 'Out for delivery', 'Delivered'];

/** How many steps an order has reached, by status. */
const STEPS_REACHED = {
  Pending: 1,
  Confirmed: 2,
  Processing: 2,
  Shipped: 3,
  'Out for Delivery': 4,
  Delivered: 5,
};

/** Order progress: a vertical list on phones, a row on wider screens. */
export default function OrderTimeline({ order }) {
  const reached = STEPS_REACHED[order.status] ?? 0;
  // Only the first step has a date in the orders table.
  const dates = [sayWhen(order.created_at)];

  return (
    <section className="rounded-2xl border border-sage-200 bg-white p-5 sm:p-7">
      <h2 className="text-[1.625rem] font-semibold leading-tight">{t('Order status')}</h2>
      {order.delivery_code && <TrackingNumber code={order.delivery_code} />}

      <ol className="mt-6 md:grid md:grid-cols-5">
        {STEPS.map((label, index) => {
          const isDone = index < reached;
          const isLast = index === STEPS.length - 1;
          return (
            <li
              key={label}
              aria-current={index === reached - 1 ? 'step' : undefined}
              className="relative flex gap-4 pb-7 last:pb-0 md:block md:pb-0 md:pr-4"
            >
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute bottom-0 left-[13px] top-7 w-0.5 md:bottom-auto md:left-7 md:right-0 md:top-[13px] md:h-0.5 md:w-auto',
                    index < reached - 1 ? 'bg-sage-700' : 'bg-sage-200',
                  )}
                />
              )}
              <span
                aria-hidden="true"
                className={cn(
                  'relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                  isDone ? 'bg-sage-700 text-white' : 'border-2 border-sage-300 bg-white',
                )}
              >
                {isDone && <Check className="h-4 w-4" strokeWidth={3} />}
              </span>
              <div className="md:mt-3">
                <p className={cn('text-base', isDone ? 'font-semibold text-sage-900' : 'text-stone-600')}>{t(label)}</p>
                {dates[index] && <p className="mt-0.5 text-[15px] text-stone-600">{dates[index]}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function TrackingNumber({ code }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch (error) {
      // The number is on screen and can be selected by hand.
      console.error('Could not copy the tracking number:', error);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-sage-100/70 p-4">
      <div>
        <p className="text-[15px] text-stone-700">{t('Tracking number')}</p>
        <p className="break-all text-xl font-semibold tabular-nums text-sage-900">{code}</p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={handleCopy}>{copied ? t('Copied') : t('Copy')}</Button>
    </div>
  );
}
