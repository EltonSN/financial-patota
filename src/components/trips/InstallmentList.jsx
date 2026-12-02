import { useState } from 'react';
import { formatDate } from '../../lib/format';
import { Money, PixButton, StatusBadge } from './shared';
import { installmentAction, monthLabel } from './tripHelpers';

/** Agrupa parcelas por mês de vencimento (mantém a ordem recebida). */
function groupByMonth(rows) {
  const groups = [];
  for (const row of rows) {
    const key = row.dueDate ? row.dueDate.slice(0, 7) : 'sem-data';
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) {
      g = { key, label: monthLabel(row.dueDate), rows: [] };
      groups.push(g);
    }
    g.rows.push(row);
  }
  return groups;
}

function Row({ row, user, onSet, pixOf, notify, showTrip }) {
  const [busy, setBusy] = useState(false);
  const { cost, trip, number, cents, dueDate, status, overdue } = row;
  const action = installmentAction({ cost, member: user, status, user });
  const kind = status === 'pending' && overdue ? 'overdue' : status;

  const act = async () => {
    setBusy(true);
    await onSet(cost, user, number, action.next);
    setBusy(false);
  };

  return (
    <li className="space-y-3 rounded-2xl bg-white/[0.04] p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{cost.title}</p>
          <p className="mt-0.5 text-xs text-slate-400">
            {showTrip && <span translate="no">{trip.name} · </span>}
            Parcela {number}/{cost.installments}
            {dueDate && ` · vence ${formatDate(dueDate)}`}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Pagar a <span translate="no" className="text-slate-300">{cost.payer}</span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <Money cents={cents} className="text-lg font-extrabold" />
          <div className="mt-1">
            <StatusBadge kind={kind} />
          </div>
        </div>
      </div>
      {(action || (status !== 'paid' && pixOf)) && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {status !== 'paid' && <PixButton pix={pixOf?.(cost.payer)} name={cost.payer} notify={notify} />}
          {action && (
            <button
              type="button"
              disabled={busy}
              onClick={act}
              className={`btn min-h-11 text-xs ${action.primary ? 'btn-primary' : 'btn-ghost'}`}
            >
              {busy ? 'Salvando…' : action.label}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/** Parcelas do usuário agrupadas por mês, com o valor a pagar em cada mês. */
export default function InstallmentList({ rows, user, onSet, pixOf, notify, showTrip = false }) {
  return (
    <div className="space-y-5">
      {groupByMonth(rows).map((g) => {
        const open = g.rows.filter((r) => r.status !== 'paid').reduce((s, r) => s + r.cents, 0);
        return (
          <section key={g.key} aria-label={g.label}>
            <header className="mb-2 flex items-baseline justify-between gap-3 px-1">
              <h3 className="text-sm font-semibold text-slate-200">{g.label}</h3>
              <p className="text-xs text-slate-400">
                {open > 0 ? (
                  <>
                    A pagar: <Money cents={open} className="font-bold text-slate-100" />
                  </>
                ) : (
                  'Tudo pago'
                )}
              </p>
            </header>
            <ul className="space-y-2">
              {g.rows.map((r) => (
                <Row
                  key={`${r.cost.id}-${r.number}`}
                  row={r}
                  user={user}
                  onSet={onSet}
                  pixOf={pixOf}
                  notify={notify}
                  showTrip={showTrip}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
