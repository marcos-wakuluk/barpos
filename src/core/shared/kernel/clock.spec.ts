import { describe, expect, it } from 'vitest';
import { FixedClock, SystemClock } from './clock.js';

describe('FixedClock', () => {
  it('no avanza solo', () => {
    const c = new FixedClock(new Date('2026-07-27T23:15:00Z'));
    expect(c.now().toISOString()).toBe(c.now().toISOString());
  });

  it('avanza de forma explicita', () => {
    const c = new FixedClock(new Date('2026-07-27T23:15:00Z'));
    c.advanceMs(60_000);
    expect(c.now().toISOString()).toBe('2026-07-27T23:16:00.000Z');
    expect(c.monotonicMs()).toBe(60_000);
  });

  it('permite fijar una fecha', () => {
    const c = new FixedClock(new Date(0));
    c.set(new Date('2027-01-01T00:00:00Z'));
    expect(c.now().getUTCFullYear()).toBe(2027);
  });

  it('devuelve copias, no la referencia interna', () => {
    const c = new FixedClock(new Date(0));
    c.now().setFullYear(1999);
    expect(c.now().getUTCFullYear()).toBe(1970);
  });
});

describe('SystemClock', () => {
  it('devuelve tiempo real y monotono', () => {
    const c = new SystemClock();
    expect(c.now().getTime()).toBeGreaterThan(0);
    expect(c.monotonicMs()).toBeGreaterThanOrEqual(0);
  });
});
