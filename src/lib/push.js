import { supabase } from '../supabaseClient';

/** Chave pública VAPID (base64url) → bytes, no formato que o PushManager exige. */
export function urlBase64ToUint8Array(b64) {
  const padded = `${b64}${'='.repeat((4 - (b64.length % 4)) % 4)}`.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const toB64Url = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** PushSubscription → colunas de `push_subscriptions`. */
export function subscriptionToRow(sub) {
  return {
    p_endpoint: sub.endpoint,
    p_p256dh: toB64Url(sub.getKey('p256dh')),
    p_auth: toB64Url(sub.getKey('auth')),
  };
}

export const VAPID_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY;

/**
 * 'ok' | 'ios_install' (iPhone fora do app instalado) | 'dev' (sem service worker) | 'unsupported'.
 * No iOS o push só existe para o app adicionado à Tela de Início.
 */
export function pushSupport() {
  if (typeof window === 'undefined') return 'unsupported';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  if (ios && !standalone) return 'ios_install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (!import.meta.env.PROD) return 'dev';
  return 'ok';
}

/** Avisa o servidor que algo aconteceu; ele decide quem recebe. Nunca atrapalha o fluxo do app. */
export function sendNotify(event) {
  supabase.functions.invoke('notify', { body: event }).catch(() => {});
}

/** Tira este aparelho das notificações (ao sair da conta, para não vazar para o próximo usuário). */
export async function unsubscribeThisDevice() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await supabase.rpc('push_unsubscribe', { p_endpoint: sub.endpoint });
    await sub.unsubscribe();
  } catch {
    /* sem suporte ou sem rede: segue o logout */
  }
}
