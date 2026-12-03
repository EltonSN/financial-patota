import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { VAPID_KEY, pushSupport, subscriptionToRow, urlBase64ToUint8Array } from '../lib/push';

/** Notificações push deste aparelho para o membro logado: ligar/desligar. */
export function usePush() {
  const support = pushSupport();
  const configured = Boolean(VAPID_KEY);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [checked, setChecked] = useState(support !== 'ok');

  useEffect(() => {
    if (support !== 'ok') return undefined;
    let active = true;
    (async () => {
      let on = false;
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub && Notification.permission === 'granted') {
          const { data } = await supabase.rpc('push_status', { p_endpoint: sub.endpoint });
          on = data === true;
        }
      } catch {
        /* mantém desligado */
      }
      if (active) {
        setEnabled(on);
        setChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [support]);

  const enable = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setError('denied');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_KEY) }));
      const { data, error: err } = await supabase.rpc('push_subscribe', subscriptionToRow(sub));
      if (err || !data?.ok) {
        await sub.unsubscribe();
        setError('server');
        return;
      }
      setEnabled(true);
    } catch {
      setError('failed');
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await supabase.rpc('push_unsubscribe', { p_endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setEnabled(false);
    } catch {
      setError('failed');
    } finally {
      setBusy(false);
    }
  }, []);

  const denied = support === 'ok' && typeof Notification !== 'undefined' && Notification.permission === 'denied';
  return { support, configured, checked, enabled, busy, error, denied, enable, disable };
}
