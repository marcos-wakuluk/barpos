import { describe, expect, it } from 'vitest';
import { Money } from './money.js';
import { BusinessRuleError } from '../kernel/errors.js';

describe('Money', () => {
  describe('construccion', () => {
    it('acepta centavos enteros', () => {
      expect(Money.fromCents(650_000).cents).toBe(650_000);
    });

    it('rechaza decimales: el dinero nunca es float', () => {
      expect(() => Money.fromCents(10.5)).toThrow(BusinessRuleError);
    });

    it('rechaza importes fuera del rango seguro', () => {
      expect(() => Money.fromCents(Number.MAX_SAFE_INTEGER + 10)).toThrow(BusinessRuleError);
    });

    it('convierte unidades redondeando una sola vez', () => {
      expect(Money.fromUnits(6500).cents).toBe(650_000);
      expect(Money.fromUnits(0.1 + 0.2).cents).toBe(30);
    });

    it('rechaza unidades no finitas', () => {
      expect(() => Money.fromUnits(Number.NaN)).toThrow(BusinessRuleError);
    });

    it('zero es cero', () => {
      expect(Money.zero().isZero()).toBe(true);
    });
  });

  describe('aritmetica', () => {
    const a = Money.fromCents(650_000);
    const b = Money.fromCents(300_000);

    it('suma', () => expect(a.plus(b).cents).toBe(950_000));
    it('resta', () => expect(a.minus(b).cents).toBe(350_000));
    it('multiplica por cantidad entera', () => expect(a.times(3).cents).toBe(1_950_000));
    it('niega', () => expect(a.negated().cents).toBe(-650_000));

    it('rechaza multiplicar por cantidad decimal', () => {
      expect(() => a.times(1.5)).toThrow(BusinessRuleError);
    });

    it('suma una lista', () => {
      expect(Money.sum([a, b, Money.fromCents(50_000)]).cents).toBe(1_000_000);
    });

    it('suma de lista vacia es cero', () => {
      expect(Money.sum([]).isZero()).toBe(true);
    });

    it('calcula porcentaje con redondeo explicito', () => {
      expect(Money.fromCents(1001).percentage(10).cents).toBe(100);
      expect(Money.fromCents(1005).percentage(50).cents).toBe(503);
    });

    it('rechaza porcentaje invalido', () => {
      expect(() => a.percentage(Number.POSITIVE_INFINITY)).toThrow(BusinessRuleError);
    });
  });

  describe('monedas distintas', () => {
    it('no se pueden operar', () => {
      const ars = Money.fromCents(100, 'ARS');
      const usd = Money.fromCents(100, 'USD');
      expect(() => ars.plus(usd)).toThrow(BusinessRuleError);
      expect(() => ars.minus(usd)).toThrow(BusinessRuleError);
      expect(() => ars.compare(usd)).toThrow(BusinessRuleError);
    });

    it('no son iguales aunque coincidan los centavos', () => {
      expect(Money.fromCents(100, 'ARS').equals(Money.fromCents(100, 'USD'))).toBe(false);
    });
  });

  describe('comparacion', () => {
    it('ordena', () => {
      const a = Money.fromCents(100);
      const b = Money.fromCents(200);
      expect(a.compare(b)).toBe(-1);
      expect(b.compare(a)).toBe(1);
      expect(a.compare(Money.fromCents(100))).toBe(0);
    });

    it('reconoce signo', () => {
      expect(Money.fromCents(-1).isNegative()).toBe(true);
      expect(Money.fromCents(1).isPositive()).toBe(true);
      expect(Money.zero().isPositive()).toBe(false);
    });
  });

  describe('serializacion', () => {
    it('toString es tecnico, no de presentacion', () => {
      expect(Money.fromCents(650_000).toString()).toBe('6500.00 ARS');
      expect(Money.fromCents(-5).toString()).toBe('-0.05 ARS');
    });

    it('toJSON preserva centavos y moneda', () => {
      expect(Money.fromCents(123, 'USD').toJSON()).toEqual({ cents: 123, currency: 'USD' });
    });
  });

  it('es inmutable', () => {
    const m = Money.fromCents(100);
    m.plus(Money.fromCents(50));
    expect(m.cents).toBe(100);
    expect(Object.isFrozen(m)).toBe(true);
  });
});
