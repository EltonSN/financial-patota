import { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2 } from 'lucide-react';
import { EmptyState, Spinner } from '../ui';
import { myInstallments, todayISO } from '../../lib/trips';
import { formatCents, formatDate } from '../../lib/format';
import InstallmentList from './InstallmentList';
import { Money } from './shared';

const FILTERS = [
  { id: 'open', label: 'Em aberto' },
  { id: 'paid', label: 'Pagas' },
];

/** "Minhas parcelas": tudo o que o usuário deve nas viagens, por mês. */
export default function MyInstallmentsView({ tripsState, user, pixOf, notify, onSet }) {
  const [filter, setFilter] = useState('open');
  const { trips, loading, error } = tripsState;
  const today = todayISO();

  const all = useMemo(() => myInstallments(trips, user, today), [trips, user, today]);

  if (loading) return <div className="grid place-items-center py-24"><Spinner /></div>;
  if (error) return <p className="glass rounded-3xl p-6 text-center text-sm text-slate-300">Não foi possível carregar as viagens. Rode a migração 005 no Supabase. <span className="block pt-2 text-xs text-slate-500">{error}</span></p>;

  const open = all.filter((r) => r.status !== 'paid');
  const monthKey = today.slice(0, 7);
  const thisMonth = open.filter((r) => r.dueDate && r.dueDate.slice(0, 7) === monthKey).reduce((s, r) => s + r.cents, 0);
  const overdue = open.filter((r) => r.overdue).reduce((s, r) => s + r.cents, 0);
  const next = open.find((r) => !r.overdue && r.dueDate);
  const rows = filter === 'open' ? open : all.filter((r) => r.status === 'paid');

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Minhas parcelas</h1>
        <p className="mt-1 text-sm text-slate-400">O que você deve nas viagens, mês a mês.</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="glass-red animate-rise rounded-3xl p-4 sm:col-span-1">
          <p className="text-xs font-medium text-slate-200">A pagar neste mês</p>
          <Money cents={thisMonth + overdue} className="mt-2 block text-2xl font-extrabold tracking-tight" />
          <p className="mt-0.5 text-xs text-slate-300/70">
            {overdue > 0 ? `inclui ${formatCents(overdue)} em atraso` : 'nada em atraso'}
          </p>
        </div>
        <div className="glass animate-rise rounded-3xl p-4">
          <p className="text-xs font-medium text-slate-300">Total em aberto</p>
          <Money cents={open.reduce((s, r) => s + r.cents, 0)} className="mt-2 block text-2xl font-extrabold tracking-tight" />
          <p className="mt-0.5 text-xs text-slate-400">{open.length} {open.length === 1 ? 'parcela' : 'parcelas'}</p>
        </div>
        <div className="glass animate-rise rounded-3xl p-4">
          <p className="text-xs font-medium text-slate-300">Próximo vencimento</p>
          <p className="tnum mt-2 text-2xl font-extrabold tracking-tight">{next ? formatDate(next.dueDate) : '—'}</p>
          <p className="mt-0.5 truncate text-xs text-slate-400">{next ? `${next.cost.title} · ${formatCents(next.cents)}` : 'Sem vencimentos futuros'}</p>
        </div>
      </div>

      <div role="group" aria-label="Filtrar parcelas" className="glass flex w-fit gap-1 rounded-2xl p-1">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`min-h-11 rounded-xl px-4 text-xs font-semibold transition-colors duration-200 ${
              filter === f.id ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={filter === 'open' ? CheckCircle2 : CalendarClock} title={filter === 'open' ? 'Nenhuma parcela em aberto' : 'Nada pago ainda'}>
          {filter === 'open' ? 'Você está em dia com todas as viagens.' : 'As parcelas que você marcar como pagas aparecem aqui.'}
        </EmptyState>
      ) : (
        <InstallmentList rows={rows} user={user} onSet={onSet} pixOf={pixOf} notify={notify} showTrip />
      )}
    </div>
  );
}
