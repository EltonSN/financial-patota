import { useContext, useEffect, useRef, useState } from 'react';
import { AvatarContext } from './avatarContext';

export function Avatar({ name = '?', size = 'md' }) {
  const photos = useContext(AvatarContext);
  const url = photos[name];
  const [failed, setFailed] = useState(null); // URL que falhou ao carregar
  const dim = size === 'lg' ? 'size-14 text-xl' : size === 'xl' ? 'size-24 text-4xl' : size === 'sm' ? 'size-8 text-xs' : 'size-10 text-sm';
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-white/[0.08] font-bold text-slate-100 ring-1 ring-white/10 ${dim}`}
    >
      {url && failed !== url ? (
        <img src={url} alt="" className="size-full object-cover" onError={() => setFailed(url)} />
      ) : (
        name.trim().charAt(0).toUpperCase() || '?'
      )}
    </span>
  );
}

export function Spinner({ label = 'Carregando…' }) {
  return (
    <div role="status" className="flex flex-col items-center gap-4">
      <div className="size-12 animate-spin rounded-full border-4 border-white/10 border-t-rose-300" />
      <p className="text-sm font-medium text-slate-400">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="glass animate-rise rounded-3xl p-8 text-center">
      {Icon && (
        <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-emerald-400/10 ring-1 ring-emerald-300/20">
          <Icon className="size-7 text-emerald-300" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-lg font-semibold text-slate-100">{title}</h3>
      {children && <p className="mx-auto mt-1 max-w-sm text-pretty text-sm text-slate-400">{children}</p>}
    </div>
  );
}

export function Field({ label, htmlFor, error, hint, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
      {error && (
        <p id={`${htmlFor}-error`} className="mt-1.5 text-xs font-medium text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

/** Modal acessível: Esc fecha, trava o scroll do fundo, foca o primeiro campo. */
export function Modal({ title, onClose, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector('input, button')?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade items-end justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="glass-strong max-h-[92dvh] w-full max-w-md animate-sheet overflow-y-auto overscroll-contain rounded-t-[2rem] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:animate-pop sm:rounded-[2rem]"
      >
        {children}
      </div>
    </div>
  );
}

export function Toast({ toast }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-28 z-[60] flex justify-center px-4 lg:bottom-8"
    >
      {toast && (
        <div
          key={toast.id}
          className={`glass-strong animate-pop rounded-full px-5 py-3 text-sm font-semibold shadow-xl ${
            toast.kind === 'error' ? 'text-rose-200' : 'text-emerald-200'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
