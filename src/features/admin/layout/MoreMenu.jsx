
import { X } from 'lucide-react';
import { Link } from 'react-router-dom';
import logo from '@/assets/logo-full.svg';
import { useAuth } from '@/features/auth/authContext';
import { useScrollLock } from '@/hooks/useScrollLock';

const ROW = 'flex min-h-[52px] w-full items-center gap-3 border-b border-sage-200 text-left text-[17px] font-medium text-sage-900';

/** Phones: every screen, as a full-screen menu. Closes when one is chosen. */
export default function MoreMenu({ groups, onSignOut, onClose }) {
  const { user } = useAuth();

  useScrollLock();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu"

      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="fixed inset-0 z-[60] flex animate-from-below flex-col bg-cream md:hidden"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-sage-200 pl-4 pr-1.5">
        <img src={logo} alt="Vedmeet admin" className="logo h-[30px] w-auto" />
        <button
          type="button"
          onClick={onClose}
          autoFocus
          aria-label="Close menu"
          className="focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-sage-900"
        >
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="All screens" className="flex-1 overflow-y-auto px-4 pb-10">
        {groups.map(({ title, items }) => (
          <div key={title ?? 'main'} className="mt-6 first:mt-0">
            {title && <p className="border-b border-sage-200 pb-1.5 text-[15px] text-stone-600">{title}</p>}
            {items.map(({ path, label, icon: Icon }) => (
              <Link key={path} to={path} onClick={onClose} className={ROW}>
                <Icon className="h-5 w-5 text-sage-600" aria-hidden="true" />
                {label}
              </Link>
            ))}
          </div>
        ))}

        <div className="mt-6 border-t border-sage-200">
          <a href="/" target="_blank" rel="noopener noreferrer" className={ROW}>View the shop</a>
          <button type="button" onClick={onSignOut} className={`${ROW} justify-between text-red-700`}>
            Sign out
            <span className="ml-4 truncate text-[15px] font-normal text-stone-600">{user?.email}</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
