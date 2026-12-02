import { useMemo, useState } from 'react';
import { Archive, MapPin, Plane, Plus, UserPlus, X } from 'lucide-react';
import { Avatar, EmptyState, Field, Modal, Spinner } from '../ui';
import { go } from '../../hooks/useRoute';
import { costProgress, tripSummary } from '../../lib/trips';
import { formatCents } from '../../lib/format';
import { period } from './tripHelpers';
import { ProgressBar } from './shared';
import TripDetail from './TripDetail';

export function AvatarStack({ names, max = 4 }) {
  return (
    <div className="flex -space-x-2" aria-label={`${names.length} membros`} role="img">
      {names.slice(0, max).map((n) => (
        <span key={n} className="rounded-full ring-2 ring-[var(--ring-surface)]"><Avatar name={n} size="sm" /></span>
      ))}
      {names.length > max && (
        <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-white/10 text-xs font-bold ring-2 ring-[var(--ring-surface)]">
          +{names.length - max}
        </span>
      )}
    </div>
  );
}

function TripCard({ trip, user, index }) {
  const summary = tripSummary(trip.costs, user);
  const owed = trip.costs.reduce((s, c) => s + costProgress(c).owed, 0);
  const status =
    summary.iOwe > 0
      ? { text: `Você deve ${formatCents(summary.iOwe)}`, cls: 'text-slate-100' }
      : summary.iReceive > 0
        ? { text: `A receber ${formatCents(summary.iReceive)}`, cls: 'text-emerald-300' }
        : { text: trip.costs.length ? 'Você está em dia' : 'Sem custos ainda', cls: 'text-slate-400' };

  return (
    <li className="animate-rise" style={{ animationDelay: `${Math.min(index, 6) * 50}ms` }}>
      <a
        href={`#/viagens/${encodeURIComponent(trip.id)}`}
        className="glass block rounded-3xl p-4 transition-[transform,background-color] duration-200 hover:bg-white/[0.04] active:scale-[0.99] sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 translate="no" className="truncate text-lg font-bold">{trip.name}</h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
              {trip.destination && (
                <span className="inline-flex items-center gap-1"><MapPin className="size-3" aria-hidden="true" />{trip.destination}</span>
              )}
              {period(trip) && <span>{period(trip)}</span>}
            </p>
          </div>
          {trip.archived && <span className="chip"><Archive className="size-3" aria-hidden="true" /> Arquivada</span>}
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs text-slate-400">Total da viagem</p>
            <p className="tnum text-2xl font-extrabold tracking-tight">{formatCents(summary.total)}</p>
          </div>
          <AvatarStack names={trip.members.map((m) => m.name)} />
        </div>

        <div className="mt-4 space-y-1.5">
          <ProgressBar paid={summary.paid} claimed={summary.claimed} total={owed} label={`${formatCents(summary.paid)} quitados de ${formatCents(owed)}`} />
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="tnum text-slate-400">{owed ? `${formatCents(summary.paid)} de ${formatCents(owed)} quitados` : 'Nada a repassar'}</span>
            <span className={`tnum font-semibold ${status.cls}`}>{status.text}</span>
          </div>
        </div>
      </a>
    </li>
  );
}

/** Convidados e membros da Patota para o formulário de nova viagem. */
function TripForm({ user, members, initial = null, onSubmit, onCancel }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [destination, setDestination] = useState(initial?.destination ?? '');
  const [startDate, setStartDate] = useState(initial?.startDate ?? '');
  const [endDate, setEndDate] = useState(initial?.endDate ?? '');
  const [chosen, setChosen] = useState(user ? [user] : []);
  const [guests, setGuests] = useState([]);
  const [guestName, setGuestName] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const toggle = (n) => setChosen((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]));
  const addGuest = () => {
    const g = guestName.trim();
    if (!g) return;
    if ([...chosen, ...guests].some((x) => x.toLowerCase() === g.toLowerCase())) {
      setErrors({ guest: 'Já existe alguém com esse nome na viagem.' });
      return;
    }
    setGuests((p) => [...p, g]);
    setGuestName('');
    setErrors({});
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!name.trim()) next.name = 'Dê um nome à viagem. Ex.: Floripa 2027';
    if (startDate && endDate && endDate < startDate) next.end = 'A volta não pode ser antes da ida.';
    if (!initial && chosen.length + guests.length === 0) next.members = 'Adicione pelo menos uma pessoa.';
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) {
      document.getElementById(`trip-${first}`)?.focus();
      return;
    }
    setSaving(true);
    const err = await onSubmit({
      name,
      destination,
      startDate,
      endDate,
      members: [...chosen.map((n) => ({ name: n })), ...guests.map((n) => ({ name: n, isGuest: true }))],
    });
    setSaving(false);
    if (err) setErrors({ form: err });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <h2 className="text-xl font-bold">{initial ? 'Editar viagem' : 'Nova viagem'}</h2>
      <Field label="Nome da viagem" htmlFor="trip-name" error={errors.name}>
        <input id="trip-name" name="nome" autoComplete="off" placeholder="Ex.: Floripa 2027…" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'trip-name-error' : undefined} className="input" />
      </Field>
      <Field label="Destino (opcional)" htmlFor="trip-destination">
        <input id="trip-destination" name="destino" autoComplete="off" placeholder="Ex.: Florianópolis, SC…" value={destination} onChange={(e) => setDestination(e.target.value)} className="input" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Ida" htmlFor="trip-start">
          <input id="trip-start" name="ida" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input min-w-0 !px-3 text-sm" />
        </Field>
        <Field label="Volta" htmlFor="trip-end" error={errors.end}>
          <input id="trip-end" name="volta" type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} aria-invalid={Boolean(errors.end)} aria-describedby={errors.end ? 'trip-end-error' : undefined} className="input min-w-0 !px-3 text-sm" />
        </Field>
      </div>

      {!initial && (
        <fieldset>
          <legend className="label flex w-full items-center justify-between">
            <span>Quem vai</span>
            <span className="chip normal-case tracking-normal text-rose-200">{chosen.length + guests.length} pessoas</span>
          </legend>
          <div id="trip-members" tabIndex={-1} className="grid grid-cols-2 gap-2 outline-none">
            {members.map((m) => {
              const on = chosen.includes(m.name);
              return (
                <label key={m.id} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-[background-color,border-color,color] duration-200 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-rose-300 ${on ? 'border-rose-300/50 bg-rose-400/15 text-rose-100' : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/25'}`}>
                  <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(m.name)} />
                  <span className="truncate" translate="no">{m.name}</span>
                </label>
              );
            })}
          </div>
          {errors.members && <p className="mt-2 text-xs font-medium text-rose-300">{errors.members}</p>}

          {guests.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Convidados">
              {guests.map((g) => (
                <li key={g} className="chip" translate="no">
                  {g}
                  <button type="button" onClick={() => setGuests((p) => p.filter((x) => x !== g))} aria-label={`Remover convidado ${g}`} className="grid size-6 place-items-center rounded-full hover:bg-white/10">
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex gap-2">
            <input id="trip-guest" name="convidado" aria-label="Nome do convidado" autoComplete="off" placeholder="Convidado de fora da Patota…" value={guestName} onChange={(e) => setGuestName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addGuest(); } }} className="input min-w-0 flex-1" />
            <button type="button" onClick={addGuest} disabled={!guestName.trim()} className="btn btn-ghost" aria-label="Adicionar convidado">
              <UserPlus className="size-4" aria-hidden="true" />
            </button>
          </div>
          {errors.guest && <p className="mt-2 text-xs font-medium text-rose-300">{errors.guest}</p>}
        </fieldset>
      )}

      <div role="alert" className="text-sm font-medium text-rose-300 empty:hidden">{errors.form}</div>
      <div className="flex gap-3">
        <button type="button" onClick={onCancel} className="btn btn-ghost flex-1">Cancelar</button>
        <button type="submit" disabled={saving} className="btn btn-primary flex-1">{saving ? 'Salvando…' : initial ? 'Salvar' : 'Criar viagem'}</button>
      </div>
    </form>
  );
}

export { TripForm };

export default function TripsView({ tripsState, user, members, allMembers, tripId, notify, pixOf, onSet }) {
  const { trips, loading, error } = tripsState;
  const [creating, setCreating] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const mine = useMemo(() => trips.filter((t) => t.members.some((m) => m.name === user)), [trips, user]);
  const visible = mine.filter((t) => t.archived === showArchived);

  if (loading) return <div className="grid place-items-center py-24"><Spinner label="Carregando viagens…" /></div>;
  if (error) {
    return (
      <div className="glass mx-auto max-w-md space-y-2 rounded-3xl p-6 text-center">
        <h1 className="text-xl font-bold">Não foi possível carregar o PatoTrip</h1>
        <p className="text-sm text-slate-400">Se for a primeira vez, rode <span className="font-semibold text-slate-200">supabase/migrations/005_patotrip.sql</span> no Supabase.</p>
        <p className="break-words text-xs text-slate-500">{error}</p>
        <button type="button" className="btn btn-primary" onClick={tripsState.reload}>Tentar de novo</button>
      </div>
    );
  }

  if (tripId) {
    const trip = trips.find((t) => t.id === tripId);
    if (!trip) {
      return (
        <EmptyState icon={Plane} title="Viagem não encontrada">
          Ela pode ter sido apagada. <a href="#/viagens" className="font-semibold text-rose-300 underline">Voltar às viagens</a>
        </EmptyState>
      );
    }
    return (
      <TripDetail trip={trip} tripsState={tripsState} user={user} patotaMembers={allMembers} pixOf={pixOf} onSet={onSet} notify={notify} />
    );
  }

  const create = async (data) => {
    const res = await tripsState.createTrip({ ...data, createdBy: user });
    if (res.error) return 'Não foi possível criar a viagem. Tente novamente.';
    setCreating(false);
    notify('Viagem criada!');
    go('viagens', res.id);
    return null;
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">PatoTrip</h1>
          <p className="mt-1 text-sm text-slate-400">Controle de gastos das viagens da patota.</p>
        </div>
        <button type="button" onClick={() => setCreating(true)} className="btn btn-primary">
          <Plus className="size-4" aria-hidden="true" /> Nova viagem
        </button>
      </header>

      {mine.some((t) => t.archived) && (
        <div role="group" aria-label="Filtrar viagens" className="glass flex w-fit gap-1 rounded-2xl p-1">
          {[[false, 'Ativas'], [true, 'Arquivadas']].map(([v, label]) => (
            <button key={label} type="button" aria-pressed={showArchived === v} onClick={() => setShowArchived(v)} className={`min-h-11 rounded-xl px-4 text-xs font-semibold transition-colors duration-200 ${showArchived === v ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-slate-100'}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyState icon={Plane} title={showArchived ? 'Nenhuma viagem arquivada' : 'Nenhuma viagem ainda'}>
          {showArchived ? 'Viagens encerradas aparecem aqui.' : 'Crie a primeira viagem, adicione quem vai e comece a registrar os custos.'}
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {visible.map((t, i) => <TripCard key={t.id} trip={t} user={user} index={i} />)}
        </ul>
      )}

      {creating && (
        <Modal title="Nova viagem" onClose={() => setCreating(false)}>
          <TripForm user={user} members={members} onSubmit={create} onCancel={() => setCreating(false)} />
        </Modal>
      )}
    </div>
  );
}
