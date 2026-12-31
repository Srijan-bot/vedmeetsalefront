import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { cn } from '@/lib/cn';
import { ORDER_SOURCES } from '@/lib/orderSource';

/** Where an order came from. `source` is one of ORDER_SOURCES, or its value. Nothing for older orders without one. */
export default function SourceBadge({ source, className }) {
  const known = typeof source === 'string' ? ORDER_SOURCES.find(({ value }) => value === source) : source;
  if (!known) return null;
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-sage-300 bg-white px-2.5 py-1 text-[15px] font-medium leading-snug text-sage-800', className)}>
      {known.value === 'whatsapp' && <WhatsAppIcon className="h-4 w-4" />}
      {known.label}
    </span>
  );
}