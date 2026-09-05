import crypto from 'node:crypto';
import http from 'node:http';
import type { AuthSession } from '@core/features/auth/application/auth-session.js';
import type { UseCase } from '@core/shared/application/use-case.js';
import { isErr } from '@core/shared/kernel/result.js';
import type { Logger } from '@core/shared/kernel/logger.js';
import type { Credentials } from '@core/features/auth/application/ports/authenticator.js';
import type { IpcChannel } from '@contracts/ipc/contract.js';
import type { IpcEnvelope, IpcErrorPayload } from '@contracts/ipc/error.js';
import type { AuthSessionDto } from '@contracts/dto/auth.dto.js';
import { toSessionDto } from '../auth/session.presenter.js';
import { mapErrorToPayload } from '../ipc/error-mapper.js';
import type { IpcRouter } from '../ipc/ipc-router.js';
import { RemoteSessionRegistry } from './remote-session.registry.js';

export interface LanServerDeps {
  readonly router: IpcRouter;
  readonly login: UseCase<Credentials, AuthSession>;
  readonly logger: Logger;
  readonly port: number;
}

interface LoginResponseBody {
  readonly token: string;
  readonly session: AuthSessionDto;
}

/**
 * Modo SERVER del multipuesto en LAN (docs/01-arquitectura, seccion 7).
 *
 * Expone el mismo `IpcRouter` que ya usa el puesto local, por HTTP, para que
 * las demas maquinas del boliche vendan contra esta base sin tener SQLite
 * propio. No es un servidor de aplicacion nuevo: es el mismo router, la misma
 * validacion Zod y la misma cadena de middlewares (auth, permisos) que ya
 * corren para el IPC local — nada de eso se duplica ni se reimplementa.
 *
 * Lo unico que cambia es de donde sale la `AuthSession`: el puesto local la
 * lee de `SessionManager` (un solo usuario a la vez); un puesto CLIENT manda
 * un token Bearer que este servidor resuelve contra `RemoteSessionRegistry`,
 * porque aca puede haber un cajero y un barman logueados al mismo tiempo en
 * maquinas distintas.
 */
export class LanServer {
  private readonly registry = new RemoteSessionRegistry();
  private server: http.Server | null = null;
  private boundPort: number | null = null;

  constructor(private readonly deps: LanServerDeps) {}

  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server = http.createServer((req, res) => {
        this.handleRequest(req, res).catch((error: unknown) => {
          this.deps.logger.error('Error no controlado en el servidor LAN', error);
          this.respond(res, 500, { ok: false, error: 'internal_error' });
        });
      });
      this.server.once('error', reject);
      this.server.listen(this.deps.port, '0.0.0.0', () => {
        const address = this.server?.address();
        this.boundPort = typeof address === 'object' && address !== null ? address.port : null;
        this.deps.logger.info('Servidor LAN escuchando', { port: this.boundPort });
        resolve();
      });
    });
  }

  /** Puerto real en el que quedo escuchando (util cuando se pide el puerto 0). */
  address(): number {
    if (this.boundPort === null) {
      throw new Error('El servidor LAN todavia no arranco');
    }
    return this.boundPort;
  }

  stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server === null) {
        resolve();
        return;
      }
      this.server.close(() => {
        resolve();
      });
    });
  }

  get activeSessions(): number {
    return this.registry.activeCount;
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://lan.local');
    const requestId = crypto.randomUUID();
    const startedAt = Date.now();
    const body = await readJsonBody(req);

    if (req.method === 'POST' && url.pathname === '/login') {
      await this.handleLogin(body, res, requestId, startedAt);
      return;
    }
    if (req.method === 'POST' && url.pathname === '/logout') {
      this.handleLogout(req, res, requestId, startedAt);
      return;
    }
    if (req.method === 'POST' && url.pathname === '/invoke') {
      await this.handleInvoke(req, body, res);
      return;
    }
    this.respond(res, 404, envelopeErr(requestId, startedAt, 'NOT_FOUND', 'Ruta desconocida'));
  }

  private async handleLogin(
    body: unknown,
    res: http.ServerResponse,
    requestId: string,
    startedAt: number,
  ): Promise<void> {
    const credentials = body as Partial<Credentials> | null;
    if (
      credentials === null ||
      typeof credentials.username !== 'string' ||
      typeof credentials.pin !== 'string'
    ) {
      this.respond(
        res,
        400,
        envelopeErr(requestId, startedAt, 'VALIDATION', 'Faltan usuario o PIN'),
      );
      return;
    }

    const result = await this.deps.login.execute({
      username: credentials.username,
      pin: credentials.pin,
    });

    if (isErr(result)) {
      this.respond(res, 401, {
        ok: false,
        error: mapErrorToPayload(result.error),
        requestId,
        durationMs: Date.now() - startedAt,
      });
      return;
    }

    const session = result.value;
    const token = this.registry.register(session);
    const payload: LoginResponseBody = { token, session: toSessionDto(session) };
    this.respond(res, 200, {
      ok: true,
      data: payload,
      requestId,
      durationMs: Date.now() - startedAt,
    });
  }

  private handleLogout(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    requestId: string,
    startedAt: number,
  ): void {
    const token = bearerToken(req);
    if (token !== null) {
      this.registry.revoke(token);
    }
    this.respond(res, 200, {
      ok: true,
      data: null,
      requestId,
      durationMs: Date.now() - startedAt,
    });
  }

  private async handleInvoke(
    req: http.IncomingMessage,
    body: unknown,
    res: http.ServerResponse,
  ): Promise<void> {
    const request = body as { channel?: string; payload?: unknown } | null;
    if (request === null || typeof request.channel !== 'string') {
      this.respond(
        res,
        400,
        envelopeErr(crypto.randomUUID(), Date.now(), 'VALIDATION', 'Falta el canal a invocar'),
      );
      return;
    }

    const session = this.registry.resolve(bearerToken(req));
    const envelope: IpcEnvelope<unknown> = await this.deps.router.handle(
      request.channel as IpcChannel,
      request.payload,
      session,
    );
    this.respond(res, 200, envelope);
  }

  private respond(res: http.ServerResponse, status: number, body: unknown): void {
    const json = JSON.stringify(body);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(json);
  }
}

const envelopeErr = (
  requestId: string,
  startedAt: number,
  kind: IpcErrorPayload['kind'],
  message: string,
): IpcEnvelope<never> => ({
  ok: false,
  error: { kind, code: `LAN_${kind}`, message },
  requestId,
  durationMs: Date.now() - startedAt,
});

const bearerToken = (req: http.IncomingMessage): string | null => {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return null;
  }
  return header.slice('Bearer '.length).trim();
};

const readJsonBody = (req: http.IncomingMessage): Promise<unknown> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve(null);
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolve(null);
      }
    });
    req.on('error', reject);
  });
