import { describe, expect, it } from 'vitest';
import { formatDate, parseMoney, toCents } from './format';

describe('parseMoney', () => {
  it.each([
    ['12,50', 12.5],
    ['1.234,56', 1234.56],
    ['12.5', 12.5],
    ['R$ 12', 12],
    [' 7 ', 7],
  ])('%s -> %s', (input, out) => expect(parseMoney(input)).toBe(out));

  it.each(['', '   ', 'abc', null, undefined])('inválido %j -> NaN', (input) =>
    expect(parseMoney(input)).toBeNaN(),
  );

  it('aceita número', () => expect(parseMoney(3.2)).toBe(3.2));
});

describe('toCents', () => {
  it('arredonda sem erro de float', () => {
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(toCents(19.99)).toBe(1999);
    expect(toCents('45.90')).toBe(4590);
  });
});

describe('formatDate', () => {
  it('trata YYYY-MM-DD como data local (sem voltar um dia)', () => {
    expect(formatDate('2026-03-01')).toBe('01/03/2026');
  });
  it('vazio ou inválido', () => {
    expect(formatDate('')).toBe('');
    expect(formatDate('lixo')).toBe('');
  });
});
