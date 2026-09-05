import { ipcMain } from 'electron';
import { ipcContract, type IpcChannel, type IpcOutput } from '@contracts/ipc/contract.js';
import type { IpcEnvelope } from '@contracts/ipc/error.js';
import type { AuthSession } from '@core/features/auth/application/auth-session.js';
import type { IdGenerator } from '@core/shared/kernel/id.js';
import type { Logger } from '@core/shared/kernel/logger.js';
import { mapErrorToPayload } from './error-mapper.js';
import type { IpcContext, IpcMiddleware } from './ipc-context.js';

export const IPC_INVOKE_PREFIX = 'barpos:invoke:';

export type IpcHandler<C extends IpcChannel> = (
  input: IpcOutput<C> extends never ? never : ParsedInput<C>,
  context: IpcContext,
) => Promise<IpcOutput<C>> | IpcOutput<C>;

type ParsedInput<C extends IpcChannel> = ReturnType<(typeof ipcContract)[C]['input']['parse']>;

/**
 * Router IPC tipado (arquitectura, seccion 4).
 *
 * La validacion y las guardas viven aca, en el main. Un renderer comprometido
 * no puede saltearlas porque no estan de su lado: solo puede mandar un mensaje
 * a un canal que quizas ni exista.
 */
export class IpcRouter {
  private readonly handlers = new Map<IpcChannel, IpcHandler<IpcChannel>>();
  private readonly middlewares: IpcMiddleware[] = [];

  constructor(
    private readonly logger: Logger,
    private readonly ids: IdGenerator,
    /** Resuelve la sesion vigente. La guarda de acceso la lee del contexto. */
    private readonly currentSession: () => AuthSession | null,
  ) {}

  use(middleware: IpcMiddleware): this {
    this.middlewares.push(middleware);
    return this;
  }

  register<C extends IpcChannel>(channel: C, handler: IpcHandler<C>): this {
    if (this.handlers.has(channel)) {
      throw new Error(`Canal IPC duplicado: ${channel}`);
    }
    this.handlers.set(channel, handler);
    return this;
  }

  /**
   * Igual que `register`, sin el tipado por canal especifico.
   *
   * Hace falta para un solo caso: la CLIENT del multipuesto en LAN, que
   * registra el MISMO reenviador HTTP para decenas de canales que no conoce
   * uno por uno en tiempo de compilacion (`main/bootstrap/client-bootstrap`).
   * La seguridad de tipos no se pierde en el camino — la entrada y la salida
   * siguen validandose con el `ipcContract` real en `dispatch` — esto solo
   * relaja la firma de *registro*, que es lo unico que no puede expresarse
   * con un tipo generico sobre una union grande sin duplicar el mapa entero.
   */
  registerAny(
    channel: IpcChannel,
    handler: (input: unknown, context: IpcContext) => Promise<unknown>,
  ): this {
    return this.register(channel, handler as IpcHandler<IpcChannel>);
  }

  /** Expone en ipcMain unicamente los canales registrados. Nada mas existe. */
  listen(): void {
    for (const [channel, handler] of this.handlers) {
      ipcMain.handle(`${IPC_INVOKE_PREFIX}${channel}`, (_event, payload: unknown) =>
        this.dispatch(channel, handler, payload),
      );
    }
    this.logger.info('IPC escuchando', { channels: [...this.handlers.keys()] });
  }

  dispose(): void {
    for (const channel of this.handlers.keys()) {
      ipcMain.removeHandler(`${IPC_INVOKE_PREFIX}${channel}`);
    }
  }

  /**
   * Punto de entrada para transportes que no son el IPC local de Electron
   * (hoy: el servidor LAN de `main/lan`). Mismo router, misma validacion,
   * misma cadena de middlewares — solo cambia de donde sale la sesion: en vez
   * de la del puesto (`currentSession`), la que resuelve el llamador a partir
   * del token que mando el dispositivo remoto.
   *
   * Es la razon de ser de esta clase separada de `ipcMain`: el core no sabe
   * que existe, y el transporte es un detalle de infraestructura que se puede
   * duplicar sin tocar un solo caso de uso (docs/01-arquitectura, seccion 7).
   */
  async handle(
    channel: IpcChannel,
    payload: unknown,
    session: AuthSession | null,
  ): Promise<IpcEnvelope<unknown>> {
    const handler = this.handlers.get(channel);
    if (handler === undefined) {
      return {
        ok: false,
        error: {
          kind: 'NOT_FOUND',
          code: 'UNKNOWN_CHANNEL',
          message: `Canal desconocido: ${channel}`,
        },
        requestId: this.ids.next(),
        durationMs: 0,
      };
    }
    return this.dispatch(channel, handler, payload, session);
  }

  private async dispatch(
    channel: IpcChannel,
    handler: IpcHandler<IpcChannel>,
    payload: unknown,
    session: AuthSession | null = this.currentSession(),
  ): Promise<IpcEnvelope<unknown>> {
    const requestId = this.ids.next();
    const startedAt = Date.now();
    const context: IpcContext = {
      channel,
      requestId,
      startedAt,
      session,
      logger: this.logger.child({ requestId, channel }),
    };

    try {
      const definition = ipcContract[channel];
      const core = async (): Promise<unknown> => {
        const input: unknown = definition.input.parse(payload);
        const output: unknown = await handler(input as never, context);
        return definition.output.parse(output);
      };

      const data = await this.runChain(context, core);
      return { ok: true, data, requestId, durationMs: Date.now() - startedAt };
    } catch (error) {
      return {
        ok: false,
        error: mapErrorToPayload(error),
        requestId,
        durationMs: Date.now() - startedAt,
      };
    }
  }

  /** Compone los middlewares de afuera hacia adentro. */
  private runChain(context: IpcContext, core: () => Promise<unknown>): Promise<unknown> {
    return this.middlewares.reduceRight<() => Promise<unknown>>(
      (next, middleware) => () => middleware(context, next),
      core,
    )();
  }
}
