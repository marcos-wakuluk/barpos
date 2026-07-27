/**
 * Puerto de tiempo. Ningun modulo llama a `new Date()` directamente:
 * sin esto, testear vencimientos, turnos y jornadas operativas es imposible.
 */
export interface Clock {
  now(): Date;
  /** Milisegundos monotonos. Para medir duraciones, nunca para fechas. */
  monotonicMs(): number;
}

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }

  monotonicMs(): number {
    return performance.now();
  }
}

/** Reloj determinista para tests. */
export class FixedClock implements Clock {
  private current: Date;
  private mono = 0;

  constructor(start: Date) {
    this.current = new Date(start);
  }

  now(): Date {
    return new Date(this.current);
  }

  monotonicMs(): number {
    return this.mono;
  }

  advanceMs(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
    this.mono += ms;
  }

  set(date: Date): void {
    this.current = new Date(date);
  }
}
