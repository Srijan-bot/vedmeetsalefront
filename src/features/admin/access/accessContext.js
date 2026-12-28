import { createContext, useContext } from 'react';

export const AccessContext = createContext(null);

/**
 * Who is using the admin, and which extra screens are switched on:
 * { userId, role, isAdmin, isOn(key), setFeature(key, on) }
 */
export const useAccess = () => useContext(AccessContext);
