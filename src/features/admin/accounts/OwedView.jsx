import { Link } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import { getCustomerChatUrl } from '@/config/contact';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { Empty } from '@/features/admin/components/ScreenState';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { cn } from '@/lib/cn';
import { countOf, formatMoney, shortId } from '@/lib/format';
import { getCustomerName, getStatusLabel, toWhatsAppNumber } from '@/lib/orders';
import { getOwed, getReminder } from './accounts';

/** Orders that are not fully paid, whatever the period, with a reminder to send. */
export default function OwedView({ data }) {
  const owed = getOwed(data.unpaidOrders, data.unpaidPayments);
  if (!owed.length) return <div className={CARD}><Empty title="Nobody owes you anything" text="Every order is paid." /></div>;
  const total = owed.reduce((sum, { balance }) => sum + balance, 0);

  return (
    <section className={cn(CARD, 'overflow-hidden')}>
      <h2 className={cn(CARD_TITLE, 'px-5 pb-2 pt-5 sm:px-7 sm:pt-6')}>{formatMoney(total)} to collect</h2>
      <ul className="divide-y divide-sage-200">
        {owed.map((row) => {
          const { order, received, balance, days } = row;
          const number = toWhatsAppNumber(order.phone);
          return (
            <li key={order.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 sm:px-7">
              <div className="min-w-0">
                <Link to={`/admin/orders/${order.id}`} className="focus-ring rounded text-base font-semibold text-sage-900 underline-offset-4 hover:underline">
                  {getCustomerName(order)}
                </Link>
                <p className="text-[15px] text-stone-600">
                  Order #{shortId(order.id)}, {getStatusLabel(order.status).toLowerCase()}, {days === 0 ? 'from today' : `${countOf(days, 'day')} old`}
                </p>
              </div>
              <div className="flex flex-1 flex-wrap items-center justify-between gap-4 sm:flex-none sm:justify-end">
                <div className="tabular-nums sm:text-right">
                  <p className="text-base font-semibold text-sage-900">{formatMoney(balance)}</p>
                  {received > 0 && <p className="text-[15px] text-stone-600">{formatMoney(received)} received</p>}
                </div>
                {number && (
                  <a
                    href={getCustomerChatUrl(number, getReminder(row, { money: formatMoney, upiId: data.payTo.upiId }))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClass({ variant: 'whatsapp' })}
                  >
                    <WhatsAppIcon className="h-5 w-5" /> Remind
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
