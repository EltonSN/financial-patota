import { Lock, PiggyBank, Plane, Settings } from 'lucide-react';
import { Logo, Backdrop } from './AppShell';
import Footer from './Footer';
import { ThemeToggle } from './AccountView';

function SpaceCard({ href, icon: Icon, title, text, badge, index }) {
  return (
    <a
      href={href}
      className="glass animate-rise flex min-h-24 items-center gap-4 rounded-2xl p-4 transition-[background-color,border-color,transform] duration-200 hover:border-rose-300/40 hover:bg-white/10 active:scale-[0.98]"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/[0.08] ring-1 ring-white/10">
        <Icon className="size-6 text-rose-300" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold">{title}</span>
        <span className="block text-pretty text-sm text-slate-400">{text}</span>
      </span>
      <span className="chip shrink-0">{badge}</span>
    </a>
  );
}

/** Tela inicial: escolha entre o espaço privado (Patota, com PIN) e o público (PatoTrip). */
export default function SpacePicker({ groupName, theme, setTheme }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-10">
      <Backdrop />
      <section className="glass-strong w-full max-w-md animate-pop rounded-[2rem] p-6 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo className="mb-4 size-24" />
          <h1 translate="no" className="font-brand text-4xl font-normal uppercase leading-none tracking-wide">{groupName}</h1>
          <h2 className="mt-1 text-lg font-semibold text-slate-200">Para onde vamos?</h2>
          <p className="mt-1 text-pretty text-sm text-slate-400">Escolha o espaço que você quer abrir.</p>
        </div>

        <div className="space-y-3">
          <SpaceCard
            href="#/dividas"
            icon={PiggyBank}
            title="Patotinha"
            text="Contas do grupo. Só para os membros."
            badge={<><Lock className="size-3" aria-hidden="true" /> PIN</>}
            index={0}
          />
          <SpaceCard
            href="#/viagens"
            icon={Plane}
            title="PatoTrip"
            text="Viagens, custos e parcelas. Aberto a convidados."
            badge="Livre"
            index={1}
          />
        </div>

        <div className="mt-5"><ThemeToggle theme={theme} setTheme={setTheme} /></div>

        <a
          href="#/admin"
          className="mt-5 flex min-h-11 items-center justify-center gap-2 text-sm font-medium text-slate-400 transition-colors hover:text-slate-100"
        >
          <Settings className="size-4" aria-hidden="true" /> Administração
        </a>
      </section>
      <Footer />
    </div>
  );
}
