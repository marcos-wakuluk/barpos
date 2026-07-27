import { BrowserWindow } from 'electron';
import { ipcEvents, type IpcEventName, type IpcEventPayload } from '@contracts/ipc/contract.js';
import type { Logger } from '@core/shared/kernel/logger.js';

/** Un unico canal multiplexado: minimiza la superficie expuesta en el preload. */
export const IPC_EVENT_CHANNEL = 'barpos:event';

export interface IpcEventMessage {
  readonly name: IpcEventName;
  readonly payload: unknown;
}

/**
 * Push del main hacia el renderer. Sin esto la UI tendria que hacer polling,
 * que es justo lo que no queremos con una barra vendiendo.
 */
export class IpcEventPublisher {
  constructor(private readonly logger: Logger) {}

  emit<E extends IpcEventName>(name: E, payload: IpcEventPayload<E>): void {
    const parsed = ipcEvents[name].safeParse(payload);
    if (!parsed.success) {
      // Un evento malformado es un bug nuestro, no del usuario: se loguea y se descarta.
      this.logger.error('Evento IPC invalido, descartado', parsed.error, { event: name });
      return;
    }

    const message: IpcEventMessage = { name, payload: parsed.data };
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) {
        window.webContents.send(IPC_EVENT_CHANNEL, message);
      }
    }
  }
}
