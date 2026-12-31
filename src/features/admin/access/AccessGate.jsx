import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Outlet } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import PageLoader from '@/components/PageLoader';
import { FEATURES_KEY, isScreenOn } from '@/config/features';
import { ROLES, STAFF_ROLES } from '@/config/roles';
import { useAuth } from '@/features/auth/authContext';
import Notice from '@/features/storefront/Notice';
import { getSessionUser, onUserChange, signOut } from '@/services/auth';
import { getRole } from '@/services/profiles';
import { getSetting, saveSetting } from '@/services/settings';
import { AccessContext } from './accessContext';

/** Switched-off is the safe answer when the setting is missing or unreadable. */
async function loadFeatures() {
  try {
    return (await getSetting(FEATURES_KEY)) ?? {};
  } catch (error) {
    console.error('Error reading the extra screens setting:', error);
    return {};
  }
}

/**
 * Lets signed-in staff into the admin.
 * This hides screens; the database policies are what protect the data.
 */
export default function AccessGate() {
  // The screens inside rely on the person's profile being there.
  const { loading: isProfileLoading } = useAuth();
  const [access, setAccess] = useState({ checking: true, userId: null, role: null });
  const [features, setFeatures] = useState({});

  useEffect(() => {
    let active = true;

    async function check() {
      const user = await getSessionUser();
      const [role, saved] = user ? await Promise.all([getRole(user.id), loadFeatures()]) : [null, {}];
      if (!active) return;
      setFeatures(saved);
      setAccess({ checking: false, userId: user?.id ?? null, role });
    }
    check();

    const unsubscribe = onUserChange((user) => {
      if (!user) setAccess((current) => ({ ...current, userId: null, role: null }));
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  /** Shown at once, and put back if it cannot be saved. */
  const setFeature = useCallback(
    async (key, on) => {
      const next = { ...features, [key]: on };
      setFeatures(next);
      try {
        await saveSetting(FEATURES_KEY, next);
      } catch (error) {
        setFeatures(features);
        throw error;
      }
    },
    [features],
  );

  const value = useMemo(
    () => ({
      userId: access.userId,
      role: access.role,
      isAdmin: access.role === ROLES.ADMIN,
      isOn: (key) => isScreenOn(features, key),
      setFeature,
    }),
    [access, features, setFeature],
  );

  if (access.checking || isProfileLoading) return <PageLoader text="Opening the admin…" />;
  if (!access.userId) return <Navigate to="/admin/login" replace />;
  if (!STAFF_ROLES.includes(access.role)) return <NotStaff />;
  return (
    <AccessContext.Provider value={value}>
      <Outlet />
    </AccessContext.Provider>
  );
}

function NotStaff() {
  return (
    <Notice
      as="h1"
      title="This area is for Vedmeet staff"
      text="You are signed in with an account that has no staff access. If you work here, ask an admin to give your account a role."
    >
      <Link to="/" className={buttonClass()}>Go to the shop</Link>
      <button type="button" onClick={signOut} className={buttonClass({ variant: 'outline' })}>
        Sign in with another account
      </button>
    </Notice>
  );
}
