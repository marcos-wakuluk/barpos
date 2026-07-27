import { BusinessRuleError } from '../kernel/errors.js';

export type CurrencyCode = 'ARS' | 'USD' | 'EUR';

const MAX_SAFE_CENTS = Number.MAX_SAFE_INTEGER;

/**
 * Value Object de dinero (ADR-005).
 *
 * Regla innegociable del proyecto: el dinero es un entero en la unidad minima.
 * Un `float` en un POS produce diferencias de arqueo que nadie puede explicar,
 * y una diferencia inexplicable destruye la confianza en todo el sistema.
 */
export class Money {
  private constructor(
    readonly cents: number,
    readonly currency: CurrencyCode,
  ) {
    Object.freeze(this);
  }

  static fromCents(cents: number, currency: CurrencyCode = 'ARS'): Money {
    if (!Number.isInteger(cents)) {
      throw new BusinessRuleError(
        'MONEY_NOT_INTEGER',
        'El importe debe ser un entero de centavos',
        {
          cents,
        },
      );
    }
    if (Math.abs(cents) > MAX_SAFE_CENTS) {
      throw new BusinessRuleError('MONEY_OVERFLOW', 'Importe fuera del rango representable', {
        cents,
      });
    }
    return new Money(cents, currency);
  }

  /** Solo para entrada de usuario y seeds. Redondea una unica vez, explicitamente. */
  static fromUnits(units: number, currency: CurrencyCode = 'ARS'): Money {
    if (!Number.isFinite(units)) {
      throw new BusinessRuleError('MONEY_NOT_FINITE', 'Importe invalido', { units });
    }
    return Money.fromCents(Math.round(units * 100), currency);
  }

  static zero(currency: CurrencyCode = 'ARS'): Money {
    return new Money(0, currency);
  }

  static sum(items: readonly Money[], currency: CurrencyCode = 'ARS'): Money {
    return items.reduce<Money>((acc, m) => acc.plus(m), Money.zero(currency));
  }

  private assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new BusinessRuleError(
        'MONEY_CURRENCY_MISMATCH',
        'No se pueden operar monedas distintas',
        {
          left: this.currency,
          right: other.currency,
        },
      );
    }
  }

  plus(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.fromCents(this.cents + other.cents, this.currency);
  }

  minus(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.fromCents(this.cents - other.cents, this.currency);
  }

  /** Multiplica por una cantidad entera (unidades vendidas). */
  times(quantity: number): Money {
    if (!Number.isInteger(quantity)) {
      throw new BusinessRuleError('MONEY_NON_INTEGER_FACTOR', 'La cantidad debe ser entera', {
        quantity,
      });
    }
    return Money.fromCents(this.cents * quantity, this.currency);
  }

  /** Porcentaje con redondeo bancario explicito. Usado por descuentos. */
  percentage(percent: number): Money {
    if (!Number.isFinite(percent)) {
      throw new BusinessRuleError('MONEY_INVALID_PERCENT', 'Porcentaje invalido', { percent });
    }
    return Money.fromCents(Math.round((this.cents * percent) / 100), this.currency);
  }

  negated(): Money {
    return Money.fromCents(-this.cents, this.currency);
  }

  isZero(): boolean {
    return this.cents === 0;
  }

  isNegative(): boolean {
    return this.cents < 0;
  }

  isPositive(): boolean {
    return this.cents > 0;
  }

  equals(other: Money): boolean {
    return this.cents === other.cents && this.currency === other.currency;
  }

  compare(other: Money): -1 | 0 | 1 {
    this.assertSameCurrency(other);
    if (this.cents < other.cents) {
      return -1;
    }
    return this.cents > other.cents ? 1 : 0;
  }

  /** Representacion tecnica. El formateo para el usuario vive en la UI. */
  toString(): string {
    const sign = this.cents < 0 ? '-' : '';
    const abs = Math.abs(this.cents);
    return `${sign}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')} ${this.currency}`;
  }

  toJSON(): { cents: number; currency: CurrencyCode } {
    return { cents: this.cents, currency: this.currency };
  }
}
