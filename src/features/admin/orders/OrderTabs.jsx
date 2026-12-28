import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/cn';

const TABS = [
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/orders/returns', label: 'Returns' },
];

/** The two parts of the orders screen. */
export default function OrderTabs() {
  return (
    <nav aria-label="Orders and returns" className="-mt-2 mb-5 flex gap-6 border-b border-sage-200 print:hidden">
      {TABS.map(({ to, label }) => (
        <NavLink
          key={to}
          to={to}
          end
          className={({ isActive }) =>
            cn(
              'focus-ring -mb-px flex min-h-11 items-center rounded-t border-b-2 px-1 text-[17px] font-medium',
              isActive ? 'border-sage-800 text-sage-900' : 'border-transparent text-stone-600 hover:text-sage-900',
            )
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
