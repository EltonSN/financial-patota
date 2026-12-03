import { describe, expect, it } from 'vitest';
import { subscriptionToRow, urlBase64ToUint8Array } from './push';

describe('push', () => {
  it('converte base64url em bytes', () => {
    expect([...urlBase64ToUint8Array('AQID')]).toEqual([1, 2, 3]);
    expect([...urlBase64ToUint8Array('-_8')]).toEqual([251, 255]);
  });

  it('serializa a assinatura em base64url sem padding', () => {
    const keys = { p256dh: new Uint8Array([251, 255]).buffer, auth: new Uint8Array([1, 2, 3]).buffer };
    const row = subscriptionToRow({ endpoint: 'https://push.example/x', getKey: (k) => keys[k] });
    expect(row).toEqual({ p_endpoint: 'https://push.example/x', p_p256dh: '-_8', p_auth: 'AQID' });
  });
});
