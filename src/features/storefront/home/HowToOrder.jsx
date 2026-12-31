import Photo from '@/components/Photo';
import { getOrderMessage } from '@/config/contact';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { t } from '@/i18n/language';
import { getPhotos } from '@/lib/products';
import { toOrderItem } from '@/lib/shopOrder';

const STEPS = [
  { title: 'Fill your cart', text: 'Add as many medicines as you need. Browse by health need, or search for a name or brand.' },
  { title: 'Give your name and address', text: 'Then tap “Order on WhatsApp”. A chat with us opens with the whole order typed, and you press send.' },
  { title: 'We confirm with you', text: 'Our team replies about availability and delivery, then sends it to you.' },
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

/** How ordering works, beside the message a shopper really sends for `product`. */
export default function HowToOrder({ product }) {
  return (
    <section aria-labelledby="how-to-order" className="bg-sage-100/60">
      <div className="page-width grid items-center gap-10 py-14 sm:py-16 lg:grid-cols-12 lg:gap-16 lg:py-20">
        <div className="lg:col-span-7">
          <h2 id="how-to-order" className="section-title">{t('Ordering takes one message')}</h2>
          <ol className="mt-6 sm:mt-8">
            {STEPS.map(({ title, text }, index) => (
              <li key={title} className="flex gap-5 border-t border-sage-300/70 py-5 last:pb-0 sm:gap-7">
                <span aria-hidden="true" className="w-6 shrink-0 font-serif text-3xl font-medium leading-none text-saffron-700">
                  {index + 1}
                </span>
                <div>
                  <h3 className="font-sans text-lg font-semibold leading-snug">{t(title)}</h3>
                  <p className="mt-1 text-base leading-relaxed text-stone-700">{t(text)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="lg:col-span-5">
          <ChatPreview product={product} />
        </div>
      </div>
    </section>
  );
}

/** Bold text the way WhatsApp shows it: *like this*. */
const showBold = (message) =>
  message.split(/\*([^*\n]+)\*/).map((part, index) => (index % 2 ? <strong key={index} className="font-semibold">{part}</strong> : part));

/** In English in both languages: our team and the website's own WhatsApp helper read the message that way. */
function ChatPreview({ product }) {
  return (
    <figure className="mx-auto max-w-sm overflow-hidden rounded-2xl bg-white shadow-xl shadow-sage-900/10">
      <figcaption className="flex items-center gap-3 bg-green-800 px-5 py-3.5 font-medium text-white">
        <WhatsAppIcon className="h-6 w-6" />
        Vedmeet
      </figcaption>
      <div className="bg-earth-50 px-4 py-6">
        <div className="ml-auto max-w-[88%] rounded-xl rounded-tr-sm bg-green-100 p-3 text-[15px] leading-relaxed text-sage-900">
          <Photo src={getPhotos(product).styled} className="mb-2.5 aspect-[5/4] w-full rounded-lg object-cover" />
          <p className="whitespace-pre-line break-words">{showBold(getOrderMessage([toOrderItem({ product })], EXAMPLE_DETAILS))}</p>
        </div>
      </div>
    </figure>
  );
}
