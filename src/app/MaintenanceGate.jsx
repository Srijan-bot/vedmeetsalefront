import { Outlet } from 'react-router-dom';
import logo from '@/assets/logo-full.svg';
import { buttonClass } from '@/components/buttonStyles';
import { getBlankOrderUrl } from '@/config/contact';
import { useStore } from '@/features/storefront/catalog';
import Notice from '@/features/storefront/Notice';
import { t } from '@/i18n/language';

const isLocalhost = () => ['localhost', '127.0.0.1'].includes(window.location.hostname);

/**
 * Replaces the public pages with a notice while the website is closed. Admin pages stay open.
 * Nobody waits for the answer: the shop shows straight away, and makes room for the notice if there is one.
 */
export default function MaintenanceGate() {
  const { data: store } = useStore();
  return store.isClosed && !isLocalhost() ? <MaintenancePage /> : <Outlet />;
}

function MaintenancePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <img src={logo} alt="Vedmeet" className="logo h-12 w-auto" />
      <Notice
        as="h1"
        title={t("We'll be back soon")}
        text={t('The website is closed for a short time while we work on it. You can still order on WhatsApp.')}
      >
        <a href={getBlankOrderUrl()} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'whatsapp' })}>
          {t('Order on WhatsApp')}
        </a>
      </Notice>
    </div>
  );
}
