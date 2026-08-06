import { describe, expect, it } from 'vitest';
import { backoffMs, isDueForRetry } from './backoff.js';

describe('backoffMs', () => {
  it('duplica el intervalo por cada intento previo, con tope', () => {
    expect(backoffMs(1)).toBe(2000);
    expect(backoffMs(2)).toBe(4000);
    expect(backoffMs(3)).toBe(8000);
    expect(backoffMs(10)).toBe(60_000);
  });
});

describe('isDueForRetry', () => {
  const createdAt = new Date('2026-07-27T23:00:00Z');

  it('el primer intento siempre esta disponible', () => {
    expect(isDueForRetry({ attempts: 0, createdAt, now: createdAt })).toBe(true);
  });

  it('no esta disponible antes de cumplir el backoff', () => {
    const now = new Date(createdAt.getTime() + 1000);
    expect(isDueForRetry({ attempts: 1, createdAt, now })).toBe(false);
  });

  it('esta disponible una vez cumplido el backoff', () => {
    const now = new Date(createdAt.getTime() + 2000);
    expect(isDueForRetry({ attempts: 1, createdAt, now })).toBe(true);
  });
});
