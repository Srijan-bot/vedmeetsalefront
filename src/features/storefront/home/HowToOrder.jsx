import { Check, Truck } from 'lucide-react';
import Photo from '@/components/Photo';
import { getOrderMessage } from '@/config/contact';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { t } from '@/i18n/language';
import { formatPrice } from '@/lib/format';
import { getPhotos } from '@/lib/products';
import { getOrderTotals, toOrderItem } from '@/lib/shopOrder';

const STEPS = [
  { title: 'Fill your cart', text: 'Add as many medicines as you need. Browse by health need, or search for a name or brand.', Picture: CartPicture },
  {
    title: 'Give your name and address',
    text: 'Then tap “Order on WhatsApp”. A chat with us opens with the whole order typed, and you press send.',
    Picture: MessagePicture,
  },
  { title: 'We confirm with you', text: 'Our team replies about availability and delivery, then sends it to you.', Picture: ReplyPicture },
];

/** A made-up customer for the example message. */
const EXAMPLE_DETAILS = {
  name: 'Anita Sharma',
  phone: 'your mobile number',
  address: '12 Garden Road',
  city: 'Varanasi',
  state: 'Uttar Pradesh',
  pin: '221005',
};

/** How ordering works: three steps, each with a picture of what the shopper sees, made with real `products`. */
export default function HowToOrder({ products }) {
  const items = products.map((product) => toOrderItem({ product }));
  return (
    <section aria-labelledby="how-to-order" className="bg-sage-100/60">
      <div className="page-width py-14 sm:py-16">
        <h2 id="how-to-order" className="section-title">{t('Ordering takes one message')}</h2>
        <ol className="mt-6 grid gap-x-6 gap-y-9 sm:mt-8 md:grid-cols-3 lg:gap-x-8">
          {STEPS.map(({ title, text, Picture }, index) => (
            <li key={title}>
              {/* The text below says the same, so screen readers skip the picture. */}
              <div aria-hidden="true" className="flex h-64 flex-col justify-center overflow-hidden rounded-2xl bg-sage-200/70 px-5 lg:px-7">
                <Picture items={items} />
              </div>
              <div className="mt-5 flex gap-4">
                <span aria-hidden="true" className="shrink-0 font-serif text-3xl font-medium leading-none text-saffron-700">{index + 1}</span>
                <div>
                  <h3 className="font-sans text-lg font-semibold leading-snug">{t(title)}</h3>
                  <p className="mt-1 text-base leading-relaxed text-stone-700">{t(text)}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function PackShot({ product, className }) {
  return (
    <span className={`block shrink-0 overflow-hidden rounded-lg bg-paper dark:bg-sand ${className}`}>
      <Photo src={getPhotos(product).all[0]} className="h-full w-full object-contain mix-blend-multiply" />
    </span>
  );
}

function CartPicture({ items }) {
  return (
    <div className="mx-auto w-full max-w-xs rounded-xl bg-white p-3.5 shadow-lg shadow-sage-900/10">
      <ul className="space-y-2.5">
        {items.map(({ product, price }) => (
          <li key={product.id} className="flex items-center gap-3">
            <PackShot product={product} className="h-14 w-14" />
            <span className="line-clamp-2 min-w-0 flex-1 text-sm font-medium leading-snug text-sage-900">{t(product.name)}</span>
            {price > 0 && <span className="text-sm text-stone-700">{formatPrice(price)}</span>}
          </li>
        ))}
      </ul>
      <p className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-green-800 py-2 text-sm font-medium text-white">
        <WhatsAppIcon className="h-4 w-4" /> {t('Order on WhatsApp')}
      </p>
    </div>
  );
}

/** Bold text the way WhatsApp shows it: *like this*. */
const showBold = (message) =>
  message.split(/\*([^*\n]+)\*/).map((part, index) => (index % 2 ? <strong key={index} className="font-semibold">{part}</strong> : part));

/**
 * The start of the message that is really sent; the rest runs out of the picture. In English in both languages:
 * our team and the website's own WhatsApp helper read it that way.
 */
function MessagePicture({ items }) {
  return (
    <div className="mx-auto mt-6 min-h-0 w-full max-w-xs flex-1 overflow-hidden rounded-t-xl bg-earth-50 shadow-lg shadow-sage-900/10">
      <ChatHeader />
      <p className="ml-9 mr-3 mt-3 whitespace-pre-line break-words rounded-xl rounded-tr-sm bg-green-100 p-3 text-[13px] leading-snug text-sage-900">
        {showBold(getOrderMessage(items, EXAMPLE_DETAILS))}
      </p>
    </div>
  );
}

function ReplyPicture({ items }) {
  const { total } = getOrderTotals(items);
  return (
    <div className="mx-auto w-full max-w-xs overflow-hidden rounded-xl bg-earth-50 pb-4 shadow-lg shadow-sage-900/10">
      <ChatHeader />
      <div className="ml-3 mr-9 mt-3 rounded-xl rounded-tl-sm bg-white p-3 text-sm leading-snug text-sage-900">
        <p>{t('Yes, we have everything. Your order is confirmed.')}</p>
        <p className="mt-2.5 flex items-center gap-2 border-t border-sage-200 pt-2.5 font-medium">
          <Check className="h-4 w-4 shrink-0 text-green-800" /> {t('Total amount')}: {formatPrice(total)}
        </p>
        <p className="mt-1.5 flex items-center gap-2 font-medium">
          <Truck className="h-4 w-4 shrink-0 text-green-800" /> {t('On its way to you')}
        </p>
      </div>
    </div>
  );
}

function ChatHeader() {
  return (
    <p className="flex items-center gap-2.5 bg-green-800 px-4 py-2.5 text-sm font-medium text-white">
      <WhatsAppIcon className="h-5 w-5" /> Vedmeet
    </p>
  );
}
