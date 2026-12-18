// Actualización automática: consulta las releases publicadas, descarga en segundo plano y ofrece reiniciar.
// Solo actúa en la app instalada (empaquetada); en desarrollo no hace nada.
import { app, dialog, type BrowserWindow } from 'electron';
import { autoUpdater } from 'electron-updater';

const CHECK_EVERY_MS = 4 * 60 * 60 * 1000;

import { nextUpdateState, type UpdateEvent, type UpdateState } from './updateLogic';
export type { UpdateState };

export function setupAutoUpdate(opts: { getWindow: () => BrowserWindow | null; onState: (s: UpdateState) => void }) {
  let state: UpdateState = { kind: app.isPackaged ? 'idle' : 'unsupported' };
  const set = (s: UpdateState) => { state = s; opts.onState(s); };
  const apply = (ev: UpdateEvent) => set(nextUpdateState(state, ev));
  if (!app.isPackaged) { opts.onState(state); return { check: async () => state, getState: () => state }; }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true; // si el usuario pospone, se instala al cerrar la app
  autoUpdater.allowPrerelease = false;
  autoUpdater.on('checking-for-update', () => apply({ type: 'checking' }));
  autoUpdater.on('update-available', (i) => apply({ type: 'available', version: i.version }));
  autoUpdater.on('update-not-available', () => apply({ type: 'not-available' }));
  autoUpdater.on('download-progress', (p) => apply({ type: 'progress', percent: p.percent }));
  autoUpdater.on('error', (e) => apply({ type: 'error', message: e }));
  autoUpdater.on('update-downloaded', async (i) => {
    apply({ type: 'downloaded', version: i.version });
    const win = opts.getWindow();
    const box = {
      type: 'info' as const, buttons: ['Reiniciar y actualizar', 'Más tarde'], defaultId: 0, cancelId: 1,
      title: 'Actualización lista', message: `Draftmaster Companion ${i.version} está listo para instalarse.`,
      detail: 'Se instalará solo la próxima vez que cierres la app si elegís "Más tarde".',
    };
    const r = win && !win.isDestroyed() ? await dialog.showMessageBox(win, box) : await dialog.showMessageBox(box);
    if (r.response === 0) autoUpdater.quitAndInstall(false, true);
  });

  const check = async () => {
    try { await autoUpdater.checkForUpdates(); } catch (e) { apply({ type: 'error', message: e }); }
    return state;
  };
  setTimeout(() => { void check(); }, 20_000);
  setInterval(() => { void check(); }, CHECK_EVERY_MS);
  return { check, getState: () => state };
}
