import { describe, expect, it } from 'vitest';
import { cleanPin, isValidPin, pinErrorMessage } from './pin';

describe('pin', () => {
  it('valida de 4 a 12 dígitos', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('123456789012')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('1234567890123')).toBe(false);
    expect(isValidPin('12a4')).toBe(false);
    expect(isValidPin(undefined)).toBe(false);
  });

  it('cleanPin remove não dígitos e limita o tamanho', () => {
    expect(cleanPin('12 3-4')).toBe('1234');
    expect(cleanPin('1'.repeat(20))).toHaveLength(12);
  });

  it('mensagem padrão para erro desconhecido', () => {
    expect(pinErrorMessage('locked')).toMatch(/tentativas/);
    expect(pinErrorMessage('xyz')).toMatch(/servidor/);
  });
});
