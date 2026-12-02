import { BedDouble, Car, Fuel, MoreHorizontal, Ticket, Utensils } from 'lucide-react';
import { formatDate } from '../../lib/format';

export const CATEGORY_ICONS = {
  estadia: BedDouble,
  transporte: Car,
  gasolina: Fuel,
  alimentacao: Utensils,
  passeios: Ticket,
  outros: MoreHorizontal,
};

/** Ação possível de `user` sobre uma parcela de `member` (ou null). */
export function installmentAction({ cost, member, status, user }) {
  if (!user || member === cost.payer) return null;
  if (user === member && status === 'pending') return { label: 'Marquei como pago', next: 'claimed', primary: true };
  if (user === member && status === 'claimed') return { label: 'Desfazer', next: null };
  if (user === cost.payer && status !== 'paid') return { label: 'Confirmar recebido', next: 'paid', primary: true };
  if (user === cost.payer && status === 'paid') return { label: 'Desfazer', next: null };
  return null;
}

export function monthLabel(iso) {
  if (!iso) return 'Sem data de vencimento';
  const text = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(
    new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, 1),
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const period = (t) =>
  t.startDate && t.endDate
    ? `${formatDate(t.startDate)} – ${formatDate(t.endDate)}`
    : t.startDate
      ? `a partir de ${formatDate(t.startDate)}`
      : '';
