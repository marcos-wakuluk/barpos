export const LogLevel = {
  trace: 10,
  debug: 20,
  info: 30,
  warn: 40,
  error: 50,
} as const;

export type LogLevelName = keyof typeof LogLevel;

export type LogContext = Readonly<Record<string, unknown>>;

/**
 * Puerto de logging. El core depende de esta interfaz, nunca de una libreria.
 */
export interface Logger {
  trace(message: string, context?: LogContext): void;
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, error?: unknown, context?: LogContext): void;
  /** Devuelve un logger hijo que arrastra contexto fijo (ej: requestId). */
  child(bindings: LogContext): Logger;
}

const noop = (): void => undefined;

/** Sumidero para tests y para el core cuando no hay logger configurado. */
export class NoopLogger implements Logger {
  readonly trace = noop;
  readonly debug = noop;
  readonly info = noop;
  readonly warn = noop;
  readonly error = noop;

  child(): Logger {
    return this;
  }
}
