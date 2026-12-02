import { describe, expect, it } from 'vitest';
import { addMonths, costProgress, equalShares, installmentsFor, memberStatus, myInstallments, tripSummary } from './trips';

const cost = (extra = {}) => ({
  id: 'c1',
  tripId: 't1',
  title: 'Hotel',
  category: 'estadia',
  amountCents: 90000,
  payer: 'Ana',
  installments: 3,
  firstDue: '2026-01-31',
  shares: { Ana: 30000, Bia: 30000, Caio: 30000 },
  payments: {},
  ...extra,
});
const TODAY = '2026-02-10';

describe('addMonths', () => {
  it('mantém o dia e ajusta fim de mês', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
  });
  it('sem data retorna null', () => expect(addMonths('', 1)).toBeNull());
});

describe('equalShares', () => {
  it('soma exata', () => {
    const s = equalShares(1000, ['A', 'B', 'C']);
    expect(Object.values(s).reduce((a, b) => a + b, 0)).toBe(1000);
  });
});

describe('installmentsFor', () => {
  it('divide a parte em parcelas sem perder centavos, com vencimentos mensais', () => {
    const c = cost({ shares: { Ana: 0, Bia: 10001 }, amountCents: 10001 });
    const inst = installmentsFor(c, 'Bia', TODAY);
    expect(inst.map((i) => i.cents)).toEqual([3334, 3334, 3333]);
    expect(inst.map((i) => i.dueDate)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
  });
  it('responsável conta como pago', () => {
    expect(installmentsFor(cost(), 'Ana', TODAY).every((i) => i.status === 'paid')).toBe(true);
  });
  it('vencida e não paga = overdue; paga não', () => {
    const c = cost({ payments: { 'Bia:1': { status: 'paid' } } });
    const bia = installmentsFor(c, 'Bia', TODAY);
    expect(bia[0]).toMatchObject({ status: 'paid', overdue: false });
    expect(installmentsFor(c, 'Caio', TODAY)[0].overdue).toBe(true);
    expect(installmentsFor(c, 'Caio', TODAY)[2].overdue).toBe(false);
  });
});

describe('costProgress / memberStatus', () => {
  it('soma pago, aguardando e pendente', () => {
    const c = cost({ payments: { 'Bia:1': { status: 'paid' }, 'Caio:1': { status: 'claimed' } } });
    const p = costProgress(c, TODAY);
    expect(p.owed).toBe(60000);
    expect(p.paid).toBe(10000);
    expect(p.claimed).toBe(10000);
    expect(p.pending).toBe(40000);
    expect(p.settled).toBe(0);
  });
  it('quem marcou como pago não está em atraso', () => {
    const c = cost({ payments: { 'Caio:1': { status: 'claimed' } } });
    expect(installmentsFor(c, 'Caio', TODAY)[0]).toMatchObject({ status: 'claimed', overdue: false });
  });
  it('status por pessoa', () => {
    const all = { 'Bia:1': { status: 'paid' }, 'Bia:2': { status: 'paid' }, 'Bia:3': { status: 'paid' } };
    const c = cost({ payments: all });
    expect(memberStatus(c, 'Bia', TODAY).kind).toBe('paid');
    expect(memberStatus(c, 'Ana', TODAY).kind).toBe('responsible');
    expect(memberStatus(c, 'Caio', TODAY).kind).toBe('overdue');
    expect(memberStatus(cost({ firstDue: '2027-01-01' }), 'Caio', TODAY).kind).toBe('pending');
  });
});

describe('tripSummary / myInstallments', () => {
  const costs = [cost({ payments: { 'Bia:1': { status: 'paid' } } })];
  it('saldo de quem deve e de quem recebe', () => {
    expect(tripSummary(costs, 'Bia', TODAY)).toMatchObject({ iOwe: 20000, iReceive: 0, total: 90000 });
    expect(tripSummary(costs, 'Ana', TODAY)).toMatchObject({ iReceive: 50000, iOwe: 0 });
  });
  it('lista minhas parcelas ordenadas por vencimento, sem custos que eu paguei', () => {
    const trips = [{ archived: false, costs }];
    const rows = myInstallments(trips, 'Caio', TODAY);
    expect(rows.map((r) => r.number)).toEqual([1, 2, 3]);
    expect(myInstallments(trips, 'Ana', TODAY)).toEqual([]);
  });
});
