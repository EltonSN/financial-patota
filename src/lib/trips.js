import { splitCents } from './debts';

/** Categorias de custo (o ícone é resolvido no componente). */
export const CATEGORIES = [
  { id: 'estadia', label: 'Estadia' },
  { id: 'transporte', label: 'Transporte' },
  { id: 'gasolina', label: 'Gasolina' },
  { id: 'alimentacao', label: 'Alimentação' },
  { id: 'passeios', label: 'Passeios' },
  { id: 'outros', label: 'Outros' },
];

export const categoryLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label ?? 'Outros';

const pad = (n) => String(n).padStart(2, '0');

/** Data local de hoje como 'YYYY-MM-DD'. */
export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Soma `k` meses a 'YYYY-MM-DD' mantendo o dia (31/01 + 1 mês = 28/02 ou 29/02). */
export function addMonths(iso, k) {
  if (!iso) return null;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const total = m - 1 + k;
  const year = y + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const last = new Date(year, month + 1, 0).getDate();
  return `${year}-${pad(month + 1)}-${pad(Math.min(d, last))}`;
}

/** Partes iguais em centavos entre `names` (a sobra vai para os primeiros). */
export function equalShares(amountCents, names) {
  const parts = splitCents(amountCents, names.length);
  return Object.fromEntries(names.map((n, i) => [n, parts[i]]));
}

/**
 * Parcelas de uma pessoa em um custo.
 * O responsável (payer) já pagou: suas parcelas contam como pagas.
 * status: 'paid' | 'claimed' | 'pending'; overdue = vencida e ainda pendente (quem já marcou como pago não está em atraso).
 */
export function installmentsFor(cost, member, today = todayISO()) {
  const share = cost.shares[member] ?? 0;
  const parts = splitCents(share, cost.installments);
  return parts.map((cents, i) => {
    const number = i + 1;
    const dueDate = cost.firstDue ? addMonths(cost.firstDue, i) : null;
    const status =
      member === cost.payer ? 'paid' : (cost.payments[`${member}:${number}`]?.status ?? 'pending');
    return { number, cents, dueDate, status, overdue: status === 'pending' && Boolean(dueDate) && dueDate < today };
  });
}

/** Resumo de um custo: quanto os outros devem ao responsável e quanto já foi pago/confirmado. */
export function costProgress(cost, today = todayISO()) {
  const debtors = Object.keys(cost.shares).filter((n) => n !== cost.payer && cost.shares[n] > 0);
  let owed = 0;
  let paid = 0;
  let claimed = 0;
  let settled = 0;
  for (const name of debtors) {
    const inst = installmentsFor(cost, name, today);
    inst.forEach((i) => {
      owed += i.cents;
      if (i.status === 'paid') paid += i.cents;
      if (i.status === 'claimed') claimed += i.cents;
    });
    if (inst.every((i) => i.status === 'paid')) settled += 1;
  }
  return { debtors, owed, paid, claimed, pending: owed - paid - claimed, settled };
}

/** Situação de uma pessoa num custo, para o selo da lista. */
export function memberStatus(cost, member, today = todayISO()) {
  if (member === cost.payer) return { kind: 'responsible', paid: 0, total: 0 };
  const inst = installmentsFor(cost, member, today);
  const paid = inst.filter((i) => i.status === 'paid').length;
  const claimed = inst.filter((i) => i.status === 'claimed').length;
  let kind = 'pending';
  if (paid === inst.length) kind = 'paid';
  else if (inst.some((i) => i.overdue)) kind = 'overdue';
  else if (claimed > 0) kind = 'claimed';
  else if (paid > 0) kind = 'partial';
  return { kind, paid, claimed, total: inst.length };
}

/** Totais da viagem e saldo de uma pessoa (o que deve / o que tem a receber, já descontando o pago). */
export function tripSummary(costs, me, today = todayISO()) {
  let total = 0;
  let owed = 0;
  let paid = 0;
  let claimed = 0;
  let iOwe = 0;
  let iReceive = 0;
  const byCategory = {};

  for (const cost of costs) {
    total += cost.amountCents;
    byCategory[cost.category] = (byCategory[cost.category] ?? 0) + cost.amountCents;
    const p = costProgress(cost, today);
    owed += p.owed;
    paid += p.paid;
    claimed += p.claimed;
    if (cost.payer === me) iReceive += p.owed - p.paid;
    else if (cost.shares[me]) {
      iOwe += installmentsFor(cost, me, today)
        .filter((i) => i.status !== 'paid')
        .reduce((s, i) => s + i.cents, 0);
    }
  }
  return { total, owed, paid, claimed, pending: owed - paid - claimed, iOwe, iReceive, byCategory };
}

/** Parcelas da pessoa em todas as viagens, em ordem de vencimento (para "Minhas parcelas"). */
export function myInstallments(trips, me, today = todayISO()) {
  const rows = [];
  for (const trip of trips) {
    if (trip.archived) continue;
    for (const cost of trip.costs) {
      if (cost.payer === me || !cost.shares[me]) continue;
      for (const inst of installmentsFor(cost, me, today)) rows.push({ trip, cost, ...inst });
    }
  }
  return rows.sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.number - b.number);
}
