import {
  ipcContract,
  ipcEvents,
  type IpcChannel,
  type IpcEventName,
  type IpcEventPayload,
  type IpcInput,
  type IpcOutput,
} from '@contracts/ipc/contract.js';
import { IpcCallError, type IpcEnvelope } from '@contracts/ipc/error.js';

/**
 * Cliente IPC tipado del renderer.
 *
 * Devuelve el valor y lanza IpcCallError ante fallo. En la UI las excepciones
 * son el modelo natural (error boundary + toast); el patron Result se queda del
 * lado del core, donde el compilador tiene que obligar a contemplar el error.
 */

const bridge = (): Window['barpos'] => {
  const b: unknown = window.barpos;
  if (b === undefined || b === null) {
    throw new Error('El puente del preload no esta disponible.');
  }
  return b as Window['barpos'];
};

export const invoke = async <C extends IpcChannel>(
  channel: C,
  // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- `z.void()` en el contrato produce `void`: es el tipo correcto para "sin argumentos".
  ...args: IpcInput<C> extends void ? [] : [input: IpcInput<C>]
): Promise<IpcOutput<C>> => {
  const raw = (await bridge().invoke(channel, args[0])) as IpcEnvelope<unknown>;

  if (!raw.ok) {
    throw new IpcCallError(raw.error, channel, raw.requestId);
  }
  // Se valida tambien en el renderer: main y renderer se despliegan juntos, pero
  // esto convierte una desincronizacion de contrato en un error claro y ubicable.
  return ipcContract[channel].output.parse(raw.data) as IpcOutput<C>;
};

/**
 * Valida el payload de un evento contra su esquema.
 *
 * El cast es necesario y seguro. Necesario porque TypeScript no puede relacionar
 * `ipcEvents[name]` con `E` cuando `name` es generico: infiere la union de TODOS
 * los payloads posibles, no el que corresponde a ese nombre. Seguro porque la
 * validacion en runtime ya garantiza justamente esa correspondencia: si el dato
 * no cumple el esquema de `name`, no se entrega.
 */
const parseEventPayload = <E extends IpcEventName>(
  name: E,
  payload: unknown,
): IpcEventPayload<E> | null => {
  const parsed = ipcEvents[name].safeParse(payload);
  return parsed.success ? (parsed.data as IpcEventPayload<E>) : null;
};

export const onEvent = <E extends IpcEventName>(
  name: E,
  handler: (payload: IpcEventPayload<E>) => void,
): (() => void) =>
  bridge().onEvent((message) => {
    if (message.name !== name) {
      return;
    }
    const payload = parseEventPayload(name, message.payload);
    if (payload !== null) {
      handler(payload);
    }
  });

export const appVersions = (): Window['barpos']['versions'] => bridge().versions;
