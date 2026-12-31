import { Mail, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import logo from '@/assets/logo-full.svg';
import { getQuestionUrl } from '@/config/contact';
import { getTopCategories, useCatalog, useStore } from '@/features/storefront/catalog';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';

const LINK = 'inline-flex min-h-[32px] items-center text-sage-200 underline-offset-4 transition-colors hover:text-white hover:underline';
// Hindi headings are drawn smaller than their size says, see index.css.
const HEADING = 'text-lg font-semibold leading-tight text-white [html[lang=hi]_&]:text-2xl';
const CONTACT_ROW = 'flex min-h-[32px] items-start gap-2.5 py-1 text-sage-200';
const ICON = 'mt-0.5 h-[18px] w-[18px] shrink-0 text-sage-400';

/** With "All medicines" in front this fills two columns of four. The other categories are in the shop's filters. */
const MAX_CATEGORIES = 7;
/** Phones show only this many shop links, as many as there are under Help beside them. */
const PHONE_LINKS = 4;

// The cart is always in the header.
const HELP_LINKS = [
  { label: 'Send a prescription', to: '/prescription' },
  { label: 'My account', to: '/profile' },
  { label: 'About us', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

export default function Footer() {
  const { data: catalog } = useCatalog();
  const { data: store } = useStore();

  return (
    <footer className="bg-sage-900 dark:border-t dark:border-sage-200 dark:bg-night text-[15px] text-sage-200">
      <div className="page-width grid grid-cols-2 gap-x-6 gap-y-7 py-8 lg:grid-cols-12 lg:gap-x-8 lg:py-10">
        <div className="col-span-2 lg:col-span-3">
          <img src={logo} alt="Vedmeet" className="h-9 w-auto brightness-0 invert" />
          <p className="mt-3 max-w-md leading-relaxed lg:max-w-[16rem]">
            {t('Pure Ayurveda, delivered. 100% authentic products from GMP certified manufacturers.')}
          </p>
        </div>

        <FooterLinks
          title={t('Shop')}
          className="lg:col-span-4"
          listClassName="sm:grid sm:grid-cols-2 sm:gap-x-6"
          links={[
            { label: t('All medicines'), to: '/shop' },
            ...getTopCategories(catalog.categories, MAX_CATEGORIES).map(({ id, name }) => ({ label: t(name), to: `/shop?category=${encodeURIComponent(id)}` })),
          ]}
        />
        <FooterLinks title={t('Help')} className="lg:col-span-2" links={HELP_LINKS.map((link) => ({ ...link, label: t(link.label) }))} />

        <div className="col-span-2 lg:col-span-3">
          <h2 className={HEADING}>{t('Order or ask')}</h2>
          <ul className="mt-2 sm:max-lg:flex sm:max-lg:flex-wrap sm:max-lg:gap-x-8">
            <li>
              <a href={getQuestionUrl()} target="_blank" rel="noopener noreferrer" className={`${CONTACT_ROW} hover:text-white`}>
                <WhatsAppIcon className={ICON} /> {t('Ask on WhatsApp')}
              </a>
            </li>
            <li>
              <a href={`mailto:${store.email}`} className={`${CONTACT_ROW} hover:text-white`}>
                <Mail className={ICON} aria-hidden="true" /> {store.email}
              </a>
            </li>
            <li>
              <address className={`${CONTACT_ROW} not-italic`}>
                <MapPin className={ICON} aria-hidden="true" />
                <span>{store.address.join(', ')}</span>
              </address>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-sage-700 dark:border-sage-200">
        <p className="page-width py-3.5 text-sm text-sage-300">
          &copy; {new Date().getFullYear()} {store.company} {t('All rights reserved.')}
        </p>
      </div>
    </footer>
  );
}

function FooterLinks({ title, links, className, listClassName }) {
  return (
    <nav aria-label={title} className={className}>
      <h2 className={HEADING}>{title}</h2>
      <ul className={cn('mt-2', listClassName)}>
        {links.map(({ label, to }, index) => (
          <li key={to} className={index >= PHONE_LINKS ? 'max-sm:hidden' : undefined}>
            <Link to={to} className={LINK}>{label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
