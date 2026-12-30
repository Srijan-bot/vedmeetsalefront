import { Phone } from 'lucide-react';
import { buttonClass } from '@/components/buttonStyles';
import { CARD, CARD_TITLE, NOTE_BOX } from '@/features/admin/components/formStyles';
import { cn } from '@/lib/cn';
import { countOf, formatMoney } from '@/lib/format';
import { getStock } from '@/lib/inventory';
import { toWhatsAppNumber } from '@/lib/orders';
import { getRequestCustomer, getRequestLineName } from '@/lib/whatsappRequests';

function describeStock(variant) {
  if (!variant) return 'Not found among your products. Choose the right one in New sale.';
  return getStock(variant) > 0 ? `${countOf(getStock(variant), 'unit')} in stock` : 'None counted in stock';
}

/** What the customer asked for, next to what is in stock now. */
export function ProductsCard({ lines, variants }) {
  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>What they want</h2>
      <ul className="mt-3 divide-y divide-sage-200">
        {lines.map((line, index) => {
          const variant = variants.find(({ id }) => id === line.variantId);
          const isEnough = variant && getStock(variant) >= line.quantity;
          return (
            <li key={`${line.variantId}-${index}`} className="flex items-start justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="text-[17px] font-semibold leading-snug text-sage-900">{line.quantity} × {getRequestLineName(line)}</p>
                <p className={cn('mt-0.5 text-[15px]', isEnough ? 'text-stone-600' : 'text-saffron-900')}>{describeStock(variant)}</p>
              </div>
              {line.price > 0 && <p className="shrink-0 text-base tabular-nums text-sage-900">{formatMoney(line.price * line.quantity)}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function CustomerDetails({ request }) {
  const { name, phone, address, city, pin, extras } = getRequestCustomer(request);
  const place = [city, pin].filter(Boolean).join(' ');
  const profile = request.contact?.name;
  const number = toWhatsAppNumber(phone);
  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>Customer</h2>
      <div className="mt-3 text-base leading-relaxed text-stone-700">
        <p className="font-semibold text-sage-900">{name || 'No name'}</p>
        {address ? <p className="whitespace-pre-wrap">{address}</p> : <p className="text-stone-600">No address yet</p>}
        {place && <p>{place}</p>}
        {phone && <p className="mt-2 tabular-nums">{phone}</p>}
        {profile && profile !== name && <p className="text-[15px] text-stone-600">On WhatsApp: {profile}</p>}
      </div>
      {number && (
        <a href={`tel:+${number}`} className={buttonClass({ variant: 'outline', className: 'mt-4' })}>
          <Phone className="h-[18px] w-[18px]" aria-hidden="true" /> Call
        </a>
      )}
      {extras.length > 0 && (
        <dl className="mt-5 space-y-3 border-t border-sage-200 pt-4 text-base">
          {extras.map(({ label, value }, index) => (
            <div key={`${label}-${index}`}>
              <dt className="text-[15px] text-stone-600">{label}</dt>
              <dd className="whitespace-pre-wrap text-sage-900">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/** The cart of the website in the customer's own message, to compare with. */
export function WebsiteMessage({ text }) {
  return (
    <details className={cn(CARD, 'p-5 sm:p-7')}>
      <summary className="focus-ring cursor-pointer rounded text-base font-medium text-sage-800">The message as it arrived</summary>
      <p className={cn(NOTE_BOX, 'mt-3 whitespace-pre-wrap break-words')}>{text}</p>
    </details>
  );
}
