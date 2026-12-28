import { Link, Outlet } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import Notice from '@/features/storefront/Notice';
import { useAccess } from './accessContext';

/** Opens the nested screens only to these roles and, for an extra screen, only while it is switched on. */
export default function ScreenGate({ roles, feature }) {
  const { role, isAdmin, isOn } = useAccess();

  if (!roles.includes(role)) {
    return (
      <Notice as="h1" title="You don't have access to this screen" text="Ask an admin if you need it for your work.">
        <Link to="/admin/dashboard" className={buttonClass()}>Go to Home</Link>
      </Notice>
    );
  }
  if (feature && !isOn(feature)) {
    return (
      <Notice
        as="h1"
        title="This screen is switched off"
        text={
          isAdmin
            ? 'Nothing was deleted. You can switch it on in Settings, under Extra screens.'
            : 'Ask an admin to switch it on if you need it.'
        }
      >
        {isAdmin && <Link to="/admin/settings#extra-screens" className={buttonClass()}>Open settings</Link>}
        <Link to="/admin/dashboard" className={buttonClass({ variant: isAdmin ? 'outline' : 'primary' })}>Go to Home</Link>
      </Notice>
    );
  }
  return <Outlet />;
}
