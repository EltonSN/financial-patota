import { useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Clock, Copy, UserCheck, Circle, CircleDot } from 'lucide-react';
import { formatCents } from '../../lib/format';

const STATUS = {
  responsible: { label: 'Responsável', icon: UserCheck, cls: 'border-white/10 bg-white/5 text-slate-300' },
  paid: { label: 'Pago', icon: CheckCircle2, cls: 'border-emerald-300/25 bg-emerald-400/10 text-emerald-300' },
  claimed: { label: 'Aguardando confirmação', icon: Clock, cls: 'border-white/15 bg-white/10 text-slate-100' },
  overdue: { label: 'Em atraso', icon: AlertTriangle, cls: 'border-rose-300/30 bg-rose-500/15 text-rose-200' },
  partial: { label: 'Parcial', icon: CircleDot, cls: 'border-white/10 bg-white/5 text-slate-300' },
  pending: { label: 'Pendente', icon: Circle, cls: 'border-white/10 bg-white/5 text-slate-400' },
};

/** Selo de status: sempre ícone + texto (nunca só cor). */
export function StatusBadge({ kind, label }) {
  const { label: text, icon: Icon, cls } = STATUS[kind] ?? STATUS.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${cls}`}>
      <Icon className="size-3.5" aria-hidden="true" />
      {label ?? text}
    </span>
  );
}

/** Barra de progresso: pago (verde), aguardando confirmação (claro) e o que falta (vazio). */
export function ProgressBar({ paid, claimed = 0, total, label }) {
  const pct = (v) => (total > 0 ? Math.min(100, (v / total) * 100) : 0);
  return (
    <div
      role="img"
      aria-label={label ?? `${Math.round(pct(paid))}% quitado`}
      className="flex h-2 w-full overflow-hidden rounded-full bg-white/10"
    >
      <div className="h-full bg-emerald-400/80 transition-[width] duration-500" style={{ width: `${pct(paid)}%` }} />
      <div className="h-full bg-white/45 transition-[width] duration-500" style={{ width: `${pct(claimed)}%` }} />
    </div>
  );
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function PixButton({ pix, name, notify }) {
  const [done, setDone] = useState(false);
  if (!pix) return <span className="text-xs text-slate-500">Pix não cadastrado</span>;
  const copy = async () => {
    const ok = await copyText(pix);
    notify(ok ? 'Chave Pix copiada!' : 'Não foi possível copiar. Selecione e copie manualmente.', ok ? 'ok' : 'error');
    if (ok) {
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    }
  };
  return (
    <button type="button" onClick={copy} className="btn btn-ghost min-h-11 !px-3 text-xs" aria-label={`Copiar chave Pix de ${name}`}>
      {done ? <Check className="size-4 text-emerald-300" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
      {done ? 'Copiada' : 'Copiar Pix'}
    </button>
  );
}

export function Money({ cents, className = '' }) {
  return <span className={`tnum ${className}`}>{formatCents(cents)}</span>;
}
