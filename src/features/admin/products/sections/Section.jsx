import { ChevronDown } from 'lucide-react';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { cn } from '@/lib/cn';

/** One card of the product form. `part` is where the page scrolls to when something in it is missing. */
export default function Section({ title, text, part, action, children }) {
  return (
    <section data-part={part} className={cn(CARD, 'scroll-mt-24 p-5 sm:p-7')}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="max-w-xl">
          <h2 className={CARD_TITLE}>{title}</h2>
          {text && <p className="mt-1.5 text-[15px] leading-snug text-stone-600">{text}</p>}
        </div>
        {action}
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

/** Fields that are rarely needed, closed until someone opens them. */
export function MoreFields({ title, children }) {
  return (
    <details className="group border-t border-sage-200 pt-2">
      <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded text-base font-medium text-sage-800 [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-5 pt-4">{children}</div>
    </details>
  );
}
