import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CARD_TITLE } from '@/features/admin/components/formStyles';
import { Empty } from '@/features/admin/components/ScreenState';
import { formatMoney } from '@/lib/format';
import { useTheme } from '@/lib/theme';
import { getMonthlyPurchases } from './reports';

const COLORS = {
  light: { text: '#57534e', grid: '#e4e8e2', hover: '#f4f6f3', bar: '#5b7553', box: '#ffffff' },
  dark: { text: '#aeb6ac', grid: '#303d31', hover: '#263127', bar: '#86ad86', box: '#1b231c' },
};
const AXIS = { tickLine: false, axisLine: false };

export default function PurchasesReport({ data }) {
  const colors = COLORS[useTheme()];
  const tick = { fill: colors.text, fontSize: 14 };
  const { rows, total } = getMonthlyPurchases(data.ledger);
  if (!rows.length) return <Empty title="No purchases in this period" text="Deliveries added with “Stock arrived” and a cost are listed here." />;

  return (
    <>
      <h2 className={CARD_TITLE}>{formatMoney(total)} spent on stock</h2>
      <div className="mt-5 h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={colors.grid} />
            <XAxis dataKey="name" tick={tick} {...AXIS} />
            <YAxis width={76} tick={tick} tickFormatter={(value) => formatMoney(value)} {...AXIS} />
            <Tooltip
              cursor={{ fill: colors.hover }}
              contentStyle={{ backgroundColor: colors.box, borderColor: colors.grid }}
              formatter={(value) => [formatMoney(value), 'Purchases']}
            />
            <Bar dataKey="purchases" fill={colors.bar} radius={[4, 4, 0, 0]} maxBarSize={48} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
