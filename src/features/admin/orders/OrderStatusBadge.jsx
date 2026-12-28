import { cn } from '@/lib/cn';
import { getStatusLabel, isDelivered, isNew, isUndone } from '@/lib/orders';

const BADGE = 'inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2.5 py-1 text-[15px] font-medium leading-snug';

function getColor(order) {
  if (isUndone(order)) return 'bg-red-100 text-red-800';
  if (isDelivered(order)) return 'bg-sage-200 text-sage-900';
  if (isNew(order)) return 'bg-saffron-300 text-sage-900';
  return 'bg-saffron-100 text-sage-900';
}

export default function OrderStatusBadge({ order, className }) {
  return <span className={cn(BADGE, getColor(order), className)}>{getStatusLabel(order.status)}</span>;
}

export function UnpaidBadge({ className }) {
  return <span className={cn(BADGE, 'border border-saffron-500 bg-white text-saffron-900', className)}>Not paid</span>;
}
