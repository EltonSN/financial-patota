import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

/** Sessão de admin do Supabase Auth (e-mail/senha). Sessões anônimas do PIN ficam de fora. */
export function useAuth() {
  const [raw, setRaw] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setRaw(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setRaw(next));
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(
    (email, password) => supabase.auth.signInWithPassword({ email, password }),
    [],
  );
  const signOut = useCallback(() => supabase.auth.signOut(), []);

  // Sessões anônimas (PIN da Patota) não são admin: só conta login por e-mail/senha.
  const session = raw && !raw.user.is_anonymous ? raw : null;

  return { session, ready, signIn, signOut };
}
