import { describe, expect, it } from 'vitest';
import { balancesFor, computeDebts, pairStatement, splitCents, totalsFor } from './debts';

let seq = 0;
const exp = (payer, amount, involved, extra = {}) => ({
  id: `e${seq++}`,
  title: 'x',
  amount,
  payer,
  involved,
  isSettlement: false,
  ...extra,
});
const settle = (from, to, amount) =>
  exp(from, amount, [to], { isSettlement: true, title: 'Pagamento de Dívida' });

describe('splitCents', () => {
  it('divide sem perder centavos', () => {
    const parts = splitCents(1000, 3);
    expect(parts).toEqual([334, 333, 333]);
    expect(parts.reduce((s, n) => s + n, 0)).toBe(1000);
  });
  it('divisão exata e n inválido', () => {
    expect(splitCents(900, 3)).toEqual([300, 300, 300]);
    expect(splitCents(100, 0)).toEqual([]);
  });
  it('total menor que n', () => {
    expect(splitCents(2, 3)).toEqual([1, 1, 0]);
  });
});

describe('computeDebts', () => {
  it('sem lançamentos não há dívidas', () => {
    expect(computeDebts([])).toEqual([]);
  });

  it('divisão simples: devedor deve ao pagador', () => {
    const [d, ...rest] = computeDebts([exp('Ana', 100, ['Ana', 'Bia'])]);
    expect(rest).toHaveLength(0);
    expect(d).toMatchObject({ from: 'Bia', to: 'Ana', cents: 5000, amount: 50 });
  });

  it('ignora lançamento sem envolvidos', () => {
    expect(computeDebts([exp('Ana', 100, [])])).toEqual([]);
  });

  it('pagador fora dos envolvidos: todos devem a ele a sua parte', () => {
    const debts = computeDebts([exp('Ana', 90, ['Bia', 'Caio'])]);
    expect(debts.map((d) => [d.from, d.to, d.cents])).toEqual([
      ['Bia', 'Ana', 4500],
      ['Caio', 'Ana', 4500],
    ]);
  });

  it('envolvidos duplicados contam uma vez', () => {
    const [d] = computeDebts([exp('Ana', 100, ['Bia', 'Bia', 'Ana'])]);
    expect(d.cents).toBe(5000);
  });

  it('centavos: soma das partes bate com o total', () => {
    const debts = computeDebts([exp('Ana', 10, ['Ana', 'Bia', 'Caio'])]);
    const total = debts.reduce((s, d) => s + d.cents, 0);
    // Ana pagou 1000; fica com a parte dela, Bia e Caio devem o resto.
    const ana = 1000 - total;
    expect(ana).toBeGreaterThanOrEqual(333);
    expect(ana).toBeLessThanOrEqual(334);
    expect(debts.every((d) => d.to === 'Ana')).toBe(true);
  });

  it('compensa lançamentos em sentidos opostos entre o mesmo par', () => {
    const debts = computeDebts([
      exp('Ana', 100, ['Ana', 'Bia']), // Bia deve 50 a Ana
      exp('Bia', 30, ['Ana', 'Bia']), // Ana deve 15 a Bia
    ]);
    expect(debts).toHaveLength(1);
    expect(debts[0]).toMatchObject({ from: 'Bia', to: 'Ana', cents: 3500 });
  });

  it('saldo zero some', () => {
    const debts = computeDebts([
      exp('Ana', 100, ['Ana', 'Bia']),
      exp('Bia', 100, ['Ana', 'Bia']),
    ]);
    expect(debts).toEqual([]);
  });

  it('pagamento parcial abate; total quita', () => {
    const base = exp('Ana', 100, ['Ana', 'Bia']); // Bia deve 50
    const [parcial] = computeDebts([base, settle('Bia', 'Ana', 20)]);
    expect(parcial).toMatchObject({ from: 'Bia', to: 'Ana', cents: 3000 });
    expect(computeDebts([base, settle('Bia', 'Ana', 50)])).toEqual([]);
  });

  it('pagamento a maior inverte o sentido', () => {
    const [d] = computeDebts([exp('Ana', 100, ['Ana', 'Bia']), settle('Bia', 'Ana', 60)]);
    expect(d).toMatchObject({ from: 'Ana', to: 'Bia', cents: 1000 });
  });

  it('nomes com hífen e acentos funcionam', () => {
    const [d] = computeDebts([exp('Ana-Paula', 100, ['Ana-Paula', 'João-Pedro'])]);
    expect(d).toMatchObject({ from: 'João-Pedro', to: 'Ana-Paula', cents: 5000 });
    expect(JSON.parse(d.id)).toEqual(expect.arrayContaining(['Ana-Paula', 'João-Pedro']));
  });

  it('id do par é estável independente do sentido', () => {
    const [x] = computeDebts([exp('Ana', 100, ['Ana', 'Bia'])]);
    const [y] = computeDebts([exp('Bia', 100, ['Ana', 'Bia'])]);
    expect(x.id).toBe(y.id);
  });

  it('maxDueDate = maior vencimento entre cobranças do devedor, ignorando pagamentos', () => {
    const [d] = computeDebts([
      exp('Ana', 100, ['Ana', 'Bia'], { dueDate: '2026-05-10' }),
      exp('Ana', 100, ['Ana', 'Bia'], { dueDate: '2026-06-01' }),
      exp('Bia', 10, ['Ana', 'Bia'], { dueDate: '2026-12-31' }), // Ana deve: não conta
      settle('Bia', 'Ana', 10),
    ]);
    expect(d.maxDueDate).toBe('2026-06-01');
  });

  it('maxDueDate nulo sem vencimentos', () => {
    const [d] = computeDebts([exp('Ana', 100, ['Ana', 'Bia'])]);
    expect(d.maxDueDate).toBeNull();
  });

  it('details traz a parte de cada lançamento', () => {
    const [d] = computeDebts([exp('Ana', 10, ['Ana', 'Bia', 'Caio'])]);
    expect(d.details).toHaveLength(1);
    expect(d.details[0]).toMatchObject({ whoOwes: d.from, whoPaid: 'Ana' });
    expect(d.details[0].splitCents).toBe(d.cents);
  });

  it('ordena do maior para o menor valor', () => {
    const debts = computeDebts([exp('Ana', 20, ['Ana', 'Bia']), exp('Ana', 100, ['Ana', 'Caio'])]);
    expect(debts.map((d) => d.from)).toEqual(['Caio', 'Bia']);
  });

  it('não depende de float: 0,1 + 0,2', () => {
    const [d] = computeDebts([exp('Ana', 0.1, ['Bia']), exp('Ana', 0.2, ['Bia'])]);
    expect(d.cents).toBe(30);
  });
});

describe('totalsFor / balancesFor', () => {
  const debts = computeDebts([exp('Ana', 100, ['Ana', 'Bia', 'Caio', 'Ana'])]);

  it('totais de quem recebe e de quem deve', () => {
    expect(totalsFor(debts, 'Ana')).toMatchObject({ owe: 0 });
    expect(totalsFor(debts, 'Ana').net).toBe(totalsFor(debts, 'Ana').receive);
    expect(totalsFor(debts, 'Bia').receive).toBe(0);
    expect(totalsFor(debts, 'Bia').net).toBe(-totalsFor(debts, 'Bia').owe);
  });

  it('saldos somam zero e vêm ordenados por net', () => {
    const rows = balancesFor(debts, ['Ana', 'Bia', 'Caio']);
    expect(rows[0].name).toBe('Ana');
    expect(Math.round(rows.reduce((s, r) => s + r.net * 100, 0))).toBe(0);
  });

  it('nome sem dívidas retorna zeros', () => {
    expect(totalsFor(debts, 'Zé')).toEqual({ owe: 0, receive: 0, net: 0 });
  });
});

describe('divisão desigual (sharesCents)', () => {
  it('usa as partes informadas, paralelas a involved', () => {
    const debts = computeDebts([
      exp('Ana', 100, ['Caio', 'Ana', 'Bia'], { sharesCents: [2000, 5000, 3000] }),
    ]);
    expect(debts.map((d) => [d.from, d.cents])).toEqual([
      ['Bia', 3000],
      ['Caio', 2000],
    ]);
  });

  it('sharesCents com tamanho errado cai na divisão igual', () => {
    const [d] = computeDebts([exp('Ana', 100, ['Ana', 'Bia'], { sharesCents: [10] })]);
    expect(d.cents).toBe(5000);
  });
});

describe('pairStatement', () => {
  const list = [
    { id: '1', title: 'Pizza', amount: 100, payer: 'Ana', involved: ['Ana', 'Bia'], sharesCents: null, isSettlement: false, dateAdded: '2026-01-01' },
    { id: '2', title: 'Cinema', amount: 40, payer: 'Ana', involved: ['Ana', 'Bia'], sharesCents: null, isSettlement: false, dateAdded: '2026-01-02' },
    { id: '3', title: 'Pagamento de Dívida', amount: 30, payer: 'Bia', involved: ['Ana'], sharesCents: null, isSettlement: true, dateAdded: '2026-01-03' },
    { id: '4', title: 'Outra', amount: 20, payer: 'Ana', involved: ['Ana', 'Bia'], sharesCents: null, isSettlement: false, dateAdded: '2026-01-04' },
  ];

  it('soma só o que veio até o pagamento e calcula o que resta', () => {
    const s = pairStatement(list, 'Bia', 'Ana', '3');
    expect(s.details.map((d) => d.id)).toEqual(['1', '2', '3']);
    expect(s.chargeCents).toBe(7000);
    expect(s.creditCents).toBe(3000);
    expect(s.restCents).toBe(4000);
  });

  it('ignora lançamentos de outras pessoas', () => {
    const s = pairStatement([...list, { ...list[0], id: '5', payer: 'Caio', involved: ['Caio', 'Ana'] }], 'Bia', 'Ana', '3');
    expect(s.details).toHaveLength(3);
  });
});

describe('ciclo da dívida', () => {
  const e = (id, payer, involved, amount, dateAdded, isSettlement = false) => ({
    id, title: id, amount, payer, involved, sharesCents: null, isSettlement, dateAdded,
  });
  const base = [
    e('velha', 'Ana', ['Ana', 'Bia'], 100, '2026-01-01'),
    e('pago', 'Bia', ['Ana'], 50, '2026-01-02', true),
    e('nova', 'Ana', ['Ana', 'Bia'], 10, '2026-01-03'),
  ];

  it('depois de quitar, a composição mostra só a dívida nova', () => {
    const [debt] = computeDebts(base);
    expect(debt.cents).toBe(500);
    expect(debt.details.map((d) => d.id)).toEqual(['nova']);
  });

  it('o extrato do pagamento antigo continua completo', () => {
    const s = pairStatement(base, 'Bia', 'Ana', 'pago');
    expect(s.details.map((d) => d.id)).toEqual(['velha', 'pago']);
    expect(s.restCents).toBe(0);
  });

  it('um novo pagamento só considera o ciclo atual', () => {
    const s = pairStatement([...base, e('pago2', 'Bia', ['Ana'], 5, '2026-01-04', true)], 'Bia', 'Ana', 'pago2');
    expect(s.details.map((d) => d.id)).toEqual(['nova', 'pago2']);
  });
});
