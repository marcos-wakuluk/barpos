import { describe, expect, it } from 'vitest';
import { BusinessRuleError } from '../errors.js';
import { DateRange } from './date-range.js';

const d = (iso: string): Date => new Date(iso);

describe('DateRange', () => {
  it('es semiabierto: incluye el desde y excluye el hasta', () => {
    const range = DateRange.of(d('2026-07-25T00:00:00Z'), d('2026-07-26T00:00:00Z'));

    expect(range.contains(d('2026-07-25T00:00:00Z'))).toBe(true);
    expect(range.contains(d('2026-07-25T23:59:59.999Z'))).toBe(true);
    expect(range.contains(d('2026-07-26T00:00:00Z'))).toBe(false);
  });

  it('dos rangos contiguos no se solapan ni dejan huecos', () => {
    const corte = d('2026-07-26T00:00:00Z');
    const dia1 = DateRange.of(d('2026-07-25T00:00:00Z'), corte);
    const dia2 = DateRange.of(corte, d('2026-07-27T00:00:00Z'));

    expect(dia1.contains(corte)).toBe(false);
    expect(dia2.contains(corte)).toBe(true);
  });

  it('rechaza un rango invertido', () => {
    expect(() => DateRange.of(d('2026-07-26T00:00:00Z'), d('2026-07-25T00:00:00Z'))).toThrow(
      BusinessRuleError,
    );
  });

  it('rechaza fechas invalidas', () => {
    expect(() => DateRange.of(new Date('no-es-fecha'), d('2026-07-25T00:00:00Z'))).toThrow(
      BusinessRuleError,
    );
  });

  it('acepta un rango vacio', () => {
    const instante = d('2026-07-25T00:00:00Z');
    const range = DateRange.of(instante, instante);
    expect(range.isEmpty).toBe(true);
    expect(range.contains(instante)).toBe(false);
  });

  it('calcula la duracion', () => {
    expect(DateRange.of(d('2026-07-25T00:00:00Z'), d('2026-07-26T00:00:00Z')).durationMs).toBe(
      86_400_000,
    );
  });

  it('es inmutable frente a mutaciones del llamador', () => {
    const from = d('2026-07-25T00:00:00Z');
    const range = DateRange.of(from, d('2026-07-26T00:00:00Z'));
    from.setFullYear(1999);
    expect(range.from.getUTCFullYear()).toBe(2026);
  });
});
