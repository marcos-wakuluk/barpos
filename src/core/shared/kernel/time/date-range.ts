import { BusinessRuleError } from '../errors.js';

/**
 * Rango de fechas semiabierto `[from, to)`.
 *
 * Semiabierto y no cerrado a proposito: con rangos cerrados hay que elegir entre
 * perder el ultimo milisegundo del dia o duplicar el limite entre dos rangos
 * contiguos. Con `[from, to)` los rangos se encadenan sin huecos ni solapamientos.
 */
export class DateRange {
  private constructor(
    readonly from: Date,
    readonly to: Date,
  ) {
    Object.freeze(this);
  }

  static of(from: Date, to: Date): DateRange {
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      throw new BusinessRuleError('DATE_RANGE_INVALID', 'Fecha invalida en el rango');
    }
    if (from.getTime() > to.getTime()) {
      throw new BusinessRuleError(
        'DATE_RANGE_REVERSED',
        'El desde no puede ser posterior al hasta',
        {
          from: from.toISOString(),
          to: to.toISOString(),
        },
      );
    }
    return new DateRange(new Date(from), new Date(to));
  }

  contains(instant: Date): boolean {
    const time = instant.getTime();
    return time >= this.from.getTime() && time < this.to.getTime();
  }

  get durationMs(): number {
    return this.to.getTime() - this.from.getTime();
  }

  get isEmpty(): boolean {
    return this.durationMs === 0;
  }

  toJSON(): { from: string; to: string } {
    return { from: this.from.toISOString(), to: this.to.toISOString() };
  }
}
