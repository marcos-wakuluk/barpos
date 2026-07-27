import { describe, expect, it } from 'vitest';
import {
  BusinessRuleError,
  ErrorKind,
  InfrastructureError,
  UnexpectedError,
  isAppError,
  toAppError,
} from './errors.js';

describe('AppError', () => {
  it('expone kind y codigo estable', () => {
    const e = new BusinessRuleError('SALE_NO_OPEN_SESSION', 'No hay caja abierta');
    expect(e.kind).toBe(ErrorKind.BUSINESS_RULE);
    expect(e.code).toBe('SALE_NO_OPEN_SESSION');
    expect(e.name).toBe('BusinessRuleError');
    expect(e).toBeInstanceOf(Error);
  });

  it('serializa sin details cuando no los hay', () => {
    expect(new InfrastructureError('DB_LOCKED', 'Base bloqueada').serialize()).toEqual({
      kind: 'INFRASTRUCTURE',
      code: 'DB_LOCKED',
      message: 'Base bloqueada',
    });
  });

  it('serializa con details cuando los hay', () => {
    const e = new BusinessRuleError('X', 'msg', { saleId: 'abc' });
    expect(e.serialize().details).toEqual({ saleId: 'abc' });
  });
});

describe('toAppError', () => {
  it('deja pasar los AppError', () => {
    const original = new BusinessRuleError('X', 'y');
    expect(toAppError(original)).toBe(original);
  });

  it('envuelve Error preservando la causa', () => {
    const cause = new Error('fallo io');
    const wrapped = toAppError(cause);
    expect(wrapped).toBeInstanceOf(UnexpectedError);
    expect(wrapped.message).toBe('fallo io');
    expect(wrapped.cause).toBe(cause);
  });

  it('envuelve valores que no son Error', () => {
    expect(toAppError('roto').message).toBe('roto');
  });

  it('isAppError discrimina', () => {
    expect(isAppError(new BusinessRuleError('a', 'b'))).toBe(true);
    expect(isAppError(new Error('x'))).toBe(false);
  });
});
