import { useRef, useState } from 'react';
import { Bell, BellOff, Camera, KeyRound, LogOut, Moon, Save, Sun, Trash2 } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { squareJpeg } from '../lib/image';
import { PIN_MIN, cleanPin, isValidPin, pinErrorMessage } from '../lib/pin';
import { usePush } from '../hooks/usePush';
import { Avatar, Field } from './ui';

const ERRORS = {
  invalid_name: 'O nome precisa ter de 1 a 40 caracteres, em uma linha.',
  invalid_pix: 'A chave Pix é longa demais.',
  name_taken: 'Já existe alguém com esse nome (na Patota ou em uma viagem). Escolha outro.',
};

export function ThemeToggle({ theme, setTheme }) {
  const options = [
    { id: 'dark', label: 'Escuro', icon: Moon },
    { id: 'light', label: 'Claro', icon: Sun },
  ];
  return (
    <div role="group" aria-label="Tema" className="glass flex gap-1 rounded-2xl p-1">
      {options.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          aria-pressed={theme === id}
          onClick={() => setTheme(id)}
          className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors duration-200 ${
            theme === id ? 'bg-black/60 text-white ring-1 ring-white/10' : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          <Icon className={`size-4 ${theme === id ? 'text-rose-400' : ''}`} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

function Status({ msg }) {
  return (
    <p role="status" className={`mt-2 text-xs font-medium empty:hidden ${msg?.error ? 'text-rose-300' : 'text-emerald-300'}`}>
      {msg?.text}
    </p>
  );
}

function PhotoSection({ member, onSaved }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const path = `${member.id}.jpg`;

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setMsg(null);
    try {
      const blob = await squareJpeg(file);
      const { error } = await supabase.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
      if (error) throw error;
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      const { error: e2 } = await supabase.rpc('member_set_avatar', { p_url: `${data.publicUrl}?v=${Date.now()}` });
      if (e2) throw e2;
      await onSaved();
      setMsg({ text: 'Foto atualizada!' });
    } catch (err) {
      setMsg({ error: true, text: err.message || 'Não foi possível enviar a foto.' });
    }
    setBusy(false);
  };

  const remove = async () => {
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.rpc('member_set_avatar', { p_url: null });
    if (error) setMsg({ error: true, text: error.message });
    else {
      await supabase.storage.from('avatars').remove([path]);
      await onSaved();
      setMsg({ text: 'Foto removida.' });
    }
    setBusy(false);
  };

  return (
    <section aria-labelledby="sec-photo" className="glass rounded-2xl p-4">
      <h2 id="sec-photo" className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">Foto de perfil</h2>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={member.name} size="xl" />
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept="image/*" onChange={upload} className="sr-only" aria-label="Escolher foto" tabIndex={-1} />
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn btn-primary">
            <Camera className="size-4" aria-hidden="true" /> {busy ? 'Enviando…' : member.avatar_url ? 'Trocar foto' : 'Escolher foto'}
          </button>
          {member.avatar_url && (
            <button type="button" disabled={busy} onClick={remove} className="btn btn-danger">
              <Trash2 className="size-4" aria-hidden="true" /> Remover
            </button>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">A foto aparece para quem usa o app, inclusive convidados do PatoTrip.</p>
      <Status msg={msg} />
    </section>
  );
}

function ProfileSection({ member, onSaved, notify }) {
  const [name, setName] = useState(member.name);
  const [pix, setPix] = useState(member.pix_key ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const dirty = name.trim() !== member.name || pix.trim() !== (member.pix_key ?? '');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { data, error } = await supabase.rpc('member_update_profile', { p_name: name, p_pix_key: pix });
    if (error || !data?.ok) {
      setMsg({ error: true, text: ERRORS[data?.error] ?? 'Não foi possível salvar. Tente novamente.' });
    } else {
      await onSaved();
      setMsg({ text: 'Dados salvos!' });
      notify('Dados salvos!');
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} aria-labelledby="sec-profile" className="glass space-y-4 rounded-2xl p-4">
      <h2 id="sec-profile" className="text-sm font-semibold uppercase tracking-wider text-slate-400">Seus dados</h2>
      <Field label="Nome de exibição" htmlFor="acc-name" hint="Muda também no histórico e nas viagens.">
        <input id="acc-name" name="nome" autoComplete="nickname" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} className="input" translate="no" />
      </Field>
      <Field label="Chave Pix" htmlFor="acc-pix" hint="Quem vai pagar você copia esta chave.">
        <input
          id="acc-pix"
          name="pix"
          autoComplete="off"
          spellCheck={false}
          maxLength={140}
          value={pix}
          onChange={(e) => setPix(e.target.value)}
          placeholder="CPF, e-mail, telefone ou chave aleatória…"
          className="input"
        />
      </Field>
      <button type="submit" disabled={!dirty || busy || !name.trim()} className="btn btn-primary w-full sm:w-auto">
        <Save className="size-4" aria-hidden="true" /> {busy ? 'Salvando…' : 'Salvar'}
      </button>
      <Status msg={msg} />
    </form>
  );
}

const pinField = {
  type: 'password',
  inputMode: 'numeric',
  autoComplete: 'off',
  spellCheck: false,
  maxLength: 12,
  className: 'input tnum',
};

function PinSection({ notify }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (!isValidPin(next)) return setMsg({ error: true, text: pinErrorMessage('invalid_format') });
    if (next !== confirm) return setMsg({ error: true, text: 'Os PINs não conferem.' });
    setBusy(true);
    const { data, error } = await supabase.rpc('pin_change', { p_current: current, p_new: next });
    setBusy(false);
    if (error || !data?.ok) return setMsg({ error: true, text: pinErrorMessage(error ? 'network' : data?.error) });
    setCurrent('');
    setNext('');
    setConfirm('');
    setMsg({ text: 'PIN alterado!' });
    notify('PIN alterado!');
  };

  return (
    <form onSubmit={submit} aria-labelledby="sec-pin" className="glass space-y-4 rounded-2xl p-4">
      <h2 id="sec-pin" className="text-sm font-semibold uppercase tracking-wider text-slate-400">Alterar PIN</h2>
      <Field label="PIN atual" htmlFor="pin-current">
        <input id="pin-current" name="pin-atual" value={current} onChange={(e) => setCurrent(cleanPin(e.target.value))} {...pinField} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Novo PIN (${PIN_MIN} a 12 dígitos)`} htmlFor="pin-next">
          <input id="pin-next" name="novo-pin" value={next} onChange={(e) => setNext(cleanPin(e.target.value))} {...pinField} />
        </Field>
        <Field label="Confirme o novo PIN" htmlFor="pin-next2">
          <input id="pin-next2" name="confirmar-pin" value={confirm} onChange={(e) => setConfirm(cleanPin(e.target.value))} {...pinField} />
        </Field>
      </div>
      <button type="submit" disabled={busy || current.length < PIN_MIN || next.length < PIN_MIN || confirm.length < PIN_MIN} className="btn btn-primary w-full sm:w-auto">
        <KeyRound className="size-4" aria-hidden="true" /> {busy ? 'Salvando…' : 'Alterar PIN'}
      </button>
      <Status msg={msg} />
      <p className="text-xs text-slate-500">Esqueceu o PIN? Peça um reset ao administrador.</p>
    </form>
  );
}

const PUSH_ERRORS = {
  denied: 'A permissão foi negada. Libere as notificações deste site nas configurações do navegador.',
  server: 'Não foi possível registrar este aparelho. Tente novamente.',
  failed: 'Não foi possível alterar as notificações agora. Tente novamente.',
};

function NotificationsSection() {
  const { support, configured, checked, enabled, busy, error, denied, enable, disable } = usePush();

  let note = null;
  if (support === 'ios_install') note = 'No iPhone, instale o app primeiro: no Safari, toque em Compartilhar › Adicionar à Tela de Início e abra por lá.';
  else if (support === 'unsupported') note = 'Este navegador não oferece notificações.';
  else if (support === 'dev') note = 'Disponível apenas no app publicado.';
  else if (!configured) note = 'As notificações ainda não foram configuradas neste ambiente.';
  else if (denied) note = PUSH_ERRORS.denied;

  const canToggle = !note && checked;

  return (
    <section aria-labelledby="sec-notif" className="glass space-y-3 rounded-2xl p-4">
      <h2 id="sec-notif" className="text-sm font-semibold uppercase tracking-wider text-slate-400">Notificações</h2>
      <p className="text-sm text-slate-300">
        Receba um aviso neste aparelho quando surgir uma cobrança, um pagamento de dívida for registrado ou uma parcela do PatoTrip for marcada ou confirmada.
      </p>
      {canToggle && (
        <button type="button" disabled={busy} onClick={enabled ? disable : enable} aria-pressed={enabled} className={`btn w-full sm:w-auto ${enabled ? 'btn-ghost' : 'btn-primary'}`}>
          {enabled ? <BellOff className="size-4" aria-hidden="true" /> : <Bell className="size-4" aria-hidden="true" />}
          {busy ? 'Aguarde…' : enabled ? 'Desativar notificações' : 'Ativar notificações'}
        </button>
      )}
      {canToggle && enabled && <p className="text-xs font-medium text-emerald-300">Ativadas neste aparelho.</p>}
      {note && <p role="status" className="text-xs font-medium text-slate-400">{note}</p>}
      {error && <p role="alert" className="text-xs font-medium text-rose-300">{PUSH_ERRORS[error]}</p>}
      <p className="text-xs text-slate-500">A configuração vale só para este aparelho. Em outro celular, ative por lá.</p>
    </section>
  );
}

/** Configurações do membro logado com PIN: foto, nome, Pix, PIN e tema. */
export default function AccountView({ member, theme, setTheme, onSaved, onLogout, notify }) {
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Configurações</h1>
        <p className="mt-1 text-sm text-slate-400">Seu perfil na Patota.</p>
      </header>

      <PhotoSection member={member} onSaved={onSaved} />
      <ProfileSection member={member} onSaved={onSaved} notify={notify} />
      <PinSection notify={notify} />
      <NotificationsSection />

      <section aria-labelledby="sec-theme" className="space-y-3">
        <h2 id="sec-theme" className="px-1 text-sm font-semibold uppercase tracking-wider text-slate-400">Aparência</h2>
        <ThemeToggle theme={theme} setTheme={setTheme} />
      </section>

      <button type="button" onClick={onLogout} className="btn btn-ghost w-full sm:w-auto">
        <LogOut className="size-4" aria-hidden="true" /> Sair da PatotaFin
      </button>
    </div>
  );
}
