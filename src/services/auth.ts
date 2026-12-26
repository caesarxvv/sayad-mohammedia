// Account helpers built on Supabase Auth (email sign-in link).
import { supabase } from './supabase';

/** Send a sign-in link to the email. The link returns to the app and signs the user in. */
export async function sendSignInLink(email: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'not-configured' };
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return { error: 'invalid-email' };
  try {
    const redirectPath = window.location.pathname.replace(/\/+$/, '') === '/admin' ? '/admin' : '/';
    const { error } = await supabase.auth.signInWithOtp({
      email: clean,
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}${redirectPath}` },
    });
    return { error: error ? error.message : null };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'request-failed' };
  }
}

export async function signOut(): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {
    /* ignore */
  }
}

/** Ask the database if the signed-in user is listed in public.admins. */
export async function checkIsAdmin(): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('is_admin');
  return !error && data === true;
}
