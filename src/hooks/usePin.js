import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

/**
 * Sessão do espaço da Patota. O PIN é validado no banco (RPC `pin_login` / `pin_setup`),
 * que liga a sessão anônima do Supabase Auth a um membro. Aqui só guardamos o id do membro.
 */
export function usePin(auth) {
  const [state, setState] = useState({ memberId: null, ready: false });
  const adminId = auth.session?.user.id ?? null;

  // Restaura a sessão ao carregar a página e quando o admin entra/sai (mesmo cliente Supabase).
  useEffect(() => {
    if (!auth.ready) return undefined;
    let active = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      let memberId = null;
      if (data.session?.user.is_anonymous) {
        const res = await supabase.rpc('pin_whoami');
        memberId = res.data?.member_id ?? null;
      }
      if (active) setState({ memberId, ready: true });
    })();
    return () => {
      active = false;
    };
  }, [auth.ready, adminId]);

  // Garante uma sessão anônima (sem derrubar uma sessão de admin).
  const ensureSession = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session && !data.session.user.is_anonymous) return 'admin_session';
    if (!data.session) {
      const { error } = await supabase.auth.signInAnonymously();
      if (error) return 'session';
    }
    return null;
  }, []);

  const call = useCallback(
    async (fn, args, expected) => {
      const blocked = await ensureSession();
      if (blocked) return { ok: false, error: blocked };
      const { data, error } = await supabase.rpc(fn, args);
      if (error || !data) return { ok: false, error: 'network' };
      if (data.ok && expected && data.name !== expected) {
        // PIN válido, mas de outra pessoa: não entra como ela (o chamador pediu um perfil específico).
        await supabase.rpc('pin_logout');
        return { ok: false, error: 'wrong_profile' };
      }
      if (data.ok) setState({ memberId: data.member_id, ready: true });
      return data;
    },
    [ensureSession],
  );

  const login = useCallback((pin, expected) => call('pin_login', { p_pin: pin }, expected), [call]);
  const setup = useCallback((memberId, pin) => call('pin_setup', { p_member_id: memberId, p_pin: pin }), [call]);

  const logout = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user.is_anonymous) await supabase.rpc('pin_logout');
    setState({ memberId: null, ready: true });
  }, []);

  const candidates = useCallback(async () => {
    const { data, error } = await supabase.rpc('pin_setup_candidates');
    return error ? null : data;
  }, []);

  return { ...state, login, setup, logout, candidates };
}
