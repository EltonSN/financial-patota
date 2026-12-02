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
import { formatBRL, formatDate, formatDay } from '../lib/format';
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

const monthOf = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const monthTitle = (key) => {
  if (!key) return 'Sem data';
  const [y, m] = key.split('-').map(Number);
  const text = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
  return text.charAt(0).toUpperCase() + text.slice(1);
};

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

  const isCharge = (d) => d.whoOwes === debt.from && !d.isSettlement;
  // Extrato completo do par, do mais recente ao mais antigo, agrupado por mês.
  const months = [];
  [...debt.details]
    .sort((x, y) => String(y.dateAdded).localeCompare(String(x.dateAdded)))
    .forEach((det) => {
      const key = monthOf(det.dateAdded);
      let group = months[months.length - 1];
      if (!group || group.key !== key) {
        group = { key, items: [] };
        months.push(group);
      }
      group.items.push(det);
    });

  // Resumo considera todos os lançamentos, para sempre bater com o valor da dívida.
  const sumCents = (list) => list.reduce((s, d) => s + d.splitCents, 0);
  const chargeTotal = sumCents(debt.details.filter(isCharge)) / 100;
  const creditTotal = sumCents(debt.details.filter((d) => !isCharge(d))) / 100;
  const labels = owes
    ? { charge: 'Total que você deve', credit: 'Total que você vai receber', rest: 'Resta pagar' }
    : receives
      ? { charge: 'Total que você vai receber', credit: 'Total que você deve', rest: 'Resta receber' }
      : { charge: `Total que ${debt.from} deve`, credit: `Total que ${debt.to} deve`, rest: 'Resta' };

  const renderItem = (det, i) => {
    const adds = isCharge(det);
    return (
      <li
        key={`${det.id}-${i}`}
        className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.05] px-3 py-2 text-sm"
      >
        <div className="min-w-0">
          <p className={`truncate ${det.isSettlement ? 'font-semibold text-emerald-300' : 'text-slate-100'}`}>
            {det.title}
          </p>
          <p className="tnum text-xs text-slate-500">
            {formatDay(det.dateAdded)} ·{' '}
            {det.isSettlement
              ? 'Pagamento abatido'
              : `${formatBRL(det.amount)} · ${det.sharesCents ? 'divisão personalizada' : `dividido entre ${det.involved.length} ${det.involved.length === 1 ? 'pessoa' : 'pessoas'}`}`}
            {det.dueDate && !det.isSettlement && ` · vence ${formatDate(det.dueDate)}`}
          </p>
        </div>
        <span className={`tnum shrink-0 font-semibold ${adds ? 'text-red-400' : 'text-emerald-300'}`}>
          {adds ? '+' : '−'} {formatBRL(det.splitValue)}
        </span>
      </li>
    );
  };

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

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Composição do valor
              </h3>
              <div className="space-y-4">
                {months.map((g) => (
                  <section key={g.key || 'sem-data'} aria-label={monthTitle(g.key)}>
                    <h4 className="mb-1.5 px-1 text-xs font-medium text-slate-500">{monthTitle(g.key)}</h4>
                    <ul className="space-y-1.5">{g.items.map(renderItem)}</ul>
                  </section>
                ))}
              </div>

              <dl className="tnum mt-3 space-y-1.5 rounded-2xl border border-white/10 bg-black/20 p-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-300">{labels.charge}</dt>
                  <dd className="font-semibold text-red-400">{formatBRL(chargeTotal)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-300">{labels.credit}</dt>
                  <dd className="font-semibold text-emerald-300">− {formatBRL(creditTotal)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-white/10 pt-2 text-base">
                  <dt className="font-semibold">{labels.rest}</dt>
                  <dd className="font-extrabold">{formatBRL(debt.amount)}</dd>
                </div>
              </dl>
            </div>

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
