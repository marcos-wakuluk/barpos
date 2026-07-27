import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

/**
 * Superficie expuesta al renderer. Deliberadamente minima (ADR-001, ADR-016).
 *
 * - Sin logica: solo transporta.
 * - Sin dependencias en runtime (los tipos se borran al compilar), asi el bundle
 *   queda en unos pocos KB y no hay nada que auditar mas que esto.
 * - CommonJS obligatorio: Electron no soporta ESM en preloads con sandbox.
 *
 * La validacion de canales vive en el main: ipcMain solo registra los canales
 * del contrato, de modo que un canal inventado desde el renderer no existe.
 */

const IPC_INVOKE_PREFIX = 'barpos:invoke:';
const IPC_EVENT_CHANNEL = 'barpos:event';

export interface BarposBridge {
  invoke(channel: string, payload?: unknown): Promise<unknown>;
  onEvent(handler: (message: { name: string; payload: unknown }) => void): () => void;
  readonly versions: {
    readonly electron: string;
    readonly chrome: string;
    readonly node: string;
  };
}

const bridge: BarposBridge = {
  invoke: (channel, payload) => ipcRenderer.invoke(`${IPC_INVOKE_PREFIX}${channel}`, payload),

  onEvent: (handler) => {
    const listener = (
      _event: IpcRendererEvent,
      message: { name: string; payload: unknown },
    ): void => {
      handler(message);
    };
    ipcRenderer.on(IPC_EVENT_CHANNEL, listener);
    return () => {
      ipcRenderer.removeListener(IPC_EVENT_CHANNEL, listener);
    };
  },

  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
};

contextBridge.exposeInMainWorld('barpos', bridge);
