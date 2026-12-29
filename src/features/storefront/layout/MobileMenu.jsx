
import { Phone, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import logo from '@/assets/logo-full.svg';
import { buttonClass } from '@/components/buttonStyles';
import { getCallOrderUrl, getPhoneLabel, getQuestionUrl } from '@/config/contact';
import { useAuth } from '@/features/auth/authContext';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { useScrollLock } from '@/hooks/useScrollLock';

const ROW = 'flex min-h-[52px] w-full items-center justify-between border-b border-sage-200 text-left text-[17px] font-medium text-sage-900';

/** Full-screen menu on phones. */
export default function MobileMenu({ categories, onClose }) {
  const { user, profile, signOut } = useAuth();

  useScrollLock();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu"

      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="fixed inset-0 z-[60] flex animate-from-left flex-col bg-cream md:hidden"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-sage-200 pl-4 pr-1.5">
        <img src={logo} alt="Vedmeet" className="h-[30px] w-auto" />
        <button type="button" onClick={onClose} autoFocus aria-label="Close menu" className="focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-sage-900">
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-8">
        <nav aria-label="Shop">
          <Link to="/shop" onClick={onClose} className={ROW}>All medicines</Link>
          {categories.map(({ id, name, count }) => (
            <Link key={id} to={`/shop?category=${encodeURIComponent(id)}`} onClick={onClose} className={ROW}>
              {name}
              <span className="text-[15px] font-normal text-stone-600">{count}</span>
            </Link>
          ))}
        </nav>

        <nav aria-label="More" className="mt-8 border-t border-sage-200">
          <Link to="/prescription" onClick={onClose} className={ROW}>Send a prescription</Link>
          <Link to="/cart" onClick={onClose} className={ROW}>Your cart</Link>
          <Link to="/about" onClick={onClose} className={ROW}>About us</Link>
          <Link to="/contact" onClick={onClose} className={ROW}>Contact</Link>
          {user ? (
            <>
              <Link to="/profile" onClick={onClose} className={ROW}>
                My profile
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
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={onClose} className={ROW}>Log in</Link>
              <Link to="/signup" onClick={onClose} className={ROW}>Create an account</Link>
            </>
          )}
        </nav>
      </div>

      <div className="grid shrink-0 gap-2 border-t border-sage-200 p-4">
        <a href={getQuestionUrl()} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'whatsapp', size: 'lg' })}>
          <WhatsAppIcon className="h-5 w-5" /> Ask on WhatsApp
        </a>
        <a href={getCallOrderUrl()} className={buttonClass({ variant: 'outline', size: 'lg' })}>
          <Phone className="h-5 w-5" aria-hidden="true" /> Call {getPhoneLabel()}
        </a>
      </div>
    </div>
  );
}
