import { describe, expect, it } from 'vitest';
import { Pin } from '../domain/pin.vo.js';
import { ScryptPinHasher } from './scrypt-pin-hasher.js';

const hasher = new ScryptPinHasher();

describe('ScryptPinHasher', () => {
  it('verifica el PIN correcto', async () => {
    const pin = Pin.create('4071');
    expect(await hasher.verify(pin, await hasher.hash(pin))).toBe(true);
  });

  it('rechaza el PIN incorrecto', async () => {
    const hash = await hasher.hash(Pin.create('4071'));
    expect(await hasher.verify(Pin.create('4072'), hash)).toBe(false);
  });

  it('usa sal aleatoria: dos hashes del mismo PIN son distintos', async () => {
    const pin = Pin.create('4071');
    const [a, b] = await Promise.all([hasher.hash(pin), hasher.hash(pin)]);

    expect(a).not.toBe(b);
    expect(await hasher.verify(pin, a)).toBe(true);
    expect(await hasher.verify(pin, b)).toBe(true);
  });

  it('el hash lleva version y parametros, para poder migrar de algoritmo', async () => {
    const hash = await hasher.hash(Pin.create('4071'));
    expect(hash.startsWith('v1$scrypt$16384$8$1$')).toBe(true);
    expect(hash.split('$')).toHaveLength(7);
  });

  it('el PIN en claro no aparece en el hash', async () => {
    expect(await hasher.hash(Pin.create('4071'))).not.toContain('4071');
  });

  it.each([
    ['vacio', ''],
    ['basura', 'no-es-un-hash'],
    ['version desconocida', 'v2$scrypt$16384$8$1$c2FsdA==$aGFzaA=='],
    ['algoritmo desconocido', 'v1$bcrypt$16384$8$1$c2FsdA==$aGFzaA=='],
    ['partes de menos', 'v1$scrypt$16384$8$1'],
  ])('no explota ante un hash %s: devuelve false', async (_caso, hash) => {
    expect(await hasher.verify(Pin.create('4071'), hash)).toBe(false);
  });

  it('needsRehash detecta hashes viejos o corruptos', async () => {
    expect(hasher.needsRehash(await hasher.hash(Pin.create('4071')))).toBe(false);
    expect(hasher.needsRehash('v1$scrypt$1024$8$1$c2FsdA==$aGFzaA==')).toBe(true);
    expect(hasher.needsRehash('basura')).toBe(true);
  });
});
