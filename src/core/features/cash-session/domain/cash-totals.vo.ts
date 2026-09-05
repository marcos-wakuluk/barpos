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
  /**
   * Neto de ventas por transferencia del turno (ventas menos anulaciones).
   * Puramente informativo para el Corte X (el operador necesita saber cuanto
   * entro por cada medio para poder discriminar cuanto retirar en efectivo):
   * no participa de `expectedCash`, que sigue siendo solo lo que toca el
   * cajon fisico. Opcional para no romper a quien ya construye `CashTotals`
   * sin este dato (docs/04: los medios electronicos van aparte).
   */
  readonly transferSales?: Money;
}

export class CashTotals {
  private constructor(private readonly state: CashTotalsInput) {
    Object.freeze(this);
  }

  static of(input: CashTotalsInput): CashTotals {
    return new CashTotals({ ...input, transferSales: input.transferSales ?? Money.zero() });
  }

  static zero(): CashTotals {
    return new CashTotals({
      cashSales: Money.zero(),
      cashVoids: Money.zero(),
      deposits: Money.zero(),
      withdrawals: Money.zero(),
      expenses: Money.zero(),
      transferSales: Money.zero(),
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
  get transferSales(): Money {
    return this.state.transferSales ?? Money.zero();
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
