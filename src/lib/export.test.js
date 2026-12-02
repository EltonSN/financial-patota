import { describe, expect, it } from 'vitest';
import { expensesToCsv } from './export';

const base = { id: '1', amount: 12.5, payer: 'Ana', involved: ['Ana', 'Bia'], isSettlement: false, dueDate: '', createdBy: null, dateAdded: '2026-03-01T12:00:00Z' };

describe('expensesToCsv', () => {
  it('gera BOM, cabeçalho e valor com vírgula', () => {
    const csv = expensesToCsv([{ ...base, title: 'Churrasco' }]);
    expect(csv.startsWith(`${String.fromCharCode(0xfeff)}Data;Tipo;`)).toBe(true);
    expect(csv).toContain(';Despesa;Churrasco;12,50;Ana;Ana, Bia;');
  });
  it('escapa aspas e neutraliza fórmulas', () => {
    const csv = expensesToCsv([{ ...base, title: '=SOMA(1;2) "x"' }]);
    expect(csv).toContain('"\'=SOMA(1;2) ""x"""');
  });
  it('marca pagamentos', () => {
    expect(expensesToCsv([{ ...base, title: 'p', isSettlement: true }])).toContain(';Pagamento;');
  });
});
