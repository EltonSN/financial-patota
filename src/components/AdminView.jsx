import { useCallback, useEffect, useState } from 'react';
import { KeyRound, LogIn, LogOut, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { Avatar, Field, Spinner } from './ui';
import DebtsView from './DebtsView';

async function fetchUsage() {
  const { data } = await supabase.from('expenses').select('payer, involved');
  const counts = {};
  for (const row of data ?? []) {
    for (const n of new Set([row.payer, ...(row.involved ?? [])])) counts[n] = (counts[n] ?? 0) + 1;
  }
  return counts;
}

function LoginForm({ signIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await signIn(email.trim(), password);
    setBusy(false);
    if (err) setError('E-mail ou senha incorretos. Confira os dados e tente novamente.');
  };

  return (
    <form onSubmit={submit} className="glass-strong mx-auto max-w-md animate-pop space-y-5 rounded-[2rem] p-6 sm:p-8">
      <div className="text-center">
        <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-rose-400/15 ring-1 ring-rose-300/25">
          <ShieldCheck className="size-6 text-rose-200" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight">Administração</h1>
        <p className="mt-1 text-sm text-slate-400">Entre para editar membros, chaves Pix e configurações.</p>
      </div>
      <Field label="E-mail" htmlFor="admin-email">
        <input
          id="admin-email"
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="voce@exemplo.com…"
          className="input"
        />
      </Field>
      <Field label="Senha" htmlFor="admin-password">
        <input
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="input"
        />
      </Field>
      <div role="alert" className="text-sm font-medium text-rose-300 empty:hidden">{error}</div>
      <button type="submit" disabled={busy} className="btn btn-primary w-full">
        <LogIn className="size-4" aria-hidden="true" /> {busy ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  );
}

function MemberRow({ member, usage, hasPin, onSave, onDelete, onResetPin }) {
  const [name, setName] = useState(member.name);
  const [pix, setPix] = useState(member.pix_key ?? '');
  const [active, setActive] = useState(member.active);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const dirty = name.trim() !== member.name || pix.trim() !== (member.pix_key ?? '') || active !== member.active;

  const save = async () => {
    setBusy(true);
    setMsg(null);
    const err = await onSave(member, { name: name.trim(), pix_key: pix.trim() || null, active });
    setBusy(false);
    setMsg(err ? { error: true, text: err } : { error: false, text: 'Salvo!' });
  };

  const remove = async () => {
    if (usage > 0) {
      setMsg({ error: true, text: `${name} tem ${usage} lançamentos no histórico. Desative o membro em vez de excluir.` });
      return;
    }
    if (!window.confirm(`Excluir ${member.name}? Essa ação não pode ser desfeita.`)) return;
    const err = await onDelete(member);
    if (err) setMsg({ error: true, text: err });
  };

  const resetPin = async () => {
    if (!window.confirm(`Resetar o PIN de ${member.name}? No próximo acesso à Patota, a pessoa vai criar um novo PIN.`)) return;
    setBusy(true);
    const err = await onResetPin(member);
    setBusy(false);
    setMsg(err ? { error: true, text: err } : { error: false, text: 'PIN resetado. A pessoa cria um novo no próximo acesso.' });
  };

  const id = `m-${member.id}`;
  return (
    <li className="glass animate-rise rounded-2xl p-4">
      <div className="grid gap-3 sm:grid-cols-[auto_1fr_1.4fr]">
        <div className="hidden pt-7 sm:block"><Avatar name={name || '?'} /></div>
        <Field label="Nome" htmlFor={`${id}-name`}>
          <input id={`${id}-name`} name="nome" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} className="input" translate="no" />
        </Field>
        <Field label="Chave Pix" htmlFor={`${id}-pix`}>
          <input
            id={`${id}-pix`}
            name="pix"
            autoComplete="off"
            spellCheck={false}
            value={pix}
            onChange={(e) => setPix(e.target.value)}
            placeholder="CPF, e-mail, telefone ou chave aleatória…"
            className="input"
          />
        </Field>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-4 accent-rose-400" />
          Ativo (aparece nos lançamentos)
        </label>
        <span className="chip" translate="no">
          <KeyRound className="size-3" aria-hidden="true" /> {hasPin ? 'PIN configurado' : 'Sem PIN'}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          {hasPin && (
            <button type="button" onClick={resetPin} disabled={busy} className="btn btn-ghost">
              <KeyRound className="size-4" aria-hidden="true" /> Resetar PIN
            </button>
          )}
          <button type="button" onClick={remove} aria-label={`Excluir ${member.name}`} className="btn btn-danger !px-3">
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={save} disabled={!dirty || busy || !name.trim()} className="btn btn-primary">
            <Save className="size-4" aria-hidden="true" /> {busy ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>
      <p role="status" className={`mt-2 text-xs font-medium empty:hidden ${msg?.error ? 'text-rose-300' : 'text-emerald-300'}`}>
        {msg?.text}
      </p>
    </li>
  );
}

function AdminPanel({ session, signOut, members, settings, onChanged, onRenamed, debts, onSettle, notify }) {
  const [usage, setUsage] = useState({});
  const [pinIds, setPinIds] = useState(() => new Set());
  const [groupName, setGroupName] = useState(settings.group_name);
  const [groupMsg, setGroupMsg] = useState(null);
  const [newName, setNewName] = useState('');
  const [newPix, setNewPix] = useState('');
  const [addMsg, setAddMsg] = useState(null);

  const loadUsage = useCallback(async () => setUsage(await fetchUsage()), []);

  const loadPins = useCallback(async () => {
    const { data } = await supabase.rpc('pin_admin_status');
    setPinIds(new Set(data ?? []));
  }, []);

  useEffect(() => {
    let active = true;
    fetchUsage().then((counts) => active && setUsage(counts));
    supabase.rpc('pin_admin_status').then(({ data }) => active && setPinIds(new Set(data ?? [])));
    return () => {
      active = false;
    };
  }, []);

  const friendly = (err) =>
    err.code === '23505' ? 'Já existe um membro com esse nome.' : err.code === '42501' ? 'Sem permissão. Entre novamente.' : err.message;

  const saveGroup = async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('app_settings').upsert({ id: 1, group_name: groupName.trim(), updated_at: new Date().toISOString() });
    setGroupMsg(error ? { error: true, text: friendly(error) } : { error: false, text: 'Salvo!' });
    if (!error) onChanged();
  };

  const saveMember = async (member, patch) => {
    const { name, ...rest } = patch;
    const renamed = name !== member.name;

    // Renomear é atômico no banco (membro + histórico: pagador, envolvidos e autor).
    if (renamed) {
      const { error } = await supabase.rpc('rename_member', { old_name: member.name, new_name: name });
      if (error) return friendly(error);
    }
    const { error } = await supabase.from('members').update(rest).eq('id', member.id);
    if (error) return friendly(error);
    if (renamed) onRenamed(member.name, name);
    await Promise.all([onChanged(), loadUsage()]);
    return null;
  };

  const resetPin = async (member) => {
    const { error } = await supabase.rpc('pin_admin_reset', { p_member_id: member.id });
    if (error) return friendly(error);
    await loadPins();
    return null;
  };

  const deleteMember = async (member) => {
    const { error } = await supabase.from('members').delete().eq('id', member.id);
    if (error) return friendly(error);
    await onChanged();
    return null;
  };

  const addMember = async (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const position = members.reduce((max, m) => Math.max(max, m.position ?? 0), 0) + 1;
    const { error } = await supabase.from('members').insert({ name, pix_key: newPix.trim() || null, position });
    if (error) return setAddMsg({ error: true, text: friendly(error) });
    setNewName('');
    setNewPix('');
    setAddMsg({ error: false, text: `${name} adicionado!` });
    onChanged();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Administração</h1>
          <p className="mt-1 text-sm text-slate-400">Conectado como <span className="font-semibold text-slate-200">{session.user.email}</span></p>
        </div>
        <button type="button" onClick={signOut} className="btn btn-ghost">
          <LogOut className="size-4" aria-hidden="true" /> Sair
        </button>
      </header>

      <DebtsView embedded user="Geral" debts={debts} members={members} onSettle={onSettle} notify={notify} />

      <section aria-labelledby="sec-group">
        <h2 id="sec-group" className="mb-3 px-1 text-sm font-semibold uppercase tracking-wider text-slate-400">Grupo</h2>
        <form onSubmit={saveGroup} className="glass flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label="Nome do grupo" htmlFor="group-name">
              <input id="group-name" name="grupo" autoComplete="off" value={groupName} onChange={(e) => setGroupName(e.target.value)} className="input" />
            </Field>
          </div>
          <button type="submit" disabled={!groupName.trim() || groupName.trim() === settings.group_name} className="btn btn-primary">
            <Save className="size-4" aria-hidden="true" /> Salvar
          </button>
        </form>
        <p role="status" className={`mt-2 px-1 text-xs font-medium empty:hidden ${groupMsg?.error ? 'text-rose-300' : 'text-emerald-300'}`}>{groupMsg?.text}</p>
      </section>

      <section aria-labelledby="sec-members">
        <h2 id="sec-members" className="mb-3 px-1 text-sm font-semibold uppercase tracking-wider text-slate-400">
          Membros ({members.length})
        </h2>
        <ul className="space-y-3">
          {members.map((m) => (
            <MemberRow
              key={`${m.id}-${m.name}-${m.pix_key}-${m.active}`}
              member={m}
              usage={usage[m.name] ?? 0}
              hasPin={pinIds.has(m.id)}
              onSave={saveMember}
              onDelete={deleteMember}
              onResetPin={resetPin}
            />
          ))}
        </ul>

        <form onSubmit={addMember} className="glass mt-4 space-y-3 rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-slate-200">Adicionar membro</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome" htmlFor="new-name">
              <input id="new-name" name="nome" autoComplete="off" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ex.: Mariana…" className="input" />
            </Field>
            <Field label="Chave Pix" htmlFor="new-pix">
              <input id="new-pix" name="pix" autoComplete="off" spellCheck={false} value={newPix} onChange={(e) => setNewPix(e.target.value)} placeholder="Opcional…" className="input" />
            </Field>
          </div>
          <button type="submit" disabled={!newName.trim()} className="btn btn-primary w-full sm:w-auto">
            <Plus className="size-4" aria-hidden="true" /> Adicionar
          </button>
          <p role="status" className={`text-xs font-medium empty:hidden ${addMsg?.error ? 'text-rose-300' : 'text-emerald-300'}`}>{addMsg?.text}</p>
        </form>
      </section>
    </div>
  );
}

export default function AdminView({ auth, members, settings, onChanged, onRenamed, debts, onSettle, notify }) {
  if (!auth.ready) {
    return <div className="grid place-items-center py-24"><Spinner /></div>;
  }
  if (!auth.session) return <LoginForm signIn={auth.signIn} />;
  return (
    <AdminPanel
      session={auth.session}
      signOut={auth.signOut}
      members={members}
      settings={settings}
      onChanged={onChanged}
      onRenamed={onRenamed}
      debts={debts}
      onSettle={onSettle}
      notify={notify}
    />
  );
}
