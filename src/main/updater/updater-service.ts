import { app } from 'electron';
import electronUpdater from 'electron-updater';
import type { Logger } from '@core/shared/kernel/logger.js';

// `electron-updater` es CommonJS: no expone `autoUpdater` como named export
// bajo ESM. El default export es el paquete completo.
const { autoUpdater } = electronUpdater;

export type UpdaterState =
  | 'unsupported'
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error';

export interface UpdaterStatus {
  readonly state: UpdaterState;
  readonly currentVersion: string;
  readonly availableVersion: string | null;
  readonly progressPercent: number | null;
  readonly error: string | null;
}

/**
 * Envoltorio sobre `electron-updater` (docs/07, X-08).
 *
 * Fuera de una build empaquetada y firmada, `autoUpdater` no tiene de donde
 * bajar nada: en desarrollo y en los tests E2E el estado queda en
 * `unsupported` sin tocar la libreria, en vez de fallar con un error de red
 * confuso. El feed real (`publish` en `electron-builder.yml`) es un TODO
 * documentado junto al del certificado EV: ambos hacen falta para firmar y
 * publicar un release de verdad.
 */
export class UpdaterService {
  private status: UpdaterStatus;

  constructor(private readonly logger: Logger) {
    this.status = {
      state: app.isPackaged ? 'idle' : 'unsupported',
      currentVersion: app.getVersion(),
      availableVersion: null,
      progressPercent: null,
      error: null,
    };

    if (app.isPackaged) {
      this.wireEvents();
    }
  }

  getStatus(): UpdaterStatus {
    return this.status;
  }

  async check(): Promise<UpdaterStatus> {
    if (!app.isPackaged) {
      return this.status;
    }
    this.status = { ...this.status, state: 'checking', error: null };
    try {
      await autoUpdater.checkForUpdates();
    } catch (error) {
      this.status = {
        ...this.status,
        state: 'error',
        error: error instanceof Error ? error.message : String(error),
      };
      this.logger.error('Fallo al buscar actualizaciones', error);
    }
    return this.status;
  }

  /** Cierra la app e instala lo ya descargado. Solo tiene sentido si `state === 'downloaded'`. */
  quitAndInstall(): void {
    if (this.status.state === 'downloaded') {
      autoUpdater.quitAndInstall();
    }
  }

  private wireEvents(): void {
    autoUpdater.on('checking-for-update', () => {
      this.status = { ...this.status, state: 'checking', error: null };
    });
    autoUpdater.on('update-available', (info) => {
      this.status = { ...this.status, state: 'available', availableVersion: info.version };
    });
    autoUpdater.on('update-not-available', () => {
      this.status = { ...this.status, state: 'not-available', availableVersion: null };
    });
    autoUpdater.on('download-progress', (progress) => {
      this.status = { ...this.status, state: 'downloading', progressPercent: progress.percent };
    });
    autoUpdater.on('update-downloaded', (info) => {
      this.status = {
        ...this.status,
        state: 'downloaded',
        availableVersion: info.version,
        progressPercent: 100,
      };
    });
    autoUpdater.on('error', (error) => {
      this.status = { ...this.status, state: 'error', error: error.message };
      this.logger.error('Error del actualizador', error);
    });
  }
}
