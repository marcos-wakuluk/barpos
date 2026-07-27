import { Money } from '../../../shared/domain/money.js';

/**
 * Totales de efectivo del turno, calculados por consulta y no por el agregado.
 *
 * Reconstruir 1.500 ventas en memoria para sumar un total seria absurdo (CQRS-lite,
 * arquitectura seccion 5.4). Lo que si vive en el dominio es la **formula**: como
 * se combinan estos numeros para saber cuanto deberia haber en el cajon.
 */
export interface CashTotalsInput {
  readonly cashSales: Money;
  readonly cashVoids: Money;
  readonly deposits: Money;
  readonly withdrawals: Money;
  readonly expenses: Money;
}

export class CashTotals {
  private constructor(private readonly state: CashTotalsInput) {
    Object.freeze(this);
  }

  static of(input: CashTotalsInput): CashTotals {
    return new CashTotals(input);
  }

  static zero(): CashTotals {
    return new CashTotals({
      cashSales: Money.zero(),
      cashVoids: Money.zero(),
      deposits: Money.zero(),
      withdrawals: Money.zero(),
      expenses: Money.zero(),
    });
  }

  get cashSales(): Money {
    return this.state.cashSales;
  }
  get cashVoids(): Money {
    return this.state.cashVoids;
  }
  get deposits(): Money {
    return this.state.deposits;
  }
  get withdrawals(): Money {
    return this.state.withdrawals;
  }
  get expenses(): Money {
    return this.state.expenses;
  }

  /**
   * Efectivo que deberia haber en el cajon (doc 04, seccion 4).
   *
   * Los medios electronicos quedan afuera a proposito: no estan en el cajon y se
   * concilian por separado contra el resumen del posnet.
   */
  expectedCash(openingFloat: Money): Money {
    return openingFloat
      .plus(this.state.cashSales)
      .minus(this.state.cashVoids)
      .plus(this.state.deposits)
      .minus(this.state.withdrawals)
      .minus(this.state.expenses);
  }
}
