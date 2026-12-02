import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './hooks/useAuth';
import { useMembers } from './hooks/useMembers';
import { useExpenses } from './hooks/useExpenses';
import { useRoute, go, TRIP_ROUTES } from './hooks/useRoute';
import { useTrips } from './hooks/useTrips';
import { computeDebts } from './lib/debts';
import AppShell from './components/AppShell';
import ProfilePicker from './components/ProfilePicker';
import DebtsView from './components/DebtsView';
import ExpenseForm from './components/ExpenseForm';
import HistoryView from './components/HistoryView';
import SettlementModal from './components/SettlementModal';
import AdminView from './components/AdminView';
import TripsView from './components/trips/TripsView';
import MyInstallmentsView from './components/trips/MyInstallmentsView';
import { Spinner, Toast, Modal } from './components/ui';

const STORAGE_KEY = 'patota_user';

const readUser = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return '';
  }
};
const writeUser = (name) => {
  try {
    if (name) localStorage.setItem(STORAGE_KEY, name);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage indisponível: segue sem persistir */
  }
};

export default function App() {
  const { route, param: routeParam } = useRoute();
  const auth = useAuth();
  const membersState = useMembers();
  const expensesState = useExpenses();
  const tripsState = useTrips(TRIP_ROUTES.includes(route));
  const [storedUser, setStoredUser] = useState(readUser);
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

  // O perfil salvo só vale se ainda for um membro ativo (ou a visão geral).
  const user = activeMembers.some((m) => m.name === storedUser) ? storedUser : '';

  const pickUser = (name) => {
    writeUser(name);
    setStoredUser(name);
  };

  const onRenamed = (oldName, newName) => {
    if (storedUser === oldName) pickUser(newName);
    reloadExpenses();
  };

  // Alterações do admin recarregam membros (promessa para o painel aguardar).
  const onAdminChanged = useCallback(() => reloadMembers(), [reloadMembers]);

  useEffect(() => {
    document.title = `${settings.group_name} · Contas da patota`;
  }, [settings.group_name]);

  if (loadingMembers || loadingExpenses) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#050304]">
        <Spinner label="Carregando dados…" />
      </div>
    );
  }

  const loadError = membersError || expensesError;
  if (loadError && route !== 'admin') {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#050304] px-4">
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

  const isAdmin = Boolean(auth.session);
  if (!user && route !== 'admin' && !(route === 'historico' && isAdmin)) {
    return <ProfilePicker members={activeMembers} groupName={settings.group_name} onPick={pickUser} />;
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
    notify(err ? 'Não foi possível atualizar a parcela.' : (ok[next] ?? 'Parcela desfeita.'), err ? 'error' : 'ok');
  };

  const handleDelete = async (id) => {
    const err = await expensesState.removeExpense(id);
    notify(err ? 'Não foi possível apagar. Tente novamente.' : 'Registro apagado.', err ? 'error' : 'ok');
  };

  return (
    <AppShell
      route={route}
      user={user}
      groupName={settings.group_name}
      onSwitchUser={() => pickUser('')}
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
          user={user}
          members={activeMembers}
          allMembers={members}
          tripId={routeParam}
          notify={notify}
          pixOf={pixOf}
          onSet={handleSetInstallment}
        />
      )}
      {route === 'parcelas' && (
        <MyInstallmentsView tripsState={tripsState} user={user} pixOf={pixOf} notify={notify} onSet={handleSetInstallment} />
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
  );
}
