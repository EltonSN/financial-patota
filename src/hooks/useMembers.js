import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../supabaseClient';
import { useLiveReload } from './useLiveReload';

const DEFAULT_SETTINGS = { group_name: 'Financeiro Patota' };

async function fetchMembers() {
  const [m, s] = await Promise.all([
    supabase.from('members').select('*').order('position').order('name'),
    supabase.from('app_settings').select('*').eq('id', 1).maybeSingle(),
  ]);
  return {
    members: m.data ?? [],
    settings: s.data ?? DEFAULT_SETTINGS,
    loading: false,
    error: (m.error ?? s.error)?.message ?? null,
  };
}

/** Membros (nome, chave Pix, ativo) e configurações do app, vindos do Supabase. */
export function useMembers() {
  const [state, setState] = useState({
    members: [],
    settings: DEFAULT_SETTINGS,
    loading: true,
    error: null,
  });

  const loaded = useRef(false);

  const reload = useCallback(async () => {
    const next = await fetchMembers();
    // Falha em recarga depois de já ter dados não derruba a tela: mantém o que há.
    if (next.error && loaded.current) return;
    if (!next.error) loaded.current = true;
    setState(next);
  }, []);

  useEffect(() => {
    let active = true;
    fetchMembers().then((next) => {
      if (!active) return;
      if (!next.error) loaded.current = true;
      setState(next);
    });
    return () => {
      active = false;
    };
  }, []);

  useLiveReload('members', reload);
  useLiveReload('app_settings', reload);

  return { ...state, reload };
}
