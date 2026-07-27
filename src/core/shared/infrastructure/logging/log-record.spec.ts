import { describe, expect, it } from 'vitest';
import { formatRecord, redact, serializeError } from './log-record.js';

describe('redact', () => {
  it('oculta campos sensibles sin importar el nivel', () => {
    const out = redact({ user: 'nico', pin: '1234', nested: { pinHash: 'argon2', ok: 1 } });
    expect(out).toEqual({
      user: 'nico',
      pin: '[REDACTED]',
      nested: { pinHash: '[REDACTED]', ok: 1 },
    });
  });

  it('es insensible a mayusculas en la clave', () => {
    expect(redact({ Signature: 'abc', TOKEN: 'x' })).toEqual({
      Signature: '[REDACTED]',
      TOKEN: '[REDACTED]',
    });
  });

  it('recorre arrays', () => {
    expect(redact([{ pin: '1' }, { pin: '2' }])).toEqual([
      { pin: '[REDACTED]' },
      { pin: '[REDACTED]' },
    ]);
  });

  it('normaliza fechas y bigint', () => {
    expect(redact(new Date(0))).toBe('1970-01-01T00:00:00.000Z');
    expect(redact(10n)).toBe('10');
  });

  it('corta la recursion infinita', () => {
    const a: Record<string, unknown> = {};
    a.self = a;
    expect(() => JSON.stringify(redact(a))).not.toThrow();
  });
});

describe('serializeError', () => {
  it('preserva la cadena de causas', () => {
    const out = serializeError(new Error('alto', { cause: new Error('bajo') }));
    expect(out).toMatchObject({ message: 'alto', cause: { message: 'bajo' } });
  });

  it('maneja valores que no son Error', () => {
    expect(serializeError('roto')).toEqual({ message: 'roto' });
  });

  it('devuelve undefined si no hay error', () => {
    expect(serializeError(undefined)).toBeUndefined();
  });
});

describe('formatRecord', () => {
  it('emite una unica linea de JSON valido', () => {
    const line = formatRecord({
      level: 'info',
      message: 'venta registrada',
      time: new Date('2026-07-27T23:15:00Z'),
      bindings: { module: 'sales' },
      context: { saleId: 'abc', pin: '9999' },
    });

    expect(line.endsWith('\n')).toBe(true);
    expect(line.trimEnd().includes('\n')).toBe(false);
    expect(JSON.parse(line)).toEqual({
      t: '2026-07-27T23:15:00.000Z',
      lvl: 'info',
      lvlno: 30,
      msg: 'venta registrada',
      module: 'sales',
      saleId: 'abc',
      pin: '[REDACTED]',
    });
  });
});
