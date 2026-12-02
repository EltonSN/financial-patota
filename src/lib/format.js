const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateFmt = new Intl.DateTimeFormat('pt-BR');
const dateTimeFmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export const formatBRL = (value) => brl.format(value);

/** Formata centavos inteiros como moeda. */
export const formatCents = (cents) => brl.format(cents / 100);

/** Formata 'YYYY-MM-DD' como data LOCAL (evita o bug do dia anterior por UTC). */
export function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return '';
  return dateFmt.format(new Date(y, m - 1, d));
}

/** Dia de um timestamp (data e hora locais), ex.: '01/12/2026'. */
export function formatDay(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : dateFmt.format(date);
}

export function formatDateTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : dateTimeFmt.format(date);
}

/** Aceita "12,50", "1.234,56", "12.5" e "R$ 12". Retorna NaN se inválido. */
export function parseMoney(input) {
  if (typeof input === 'number') return input;
  const s = String(input ?? '').trim().replace(/\s|R\$/g, '');
  if (!s) return NaN;
  const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : NaN;
}

export const toCents = (value) => Math.round(Number(value) * 100);
