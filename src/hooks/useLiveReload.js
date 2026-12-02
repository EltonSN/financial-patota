import { useEffect, useRef } from 'react';
import { supabase } from '../supabaseClient';

/**
 * Recarrega os dados quando outro dispositivo altera a tabela (Supabase Realtime)
 * e quando a aba volta ao foco ou a conexão retorna (rede de segurança se o realtime cair).
 */
export function useLiveReload(table, reload, enabled = true) {
  const reloadRef = useRef(reload);
  useEffect(() => {
    reloadRef.current = reload;
  }, [reload]);

  useEffect(() => {
    if (!enabled) return undefined;
    let timer;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => reloadRef.current(), 250);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };

    const channel = supabase
      .channel(`live-${table}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, refresh)
      .subscribe();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', refresh);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', refresh);
      supabase.removeChannel(channel);
    };
  }, [table, enabled]);
}
