// Edge Function `notify`: envia Web Push aos MEMBROS (aparelhos em `push_subscriptions`).
// O app só diz "o que aconteceu" (tipo + id); título, texto e destinatários saem do banco,
// e só eventos recentes (<= 10 min) são aceitos, para ninguém forjar mensagens.
//
// Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (ex.: mailto:alguem@exemplo.com).
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já vêm no ambiente das Edge Functions.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const FRESH_MS = 10 * 60 * 1000;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const brl = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

const fresh = (iso: string | null | undefined) => Boolean(iso) && Date.now() - new Date(iso as string).getTime() < FRESH_MS;

// `involved`/`shares`/`cents` só existem em cobranças: cada devedor recebe a própria parte.
type Msg = {
  to: string[];
  title: string;
  body: string;
  url: string;
  tag: string;
  involved?: string[];
  shares?: number[] | null;
  cents?: number;
};

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
);

/** Nova cobrança (despesa) ou pagamento de dívida registrado em `expenses`. */
async function fromExpense(id: string): Promise<Msg | null> {
  const { data: e } = await db.from('expenses').select('*').eq('id', id).maybeSingle();
  if (!e || !fresh(e.date_added)) return null;
  const cents = Math.round(Number(e.amount) * 100);
  const involved: string[] = e.involved ?? [];

  if (e.is_settlement) {
    const creditor = involved[0];
    if (!creditor || creditor === e.created_by) return null;
    return {
      to: [creditor],
      title: 'Pagamento registrado',
      body: `${e.payer} registrou o pagamento de ${brl(cents)} para você.`,
      url: '/#/dividas',
      tag: `expense-${e.id}`,
    };
  }

  const shares: number[] | null = e.shares_cents;
  const debtors = involved.filter((n) => n !== e.payer && n !== e.created_by);
  if (!debtors.length) return null;
  // Uma mensagem por devedor (cada um vê a própria parte).
  return {
    to: debtors,
    title: 'Nova cobrança',
    body: `${e.created_by ?? e.payer} lançou “${e.title}” (${brl(cents)}).`,
    url: '/#/dividas',
    tag: `expense-${e.id}`,
    involved,
    shares,
    cents,
  };
}

/** Parcela do PatoTrip marcada como paga (avisa o responsável) ou confirmada (avisa quem pagou). */
async function fromInstallment(costId: string, member: string, number: number): Promise<Msg | null> {
  const { data: p } = await db
    .from('trip_installment_payments')
    .select('status, claimed_at, confirmed_at')
    .match({ cost_id: costId, member, number })
    .maybeSingle();
  if (!p) return null;
  const { data: c } = await db.from('trip_costs').select('title, payer, installments, trip_id').eq('id', costId).maybeSingle();
  if (!c || c.payer === member) return null;
  const label = `${number}/${c.installments} de “${c.title}”`;

  if (p.status === 'paid' && fresh(p.confirmed_at)) {
    return {
      to: [member],
      title: 'Pagamento confirmado',
      body: `${c.payer} confirmou o recebimento da parcela ${label}.`,
      url: '/#/parcelas',
      tag: `inst-${costId}-${member}-${number}`,
    };
  }
  if (p.status === 'claimed' && fresh(p.claimed_at)) {
    return {
      to: [c.payer],
      title: 'Confirme um pagamento',
      body: `${member} marcou a parcela ${label} como paga.`,
      url: `/#/viagens/${c.trip_id}`,
      tag: `inst-${costId}-${member}-${number}`,
    };
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return json({ error: 'json' }, 400);
  }

  let msg: Msg | null = null;
  if (input.type === 'expense' && typeof input.id === 'string') {
    msg = await fromExpense(input.id);
  } else if (
    input.type === 'installment' &&
    typeof input.cost_id === 'string' &&
    typeof input.member === 'string' &&
    Number.isInteger(input.number)
  ) {
    msg = await fromInstallment(input.cost_id, input.member, input.number as number);
  } else {
    return json({ error: 'type' }, 400);
  }
  if (!msg || !msg.to.length) return json({ sent: 0 });

  const { data: members } = await db.from('members').select('id, name').eq('active', true).in('name', msg.to);
  if (!members?.length) return json({ sent: 0 });
  const { data: subs } = await db
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth, member_id')
    .in('member_id', members.map((m) => m.id));

  const nameOf = new Map(members.map((m) => [m.id, m.name]));
  let sent = 0;
  const dead: string[] = [];
  await Promise.all(
    (subs ?? []).map(async (s) => {
      let body = msg!.body;
      if (msg!.involved && msg!.cents) {
        const idx = msg!.involved.indexOf(nameOf.get(s.member_id) as string);
        const mine = msg!.shares?.[idx] ?? Math.round(msg!.cents / msg!.involved.length);
        body = `${body} Sua parte: ${brl(mine)}.`;
      }
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: msg!.title, body, url: msg!.url, tag: msg!.tag }),
          { TTL: 60 * 60 * 24 },
        );
        sent += 1;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.endpoint);
      }
    }),
  );
  if (dead.length) await db.from('push_subscriptions').delete().in('endpoint', dead);
  return json({ sent });
});
