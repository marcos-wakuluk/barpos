import { join } from 'node:path';
import { BrowserWindow, shell } from 'electron';

const PRELOAD = join(import.meta.dirname, '../preload/index.cjs');
const RENDERER_HTML = join(import.meta.dirname, '../renderer/index.html');

/** Color del tema: la ventana nunca debe destellar en blanco en un boliche a oscuras. */
const BACKGROUND = '#0B0E14';

export const createMainWindow = (): BrowserWindow => {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    backgroundColor: BACKGROUND,
    autoHideMenuBar: true,
    webPreferences: {
      preload: PRELOAD,
      // Los tres pilares de ADR-001. No se tocan.
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });

  // Se muestra recien cuando hay algo pintado: cero flash blanco.
  window.once('ready-to-show', () => {
    window.show();
  });

  // Todo enlace externo va al navegador del sistema, nunca a una ventana de la app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  // Se bloquea cualquier navegacion fuera del bundle propio.
  window.webContents.on('will-navigate', (event, url) => {
    const devServer = process.env.ELECTRON_RENDERER_URL;
    if (devServer === undefined || !url.startsWith(devServer)) {
      event.preventDefault();
    }
  });

  const devServerUrl = process.env.ELECTRON_RENDERER_URL;
  if (devServerUrl !== undefined) {
    void window.loadURL(devServerUrl);
  } else {
    void window.loadFile(RENDERER_HTML);
  }

  return window;
};
