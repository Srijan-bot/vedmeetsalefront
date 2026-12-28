import { CARD_TITLE, HINT, TABLE_HEAD } from '@/features/admin/components/formStyles';
import { Empty } from '@/features/admin/components/ScreenState';
import { countOf, formatDate, formatMoney } from '@/lib/format';
import { getItemName, getStock } from '@/lib/inventory';
import { getAgingStock, getSuggestedAction } from './reports';

/** Present stock: the date range does not apply. */
export default function AgingReport({ data }) {
  const { items, totalValue } = getAgingStock(data);
  if (!items.length) return <Empty title="Everything in stock arrived in the last 90 days" />;

  return (
    <>
      <h2 className={CARD_TITLE}>{countOf(items.length, 'product')} without a delivery for 90 days</h2>
      <p className={HINT}>Worth {formatMoney(totalValue)} at the selling price.</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-[15px]">
          <thead>
            <tr className={TABLE_HEAD}>
              <th className="py-2.5 pr-3">Product</th>
              <th className="px-3 py-2.5 text-right">In stock</th>
              <th className="px-3 py-2.5 text-right">Value</th>
              <th className="px-3 py-2.5">Nearest expiry</th>
              <th className="py-2.5 pl-3">Suggestion</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sage-200 text-stone-700">
            {items.map((item) => (
              <tr key={item.id}>
                <td className="py-3 pr-3 font-medium text-sage-900">{getItemName(item)}</td>
                <td className="px-3 py-3 text-right tabular-nums">{getStock(item)}</td>
                <td className="px-3 py-3 text-right tabular-nums">{formatMoney(item.value)}</td>
                <td className="whitespace-nowrap px-3 py-3">{item.nearestExpiry ? formatDate(item.nearestExpiry) : 'Not known'}</td>
                <td className="py-3 pl-3">{getSuggestedAction(item.nearestExpiry)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
