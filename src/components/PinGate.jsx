import { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock } from 'lucide-react';
import { Field, Spinner } from './ui';
import { Logo, Backdrop } from './AppShell';
import Footer from './Footer';
import { MemberGrid } from './ProfilePicker';
import { PIN_MIN, cleanPin, isValidPin, pinErrorMessage } from '../lib/pin';

const pinInputProps = {
  type: 'password',
  inputMode: 'numeric',
  autoComplete: 'off',
  spellCheck: false,
  maxLength: 12,
  className: 'input tnum text-center text-2xl tracking-[0.5em]',
};

function LoginStep({ onLogin, onSetup, expected }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!isValidPin(pin)) return setError(pinErrorMessage('invalid_format'));
    setBusy(true);
    setError('');
    const res = await onLogin(pin);
    // Sucesso: o App troca de tela sozinho. Só trata erro aqui.
    if (!res.ok) {
      setError(pinErrorMessage(res.error));
      setPin('');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label={expected ? `PIN de ${expected}` : 'Seu PIN'} htmlFor="pin-login">
        <input
          id="pin-login"
          name="pin"
          autoFocus
          value={pin}
          onChange={(e) => setPin(cleanPin(e.target.value))}
          aria-describedby="pin-login-error"
          {...pinInputProps}
        />
      </Field>
      <div id="pin-login-error" role="alert" className="text-sm font-medium text-rose-300 empty:hidden">{error}</div>
      <button type="submit" disabled={busy || pin.length < PIN_MIN} className="btn btn-primary w-full">
        <Lock className="size-4" aria-hidden="true" /> {busy ? 'Verificando…' : 'Entrar'}
      </button>
      <button type="button" onClick={onSetup} className="flex min-h-11 w-full items-center justify-center gap-2 text-sm font-medium text-slate-300 transition-colors hover:text-white">
        <KeyRound className="size-4" aria-hidden="true" /> Primeiro acesso? Criar meu PIN
      </button>
    </form>
  );
}

function SetupStep({ candidates, onSetup, onBack }) {
  const [list, setList] = useState(undefined); // undefined = carregando, null = falhou
  const [chosen, setChosen] = useState(null);
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    candidates().then((data) => active && setList(data));
    return () => {
      active = false;
    };
  }, [candidates]);

  const submit = async (e) => {
    e.preventDefault();
    if (!isValidPin(pin)) return setError(pinErrorMessage('invalid_format'));
    if (pin !== confirm) return setError('Os PINs não conferem.');
    setBusy(true);
    setError('');
    const res = await onSetup(chosen.id, pin);
    if (!res.ok) {
      setError(pinErrorMessage(res.error));
      setBusy(false);
    }
  };

  if (list === undefined) return <div className="grid place-items-center py-8"><Spinner /></div>;

  if (!chosen) {
    return (
      <div className="space-y-4">
        <p className="text-center text-sm text-slate-300">Quem é você? Só aparecem perfis que ainda não têm PIN.</p>
        {list === null ? (
          <p role="alert" className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center text-sm text-rose-300">{pinErrorMessage('network')}</p>
        ) : list.length === 0 ? (
          <p className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center text-sm text-slate-300">
            Todos os perfis já têm PIN. Se esqueceu o seu, peça um reset ao administrador.
          </p>
        ) : (
          <MemberGrid members={list} onPick={setChosen} />
        )}
        <button type="button" onClick={onBack} className="flex min-h-11 w-full items-center justify-center gap-2 text-sm font-medium text-slate-400 transition-colors hover:text-slate-100">
          <ArrowLeft className="size-4" aria-hidden="true" /> Já tenho PIN
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-center text-sm text-slate-300">
        Criando o PIN de <strong translate="no" className="text-white">{chosen.name}</strong>. Você poderá trocá-lo depois em Configurações.
      </p>
      <Field label={`Novo PIN (${PIN_MIN} a 12 dígitos)`} htmlFor="pin-new">
        <input id="pin-new" name="novo-pin" autoFocus value={pin} onChange={(e) => setPin(cleanPin(e.target.value))} {...pinInputProps} />
      </Field>
      <Field label="Confirme o PIN" htmlFor="pin-confirm">
        <input id="pin-confirm" name="confirmar-pin" value={confirm} onChange={(e) => setConfirm(cleanPin(e.target.value))} aria-describedby="pin-setup-error" {...pinInputProps} />
      </Field>
      <div id="pin-setup-error" role="alert" className="text-sm font-medium text-rose-300 empty:hidden">{error}</div>
      <button type="submit" disabled={busy || pin.length < PIN_MIN || confirm.length < PIN_MIN} className="btn btn-primary w-full">
        <KeyRound className="size-4" aria-hidden="true" /> {busy ? 'Salvando…' : 'Salvar PIN e entrar'}
      </button>
      <button type="button" onClick={() => { setChosen(null); setPin(''); setConfirm(''); setError(''); }} className="flex min-h-11 w-full items-center justify-center gap-2 text-sm font-medium text-slate-400 transition-colors hover:text-slate-100">
        <ArrowLeft className="size-4" aria-hidden="true" /> Escolher outro perfil
      </button>
    </form>
  );
}

/** Porta do espaço da Patota: PIN identifica o membro; primeiro acesso cria o PIN. */
/** `expected`: nome já escolhido (ex.: no PatoTrip); o PIN precisa ser dessa pessoa. `onBack`: troca o link "Trocar de espaço". */
export default function PinGate({ groupName, pin, expected, onBack }) {
  const [mode, setMode] = useState('login');
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-10">
      <Backdrop />
      <section className="glass-strong w-full max-w-md animate-pop rounded-[2rem] p-6 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo className="mb-4 size-20" />
          <h1 translate="no" className="font-brand text-4xl font-normal uppercase leading-none tracking-wide">{groupName}</h1>
          <h2 className="mt-1 text-lg font-semibold text-slate-200">
            {mode === 'login' ? (expected ? `Olá, ${expected}` : 'Digite seu PIN') : 'Primeiro acesso'}
          </h2>
          <p className="mt-1 text-pretty text-sm text-slate-400">Espaço privado dos membros da Patotinha.</p>
        </div>

        {mode === 'login' ? (
          <LoginStep onLogin={(p) => pin.login(p, expected)} onSetup={() => setMode('setup')} expected={expected} />
        ) : (
          <SetupStep candidates={pin.candidates} onSetup={pin.setup} onBack={() => setMode('login')} />
        )}

        {onBack ? (
          <button type="button" onClick={onBack} className="mt-2 flex min-h-11 w-full items-center justify-center text-sm font-medium text-slate-400 transition-colors hover:text-slate-100">
            Voltar
          </button>
        ) : (
          <a href="#/inicio" className="mt-2 flex min-h-11 items-center justify-center text-sm font-medium text-slate-400 transition-colors hover:text-slate-100">
            Trocar de espaço
          </a>
        )}
      </section>
      <Footer />
    </div>
  );
}
