import { useMemo, useState } from 'react';
import { Archive, ArrowLeft, ArrowDownLeft, ArrowUpRight, ArchiveRestore, CalendarClock, MapPin, Pencil, Plus, Receipt, Trash2, UserPlus, Users, Wallet } from 'lucide-react';
import { Avatar, EmptyState, Field, Modal } from '../ui';
import { go } from '../../hooks/useRoute';
import { CATEGORIES, myInstallments, tripSummary } from '../../lib/trips';
import { formatCents } from '../../lib/format';
import CostCard from './CostCard';
import CostForm from './CostForm';
import InstallmentList from './InstallmentList';
import { Money, PixButton, ProgressBar } from './shared';
import { CATEGORY_ICONS, period } from './tripHelpers';
import { AvatarStack, TripForm } from './TripsView';

const TABS = [
  { id: 'custos', label: 'Custos', icon: Receipt },
  { id: 'minha', label: 'Minha parte', icon: CalendarClock },
  { id: 'membros', label: 'Membros', icon: Users },
];

function MiniCard({ tone, icon: Icon, label, cents, hint }) {
  const red = tone === 'owe';
  return (
    <div className={`${red ? 'glass-red' : 'glass'} rounded-3xl p-3.5 sm:p-4`}>
      <div className="flex items-center gap-2 text-xs font-medium text-slate-200 sm:text-sm">
        <span className={`grid size-7 shrink-0 place-items-center rounded-full ${red ? 'bg-black/25 text-rose-100' : 'bg-emerald-400/10 text-emerald-300'}`}>
          <Icon className="size-3.5" aria-hidden="true" />
        </span>
        <span className="truncate">{label}</span>
      </div>
      <Money cents={cents} className="mt-2 block truncate text-xl font-extrabold tracking-tight sm:text-2xl" />
      <p className="mt-0.5 truncate text-[11px] text-slate-300/70 sm:text-xs">{hint}</p>
    </div>
  );
}

function MembersTab({ trip, user, patotaMembers, pixOf, notify, tripsState }) {
  const [pick, setPick] = useState('');
  const [guest, setGuest] = useState('');
  const [msg, setMsg] = useState(null);
  const inTrip = new Set(trip.members.map((m) => m.name));
  const candidates = patotaMembers.filter((m) => m.active && !inTrip.has(m.name));
  const used = new Set(trip.costs.flatMap((c) => [c.payer, ...Object.keys(c.shares)]));

  const add = async (name, isGuest) => {
    const err = await tripsState.addMember(trip.id, { name, isGuest });
    setMsg(err ? { error: true, text: err.includes('duplicate') ? 'Essa pessoa já está na viagem.' : err } : { error: false, text: `${name} adicionado!` });
    if (!err) {
      setPick('');
      setGuest('');
    }
  };

  const remove = async (m) => {
    if (used.has(m.name)) {
      setMsg({ error: true, text: `${m.name} participa de custos. Remova ou edite esses custos antes.` });
      return;
    }
    if (!window.confirm(`Remover ${m.name} da viagem?`)) return;
    const err = await tripsState.removeMember(m.id);
    setMsg(err ? { error: true, text: err } : null);
  };

  return (
    <div className="space-y-4">
      <p className="px-1 text-sm text-slate-400">
        {trip.members.length === 1 ? '1 membro confirmado' : `${trip.members.length} membros confirmados`}
      </p>
      <ul className="space-y-2">
        {trip.members.map((m) => (
          <li key={m.id} className="glass flex items-center gap-3 rounded-2xl p-3">
            <Avatar name={m.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold" translate="no">
                {m.name}
                {m.name === user && <span className="font-normal text-slate-400"> (você)</span>}
              </p>
              <p className="text-xs text-slate-400">{m.isGuest ? 'Convidado' : 'Membro da Patota'}</p>
            </div>
            <PixButton pix={pixOf(m.name)} name={m.name} notify={notify} />
            <button type="button" onClick={() => remove(m)} aria-label={`Remover ${m.name} da viagem`} className="grid size-11 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300">
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>

      <div className="glass space-y-3 rounded-2xl p-4">
        <h3 className="text-sm font-semibold text-slate-200">Adicionar à viagem</h3>
        {candidates.length > 0 && (
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Field label="Membro da Patota" htmlFor="add-member">
                <select id="add-member" value={pick} onChange={(e) => setPick(e.target.value)} className="input appearance-none bg-slate-900/60">
                  <option value="" className="bg-slate-900">Escolher…</option>
                  {candidates.map((m) => <option key={m.id} value={m.name} className="bg-slate-900">{m.name}</option>)}
                </select>
              </Field>
            </div>
            <button type="button" disabled={!pick} onClick={() => add(pick, false)} className="btn btn-primary"><Plus className="size-4" aria-hidden="true" /> Adicionar</button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Field label="Convidado" htmlFor="add-guest">
              <input id="add-guest" autoComplete="off" placeholder="Nome de quem é de fora…" value={guest} onChange={(e) => setGuest(e.target.value)} className="input" />
            </Field>
          </div>
          <button type="button" disabled={!guest.trim()} onClick={() => add(guest.trim(), true)} className="btn btn-ghost"><UserPlus className="size-4" aria-hidden="true" /> Adicionar</button>
        </div>
        <p role="status" className={`text-xs font-medium empty:hidden ${msg?.error ? 'text-rose-300' : 'text-emerald-300'}`}>{msg?.text}</p>
      </div>
    </div>
  );
}

export default function TripDetail({ trip, tripsState, user, patotaMembers, pixOf, onSet, notify }) {
  const [tab, setTab] = useState('custos');
  const [category, setCategory] = useState('all');
  const [costModal, setCostModal] = useState(null); // null | 'new' | cost
  const [editingTrip, setEditingTrip] = useState(false);

  const summary = useMemo(() => tripSummary(trip.costs, user), [trip.costs, user]);
  const mine = useMemo(() => myInstallments([{ ...trip, archived: false }], user), [trip, user]);
  const presentCategories = CATEGORIES.filter((c) => summary.byCategory[c.id]);
  const costs = [...trip.costs].reverse().filter((c) => category === 'all' || c.category === category);
  const canManageTrip = !trip.createdBy || trip.createdBy === user;

  const saveCost = async (data) => {
    const editing = costModal !== 'new' ? costModal : null;
    const err = await tripsState.saveCost(trip.id, editing?.id ?? null, data);
    if (!err) {
      setCostModal(null);
      notify(editing ? 'Custo atualizado!' : 'Custo adicionado!');
    }
    return err;
  };

  const deleteCost = async (cost) => {
    if (!window.confirm(`Apagar “${cost.title}” (${formatCents(cost.amountCents)})? Os pagamentos marcados também serão apagados.`)) return;
    const err = await tripsState.deleteCost(cost.id);
    notify(err ? 'Não foi possível apagar. Tente novamente.' : 'Custo apagado.', err ? 'error' : 'ok');
  };

  const toggleArchive = async () => {
    const err = await tripsState.setArchived(trip.id, !trip.archived);
    notify(err ? 'Não foi possível atualizar a viagem.' : trip.archived ? 'Viagem reativada.' : 'Viagem arquivada.', err ? 'error' : 'ok');
  };

  const removeTrip = async () => {
    if (!window.confirm(`Apagar a viagem “${trip.name}” com todos os custos? Essa ação não pode ser desfeita.`)) return;
    const err = await tripsState.deleteTrip(trip.id);
    if (err) notify('Não foi possível apagar a viagem.', 'error');
    else {
      notify('Viagem apagada.');
      go('viagens');
    }
  };

  const saveTrip = async (data) => {
    const err = await tripsState.updateTrip(trip.id, data);
    if (err) return 'Não foi possível salvar a viagem.';
    setEditingTrip(false);
    notify('Viagem atualizada!');
    return null;
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="space-y-3">
        <a href="#/viagens" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-slate-100">
          <ArrowLeft className="size-4" aria-hidden="true" /> Viagens
        </a>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 translate="no" className="text-2xl font-extrabold tracking-tight sm:text-3xl">{trip.name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-slate-400">
              {trip.destination && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden="true" />{trip.destination}</span>}
              {period(trip) && <span>{period(trip)}</span>}
              {trip.archived && <span className="chip"><Archive className="size-3" aria-hidden="true" /> Arquivada</span>}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <AvatarStack names={trip.members.map((m) => m.name)} />
            {canManageTrip && (
              <>
                <button type="button" onClick={() => setEditingTrip(true)} aria-label="Editar viagem" className="grid size-11 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-white/10 hover:text-white"><Pencil className="size-4" aria-hidden="true" /></button>
                <button type="button" onClick={toggleArchive} aria-label={trip.archived ? 'Reativar viagem' : 'Arquivar viagem'} className="grid size-11 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-white/10 hover:text-white">
                  {trip.archived ? <ArchiveRestore className="size-4" aria-hidden="true" /> : <Archive className="size-4" aria-hidden="true" />}
                </button>
                <button type="button" onClick={removeTrip} aria-label="Apagar viagem" className="grid size-11 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"><Trash2 className="size-4" aria-hidden="true" /></button>
              </>
            )}
          </div>
        </div>
      </header>

      <section aria-label="Resumo da viagem" className="glass animate-rise space-y-4 rounded-3xl p-4 sm:p-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs text-slate-400">Total da viagem</p>
            <Money cents={summary.total} className="block text-3xl font-extrabold tracking-tight" />
          </div>
          <p className="text-right text-xs text-slate-400">{trip.costs.length} {trip.costs.length === 1 ? 'custo' : 'custos'}<br />{trip.members.length} pessoas</p>
        </div>
        <div className="space-y-2">
          <ProgressBar paid={summary.paid} claimed={summary.claimed} total={summary.owed} label={`${formatCents(summary.paid)} quitados de ${formatCents(summary.owed)}`} />
          <dl className="tnum grid grid-cols-3 gap-2 text-xs">
            <div><dt className="text-slate-400">Quitado</dt><dd className="font-bold text-emerald-300">{formatCents(summary.paid)}</dd></div>
            <div><dt className="text-slate-400">Aguardando</dt><dd className="font-bold">{formatCents(summary.claimed)}</dd></div>
            <div><dt className="text-slate-400">Falta</dt><dd className="font-bold">{formatCents(summary.pending)}</dd></div>
          </dl>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <MiniCard tone="owe" icon={ArrowUpRight} label="Você deve" cents={summary.iOwe} hint={summary.iOwe ? 'nesta viagem' : 'Nada a pagar'} />
        <MiniCard tone="receive" icon={ArrowDownLeft} label="Você vai receber" cents={summary.iReceive} hint={summary.iReceive ? 'dos outros membros' : 'Nada a receber'} />
      </div>

      <div role="tablist" aria-label="Seções da viagem" className="glass flex gap-1 rounded-2xl p-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            id={`tab-${id}`}
            type="button"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => setTab(id)}
            className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors duration-200 ${tab === id ? 'bg-black/60 text-white ring-1 ring-white/10' : 'text-slate-400 hover:text-slate-100'}`}
          >
            <Icon className={`size-4 ${tab === id ? 'text-rose-400' : ''}`} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="space-y-4">
        {tab === 'custos' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {presentCategories.length > 0 ? (
                <div role="group" aria-label="Filtrar por categoria" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
                  {[{ id: 'all', label: 'Tudo' }, ...presentCategories].map((c) => {
                    const Icon = CATEGORY_ICONS[c.id];
                    return (
                      <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)} className={`chip min-h-11 shrink-0 gap-1.5 px-3.5 transition-colors ${category === c.id ? '!border-rose-300/50 !bg-rose-400/15 !text-rose-100' : 'hover:bg-white/10'}`}>
                        {Icon && <Icon className="size-3.5" aria-hidden="true" />}
                        {c.label}
                        {c.id !== 'all' && <span className="tnum text-slate-400">{formatCents(summary.byCategory[c.id])}</span>}
                      </button>
                    );
                  })}
                </div>
              ) : <span />}
              <button type="button" onClick={() => setCostModal('new')} className="btn btn-primary"><Plus className="size-4" aria-hidden="true" /> Novo custo</button>
            </div>

            {costs.length === 0 ? (
              <EmptyState icon={Wallet} title="Nenhum custo registrado">
                Adicione estadia, gasolina, alimentação e o que mais a viagem tiver. Cada custo pode ser parcelado.
              </EmptyState>
            ) : (
              <ul className="space-y-3">
                {costs.map((c) => (
                  <CostCard key={c.id} cost={c} user={user} pixOf={pixOf} notify={notify} onSet={onSet} onEdit={setCostModal} onDelete={deleteCost} />
                ))}
              </ul>
            )}
          </>
        )}

        {tab === 'minha' &&
          (mine.length === 0 ? (
            <EmptyState icon={CalendarClock} title="Nenhuma parcela para você">
              Quando você dividir um custo com a viagem, as suas parcelas aparecem aqui, mês a mês.
            </EmptyState>
          ) : (
            <InstallmentList rows={mine} user={user} onSet={onSet} pixOf={pixOf} notify={notify} />
          ))}

        {tab === 'membros' && <MembersTab trip={trip} user={user} patotaMembers={patotaMembers} pixOf={pixOf} notify={notify} tripsState={tripsState} />}
      </div>

      {costModal && (
        <Modal title={costModal === 'new' ? 'Novo custo' : 'Editar custo'} onClose={() => setCostModal(null)}>
          <h2 className="mb-4 text-xl font-bold">{costModal === 'new' ? 'Novo custo' : 'Editar custo'}</h2>
          <CostForm trip={trip} user={user} initial={costModal === 'new' ? null : costModal} onSubmit={saveCost} onCancel={() => setCostModal(null)} />
        </Modal>
      )}
      {editingTrip && (
        <Modal title="Editar viagem" onClose={() => setEditingTrip(false)}>
          <TripForm user={user} members={[]} initial={trip} onSubmit={saveTrip} onCancel={() => setEditingTrip(false)} />
        </Modal>
      )}
    </div>
  );
}
