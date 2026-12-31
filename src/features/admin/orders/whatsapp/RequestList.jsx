import { Link } from 'react-router-dom';
import { formatMoney, formatWhen, shortId } from '@/lib/format';
import { getItemsTotal } from '@/lib/orders';
import { describeRequestLines, getRequestCustomer } from '@/lib/whatsappRequests';
import SourceBadge from '../SourceBadge';
import RequestBadge from './RequestBadge';

const describe = ({ lines, files, message }) =>
  [describeRequestLines(lines), files.length > 0 && 'Prescription'].filter(Boolean).join(', ') || message || 'No products yet';

/** WhatsApp orders that staff still have to check, as rows above the recorded orders and in the same look. */
export default function RequestList({ requests }) {
  return (
    <ul aria-label="WhatsApp orders" className="divide-y divide-sage-200 border-b border-sage-200">
      {requests.map((request) => {
        const customer = getRequestCustomer(request);
        const total = getItemsTotal(request.lines);
        const when = formatWhen(request.submitted_at ?? request.created_at);
        return (
          <li key={request.id}>
            <Link
              to={`/admin/orders/request/${request.id}`}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 bg-saffron-50/60 px-4 py-4 transition-colors hover:bg-saffron-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sage-600 sm:px-6 md:grid-cols-[minmax(0,1fr)_15rem_6.5rem] md:items-center"
            >
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-[17px] font-semibold text-sage-900">
                  <span className="truncate">{customer.name || customer.phone || `Customer #${shortId(request.id)}`}</span>
                  {request.is_unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-saffron-500"><span className="sr-only">Something new</span></span>}
                </span>
                <span className="mt-0.5 line-clamp-2 text-[15px] leading-snug text-stone-600">{describe(request)}</span>
              </span>
              <span className="text-right md:order-3">
                {total > 0 && <span className="block text-[17px] font-semibold tabular-nums text-sage-900">{formatMoney(total)}</span>}
              </span>
              <span className="col-span-2 flex flex-wrap items-center gap-2 md:order-2 md:col-span-1">
                <RequestBadge request={request} />
                <SourceBadge source={request.source} />
                <span className="text-[15px] text-stone-600">{when}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
