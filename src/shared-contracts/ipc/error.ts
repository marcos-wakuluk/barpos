import { z } from 'zod';

/**
 * Formato de error en el cable.
 *
 * Se define aca y no en el kernel a proposito: el renderer no puede importar el
 * core (regla de frontera), y las excepciones nunca cruzan el IPC como objetos
 * Error, porque la serializacion estructurada de Electron los aplana y pierde
 * el codigo. El codigo es lo unico que la UI necesita para decidir que mostrar.
 */
export const IpcErrorSchema = z.object({
  kind: z.enum([
    'VALIDATION',
    'NOT_FOUND',
    'CONFLICT',
    'UNAUTHORIZED',
    'FORBIDDEN',
    'BUSINESS_RULE',
    'INFRASTRUCTURE',
    'UNEXPECTED',
  ]),
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
});

export type IpcErrorPayload = z.infer<typeof IpcErrorSchema>;

export type IpcEnvelope<T> =
  | { readonly ok: true; readonly data: T; readonly requestId: string; readonly durationMs: number }
  | {
      readonly ok: false;
      readonly error: IpcErrorPayload;
      readonly requestId: string;
      readonly durationMs: number;
    };

/** Error del lado del renderer. Conserva el codigo para que la UI decida. */
export class IpcCallError extends Error {
  constructor(
    readonly payload: IpcErrorPayload,
    readonly channel: string,
    readonly requestId: string,
  ) {
    super(payload.message);
    this.name = 'IpcCallError';
  }

  get code(): string {
    return this.payload.code;
  }

  get kind(): IpcErrorPayload['kind'] {
    return this.payload.kind;
  }
}
