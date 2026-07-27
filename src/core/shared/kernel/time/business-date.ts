const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

/**
 * Jornada operativa.
 *
 * Una noche de boliche cruza la medianoche: agrupar por fecha calendario partiria
 * la noche en dos y todos los reportes diarios mentirian. La jornada arranca a
 * `cutoffHour` (06:00 por defecto), asi que una venta a las 04:30 del domingo
 * pertenece al sabado.
 *
 * `Date` en JS no tiene zona horaria propia, y la de la maquina no sirve: el
 * sistema puede estar mal configurado. Por eso el desplazamiento se toma de la
 * configuracion, no del sistema operativo.
 */
export interface BusinessDayOptions {
  /** Hora local de corte, 0-23. */
  readonly cutoffHour: number;
  /** Minutos de desplazamiento respecto de UTC (Buenos Aires = -180). */
  readonly utcOffsetMinutes: number;
}

const assertValid = (options: BusinessDayOptions): void => {
  const { cutoffHour, utcOffsetMinutes } = options;
  if (!Number.isInteger(cutoffHour) || cutoffHour < 0 || cutoffHour > 23) {
    throw new RangeError(`Hora de corte invalida: ${String(cutoffHour)}`);
  }
  if (!Number.isInteger(utcOffsetMinutes) || Math.abs(utcOffsetMinutes) > 14 * 60) {
    throw new RangeError(`Desplazamiento UTC invalido: ${String(utcOffsetMinutes)}`);
  }
};

/**
 * Jornada a la que pertenece un instante, como fecha UTC a medianoche.
 * Se persiste en `businessDate` para que los reportes no la recalculen nunca.
 */
export const businessDateOf = (instant: Date, options: BusinessDayOptions): Date => {
  assertValid(options);
  const localMs =
    instant.getTime() + options.utcOffsetMinutes * 60_000 - options.cutoffHour * MS_PER_HOUR;
  return new Date(Math.floor(localMs / MS_PER_DAY) * MS_PER_DAY);
};

/** Instante UTC en que arranca una jornada. */
export const businessDayStart = (businessDate: Date, options: BusinessDayOptions): Date => {
  assertValid(options);
  return new Date(
    businessDate.getTime() + options.cutoffHour * MS_PER_HOUR - options.utcOffsetMinutes * 60_000,
  );
};

/** Fin exclusivo de la jornada: el arranque de la siguiente. */
export const businessDayEnd = (businessDate: Date, options: BusinessDayOptions): Date =>
  new Date(businessDayStart(businessDate, options).getTime() + MS_PER_DAY);

/** Clave estable `YYYY-MM-DD` para agrupar y mostrar. */
export const businessDateKey = (businessDate: Date): string =>
  businessDate.toISOString().slice(0, 10);

/** Desplazamiento UTC vigente de una zona IANA, en minutos. Contempla el DST. */
export const utcOffsetMinutesFor = (timezone: string, at: Date = new Date()): number => {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const parts = new Map<string, string>(
    formatter.formatToParts(at).map((part) => [part.type as string, part.value]),
  );
  const get = (key: string): number => Number(parts.get(key) ?? '0');
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour') % 24,
    get('minute'),
    get('second'),
  );

  return Math.round((asUtc - at.getTime()) / 60_000);
};
