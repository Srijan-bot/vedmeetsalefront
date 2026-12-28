import { shortId } from '@/lib/format';
import { getCustomerName } from '@/lib/orders';

/** Finds an order by name, phone, order number or product. */
export function matchesSearch(order, search) {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  const digits = text.replace(/\D/g, '');
  const words = [getCustomerName(order), order.email, shortId(order.id), ...(order.order_items ?? []).map(({ product }) => product?.name)];
  return (
    words.some((word) => word?.toLowerCase().includes(text.replace(/^#/, ''))) ||
    (digits.length >= 3 && order.phone?.replace(/\D/g, '').includes(digits))
  );
}
