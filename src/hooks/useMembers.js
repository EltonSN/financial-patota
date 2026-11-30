import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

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
    error: m.error ? m.error.message : null,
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

  const reload = useCallback(async () => setState(await fetchMembers()), []);

  useEffect(() => {
    let active = true;
    fetchMembers().then((next) => active && setState(next));
    return () => {
      active = false;
    };
  }, []);

  return { ...state, reload };
}
