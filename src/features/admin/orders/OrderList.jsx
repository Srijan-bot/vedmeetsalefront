import { Link } from 'react-router-dom';
import { formatMoney, formatWhen } from '@/lib/format';
import { getSizeName } from '@/lib/inventory';
import { getCustomerName, isUnpaid } from '@/lib/orders';
import { getOrderSource } from '@/lib/orderSource';
import OrderStatusBadge, { UnpaidBadge } from './OrderStatusBadge';
import SourceBadge from './SourceBadge';

/** "2 × Triphala Juice, 1 × Neem Soap (100 g)" */
function describeItems({ order_items: items }) {
  if (!items?.length) return 'No items listed';
  return items
    .map(({ quantity, product, variant }) => {
      const size = getSizeName(variant);
      return `${quantity} × ${product?.name?.trim() ?? 'Removed product'}${size ? ` (${size})` : ''}`;
    })
    .join(', ');
}

/** Orders as rows that open the order. The same list is on Home. */
export default function OrderList({ orders }) {
  return (
    <ul className="divide-y divide-sage-200">
      {orders.map((order) => (
        <li key={order.id}>
          <Link
            to={`/admin/orders/${order.id}`}
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 px-4 py-4 transition-colors hover:bg-sage-50 focus-visible:bg-sage-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sage-600 sm:px-6 md:grid-cols-[minmax(0,1fr)_15rem_6.5rem] md:items-center"
          >
            <span className="min-w-0">
              <span className="block truncate text-[17px] font-semibold text-sage-900">{getCustomerName(order)}</span>
              <span className="mt-0.5 line-clamp-2 text-[15px] leading-snug text-stone-600">{describeItems(order)}</span>
            </span>
            <span className="text-right md:order-3">
              <span className="block text-[17px] font-semibold tabular-nums text-sage-900">{formatMoney(order.total_amount)}</span>
              <span className="mt-0.5 block text-[15px] text-stone-600 md:hidden">{formatWhen(order.created_at)}</span>
            </span>
            <span className="col-span-2 flex flex-wrap items-center gap-2 md:order-2 md:col-span-1">
              <OrderStatusBadge order={order} />
              {isUnpaid(order) && <UnpaidBadge />}
              <SourceBadge source={getOrderSource(order)} />
              <span className="hidden w-full text-[15px] text-stone-600 md:block">{formatWhen(order.created_at)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
