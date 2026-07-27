import { ZodError } from 'zod';
import { toAppError } from '@core/shared/kernel/errors.js';
import type { IpcErrorPayload } from '@contracts/ipc/error.js';

/**
 * Traduce cualquier excepcion al formato de error del cable.
 *
 * Los Error de JS no sobreviven la serializacion estructurada de Electron: el
 * codigo se pierde y la UI se queda sin saber que paso. Por eso todo error se
 * convierte explicitamente aca, en el unico borde donde puede ocurrir.
 */
export const mapErrorToPayload = (error: unknown): IpcErrorPayload => {
  if (error instanceof ZodError) {
    return {
      kind: 'VALIDATION',
      code: 'IPC_INVALID_PAYLOAD',
      message: 'Los datos enviados no son validos',
      details: {
        issues: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    };
  }

  const appError = toAppError(error);
  const serialized = appError.serialize();

  return serialized.details === undefined
    ? { kind: serialized.kind, code: serialized.code, message: serialized.message }
    : {
        kind: serialized.kind,
        code: serialized.code,
        message: serialized.message,
        details: serialized.details,
      };
};
