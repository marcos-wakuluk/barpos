import { describe, expect, it } from 'vitest';
import { Entity } from './entity.js';

class Producto extends Entity<string> {
  constructor(
    id: string,
    readonly nombre: string,
  ) {
    super(id);
  }
}
class Categoria extends Entity<string> {
  static of(id: string): Categoria {
    return new Categoria(id);
  }
}

describe('Entity', () => {
  it('la identidad es el id, no los atributos', () => {
    expect(new Producto('1', 'Fernet').equals(new Producto('1', 'Gin'))).toBe(true);
    expect(new Producto('1', 'Fernet').equals(new Producto('2', 'Fernet'))).toBe(false);
  });

  it('entidades de tipos distintos con el mismo id no son iguales', () => {
    expect(new Producto('1', 'Fernet').equals(Categoria.of('1') as never)).toBe(false);
  });

  it('nunca es igual a null ni undefined', () => {
    expect(new Producto('1', 'Fernet').equals(null)).toBe(false);
    expect(new Producto('1', 'Fernet').equals(undefined)).toBe(false);
  });
});
