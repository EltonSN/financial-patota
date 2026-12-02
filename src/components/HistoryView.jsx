import { useMemo, useState } from 'react';
import { Calendar, Download, Pencil, Trash2, ArrowRight, Receipt } from 'lucide-react';
import { EmptyState } from './ui';
import { formatBRL, formatDate, formatDateTime } from '../lib/format';
import { downloadCsv } from '../lib/export';

const FILTERS = [
  { id: 'all', label: 'Tudo' },
  { id: 'expense', label: 'Despesas' },
  { id: 'settlement', label: 'Pagamentos' },
];

/** Quem pode mexer no lançamento: o autor (ou o pagador, em lançamentos antigos) e o admin. */
const canManage = (exp, user, isAdmin) =>
  isAdmin || (Boolean(user) && (exp.createdBy ?? exp.payer) === user);

export default function HistoryView({ expenses, user, isAdmin, onDelete, onEdit }) {
  const [filter, setFilter] = useState('all');

  const list = useMemo(() => {
    const filtered = expenses.filter((e) =>
      filter === 'all' ? true : filter === 'settlement' ? e.isSettlement : !e.isSettlement,
    );
    return [...filtered].reverse();
  }, [expenses, filter]);

  const remove = (exp) => {
    if (window.confirm(`Apagar “${exp.title}” (${formatBRL(exp.amount)})? Essa ação não pode ser desfeita.`)) {
      onDelete(exp.id);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Extrato</h1>
          <p className="mt-1 text-sm text-slate-400">{expenses.length} registros no total</p>
        </div>
        <button
          type="button"
          onClick={() => downloadCsv(list)}
          disabled={list.length === 0}
          className="btn btn-ghost min-h-9 text-xs"
        >
          <Download className="size-4" aria-hidden="true" /> Exportar CSV
        </button>
        <div role="group" aria-label="Filtrar extrato" className="glass flex gap-1 rounded-2xl p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`min-h-9 rounded-xl px-3 text-xs font-semibold transition-colors duration-200 ${
                filter === f.id ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>

      {list.length === 0 ? (
        <EmptyState icon={Receipt} title="Nada por aqui">
          Nenhum registro encontrado para este filtro.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {list.map((exp, i) => {
            const manage = canManage(exp, user, isAdmin);
            const author = exp.createdBy ?? exp.payer;
            return (
              <li
                key={exp.id}
                style={{ animationDelay: `${Math.min(i, 8) * 40}ms`, contentVisibility: 'auto', containIntrinsicSize: 'auto 120px' }}
                className={`glass animate-rise relative rounded-2xl p-4 ${exp.isSettlement ? 'ring-1 ring-emerald-300/20' : ''}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className={`truncate font-semibold ${exp.isSettlement ? 'text-emerald-300' : 'text-slate-100'}`}>
                      {exp.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatDateTime(exp.dateAdded)} · lançado por <span translate="no">{author}</span>
                    </p>
                  </div>
                  <span className="tnum shrink-0 text-lg font-extrabold">{formatBRL(exp.amount)}</span>
                </div>

                <div className="mt-2 text-sm text-slate-400" translate="no">
                  {exp.isSettlement ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-emerald-300">{exp.payer}</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                      <span className="font-medium text-slate-200">{exp.involved[0]}</span>
                    </span>
                  ) : (
                    <span>
                      <span className="font-medium text-slate-200">{exp.payer}</span> pagou ·{' '}
                      {exp.sharesCents
                        ? `divisão personalizada entre ${exp.involved.length}`
                        : `dividido entre ${exp.involved.length} ${exp.involved.length === 1 ? 'pessoa' : 'pessoas'}`}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  {exp.dueDate && !exp.isSettlement ? (
                    <span className="chip text-rose-200">
                      <Calendar className="size-3" aria-hidden="true" /> Pagar até {formatDate(exp.dueDate)}
                    </span>
                  ) : (
                    <span />
                  )}
                  {manage && (
                    <div className="flex gap-1">
                      {!exp.isSettlement && (
                        <button
                          type="button"
                          onClick={() => onEdit(exp)}
                          aria-label={`Editar ${exp.title}`}
                          className="grid size-10 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => remove(exp)}
                        aria-label={`Apagar ${exp.title}`}
                        className="grid size-10 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
