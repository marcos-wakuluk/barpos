/**
 * Jerarquia de errores con codigo estable.
 *
 * El codigo es contrato: viaja por IPC, se loguea y se mapea a un mensaje en
 * castellano en el borde de la UI. El dominio nunca conoce el idioma del usuario.
 */

export const ErrorKind = {
  VALIDATION: 'VALIDATION',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  BUSINESS_RULE: 'BUSINESS_RULE',
  INFRASTRUCTURE: 'INFRASTRUCTURE',
  UNEXPECTED: 'UNEXPECTED',
} as const;

export type ErrorKind = (typeof ErrorKind)[keyof typeof ErrorKind];

export interface SerializedError {
  readonly kind: ErrorKind;
  readonly code: string;
  readonly message: string;
  readonly details?: Readonly<Record<string, unknown>>;
}

export abstract class AppError extends Error {
  abstract readonly kind: ErrorKind;

  constructor(
    readonly code: string,
    message: string,
    readonly details?: Readonly<Record<string, unknown>>,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = new.target.name;
    Error.captureStackTrace(this, new.target);
  }

  serialize(): SerializedError {
    return this.details === undefined
      ? { kind: this.kind, code: this.code, message: this.message }
      : { kind: this.kind, code: this.code, message: this.message, details: this.details };
  }
}

/** Entrada malformada. Casi siempre lo atrapa Zod antes de llegar al dominio. */
export class ValidationError extends AppError {
  readonly kind = ErrorKind.VALIDATION;
}

export class NotFoundError extends AppError {
  readonly kind = ErrorKind.NOT_FOUND;
}

/** El estado actual impide la operacion (ej: ya existe una sesion abierta). */
export class ConflictError extends AppError {
  readonly kind = ErrorKind.CONFLICT;
}

export class UnauthorizedError extends AppError {
  readonly kind = ErrorKind.UNAUTHORIZED;
}

export class ForbiddenError extends AppError {
  readonly kind = ErrorKind.FORBIDDEN;
}

/** Invariante de negocio violada. El caso mas comun en el dominio. */
export class BusinessRuleError extends AppError {
  readonly kind = ErrorKind.BUSINESS_RULE;
}

/** Fallo tecnico: disco, base, impresora. Siempre se loguea con stack. */
export class InfrastructureError extends AppError {
  readonly kind = ErrorKind.INFRASTRUCTURE;
}

export class UnexpectedError extends AppError {
  readonly kind = ErrorKind.UNEXPECTED;
}

export const isAppError = (e: unknown): e is AppError => e instanceof AppError;

/** Normaliza cualquier `unknown` capturado a un AppError. Nunca pierde la causa. */
export const toAppError = (e: unknown): AppError => {
  if (isAppError(e)) {
    return e;
  }
  if (e instanceof Error) {
    return new UnexpectedError('UNEXPECTED', e.message, undefined, { cause: e });
  }
  return new UnexpectedError('UNEXPECTED', String(e));
};
