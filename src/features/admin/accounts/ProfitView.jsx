import { Link } from 'react-router-dom';
import { CARD, CARD_TITLE, NOTE_BOX } from '@/features/admin/components/formStyles';
import { cn } from '@/lib/cn';
import { countOf, formatMoney, formatSigned } from '@/lib/format';
import { getMoneyRows, getMoneyTotals, getOwed, getProfit, getSpending } from './accounts';

const LINK = 'focus-ring rounded font-medium text-sage-700 underline underline-offset-4 hover:text-sage-900';
const NAMES_SHOWN = 3;

/** Profit as a sum that can be followed line by line, next to the money and what is still open. */
export default function ProfitView({ data }) {
  const profit = getProfit({ ...data, isRegistered: Boolean(data.company.gstin) });
  const { goods } = getSpending(data.entries);
  const money = getMoneyTotals(getMoneyRows(data));
  const owed = getOwed(data.unpaidOrders, data.unpaidPayments).reduce((sum, { balance }) => sum + balance, 0);
  const owing = data.suppliers.reduce((sum, { balance }) => sum + Math.max(0, balance), 0);
  const { uncosted } = profit;
  const more = uncosted.length - NAMES_SHOWN;

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-8">
      <section className={cn(CARD, 'p-5 sm:p-7 lg:col-span-7')}>
        <h2 className={CARD_TITLE}>{profit.profit < 0 ? 'Loss' : 'Profit'} of {formatMoney(Math.abs(profit.profit))}</h2>
        <dl className="mt-5 space-y-2.5 text-base">
          <Line label={`Sales, ${countOf(profit.orders, 'order')}`} amount={profit.total} />
          {profit.returned > 0 && <Line label="Products that came back" amount={-profit.returned} />}
          {profit.gst > 0 && <Line label="GST in these sales" amount={-profit.gst} />}
          <Line label="What the products cost you" amount={-profit.cost} />
          <Line label="Left after the products" amount={profit.afterCost} isStrong />
          {profit.expenses.map(({ name, amount }) => <Line key={name} label={name} amount={-amount} />)}
          {profit.expenses.length === 0 && <p className="text-[15px] text-stone-600">No expenses written down for this period.</p>}
          <Line label={profit.profit < 0 ? 'Loss' : 'Profit'} amount={profit.profit} isStrong />
        </dl>
        {goods !== 0 && (
          <p className="mt-5 text-[15px] leading-relaxed text-stone-600">
            You also bought goods for {formatSigned(goods)} in this period. They lower the profit when they are sold, not before.{' '}
            <Link to="?show=expenses" className={LINK}>See all expenses</Link>
          </p>
        )}
        {uncosted.length > 0 && (
          <p className={cn(NOTE_BOX, 'mt-5')}>
            The real profit is lower: {uncosted.slice(0, NAMES_SHOWN).join(', ')}
            {more > 0 && ` and ${countOf(more, 'more product')}`} {uncosted.length === 1 ? 'has' : 'have'} no cost price. Fill it in when stock
            arrives, or on the product’s page.
          </p>
        )}
      </section>

      <div className="space-y-5 lg:col-span-5">
        <section className={cn(CARD, 'p-5 sm:p-7')}>
          <h2 className={CARD_TITLE}>Money</h2>
          <dl className="mt-4 space-y-2.5 text-base">
            <Line label="Came in" amount={money.moneyIn} />
            <Line label="Went out" amount={-money.moneyOut} />
            <Line label="Difference" amount={money.moneyIn - money.moneyOut} isStrong />
          </dl>
          <p className="mt-3 text-[15px]"><Link to="?show=money" className={LINK}>See every payment</Link></p>
        </section>
        <section className={cn(CARD, 'p-5 sm:p-7')}>
          <h2 className={CARD_TITLE}>Still open today</h2>
          <dl className="mt-4 space-y-2.5 text-base">
            <Line label={<Link to="?show=owed" className={LINK}>Customers owe you</Link>} amount={owed} />
            <Line label={<Link to="/admin/suppliers" className={LINK}>You owe suppliers</Link>} amount={owing} />
          </dl>
        </section>
      </div>
    </div>
  );
}

function Line({ label, amount, isStrong }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4', isStrong && 'border-t border-sage-200 pt-2.5 font-semibold text-sage-900')}>
      <dt className={isStrong ? undefined : 'text-stone-700'}>{label}</dt>
      <dd className="shrink-0 tabular-nums text-sage-900">{formatSigned(amount)}</dd>
    </div>
  );
}
