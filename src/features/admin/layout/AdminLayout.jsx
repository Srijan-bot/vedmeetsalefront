
import { ExternalLink, LogOut, Menu } from 'lucide-react';
import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import logo from '@/assets/logo-full.svg';
import ThemeToggle from '@/components/ThemeToggle';
import { useAccess } from '@/features/admin/access/accessContext';
import { Loading } from '@/features/admin/components/ScreenState';
import FeedbackProvider from '@/features/admin/feedback/FeedbackProvider';
import { useAuth } from '@/features/auth/authContext';
import { cn } from '@/lib/cn';
import { getNavGroups, getTabs } from './adminNav';
import AgentOnboardingModal from './AgentOnboardingModal';
import MoreMenu from './MoreMenu';
import NotificationBell from './NotificationBell';

const SIDE_LINK = 'focus-ring flex min-h-11 items-center gap-3 rounded-lg px-3 text-base transition-colors';

export default function AdminLayout() {
  const access = useAccess();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const groups = getNavGroups(access);

  async function handleSignOut() {
    await signOut();
    navigate('/admin/login');
  }

  return (
    <FeedbackProvider>
      <AgentOnboardingModal />
      <div className="min-h-screen md:flex">
        <Sidebar groups={groups} onSignOut={handleSignOut} />

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-sage-200 bg-cream pl-4 pr-2 md:h-16 md:justify-end md:px-8 print:hidden">
            <Link to="/admin/dashboard" className="focus-ring rounded md:hidden">
              <img src={logo} alt="Vedmeet admin" className="logo h-[30px] w-auto" />
            </Link>
            <div className="flex items-center gap-1 md:gap-3">
              <a
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring hidden h-11 items-center gap-2 rounded-lg px-2 text-[15px] font-medium text-sage-900 hover:text-sage-600 md:inline-flex"
              >
                View the shop <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
              <ThemeToggle />
              <NotificationBell />
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 md:pb-16 md:pt-9 lg:px-8 print:max-w-none print:p-0">
            <Suspense key={pathname} fallback={<Loading shape="page" />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>

      <TabBar tabs={getTabs(access)} isMenuOpen={isMenuOpen} onMore={() => setIsMenuOpen(true)} />
      {isMenuOpen && <MoreMenu groups={groups} onSignOut={handleSignOut} onClose={() => setIsMenuOpen(false)} />}
    </FeedbackProvider>
  );
}

/** Tablets and computers: the whole menu, always visible. */
function Sidebar({ groups, onSignOut }) {
  const { user, profile } = useAuth();

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sage-200 bg-white md:flex print:hidden">
      <Link to="/admin/dashboard" className="focus-ring mx-3 mt-4 flex h-12 items-center rounded-lg px-3">
        <img src={logo} alt="Vedmeet admin" className="logo h-9 w-auto" />
      </Link>

      <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 py-4">
        {groups.map(({ title, items }) => (
          <div key={title ?? 'main'} className="mb-5">
            {title && <p className="mb-1 px-3 text-[15px] text-stone-500">{title}</p>}
            {items.map(({ path, label, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  cn(SIDE_LINK, isActive ? 'bg-sage-100 font-semibold text-sage-900' : 'text-stone-700 hover:bg-sage-50 hover:text-sage-900')
                }
              >
                <Icon className="h-5 w-5 shrink-0 text-sage-600" aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="border-t border-sage-200 p-3">
        <p className="truncate px-3 pb-1 pt-1 text-[15px] text-stone-600">{profile?.full_name || profile?.agent_name || user?.email}</p>
        <button type="button" onClick={onSignOut} className={cn(SIDE_LINK, 'w-full text-stone-700 hover:bg-sage-50 hover:text-sage-900')}>
          <LogOut className="h-5 w-5 shrink-0 text-sage-600" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </aside>
  );
}

const TAB = 'flex flex-1 flex-col items-center justify-center gap-0.5 text-[13px] font-medium touch-manipulation';

/** Phones: the daily screens within reach of the thumb. */
function TabBar({ tabs, isMenuOpen, onMore }) {
  return (
    <nav
      aria-label="Main screens"
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 border-t border-sage-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
      style={{ boxSizing: 'content-box' }}
    >
      {tabs.map(({ path, label, icon: Icon, isMain }) => (
        // "Orders" stays unmarked while "New sale", which lies under it, is open.
        <NavLink key={path} to={path} end={path === '/admin/orders'} className={({ isActive }) => cn(TAB, isActive ? 'text-sage-900' : 'text-stone-600')}>
          {({ isActive }) => (
            <>
              <span
                className={cn(
                  'flex h-8 w-14 items-center justify-center rounded-full',
                  isMain ? 'bg-sage-800 text-white' : isActive && 'bg-sage-200',
                )}
              >
                <Icon className="h-[22px] w-[22px]" aria-hidden="true" />
              </span>
              {label}
            </>
          )}
        </NavLink>
      ))}
      <button type="button" onClick={onMore} aria-expanded={isMenuOpen} className={cn(TAB, 'text-stone-600')}>
        <span className="flex h-8 w-14 items-center justify-center rounded-full">
          <Menu className="h-[22px] w-[22px]" aria-hidden="true" />
        </span>
        More
      </button>
    </nav>
  );
}
