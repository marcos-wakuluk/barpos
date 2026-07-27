import { describe, expect, it } from 'vitest';
import {
  businessDateKey,
  businessDateOf,
  businessDayEnd,
  businessDayStart,
  utcOffsetMinutesFor,
  type BusinessDayOptions,
} from './business-date.js';

/** Buenos Aires, corte a las 06:00. La configuracion por defecto del producto. */
const BUENOS_AIRES: BusinessDayOptions = { cutoffHour: 6, utcOffsetMinutes: -180 };

describe('businessDateOf', () => {
  it('una venta a las 04:30 del domingo pertenece a la jornada del sabado', () => {
    // 2026-07-26 04:30 en Buenos Aires = 07:30 UTC
    const instant = new Date('2026-07-26T07:30:00Z');
    expect(businessDateKey(businessDateOf(instant, BUENOS_AIRES))).toBe('2026-07-25');
  });

  it('una venta a las 23:00 del sabado pertenece al sabado', () => {
    const instant = new Date('2026-07-26T02:00:00Z');
    expect(businessDateKey(businessDateOf(instant, BUENOS_AIRES))).toBe('2026-07-25');
  });

  it('una venta a las 07:00 del domingo ya pertenece al domingo', () => {
    const instant = new Date('2026-07-26T10:00:00Z');
    expect(businessDateKey(businessDateOf(instant, BUENOS_AIRES))).toBe('2026-07-26');
  });

  it('el instante exacto del corte abre la jornada nueva', () => {
    const instant = new Date('2026-07-26T09:00:00Z'); // 06:00 local
    expect(businessDateKey(businessDateOf(instant, BUENOS_AIRES))).toBe('2026-07-26');
  });

  it('un milisegundo antes del corte todavia es la jornada anterior', () => {
    const instant = new Date('2026-07-26T08:59:59.999Z');
    expect(businessDateKey(businessDateOf(instant, BUENOS_AIRES))).toBe('2026-07-25');
  });

  it('con corte en 0 la jornada coincide con el dia calendario local', () => {
    const options: BusinessDayOptions = { cutoffHour: 0, utcOffsetMinutes: -180 };
    expect(businessDateKey(businessDateOf(new Date('2026-07-26T02:00:00Z'), options))).toBe(
      '2026-07-25',
    );
    expect(businessDateKey(businessDateOf(new Date('2026-07-26T04:00:00Z'), options))).toBe(
      '2026-07-26',
    );
  });

  it('toda la noche cae en la misma jornada', () => {
    const noche = [
      '2026-07-25T23:00:00Z',
      '2026-07-26T01:00:00Z',
      '2026-07-26T04:00:00Z',
      '2026-07-26T08:00:00Z',
    ]
      .map((iso) => new Date(iso))
      .map((d) => businessDateKey(businessDateOf(d, BUENOS_AIRES)));

    expect(new Set(noche).size).toBe(1);
    expect(noche[0]).toBe('2026-07-25');
  });

  it('rechaza configuraciones invalidas', () => {
    expect(() => businessDateOf(new Date(), { cutoffHour: 24, utcOffsetMinutes: 0 })).toThrow(
      RangeError,
    );
    expect(() => businessDateOf(new Date(), { cutoffHour: -1, utcOffsetMinutes: 0 })).toThrow(
      RangeError,
    );
    expect(() => businessDateOf(new Date(), { cutoffHour: 6, utcOffsetMinutes: 2000 })).toThrow(
      RangeError,
    );
  });
});

describe('limites de la jornada', () => {
  const businessDate = businessDateOf(new Date('2026-07-26T02:00:00Z'), BUENOS_AIRES);

  it('el arranque es el corte en hora local', () => {
    // 2026-07-25 06:00 en Buenos Aires = 09:00 UTC
    expect(businessDayStart(businessDate, BUENOS_AIRES).toISOString()).toBe(
      '2026-07-25T09:00:00.000Z',
    );
  });

  it('el fin es exactamente 24 horas despues', () => {
    expect(businessDayEnd(businessDate, BUENOS_AIRES).toISOString()).toBe(
      '2026-07-26T09:00:00.000Z',
    );
  });

  it('el rango contiene todos los instantes de esa jornada', () => {
    const start = businessDayStart(businessDate, BUENOS_AIRES).getTime();
    const end = businessDayEnd(businessDate, BUENOS_AIRES).getTime();

    for (const instant of [start, start + 1, end - 1]) {
      expect(businessDateKey(businessDateOf(new Date(instant), BUENOS_AIRES))).toBe('2026-07-25');
    }
    expect(businessDateKey(businessDateOf(new Date(end), BUENOS_AIRES))).toBe('2026-07-26');
  });
});

describe('utcOffsetMinutesFor', () => {
  it('resuelve Buenos Aires', () => {
    expect(
      utcOffsetMinutesFor('America/Argentina/Buenos_Aires', new Date('2026-07-27T00:00:00Z')),
    ).toBe(-180);
  });

  it('resuelve UTC', () => {
    expect(utcOffsetMinutesFor('UTC', new Date('2026-07-27T00:00:00Z'))).toBe(0);
  });

  it('contempla el horario de verano', () => {
    const invierno = utcOffsetMinutesFor('Europe/Madrid', new Date('2026-01-15T12:00:00Z'));
    const verano = utcOffsetMinutesFor('Europe/Madrid', new Date('2026-07-15T12:00:00Z'));
    expect(verano - invierno).toBe(60);
  });
});
