import { Mail, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import Button from '@/components/Button';
import { getCallOrderUrl, getGeneralOrderUrl, getPhoneLabel, getWhatsAppUrl } from '@/config/contact';
import { useStore } from '@/features/storefront/catalog';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';

const CHANNEL_LINK = 'focus-ring rounded font-semibold text-sage-900 underline decoration-sage-400 underline-offset-4 hover:decoration-sage-900';

export default function ContactPage() {
  const { data: store } = useStore();

  return (
    <div className="page-width grid gap-12 py-10 sm:py-16 lg:grid-cols-12 lg:gap-16">
      <div className="lg:col-span-6">
        <h1 className="text-[2.75rem] font-semibold leading-[1] tracking-[-0.015em] sm:text-[4rem]">Talk to us</h1>
        <p className="mt-4 max-w-md text-lg leading-relaxed text-stone-700">
          Have a question about a medicine or an order? Message, call or write to us.
        </p>

        <ul className="mt-8 border-b border-sage-200 text-[17px]">
          <Channel icon={WhatsAppIcon} title="WhatsApp">
            <a href={getGeneralOrderUrl()} target="_blank" rel="noopener noreferrer" className={CHANNEL_LINK}>Start a chat</a>
          </Channel>
          <Channel icon={Phone} title="Phone">
            <a href={getCallOrderUrl()} className={CHANNEL_LINK}>{getPhoneLabel()}</a>
          </Channel>
          <Channel icon={Mail} title="Email">
            <a href={`mailto:${store.email}`} className={CHANNEL_LINK}>{store.email}</a>
          </Channel>
          <Channel icon={MapPin} title="Address">
            <address className="not-italic leading-relaxed text-sage-900">
              {store.company}
              {store.address.map((line) => (
                <span key={line} className="block">{line}</span>
              ))}
            </address>
          </Channel>
        </ul>
      </div>

      <div className="lg:col-span-6">
        <MessageForm />
      </div>
    </div>
  );
}

function Channel({ icon: Icon, title, children }) {
  return (
    <li className="flex gap-4 border-t border-sage-200 py-5">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-sage-600" aria-hidden="true" />
      <span className="w-20 shrink-0 text-stone-600">{title}</span>
      <div className="min-w-0 break-words">{children}</div>
    </li>
  );
}

/** Opens WhatsApp with the message typed in. The site itself stores and sends nothing. */
function MessageForm() {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    window.open(getWhatsAppUrl(`Hi, I'm ${name.trim()}. ${message.trim()}`), '_blank', 'noopener');
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl bg-sage-100/60 p-5 sm:p-8">
      <h2 className="section-title">Send a message</h2>
      <p className="mt-2 text-base text-stone-700">It opens in WhatsApp, ready for you to send.</p>
      <div className="mt-6 space-y-5">
        <div>
          <label htmlFor="contact-name" className="field-label">Your name</label>
          <input id="contact-name" type="text" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} className="field" />
        </div>
        <div>
          <label htmlFor="contact-message" className="field-label">Message</label>
          <textarea id="contact-message" rows="5" required value={message} onChange={(event) => setMessage(event.target.value)} className="field" />
        </div>
        <Button type="submit" variant="whatsapp" size="lg" className="w-full">
          <WhatsAppIcon className="h-5 w-5" /> Continue in WhatsApp
        </Button>
      </div>
    </form>
  );
}
