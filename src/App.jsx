import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './hooks/useAuth';
import { usePin } from './hooks/usePin';
import { useTheme } from './hooks/useTheme';
import { AvatarContext } from './components/avatarContext';
import AccountView from './components/AccountView';
import { useMembers } from './hooks/useMembers';
import { useExpenses } from './hooks/useExpenses';
import { useRoute, go, TRIP_ROUTES } from './hooks/useRoute';
import { useTrips } from './hooks/useTrips';
import { computeDebts } from './lib/debts';
import AppShell from './components/AppShell';
import ProfilePicker from './components/ProfilePicker';
import SpacePicker from './components/SpacePicker';
import PinGate from './components/PinGate';
import DebtsView from './components/DebtsView';
import ExpenseForm from './components/ExpenseForm';
import HistoryView from './components/HistoryView';
import SettlementModal from './components/SettlementModal';
import AdminView from './components/AdminView';
import TripsView from './components/trips/TripsView';
import MyInstallmentsView from './components/trips/MyInstallmentsView';
import { Spinner, Toast, Modal } from './components/ui';
import { sendNotify, unsubscribeThisDevice } from './lib/push';

// Perfil do PatoTrip (espaço público, sem PIN). A Patota usa a sessão do PIN (banco), não o localStorage.
const GUEST_KEY = 'patotrip_user';
const PATOTA_ROUTES = ['dividas', 'lancar', 'historico', 'conta'];

const readGuest = () => {
  try {
    localStorage.removeItem('patota_user'); // perfil antigo, sem PIN
    return localStorage.getItem(GUEST_KEY) || '';
  } catch {
    return '';
  }
};
const writeGuest = (name) => {
  try {
    if (name) localStorage.setItem(GUEST_KEY, name);
    else localStorage.removeItem(GUEST_KEY);
  } catch {
    /* storage indisponível: segue sem persistir */
  }
};

export default function App() {
  const { route, param: routeParam } = useRoute();
  const auth = useAuth();
  const pin = usePin(auth);
  const [theme, setTheme] = useTheme();
  const membersState = useMembers();
  const expensesState = useExpenses();
  const tripsState = useTrips(TRIP_ROUTES.includes(route));
  const [storedGuest, setGuestName] = useState(readGuest);
  const [pinTarget, setPinTarget] = useState(null); // membro da Patota escolhido no PatoTrip (pede PIN)
  const [settling, setSettling] = useState(null);
  const [editing, setEditing] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const notify = useCallback((message, kind = 'ok') => {
    clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, kind });
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const { members, settings, loading: loadingMembers, error: membersError, reload: reloadMembers } = membersState;
  const { expenses, loading: loadingExpenses, error: expensesError, reload: reloadExpenses } = expensesState;

  const activeMembers = useMemo(() => members.filter((m) => m.active), [members]);
  const debts = useMemo(() => computeDebts(expenses), [expenses]);

  // Quem está na Patota vem da sessão do PIN (validada no banco); membro inativo não vale.
  const user = activeMembers.find((m) => m.id === pin.memberId)?.name ?? '';
  const isAdmin = Boolean(auth.session);
  const isTrip = TRIP_ROUTES.includes(route);
  // No PatoTrip (público) quem tem PIN usa o próprio nome; os demais escolhem um nome, sem senha.
  // Convidado = nome que não é de membro da Patota; membros só entram no PatoTrip com PIN.
  const guestName = activeMembers.some((m) => m.name === storedGuest) ? '' : storedGuest;
  const tripUser = user || guestName;

  const pickGuest = (name) => {
    writeGuest(name);
    setGuestName(name);
  };

  const switchUser = async () => {
    setPinTarget(null);
    if (user) {
      await unsubscribeThisDevice();
      await pin.logout();
      go('inicio');
    } else {
      pickGuest('');
    }
  };

  const onRenamed = () => reloadExpenses();

  // Fotos de perfil por nome (o Avatar consulta pelo contexto).
  const photos = useMemo(
    () => Object.fromEntries(members.filter((m) => m.avatar_url).map((m) => [m.name, m.avatar_url])),
    [members],
  );
  const me = activeMembers.find((m) => m.id === pin.memberId);

  // Nome mudou: histórico e viagens usam o novo nome.
  const onProfileSaved = async () => {
    await Promise.all([reloadMembers(), reloadExpenses(), tripsState.reload()]);
  };

  // Ao entrar/sair da Patota (ou do admin) os dados protegidos mudam: recarrega.
  useEffect(() => {
    reloadExpenses();
  }, [pin.memberId, isAdmin, reloadExpenses]);

  // Alterações do admin recarregam membros (promessa para o painel aguardar).
  const onAdminChanged = useCallback(() => reloadMembers(), [reloadMembers]);

  useEffect(() => {
    document.title = `${settings.group_name} · Contas da patotinha`;
  }, [settings.group_name]);

  if (loadingMembers || loadingExpenses || !pin.ready) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[var(--app-bg)]">
        <Spinner label="Carregando dados…" />
      </div>
    );
  }

  const loadError = membersError || expensesError;
  if (loadError && route !== 'admin') {
    return (
      <div className="grid min-h-dvh place-items-center bg-[var(--app-bg)] px-4">
        <div className="glass-strong max-w-md space-y-3 rounded-3xl p-6 text-center">
          <h1 className="text-xl font-bold">Não foi possível carregar os dados</h1>
          <p className="text-sm text-slate-400">
            {membersError
              ? 'A tabela de membros não respondeu. Se for a primeira execução, rode o SQL de supabase/migrations/001_members_settings.sql no Supabase.'
              : 'Verifique sua conexão e as variáveis de ambiente do Supabase.'}
          </p>
          <p className="break-words text-xs text-slate-500">{loadError}</p>
          <button type="button" className="btn btn-primary" onClick={() => { reloadMembers(); reloadExpenses(); }}>
            Tentar de novo
          </button>
        </div>
      </div>
    );
  }

  if (route === 'inicio') return <SpacePicker groupName={settings.group_name} theme={theme} setTheme={setTheme} />;

  if (PATOTA_ROUTES.includes(route) && !user && !(route === 'historico' && isAdmin)) {
    return <PinGate groupName={settings.group_name} pin={pin} />;
  }

  if (isTrip && !tripUser) {
    if (tripsState.loading) {
      return (
        <div className="grid min-h-dvh place-items-center bg-[var(--app-bg)]">
          <Spinner label="Carregando…" />
        </div>
      );
    }
    if (pinTarget) {
      return <PinGate groupName={settings.group_name} pin={pin} expected={pinTarget} onBack={() => setPinTarget(null)} />;
    }
    const memberNames = new Set(activeMembers.map((m) => m.name));
    const guests = new Set(tripsState.trips.flatMap((t) => t.members.filter((m) => m.isGuest).map((m) => m.name)));
    const people = [
      ...activeMembers.map((m) => ({ id: m.id, name: m.name, locked: true })),
      ...[...guests].filter((n) => !memberNames.has(n)).map((n) => ({ id: `guest-${n}`, name: n, locked: false })),
    ].sort((x, y) => x.name.localeCompare(y.name, 'pt-BR'));
    return (
      <ProfilePicker
        members={people}
        groupName={settings.group_name}
        onPick={(p) => (p.locked ? setPinTarget(p.name) : pickGuest(p.name))}
        emptyText="Nenhuma viagem ainda. Peça para alguém da Patota criar a primeira."
      />
    );
  }

  const handleAddExpense = async (payload) => {
    const err = await expensesState.addExpense({ ...payload, createdBy: user });
    if (!err) {
      notify('Despesa lançada!');
      go('dividas');
    }
    return err;
  };

  const handleSettle = async (payload) => {
    const err = await expensesState.addSettlement({ ...payload, createdBy: user });
    if (!err) {
      setSettling(null);
      notify('Pagamento registrado!');
    }
    return err;
  };

  const handleUpdate = async (payload) => {
    const err = await expensesState.updateExpense(editing.id, payload);
    if (!err) {
      setEditing(null);
      notify('Lançamento atualizado!');
    }
    return err;
  };

  // Ao editar, mantém na lista quem já participa do lançamento mesmo que esteja inativo.
  const editMembers = editing
    ? [
        ...activeMembers,
        ...[editing.payer, ...editing.involved]
          .filter((n, i, arr) => arr.indexOf(n) === i && !activeMembers.some((m) => m.name === n))
          .map((n) => ({ id: `legacy-${n}`, name: n })),
      ]
    : [];

  const pixOf = (name) =>
    members.find((m) => m.name === name)?.pix_key ||
    tripsState.trips.flatMap((t) => t.members).find((m) => m.name === name && m.pixKey)?.pixKey ||
    '';

  const handleSetInstallment = async (cost, member, number, next) => {
    const err = await tripsState.setInstallment(cost.id, member, number, next);
    const ok = {
      paid: 'Recebimento confirmado!',
      claimed: 'Marcado como pago. Aguardando confirmação.',
    };
    if (!err && next) sendNotify({ type: 'installment', cost_id: cost.id, member, number });
    notify(err ? 'Não foi possível atualizar a parcela.' : (ok[next] ?? 'Parcela desfeita.'), err ? 'error' : 'ok');
  };

  const handleDelete = async (id) => {
    const err = await expensesState.removeExpense(id);
    notify(err ? 'Não foi possível apagar. Tente novamente.' : 'Registro apagado.', err ? 'error' : 'ok');
  };

  return (
    <AvatarContext.Provider value={photos}>
    <AppShell
      route={route}
      hasAccount={Boolean(user)}
      user={isTrip ? tripUser : user}
      groupName={settings.group_name}
      onSwitchUser={switchUser}
    >
      {route === 'dividas' && (
        <DebtsView user={user} debts={debts} members={members} onSettle={setSettling} notify={notify} />
      )}
      {route === 'lancar' && (
        <ExpenseForm members={activeMembers} defaultPayer={user} onSubmit={handleAddExpense} />
      )}
      {route === 'historico' && (
        <HistoryView expenses={expenses} user={user} isAdmin={isAdmin} onDelete={handleDelete} onEdit={setEditing} />
      )}
      {route === 'viagens' && (
        <TripsView
          tripsState={tripsState}
          user={tripUser}
          members={activeMembers}
          allMembers={members}
          tripId={routeParam}
          notify={notify}
          pixOf={pixOf}
          onSet={handleSetInstallment}
        />
      )}
      {route === 'parcelas' && (
        <MyInstallmentsView tripsState={tripsState} user={tripUser} pixOf={pixOf} notify={notify} onSet={handleSetInstallment} />
      )}
      {route === 'conta' && me && (
        <AccountView member={me} theme={theme} setTheme={setTheme} onSaved={onProfileSaved} onLogout={switchUser} notify={notify} />
      )}
      {route === 'admin' && (
        <AdminView
          auth={auth}
          members={members}
          settings={settings}
          onChanged={onAdminChanged}
          onRenamed={onRenamed}
          debts={debts}
          onSettle={setSettling}
          notify={notify}
        />
      )}

      {settling && (
        <SettlementModal debt={settling} onClose={() => setSettling(null)} onConfirm={handleSettle} />
      )}
      {editing && (
        <Modal title="Editar despesa" onClose={() => setEditing(null)}>
          <h2 className="mb-4 text-xl font-bold">Editar despesa</h2>
          <ExpenseForm members={editMembers} initial={editing} onSubmit={handleUpdate} onCancel={() => setEditing(null)} />
        </Modal>
      )}
      <Toast toast={toast} />
    </AppShell>
    </AvatarContext.Provider>
  );
}
