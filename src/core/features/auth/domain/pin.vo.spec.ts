import { describe, expect, it } from 'vitest';
import { BusinessRuleError } from '../../../shared/kernel/errors.js';
import { Pin } from './pin.vo.js';

describe('Pin', () => {
  it('acepta un PIN valido de 4 digitos', () => {
    expect(Pin.create('4071').reveal()).toBe('4071');
  });

  it('acepta hasta 6 digitos', () => {
    expect(Pin.create('471903').reveal()).toBe('471903');
  });

  it('ignora espacios alrededor', () => {
    expect(Pin.create('  4071  ').reveal()).toBe('4071');
  });

  it.each([['abcd'], ['40 71'], ['40a1'], ['']])('rechaza "%s" por no ser numerico', (raw) => {
    expect(() => Pin.create(raw)).toThrow(BusinessRuleError);
  });

  it.each([['123'], ['4071903']])('rechaza "%s" por longitud', (raw) => {
    expect(() => Pin.create(raw)).toThrow(/entre 4 y 6/);
  });

  it.each([['1111'], ['0000'], ['999999']])('rechaza "%s" por digitos repetidos', (raw) => {
    expect(() => Pin.create(raw)).toThrow(/todos los digitos iguales/);
  });

  it.each([['1234'], ['4321'], ['3456'], ['987654']])('rechaza "%s" por ser secuencia', (raw) => {
    expect(() => Pin.create(raw)).toThrow(/secuencia/);
  });

  it('exige 6 digitos cuando se pide un PIN fuerte', () => {
    expect(() => Pin.create('4071', { requireStrong: true })).toThrow(/entre 6 y 6/);
    expect(Pin.create('471903', { requireStrong: true }).reveal()).toBe('471903');
  });

  it('nunca se filtra al serializar ni al concatenar', () => {
    const pin = Pin.create('4071');
    expect(String(pin)).toBe('****');
    expect(JSON.stringify({ pin })).toBe('{"pin":"****"}');
    expect(String(pin)).not.toContain('4071');
  });
});
