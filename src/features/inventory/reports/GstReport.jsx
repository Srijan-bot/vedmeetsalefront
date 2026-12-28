import { CARD_TITLE, HINT, TABLE_HEAD } from '@/features/admin/components/formStyles';
import { Empty } from '@/features/admin/components/ScreenState';
import { formatMoney } from '@/lib/format';
import { getGstPaid } from './reports';

/** Only what was paid. GST collected on sales is in the sales report, so no amount due is worked out here. */
export default function GstReport({ data }) {
  const { rows, total } = getGstPaid(data);
  if (!rows.length) return <Empty title="No purchases in this period" text="GST is worked out from deliveries added with a cost." />;

  return (
    <>
      <h2 className={CARD_TITLE}>About {formatMoney(total)} GST paid on purchases</h2>
      <p className={HINT}>An estimate from your cost prices. Use your suppliers’ invoices for the GST return.</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full max-w-xl text-left text-[15px]">
          <thead>
            <tr className={TABLE_HEAD}>
              <th className="py-2.5 pr-3">GST rate</th>
              <th className="px-3 py-2.5 text-right">Purchases</th>
              <th className="py-2.5 pl-3 text-right">GST paid</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sage-200 tabular-nums text-stone-700">
            {rows.map(({ rate, value, gst }) => (
              <tr key={rate}>
                <td className="py-3 pr-3 font-medium text-sage-900">{rate}%</td>
                <td className="px-3 py-3 text-right">{formatMoney(value)}</td>
                <td className="py-3 pl-3 text-right">{formatMoney(gst)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
