import { useCallback, useEffect, useMemo, useState } from 'react';

import * as auth from '@/services/auth';
import * as profiles from '@/services/profiles';
import { AuthContext } from './authContext';

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(
    () =>
      // Supabase calls this straight away with the stored session, then on every change.
      auth.onUserChange(async (nextUser) => {
        setUser(nextUser);
        try {
          setProfile(nextUser ? await profiles.getProfile(nextUser.id) : null);
        } finally {
          setLoading(false);
        }
      }),
    [],
  );

  const refreshProfile = useCallback(async () => {
    if (user) setProfile(await profiles.getProfile(user.id));
  }, [user]);

  const saveProfile = useCallback(
    async (changes) => {
      if (!user) throw new Error('No user logged in');
      await profiles.saveProfile(user.id, changes);
      await refreshProfile();
    },
    [user, refreshProfile],
  );

  const signOut = useCallback(() => {
    setProfile(null);
    return auth.signOut();
  }, []);

  const value = useMemo(
    () => ({ user, profile, loading, signIn: auth.signIn, signUp: auth.signUp, signOut, saveProfile, refreshProfile }),
    [user, profile, loading, signOut, saveProfile, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
