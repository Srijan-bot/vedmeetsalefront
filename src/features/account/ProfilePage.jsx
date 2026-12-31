import { LogOut, MapPin, User } from 'lucide-react';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { PageSkeleton } from '@/components/Skeleton';
import { useAuth } from '@/features/auth/authContext';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';
import AddressesTab from './AddressesTab';
import PersonalInfoTab from './PersonalInfoTab';

const TABS = [
  { id: 'profile', label: 'My details', icon: User, Content: PersonalInfoTab },
  { id: 'addresses', label: 'Addresses', icon: MapPin, Content: AddressesTab },
];
const TAB_CLASS =
  'focus-ring flex min-h-[44px] shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3.5 text-[15px] font-medium transition-colors';

export default function ProfilePage() {
  const { user, profile, loading, signOut } = useAuth();
  const [activeId, setActiveId] = useState(TABS[0].id);

  if (loading) return <PageSkeleton label={t('Opening your account…')} />;
  if (!user) return <Navigate to="/login" />;
  const { Content } = TABS.find(({ id }) => id === activeId);

  return (
    <div className="page-width min-h-[70vh] py-8 sm:py-12">
      <h1 className="break-words text-[2.5rem] font-semibold leading-[1.05] sm:text-5xl sm:leading-[1.05]">
        {profile?.full_name || t('My account')}
      </h1>
      <p className="mt-1.5 break-words text-base text-stone-600">{user.email}</p>

      <div className="mt-8 grid gap-6 md:grid-cols-[200px_minmax(0,1fr)] md:gap-10">
        <nav aria-label={t('Account')} className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 py-1 md:mx-0 md:flex-col md:overflow-visible md:p-0">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveId(id)}
              aria-current={id === activeId ? 'page' : undefined}
              className={cn(TAB_CLASS, id === activeId ? 'bg-sage-200/70 text-sage-900' : 'text-stone-700 hover:bg-sage-100')}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              {t(label)}
            </button>
          ))}
          <button type="button" onClick={signOut} className={cn(TAB_CLASS, 'text-red-700 hover:bg-red-50')}>
            <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
            {t('Sign out')}
          </button>
        </nav>

        <Content />
      </div>
    </div>
  );
}
