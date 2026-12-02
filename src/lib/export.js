import { formatDate, formatDateTime } from './format';

const BOM = String.fromCharCode(0xfeff);
const HEADER = ['Data', 'Tipo', 'Descrição', 'Valor', 'Pagador', 'Envolvidos', 'Pagar até', 'Lançado por'];

const cell = (v) => {
  const s = String(v ?? '');
  // Aspas em dobro e proteção contra fórmulas em planilhas (=, +, -, @).
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** CSV para Excel pt-BR (separador `;`, decimal com vírgula, BOM para acentos). */
export function expensesToCsv(expenses) {
  const rows = expenses.map((e) => [
    formatDateTime(e.dateAdded),
    e.isSettlement ? 'Pagamento' : 'Despesa',
    e.title,
    e.amount.toFixed(2).replace('.', ','),
    e.payer,
    e.involved.join(', '),
    e.isSettlement ? '' : formatDate(e.dueDate),
    e.createdBy ?? e.payer,
  ]);
  return `${BOM}${[HEADER, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')}\r\n`;
}

export function downloadCsv(expenses, filename = 'extrato-patota.csv') {
  const blob = new Blob([expensesToCsv(expenses)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
