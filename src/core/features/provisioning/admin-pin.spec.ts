import { describe, expect, it } from 'vitest';
import { Pin } from '../auth/domain/pin.vo.js';
import { generateAdminPin } from './admin-pin.js';

describe('generateAdminPin', () => {
  it('genera PIN de 6 digitos que respetan las reglas del dominio', () => {
    for (let i = 0; i < 200; i += 1) {
      const pin = generateAdminPin().reveal();
      expect(pin).toMatch(/^\d{6}$/);
      expect(() => Pin.create(pin, { requireStrong: true })).not.toThrow();
    }
  });

  it('no repite: nunca se shippea una credencial de fabrica', () => {
    const generated = new Set(Array.from({ length: 100 }, () => generateAdminPin().reveal()));
    expect(generated.size).toBeGreaterThan(90);
  });

  it('con fixedPin devuelve siempre ese PIN (solo lo usa main en dev)', () => {
    expect(generateAdminPin('110991').reveal()).toBe('110991');
    expect(generateAdminPin('110991').reveal()).toBe('110991');
  });

  it('con fixedPin invalido, rompe en vez de aceptarlo en silencio', () => {
    expect(() => generateAdminPin('1234')).toThrow();
  });
});
