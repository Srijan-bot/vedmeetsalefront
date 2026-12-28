import { Outlet } from 'react-router-dom';
import logo from '@/assets/logo-full.svg';
import { buttonClass } from '@/components/buttonStyles';
import { getCallOrderUrl, getGeneralOrderUrl, getPhoneLabel } from '@/config/contact';
import { useStore } from '@/features/storefront/catalog';
import Notice from '@/features/storefront/Notice';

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
      <img src={logo} alt="Vedmeet" className="h-12 w-auto" />
      <Notice as="h1" title="We'll be back soon" text="The website is closed for a short time while we work on it. You can still order by WhatsApp or phone.">
        <a href={getGeneralOrderUrl()} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'whatsapp' })}>
          Order on WhatsApp
        </a>
        <a href={getCallOrderUrl()} className={buttonClass({ variant: 'outline' })}>Call {getPhoneLabel()}</a>
      </Notice>
    </div>
  );
}
