import { Lock, Settings } from 'lucide-react';
import { Avatar } from './ui';
import { Logo, Backdrop } from './AppShell';
import Footer from './Footer';

/** Grade de nomes para escolher (perfil da viagem, primeiro acesso do PIN). */
export function MemberGrid({ members, onPick }) {
  return (
    <ul className="grid grid-cols-2 gap-3">
      {members.map((m, i) => (
        <li key={m.id} className="animate-rise" style={{ animationDelay: `${i * 40}ms` }}>
          <button
            type="button"
            onClick={() => onPick(m)}
            className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 text-left font-semibold transition-[background-color,border-color,transform] duration-200 hover:border-rose-300/40 hover:bg-white/10 active:scale-[0.98]"
          >
            <Avatar name={m.name} size="sm" />
            <span className="min-w-0 flex-1 truncate" translate="no">{m.name}</span>
            {m.locked && <Lock className="size-3.5 shrink-0 text-slate-500" aria-label="Pede PIN" />}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** "Quem é você?" do PatoTrip (espaço público: sem PIN). */
export default function ProfilePicker({ members, groupName, onPick, emptyText }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-10">
      <Backdrop />

      <section className="glass-strong w-full max-w-md animate-pop rounded-[2rem] p-6 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo className="mb-4 size-24" />
          <h1 translate="no" className="font-brand text-4xl font-normal uppercase leading-none tracking-wide">{groupName}</h1>
          <h2 className="mt-1 text-lg font-semibold text-slate-200">Quem é você?</h2>
          <p className="mt-1 text-pretty text-sm text-slate-400">
            Escolha seu nome para ver só as suas viagens e parcelas. Membros da Patota (<Lock className="inline size-3" aria-hidden="true" />) entram com PIN.
          </p>
        </div>

        {members.length === 0 ? (
          <p className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center text-sm text-slate-300">
            {emptyText}
          </p>
        ) : (
          <MemberGrid members={members} onPick={onPick} />
        )}

        <div className="mt-5 flex items-center justify-center gap-6 text-sm font-medium text-slate-400">
          <a href="#/inicio" className="flex min-h-11 items-center transition-colors hover:text-slate-100">Trocar de espaço</a>
          <a href="#/admin" className="flex min-h-11 items-center gap-2 transition-colors hover:text-slate-100">
            <Settings className="size-4" aria-hidden="true" /> Administração
          </a>
        </div>
      </section>
      <Footer />
    </div>
  );
}
