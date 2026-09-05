import {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  InfrastructureError,
  NotFoundError,
  UnauthorizedError,
  UnexpectedError,
  ValidationError,
  type AppError,
  type ErrorKind,
} from '@core/shared/kernel/errors.js';
import type { IpcErrorPayload } from '@contracts/ipc/error.js';

type ErrorCtor = new (
  code: string,
  message: string,
  details?: Readonly<Record<string, unknown>>,
) => AppError;

const CTOR_BY_KIND: Readonly<Record<ErrorKind, ErrorCtor>> = {
  VALIDATION: ValidationError,
  NOT_FOUND: NotFoundError,
  CONFLICT: ConflictError,
  UNAUTHORIZED: UnauthorizedError,
  FORBIDDEN: ForbiddenError,
  BUSINESS_RULE: BusinessRuleError,
  INFRASTRUCTURE: InfrastructureError,
  UNEXPECTED: UnexpectedError,
};

/**
 * Reconstruye el `AppError` original a partir del error que mando el SERVER
 * por HTTP. Sin esto, un error de negocio ("STOCK_INSUFFICIENT") se volveria
 * un generico "UNEXPECTED" al pasar por la CLIENT, y el cajero veria un
 * mensaje que no le dice nada — justo lo que la jerarquia de errores del
 * proyecto existe para evitar.
 */
export const relayedAppError = (payload: IpcErrorPayload): AppError => {
  const Ctor = CTOR_BY_KIND[payload.kind];
  return new Ctor(payload.code, payload.message, payload.details);
};
