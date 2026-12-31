import { cn } from '@/lib/cn';
import { isClosed, isQuestion, isUnfinished } from '@/lib/whatsappRequests';

function describe(request) {
  if (isClosed(request)) return ['Closed', 'bg-stone-200 text-stone-800'];
  if (isUnfinished(request)) return ['Not finished yet', 'bg-stone-100 text-stone-700'];
  if (isQuestion(request)) return ['Question', 'bg-saffron-100 text-sage-900'];
  return ['To check', 'bg-saffron-300 text-sage-900'];
}

export default function RequestBadge({ request }) {
  const [label, color] = describe(request);
  return <span className={cn('inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2.5 py-1 text-[15px] font-medium leading-snug', color)}>{label}</span>;
}
