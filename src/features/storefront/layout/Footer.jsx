import { Mail, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import logo from '@/assets/logo-full.svg';
import { getCallOrderUrl, getPhoneLabel, getQuestionUrl } from '@/config/contact';
import { useCatalog, useStore } from '@/features/storefront/catalog';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';

const LINK = 'inline-flex min-h-[36px] items-center text-sage-200 underline-offset-4 transition-colors hover:text-white hover:underline';
const CONTACT_ROW = 'flex items-start gap-3 text-sage-200';
const ICON = 'mt-0.5 h-[18px] w-[18px] shrink-0 text-sage-400';

const HELP_LINKS = [
  { label: 'Your cart', to: '/cart' },
  { label: 'Send a prescription', to: '/prescription' },
  { label: 'About us', to: '/about' },
  { label: 'Contact', to: '/contact' },
  { label: 'My account', to: '/profile' },
];

export default function Footer() {
  const { data: catalog } = useCatalog();
  const { data: store } = useStore();

  return (
    <footer className="bg-sage-900 text-[15px] text-sage-200">
      <div className="page-width grid gap-x-8 gap-y-10 py-14 sm:grid-cols-2 lg:grid-cols-12 lg:py-16">
        <div className="lg:col-span-4">
          <img src={logo} alt="Vedmeet" className="h-11 w-auto brightness-0 invert" />
          <p className="mt-5 max-w-xs leading-relaxed">
            Pure Ayurveda, delivered. 100% authentic products from GMP certified manufacturers.
          </p>
        </div>

        <FooterLinks
          title="Shop"
          className="lg:col-span-3"
          links={[
            { label: 'All medicines', to: '/shop' },
            ...catalog.categories.map(({ id, name }) => ({ label: name, to: `/shop?category=${encodeURIComponent(id)}` })),
          ]}
        />
        <FooterLinks title="Help" className="lg:col-span-2" links={HELP_LINKS} />

        <div className="lg:col-span-3">
          <h2 className="text-xl font-semibold text-white">Order or ask</h2>
          <ul className="mt-3 space-y-3">
            <li>
              <a href={getQuestionUrl()} target="_blank" rel="noopener noreferrer" className={`${CONTACT_ROW} hover:text-white`}>
                <WhatsAppIcon className={ICON} /> Ask on WhatsApp
              </a>
            </li>
            <li>
              <a href={getCallOrderUrl()} className={`${CONTACT_ROW} hover:text-white`}>
                <Phone className={ICON} aria-hidden="true" /> {getPhoneLabel()}
              </a>
            </li>
            <li>
              <a href={`mailto:${store.email}`} className={`${CONTACT_ROW} hover:text-white`}>
                <Mail className={ICON} aria-hidden="true" /> {store.email}
              </a>
            </li>
            <li>
              <address className={`${CONTACT_ROW} not-italic leading-relaxed`}>
                <MapPin className={ICON} aria-hidden="true" />
                <span>
                  {store.address.map((line) => (
                    <span key={line} className="block">{line}</span>
                  ))}
                </span>
              </address>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-sage-700">
        <p className="page-width py-6 text-sm text-sage-300">
          &copy; {new Date().getFullYear()} {store.company} All rights reserved.
        </p>
      </div>
    </footer>
  );
}

function FooterLinks({ title, links, className }) {
  return (
    <nav aria-label={title} className={className}>
      <h2 className="text-xl font-semibold text-white">{title}</h2>
      <ul className="mt-2">
        {links.map(({ label, to }) => (
          <li key={to}>
            <Link to={to} className={LINK}>{label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
