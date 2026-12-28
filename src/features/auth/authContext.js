import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

/**
 * { user, profile, loading, signIn, signUp, signOut, saveProfile, refreshProfile }
 * `loading` is true until we know whether somebody is signed in. The public pages do not wait for it;
 * ProfilePage and the admin's AccessGate do.
 */
export const useAuth = () => useContext(AuthContext);
