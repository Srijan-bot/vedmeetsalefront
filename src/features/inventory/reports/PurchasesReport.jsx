import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CARD_TITLE } from '@/features/admin/components/formStyles';
import { Empty } from '@/features/admin/components/ScreenState';
import { formatMoney } from '@/lib/format';
import { getMonthlyPurchases } from './reports';

const AXIS = { tick: { fill: '#57534e', fontSize: 14 }, tickLine: false, axisLine: false };

export default function PurchasesReport({ data }) {
  const { rows, total } = getMonthlyPurchases(data.ledger);
  if (!rows.length) return <Empty title="No purchases in this period" text="Deliveries added with “Stock arrived” and a cost are listed here." />;

  return (
    <>
      <h2 className={CARD_TITLE}>{formatMoney(total)} spent on stock</h2>
      <div className="mt-5 h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e4e8e2" />
            <XAxis dataKey="name" {...AXIS} />
            <YAxis width={76} tickFormatter={(value) => formatMoney(value)} {...AXIS} />
            <Tooltip cursor={{ fill: '#f4f6f3' }} formatter={(value) => [formatMoney(value), 'Purchases']} />
            <Bar dataKey="purchases" fill="#5b7553" radius={[4, 4, 0, 0]} maxBarSize={48} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
