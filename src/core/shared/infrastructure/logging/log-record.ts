import { LogLevel, type LogContext, type LogLevelName } from '../../kernel/logger.js';

/** Campos que jamas se escriben a disco, en ningun nivel de anidamiento. */
const REDACTED_KEYS = new Set([
  'pin',
  'pinhash',
  'password',
  'passwordhash',
  'signature',
  'privatekey',
  'licensekey',
  'token',
  'secret',
  'authorization',
]);

const REDACTED = '[REDACTED]';
const MAX_DEPTH = 6;

export const redact = (value: unknown, depth = 0): unknown => {
  if (depth > MAX_DEPTH) {
    return '[MAX_DEPTH]';
  }
  if (Array.isArray(value)) {
    return value.map((v) => redact(v, depth + 1));
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (typeof value === 'object' && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value)) {
      out[key] = REDACTED_KEYS.has(key.toLowerCase()) ? REDACTED : redact(v, depth + 1);
    }
    return out;
  }
  return value;
};

export const serializeError = (error: unknown): Record<string, unknown> | undefined => {
  if (error === undefined) {
    return undefined;
  }
  if (error instanceof Error) {
    const out: Record<string, unknown> = {
      name: error.name,
      message: error.message,
      stack: error.stack,
    };
    if ('code' in error) {
      out.code = (error as { code: unknown }).code;
    }
    if (error.cause !== undefined) {
      out.cause = serializeError(error.cause);
    }
    return out;
  }
  return { message: stringify(error) };
};

/**
 * Convierte cualquier valor a texto sin caer en "[object Object]", que es
 * exactamente el mensaje que no sirve para nada cuando falla algo en un cliente.
 */
const stringify = (value: unknown): string => {
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'object' && value !== null) {
    try {
      return JSON.stringify(value);
    } catch {
      return Object.prototype.toString.call(value);
    }
  }
  return typeof value === 'symbol' ? value.toString() : String(value);
};

export interface LogRecordInput {
  readonly level: LogLevelName;
  readonly message: string;
  readonly time: Date;
  readonly bindings: LogContext;
  readonly context?: LogContext;
  readonly error?: unknown;
}

/** Una linea de JSON por evento: grepeable, parseable y estable en el tiempo. */
export const formatRecord = (input: LogRecordInput): string => {
  const record: Record<string, unknown> = {
    t: input.time.toISOString(),
    lvl: input.level,
    lvlno: LogLevel[input.level],
    msg: input.message,
    ...(redact(input.bindings) as Record<string, unknown>),
  };

  if (input.context !== undefined) {
    Object.assign(record, redact(input.context));
  }
  const err = serializeError(input.error);
  if (err !== undefined) {
    record.err = redact(err);
  }

  return `${JSON.stringify(record)}\n`;
};
