import { describe, expect, it } from 'vitest';
import { SequentialIdGenerator, UuidV7Generator } from './id.js';

describe('UuidV7Generator', () => {
  it('genera identificadores unicos con formato v7', () => {
    const gen = new UuidV7Generator();
    const ids = Array.from({ length: 500 }, () => gen.next());

    expect(new Set(ids).size).toBe(500);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });

  it('es ordenable por tiempo: preserva la localidad del indice', () => {
    const gen = new UuidV7Generator();
    const ids = Array.from({ length: 200 }, () => gen.next());
    expect([...ids].sort()).toEqual(ids);
  });
});

describe('SequentialIdGenerator', () => {
  it('es determinista para tests', () => {
    const gen = new SequentialIdGenerator('sale');
    expect(gen.next()).toBe('sale-0001');
    expect(gen.next()).toBe('sale-0002');
  });
});
