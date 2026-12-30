import { supabase } from '@/lib/supabase';

export async function getSessionUser() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}

/** Verified with the auth server, unlike getSessionUser. Null when signed out. */
export async function getCurrentUser() {
  const { data } = await supabase.auth.getUser();
  return data.user;
}

/** For writes that record who made them. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error('Not authenticated');
  return user;
}

export const signUp = (email, password) => supabase.auth.signUp({ email, password });

export const signIn = (email, password) => supabase.auth.signInWithPassword({ email, password });

export const signOut = () => supabase.auth.signOut();

/**
 * The language somebody chose for the website, kept with their login: { language, chosenAt }, or null.
 * chosenAt is a time in milliseconds, so that the latest choice wins when they use several devices.
 */
export function getAccountLanguage(user) {
  const { language, language_chosen_at: chosenAt } = user?.user_metadata ?? {};
  return ['hi', 'en'].includes(language) ? { language, chosenAt: Number(chosenAt) || 0 } : null;
}

export async function saveAccountLanguage(language, chosenAt) {
  const { error } = await supabase.auth.updateUser({ data: { language, language_chosen_at: chosenAt } });
  if (error) throw error;
}

/** Calls back with the user (or null) now and on every sign-in or sign-out. Returns an unsubscribe function. */
export function onUserChange(callback) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    // Never return the callback's promise: Supabase would wait for it before
    // letting any query run, and a callback that queries would wait forever.
    callback(session?.user ?? null);
  });
  return () => data.subscription.unsubscribe();
}
