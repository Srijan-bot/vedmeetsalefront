import { ChevronDown, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/authContext';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';

const ITEM = 'block w-full px-4 py-2.5 text-left text-[15px] hover:bg-sage-50 focus-visible:bg-sage-50 focus-visible:outline-none';

/** Desktop: a login link, or the signed-in person's menu. Opens on hover or keyboard focus. */
export default function AccountMenu() {
  const { user, profile, loading, signOut } = useAuth();

  if (!user) {
    return (
      <Link
        to="/login"
        className={cn(
          'focus-ring hidden h-11 items-center gap-2 rounded-lg text-[15px] font-medium text-sage-900 hover:text-sage-600 md:inline-flex',
          // Keeps its place until we know whether somebody is signed in.
          loading && 'invisible',
        )}
      >
        <User className="h-5 w-5" aria-hidden="true" />
        {t('Log in')}
      </Link>
    );
  }

  const name = profile?.full_name;
  return (
    <div className="group relative hidden md:block">
      <button type="button" className="focus-ring flex h-11 items-center gap-2 rounded-lg text-[15px] font-medium text-sage-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sage-200 text-sm font-semibold text-sage-900">
          {(name || user.email || 'U')[0].toUpperCase()}
        </span>
        <span className="max-w-[100px] truncate">{name?.split(' ')[0] || t('Account')}</span>
        <ChevronDown className="h-4 w-4 text-stone-500" aria-hidden="true" />
      </button>
      <div className="absolute right-0 top-full z-50 hidden w-60 overflow-hidden rounded-xl border border-sage-200 bg-white py-1 shadow-lg shadow-sage-900/10 group-focus-within:block group-hover:block">
        <div className="border-b border-sage-100 px-4 py-3">
          {name && <p className="truncate font-semibold text-sage-900">{name}</p>}
          <p className="truncate text-sm text-stone-600">{user.email}</p>
        </div>
        <Link to="/profile" className={`${ITEM} text-sage-900`}>{t('My profile')}</Link>
        <button type="button" onClick={signOut} className={`${ITEM} text-red-700`}>{t('Sign out')}</button>
      </div>
    </div>
  );
}
