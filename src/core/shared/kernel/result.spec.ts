import { describe, expect, it } from 'vitest';
import {
  all,
  andThen,
  err,
  isErr,
  isOk,
  map,
  mapErr,
  ok,
  unwrap,
  unwrapOr,
  type Result,
} from './result.js';

describe('Result', () => {
  it('distingue ok de err', () => {
    expect(isOk(ok(1))).toBe(true);
    expect(isErr(err('x'))).toBe(true);
  });

  it('map solo aplica sobre ok', () => {
    expect(map(ok(2), (n) => n * 2)).toEqual(ok(4));
    expect(map(err<string>('e'), (n: number) => n * 2)).toEqual(err('e'));
  });

  it('mapErr solo aplica sobre err', () => {
    expect(mapErr(err('e'), (e) => `${e}!`)).toEqual(err('e!'));
    expect(mapErr(ok(1), () => 'nope')).toEqual(ok(1));
  });

  it('andThen encadena y corta en el primer error', () => {
    const half = (n: number): Result<number, string> => (n % 2 === 0 ? ok(n / 2) : err('impar'));
    expect(andThen(ok(8), half)).toEqual(ok(4));
    expect(andThen(ok(7), half)).toEqual(err('impar'));
    expect(andThen(err<string>('previo'), half)).toEqual(err('previo'));
  });

  it('unwrapOr devuelve el fallback ante error', () => {
    expect(unwrapOr(ok(1), 9)).toBe(1);
    expect(unwrapOr(err<string>('e'), 9)).toBe(9);
  });

  it('all colapsa la lista y corta en el primer error', () => {
    expect(all([ok(1), ok(2)])).toEqual(ok([1, 2]));
    expect(all([ok(1), err('boom'), ok(3)])).toEqual(err('boom'));
  });

  it('unwrap lanza ante error', () => {
    expect(unwrap(ok(5))).toBe(5);
    expect(() => unwrap(err(new Error('boom')))).toThrow('boom');
    expect(() => unwrap(err('texto'))).toThrow('texto');
  });
});
