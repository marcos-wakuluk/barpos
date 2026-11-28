import type { IpcChannel } from '@contracts/ipc/contract.js';
import type { IpcEnvelope } from '@contracts/ipc/error.js';
import type { AuthSessionDto } from '@contracts/dto/auth.dto.js';

export interface LanClientConfig {
  readonly host: string;
  readonly port: number;
}

export interface LanLoginResult {
  readonly token: string;
  readonly session: AuthSessionDto;
}

/**
 * Lado CLIENT del multipuesto en LAN: habla con el `LanServer` de la maquina
 * SERVER por HTTP. No sabe nada de Electron ni de IPC local — es un cliente
 * HTTP chico, a proposito, para que probarlo no dependa de levantar toda la
 * app (ver `lan-client.spec.ts`).
 */
export class LanClient {
  constructor(private readonly config: LanClientConfig) {}

  private get baseUrl(): string {
    return `http://${this.config.host}:${this.config.port}`;
  }

  async login(username: string, pin: string): Promise<IpcEnvelope<LanLoginResult>> {
    return this.post('/login', { username, pin }, null);
  }

  async logout(token: string): Promise<void> {
    await this.post('/logout', {}, token);
  }

  async invoke(
    channel: IpcChannel,
    payload: unknown,
    token: string | null,
  ): Promise<IpcEnvelope<unknown>> {
    return this.post('/invoke', { channel, payload }, token);
  }

  private async post<T>(
    path: string,
    body: unknown,
    token: string | null,
  ): Promise<IpcEnvelope<T>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token !== null) {
      headers.Authorization = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
      const parsed: unknown = await response.json();
      return normalizeEnvelope<T>(parsed);
    } catch (error) {
      return {
        ok: false,
        error: {
          kind: 'INFRASTRUCTURE',
          code: 'LAN_UNREACHABLE',
          message: 'No se pudo conectar con el servidor de la red local',
          details: { cause: error instanceof Error ? error.message : String(error) },
        },
        requestId: 'lan-client',
        durationMs: 0,
      };
    }
  }
}

/**
 * `/login` y `/logout` no pasan por el router (ver `LanServer`), asi que su
 * respuesta no viene con forma de `IpcEnvelope` de fabrica — se normaliza
 * aca para que el resto del CLIENT trate todo por igual.
 */
const normalizeEnvelope = <T>(body: unknown): IpcEnvelope<T> => {
  const candidate = body as { ok?: unknown };
  if (candidate.ok === true || candidate.ok === false) {
    return body as IpcEnvelope<T>;
  }
  return {
    ok: false,
    error: {
      kind: 'INFRASTRUCTURE',
      code: 'LAN_INVALID_RESPONSE',
      message: 'El servidor de la red local devolvio una respuesta invalida',
    },
    requestId: 'lan-client',
    durationMs: 0,
  };
};
