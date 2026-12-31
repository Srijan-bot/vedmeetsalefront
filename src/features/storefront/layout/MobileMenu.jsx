
import { X } from 'lucide-react';
import { Link } from 'react-router-dom';
import logo from '@/assets/logo-full.svg';
import { buttonClass } from '@/components/buttonStyles';
import { getQuestionUrl } from '@/config/contact';
import { useAuth } from '@/features/auth/authContext';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { useScrollLock } from '@/hooks/useScrollLock';
import { t } from '@/i18n/language';
import DisplayChoices from './DisplayChoices';

const ROW = 'flex min-h-[52px] w-full items-center justify-between border-b border-sage-200 text-left text-[17px] font-medium text-sage-900';

/** Full-screen menu on phones. */
export default function MobileMenu({ categories, onClose }) {
  const { user, profile, signOut } = useAuth();

  useScrollLock();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Menu')}

      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="fixed inset-0 z-[60] flex animate-from-left flex-col bg-cream md:hidden"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-sage-200 pl-4 pr-1.5">
        <img src={logo} alt="Vedmeet" className="logo h-[30px] w-auto" />
        <button type="button" onClick={onClose} autoFocus aria-label={t('Close menu')} className="focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-sage-900">
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-8">
        <nav aria-label={t('Shop')}>
          <Link to="/shop" onClick={onClose} className={ROW}>{t('All medicines')}</Link>
          {categories.map(({ id, name, count }) => (
            <Link key={id} to={`/shop?category=${encodeURIComponent(id)}`} onClick={onClose} className={ROW}>
              {t(name)}
              <span className="text-[15px] font-normal text-stone-600">{count}</span>
            </Link>
          ))}
        </nav>

        <nav aria-label={t('More')} className="mt-8 border-t border-sage-200">
          <Link to="/prescription" onClick={onClose} className={ROW}>{t('Send a prescription')}</Link>
          <Link to="/cart" onClick={onClose} className={ROW}>{t('Your cart')}</Link>
          <Link to="/about" onClick={onClose} className={ROW}>{t('About us')}</Link>
          <Link to="/contact" onClick={onClose} className={ROW}>{t('Contact')}</Link>
          {user ? (
            <>
              <Link to="/profile" onClick={onClose} className={ROW}>
                {t('My profile')}
                <span className="ml-4 truncate text-[15px] font-normal text-stone-600">{profile?.full_name || user.email}</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  signOut();
                  onClose();
                }}
                className={`${ROW} text-red-700`}
              >
                {t('Sign out')}
              </button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={onClose} className={ROW}>{t('Log in')}</Link>
              <Link to="/signup" onClick={onClose} className={ROW}>{t('Create an account')}</Link>
            </>
          )}
        </nav>

        <DisplayChoices />
      </div>

      <div className="grid shrink-0 border-t border-sage-200 p-4">
        <a href={getQuestionUrl()} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'whatsapp', size: 'lg' })}>
          <WhatsAppIcon className="h-5 w-5" /> {t('Ask on WhatsApp')}
        </a>
      </div>
    </div>
  );
}
