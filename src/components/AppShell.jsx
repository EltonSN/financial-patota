import { useState } from 'react';
import { PiggyBank, PlusCircle, List, Settings, LogOut, Plane, CalendarClock } from 'lucide-react';
import { TRIP_ROUTES } from '../hooks/useRoute';
import { Avatar } from './ui';
import Footer from './Footer';

const NAV = [
  { route: 'dividas', label: 'Dívidas', icon: PiggyBank },
  { route: 'lancar', label: 'Lançar', icon: PlusCircle },
  { route: 'historico', label: 'Histórico', icon: List },
  { route: 'admin', label: 'Admin', icon: Settings },
];

const TRIP_NAV = [
  { route: 'viagens', label: 'Viagens', icon: Plane },
  { route: 'parcelas', label: 'Minhas parcelas', icon: CalendarClock },
];

/** Alternador entre os dois espaços: Patota (dívidas do grupo) e PatoTrip (viagens). */
function SpaceSwitch({ space }) {
  const items = [
    { id: 'patota', label: 'Patotinha', href: '#/dividas', icon: PiggyBank },
    { id: 'trip', label: 'PatoTrip', href: '#/viagens', icon: Plane },
  ];
  return (
    <nav aria-label="Espaço" className="glass flex gap-1 rounded-2xl p-1">
      {items.map(({ id, label, href, icon: Icon }) => (
        <a
          key={id}
          href={href}
          aria-current={space === id ? 'true' : undefined}
          className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors duration-200 ${
            space === id ? 'bg-black/60 text-white ring-1 ring-white/10' : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          <Icon className={`size-4 ${space === id ? 'text-rose-400' : ''}`} aria-hidden="true" />
          {label}
        </a>
      ))}
    </nav>
  );
}

export function Logo({ className = 'size-11' }) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-white/[0.06] ring-1 ring-white/15 ${className}`}
    >
      {failed ? (
        <span className="text-lg font-extrabold text-slate-100" aria-hidden="true">
          P
        </span>
      ) : (
        <img
          src="/img/logo.png"
          alt=""
          width="64"
          height="64"
          className="size-full rounded-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export function Backdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 bg-[var(--app-bg)]"
      style={{ backgroundImage: 'var(--backdrop-image)' }}
    />
  );
}

export default function AppShell({ route, user, hasAccount, groupName, onSwitchUser, children }) {
  const skip = (e) => {
    e.preventDefault();
    const main = document.getElementById('conteudo');
    main?.focus();
    main?.scrollIntoView();
  };

  const space = TRIP_ROUTES.includes(route) ? 'trip' : 'patota';

  const links = (vertical) =>
    (space === 'trip' ? TRIP_NAV : vertical ? NAV : NAV.filter((n) => n.route !== 'admin')).map(({ route: r, label, icon: Icon }) => {
      const active = route === r;
      return (
        <a
          key={r}
          href={`#/${r}`}
          aria-current={active ? 'page' : undefined}
          className={
            vertical
              ? `flex min-h-11 items-center gap-3 rounded-xl px-4 text-sm font-semibold transition-colors duration-200 ${
                  active
                    ? 'bg-black/50 text-white ring-1 ring-white/10'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
                }`
              : `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-colors duration-200 ${
                  active ? 'bg-black/60 text-white ring-1 ring-white/10' : 'text-slate-400 hover:text-slate-100'
                }`
          }
        >
          <Icon className={`size-5 ${active ? 'text-rose-400' : ''}`} aria-hidden="true" />
          {label}
        </a>
      );
    });

  return (
    <div className="relative min-h-dvh">
      <Backdrop />
      <a
        href="#conteudo"
        onClick={skip}
        className="sr-only z-[70] rounded-lg bg-rose-500 px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Pular para o conteúdo
      </a>

      <div className="mx-auto flex w-full max-w-6xl gap-8 px-4 lg:px-8">
        {/* Sidebar (desktop) */}
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col justify-between py-8 lg:flex">
          <div>
            <a
              href="#/inicio"
              aria-label={`${groupName}: ir para a tela inicial`}
              className="mb-8 flex items-center gap-3 rounded-2xl px-1 transition-opacity hover:opacity-80"
            >
              <Logo />
              <p translate="no" className="font-brand text-2xl font-normal uppercase leading-none tracking-wide">
                {groupName}
              </p>
            </a>
            <div className="mb-3">
              <SpaceSwitch space={space} />
            </div>
            <nav aria-label="Principal" className="glass flex flex-col gap-1 rounded-2xl p-2">
              {links(true)}
            </nav>
          </div>
          {user && (
            <div className="glass flex items-center gap-3 rounded-2xl p-3">
              <Avatar name={user} />
              {hasAccount ? (
                <a href="#/conta" aria-label="Abrir configurações" className="min-w-0 flex-1 rounded-lg transition-opacity hover:opacity-80">
                  <p className="text-xs text-slate-400">Configurações</p>
                  <p className="truncate text-sm font-semibold" translate="no">
                    {user}
                  </p>
                </a>
              ) : (
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-slate-400">Acessando como</p>
                  <p className="truncate text-sm font-semibold" translate="no">
                    {user}
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={onSwitchUser}
                aria-label="Trocar perfil"
                title="Trocar perfil"
                className="grid size-10 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <LogOut className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </aside>

        <div className="min-w-0 flex-1">
          {/* Header (mobile) */}
          <header className="flex items-center justify-between gap-3 pb-1 pt-[max(1rem,env(safe-area-inset-top))] lg:hidden">
            <a href="#/inicio" aria-label={`${groupName}: ir para a tela inicial`} className="flex min-w-0 items-center gap-2.5 transition-opacity hover:opacity-80">
              <Logo className="size-11" />
              <h1 translate="no" className="font-brand min-w-0 truncate text-xl font-normal uppercase leading-none tracking-wide">
                {groupName}
              </h1>
            </a>
            {user && hasAccount ? (
              <a
                href="#/conta"
                aria-label={`Configurações de ${user}`}
                className="glass flex h-11 min-w-0 max-w-[48%] items-center gap-2 rounded-full py-1 pl-1 pr-3.5 transition-colors hover:bg-white/10"
              >
                <Avatar name={user} size="sm" />
                <span translate="no" className="min-w-0 truncate text-sm font-semibold">{user}</span>
              </a>
            ) : user ? (
              <button
                type="button"
                onClick={onSwitchUser}
                aria-label={`Trocar perfil (atual: ${user})`}
                className="glass flex h-11 min-w-0 max-w-[48%] items-center gap-2 rounded-full py-1 pl-1 pr-3.5 transition-colors hover:bg-white/10"
              >
                <Avatar name={user} size="sm" />
                <span translate="no" className="min-w-0 truncate text-sm font-semibold">{user}</span>
              </button>
            ) : (
              <span className="size-11" />
            )}
          </header>
          <div className="pt-3 lg:hidden">
            <SpaceSwitch space={space} />
          </div>

          <main id="conteudo" tabIndex={-1} className="pt-5 outline-none lg:pt-10">
            {children}
          </main>
          <Footer className="pb-32 pt-10 lg:pb-8" />
        </div>
      </div>

      {/* Bottom nav (mobile) */}
      <nav
        aria-label="Principal"
        className="glass-strong fixed inset-x-4 bottom-3 z-40 mx-auto flex max-w-md gap-1 rounded-full p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        {links(false)}
      </nav>
    </div>
  );
}
