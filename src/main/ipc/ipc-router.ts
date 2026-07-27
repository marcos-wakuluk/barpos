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

  private async dispatch(
    channel: IpcChannel,
    handler: IpcHandler<IpcChannel>,
    payload: unknown,
  ): Promise<IpcEnvelope<unknown>> {
    const requestId = this.ids.next();
    const startedAt = Date.now();
    const context: IpcContext = {
      channel,
      requestId,
      startedAt,
      session: this.currentSession(),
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
