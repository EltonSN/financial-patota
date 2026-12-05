import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Check,
  Copy,
  Wallet,
} from 'lucide-react';
import { Avatar, EmptyState } from './ui';
import { formatBRL, formatDate } from '../lib/format';
import DebtStatement from './DebtStatement';
import { balancesFor, totalsFor } from '../lib/debts';

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const signed = (value) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatBRL(Math.abs(value))}`;

function MiniCard({ tone, icon: Icon, label, value, hint }) {
  const red = tone === 'owe';
  return (
    <div className={`${red ? 'glass-red' : 'glass'} animate-rise rounded-3xl p-3.5 sm:p-4`}>
      <div className="flex items-center gap-2 text-xs font-medium text-slate-200 sm:text-sm">
        <span
          className={`grid size-7 shrink-0 place-items-center rounded-full ${
            red ? 'bg-black/25 text-rose-100' : 'bg-emerald-400/10 text-emerald-300'
          }`}
        >
          <Icon className="size-3.5" aria-hidden="true" />
        </span>
        <span className="truncate">{label}</span>
      </div>
      <p className="tnum mt-2 truncate text-xl font-extrabold tracking-tight sm:text-2xl">{formatBRL(value)}</p>
      <p className="mt-0.5 truncate text-[11px] text-slate-300/70 sm:text-xs">{hint}</p>
    </div>
  );
}

function DebtRow({ debt, perspective, pix, onSettle, onCopied, id }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const panelId = `debt-${id}`;

  const copy = async () => {
    if (!pix) return;
    const ok = await copyText(pix);
    onCopied(ok);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const owes = perspective === 'owe';
  const receives = perspective === 'receive';
  const other = owes ? debt.to : debt.from;
  const title = perspective === 'neutral' ? `${debt.from} → ${debt.to}` : other;
  const status = owes ? 'A pagar' : receives ? 'A receber' : 'Em aberto';
  const count = `${debt.details.length} ${debt.details.length === 1 ? 'lançamento' : 'lançamentos'}`;

  const labels = owes
    ? { charge: 'Total que você deve', credit: 'Total que você vai receber', rest: 'Resta pagar' }
    : receives
      ? { charge: 'Total que você vai receber', credit: 'Total que você deve', rest: 'Resta receber' }
      : { charge: `Total que ${debt.from} deve`, credit: `Total que ${debt.to} deve`, rest: 'Resta' };

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-white/[0.04]"
      >
        <Avatar name={perspective === 'neutral' ? debt.from : other} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" translate="no">{title}</p>
          <p className="truncate text-xs text-slate-400">{count}</p>
        </div>
        <div className="text-right">
          <p className={`tnum font-bold ${receives ? 'text-emerald-300' : ''}`}>
            {owes ? '−' : receives ? '+' : ''}
            {formatBRL(debt.amount)}
          </p>
          <p className="text-xs text-slate-400">{status}</p>
        </div>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 text-slate-500 transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <div
        id={panelId}
        inert={!open}
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="space-y-3 px-3 pb-4 pt-1">
            <p className="text-xs text-slate-400" translate="no">
              {debt.from} deve a {debt.to}
            </p>

            <DebtStatement details={debt.details} from={debt.from} labels={labels} restValue={debt.amount} />

            <div className="grid min-w-0 gap-2 sm:grid-cols-2">
              {debt.maxDueDate && (
                <div className="flex items-center gap-3 rounded-2xl bg-white/[0.05] p-3">
                  <Calendar className="size-5 text-rose-300" aria-hidden="true" />
                  <div>
                    <p className="text-xs text-slate-400">Pagar até</p>
                    <p className="text-sm font-semibold">{formatDate(debt.maxDueDate)}</p>
                  </div>
                </div>
              )}
              <div className={`flex min-w-0 items-center justify-between gap-3 rounded-2xl bg-white/[0.05] p-3 ${debt.maxDueDate ? '' : 'sm:col-span-2'}`}>
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">Chave Pix de <span translate="no">{debt.to}</span></p>
                  <p className="truncate text-sm font-semibold" translate="no">{pix || 'Não cadastrada'}</p>
                </div>
                <button
                  type="button"
                  onClick={copy}
                  disabled={!pix}
                  className="btn btn-ghost shrink-0 !px-3"
                  aria-label={`Copiar chave Pix de ${debt.to}`}
                >
                  {copied ? <Check className="size-4 text-emerald-300" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                  {copied ? 'Copiada' : 'Copiar'}
                </button>
              </div>
            </div>

            <button type="button" onClick={() => onSettle(debt)} className="btn btn-primary w-full">
              <CheckCircle2 className="size-4" aria-hidden="true" /> Registrar pagamento
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}

function DebtList({ title, rows, pixOf, onSettle, onCopied }) {
  return (
    <section aria-label={title} className="glass animate-rise rounded-3xl p-2">
      <div className="flex items-center justify-between px-3 pb-1 pt-3">
        <h2 className="font-semibold">{title}</h2>
        <span className="text-xs text-slate-400">{rows.length} {rows.length === 1 ? 'dívida' : 'dívidas'}</span>
      </div>
      <ul className="divide-y divide-white/[0.06]">
        {rows.map(({ debt, perspective }) => (
          <DebtRow
            key={debt.id}
            id={debt.id.replace(/\W/g, '')}
            debt={debt}
            perspective={perspective}
            pix={pixOf(debt.to)}
            onSettle={onSettle}
            onCopied={onCopied}
          />
        ))}
      </ul>
    </section>
  );
}

export default function DebtsView({ user, debts, members, onSettle, notify, embedded = false }) {
  const isGeneral = user === 'Geral';
  const pixOf = (name) => members.find((m) => m.name === name)?.pix_key || '';
  const onCopied = (ok) =>
    notify(ok ? 'Chave Pix copiada!' : 'Não foi possível copiar. Selecione a chave e copie manualmente.', ok ? 'ok' : 'error');
  const Heading = embedded ? 'h2' : 'h1';

  if (isGeneral) {
    const names = [...new Set([...members.map((m) => m.name), ...debts.flatMap((d) => [d.from, d.to])])];
    const balances = balancesFor(debts, names).filter((b) => b.owe > 0 || b.receive > 0);
    const total = debts.reduce((sum, d) => sum + d.cents, 0) / 100;

    return (
      <div className="space-y-5">
        <header>
          <Heading className="text-2xl font-extrabold tracking-tight sm:text-3xl">Visão geral</Heading>
          <p className="mt-1 text-sm text-slate-400">Todas as dívidas ativas da patota.</p>
        </header>

        {debts.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="Tudo zerado!">
            Ninguém deve nada a ninguém por aqui.
          </EmptyState>
        ) : (
          <>
            <div className="grid items-start gap-3 sm:grid-cols-2">
              <MiniCard tone="owe" icon={Wallet} label="Total em aberto" value={total} hint={`${debts.length} ${debts.length === 1 ? 'dívida ativa' : 'dívidas ativas'}`} />
              <section className="glass animate-rise rounded-3xl p-4" aria-label="Saldo por pessoa">
                <h3 className="mb-3 text-sm font-medium text-slate-300">Saldo por pessoa</h3>
                <ul className="space-y-2">
                  {balances.map((b) => (
                    <li key={b.name} className="flex items-center gap-3 text-sm">
                      <Avatar name={b.name} size="sm" />
                      <span className="min-w-0 flex-1 truncate font-medium" translate="no">{b.name}</span>
                      <span className={`tnum font-semibold ${b.net >= 0 ? 'text-emerald-300' : 'text-slate-100'}`}>
                        {signed(b.net)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
            <DebtList
              title="Dívidas em aberto"
              rows={debts.map((debt) => ({ debt, perspective: 'neutral' }))}
              pixOf={pixOf}
              onSettle={onSettle}
              onCopied={onCopied}
            />
          </>
        )}
      </div>
    );
  }

  const totals = totalsFor(debts, user);
  const mine = debts.filter((d) => d.from === user);
  const toReceive = debts.filter((d) => d.to === user);
  const rows = [
    ...mine.map((debt) => ({ debt, perspective: 'owe' })),
    ...toReceive.map((debt) => ({ debt, perspective: 'receive' })),
  ];

  return (
    <div className="space-y-5">
      <header className="pt-2 text-center">
        <p className="text-sm text-slate-400">
          Olá, <span className="font-semibold text-slate-200" translate="no">{user}</span> · seu saldo
        </p>
        <Heading className={`tnum mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl ${totals.net > 0 ? 'text-emerald-300' : ''}`}>
          {signed(totals.net)}
        </Heading>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <MiniCard
          tone="owe"
          icon={ArrowUpRight}
          label="Você deve"
          value={totals.owe}
          hint={mine.length ? `para ${mine.length} ${mine.length === 1 ? 'pessoa' : 'pessoas'}` : 'Nada a pagar'}
        />
        <MiniCard
          tone="receive"
          icon={ArrowDownLeft}
          label="Você vai receber"
          value={totals.receive}
          hint={toReceive.length ? `de ${toReceive.length} ${toReceive.length === 1 ? 'pessoa' : 'pessoas'}` : 'Nada a receber'}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={CheckCircle2} title="Sua barra está limpa!">
          Você não tem dívidas nem valores a receber no momento.
        </EmptyState>
      ) : (
        <DebtList title="Dívidas" rows={rows} pixOf={pixOf} onSettle={onSettle} onCopied={onCopied} />
      )}
    </div>
  );
}
