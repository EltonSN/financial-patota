import { useState } from 'react';
import { ChevronDown, ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { Avatar } from '../ui';
import { categoryLabel, costProgress, installmentsFor, memberStatus, todayISO } from '../../lib/trips';
import { formatCents, formatDate } from '../../lib/format';
import { Money, PixButton, ProgressBar, StatusBadge } from './shared';
import { CATEGORY_ICONS, installmentAction } from './tripHelpers';

function Schedule({ cost, member, user, onSet }) {
  const [busy, setBusy] = useState(null);
  const rows = installmentsFor(cost, member, todayISO());

  const act = async (row, action) => {
    setBusy(row.number);
    await onSet(cost, member, row.number, action.next);
    setBusy(null);
  };

  return (
    <ul className="mt-2 space-y-1.5" aria-label={`Parcelas de ${member}`}>
      {rows.map((row) => {
        const action = installmentAction({ cost, member, status: row.status, user });
        return (
          <li key={row.number} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl bg-white/[0.05] px-3 py-2 text-sm">
            <div className="min-w-0">
              <p className="tnum font-medium">
                {row.number}/{cost.installments} · {formatCents(row.cents)}
              </p>
              {row.dueDate && <p className="text-xs text-slate-500">vence {formatDate(row.dueDate)}</p>}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <StatusBadge kind={row.status === 'pending' && row.overdue ? 'overdue' : row.status} />
              {action && (
                <button
                  type="button"
                  disabled={busy === row.number}
                  onClick={() => act(row, action)}
                  className="btn btn-ghost min-h-11 whitespace-nowrap text-xs"
                >
                  {busy === row.number ? 'Salvando…' : action.label}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function MemberRow({ cost, member, user, onSet }) {
  const [open, setOpen] = useState(false);
  const status = memberStatus(cost, member);
  const rows = installmentsFor(cost, member);
  const monthly = rows[0]?.cents ?? 0;
  const share = cost.shares[member] ?? 0;
  const id = `sched-${cost.id}-${member.replace(/\W/g, '')}`;
  const isPayer = member === cost.payer;
  // O selo mais largo ("Aguardando confirmação") vai abaixo do nome; os demais ficam à direita.
  const stacked = status.kind === 'claimed';
  const badge = <StatusBadge kind={status.kind} label={status.kind === 'partial' ? `${status.paid}/${status.total} pagas` : undefined} />;

  return (
    <li className="rounded-2xl bg-white/[0.04]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors hover:bg-white/[0.04]"
      >
        <Avatar name={member} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold" translate="no">
            {member}
            {member === user && <span className="font-normal text-slate-400"> (você)</span>}
          </p>
          <p className="tnum text-xs text-slate-400">
            {isPayer
              ? `Parte: ${formatCents(share)}`
              : cost.installments > 1
                ? `${formatCents(monthly)}/mês · ${status.total}x`
                : formatCents(share)}
          </p>
          {stacked && <span className="mt-1.5 inline-flex">{badge}</span>}
        </div>
        {!stacked && <span className="shrink-0">{badge}</span>}
        {!isPayer && <ChevronDown aria-hidden="true" className={`size-4 shrink-0 text-slate-500 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />}
      </button>
      {!isPayer && (
        <div id={id} inert={!open} className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
          <div className="min-h-0 overflow-hidden px-3">
            <div className="pb-3">
              <Schedule cost={cost} member={member} user={user} onSet={onSet} />
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

export default function CostCard({ cost, user, pixOf, notify, onSet, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const Icon = CATEGORY_ICONS[cost.category] ?? CATEGORY_ICONS.outros;
  const progress = costProgress(cost);
  const people = Object.keys(cost.shares).sort(
    (a, b) => Number(b === cost.payer) - Number(a === cost.payer) || a.localeCompare(b, 'pt-BR'),
  );
  const equalPart = people.length ? Math.round(cost.amountCents / people.length) : 0;
  const perMonth = cost.installments > 1 ? Math.round(equalPart / cost.installments) : 0;
  const panel = `cost-${cost.id}`;
  const canManage = user === cost.payer || user === cost.createdBy;

  return (
    <li className="glass animate-rise rounded-3xl">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start gap-3 rounded-3xl p-4 text-left transition-colors hover:bg-white/[0.03]"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/[0.07] ring-1 ring-white/10">
          <Icon className="size-5 text-slate-200" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="min-w-0 text-pretty font-semibold leading-snug">{cost.title}</h3>
            <Money cents={cost.amountCents} className="shrink-0 text-lg font-extrabold" />
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {categoryLabel(cost.category)} · pago por <span translate="no" className="text-slate-300">{cost.payer}</span>
          </p>
          <div className="mt-3 space-y-1.5">
            <ProgressBar paid={progress.paid} claimed={progress.claimed} total={progress.owed} label={`${progress.settled} de ${progress.debtors.length} pessoas quitaram`} />
            <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-slate-400">
              <span>{progress.debtors.length ? `${progress.settled}/${progress.debtors.length} quitaram` : 'Só o responsável'}</span>
              {cost.installments > 1 ? (
                <span className="tnum">
                  {cost.installments}x de ≈ {formatCents(perMonth)} = {formatCents(equalPart)} por pessoa
                </span>
              ) : (
                <span>À vista{cost.firstDue && ` · vence ${formatDate(cost.firstDue)}`}</span>
              )}
            </div>
          </div>
        </div>
        <ChevronDown aria-hidden="true" className={`mt-3 size-4 shrink-0 text-slate-500 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>

      <div id={panel} inert={!open} className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="min-h-0 overflow-hidden">
          <div className="space-y-4 px-4 pb-4">
            {cost.description && <p className="whitespace-pre-line text-pretty rounded-2xl bg-white/[0.04] p-3 text-sm text-slate-300">{cost.description}</p>}

            <div className="flex flex-wrap items-center justify-between gap-2">
                {cost.link ? (
                  <a href={cost.link} target="_blank" rel="noopener noreferrer" className="btn btn-ghost min-h-11 !px-3 text-xs">
                    <ExternalLink className="size-4" aria-hidden="true" /> Abrir link da estadia
                  </a>
                ) : (
                  <span />
                )}
                <PixButton pix={pixOf(cost.payer)} name={cost.payer} notify={notify} />
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Quem paga e quanto</h4>
              <ul className="space-y-2">
                {people.map((m) => (
                  <MemberRow key={m} cost={cost} member={m} user={user} onSet={onSet} />
                ))}
              </ul>
            </div>

            {canManage && (
              <div className="flex justify-end border-t border-white/10 pt-3">
                <div className="flex gap-1">
                  <button type="button" onClick={() => onEdit(cost)} aria-label={`Editar ${cost.title}`} className="grid size-11 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-white/10 hover:text-white">
                    <Pencil className="size-4" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => onDelete(cost)} aria-label={`Apagar ${cost.title}`} className="grid size-11 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300">
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
