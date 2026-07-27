import { v7 as uuidv7 } from 'uuid';

/**
 * Puerto de generacion de identificadores (ADR-004).
 * UUIDv7: unico entre origenes distintos y ordenable por tiempo, lo que preserva
 * la localidad del indice B-tree en SQLite.
 */
export interface IdGenerator {
  next(): string;
}

export class UuidV7Generator implements IdGenerator {
  next(): string {
    return uuidv7();
  }
}

/** Generador determinista para tests: barpos-0001, barpos-0002, ... */
export class SequentialIdGenerator implements IdGenerator {
  private counter = 0;

  constructor(private readonly prefix = 'barpos') {}

  next(): string {
    this.counter += 1;
    return `${this.prefix}-${String(this.counter).padStart(4, '0')}`;
  }
}
