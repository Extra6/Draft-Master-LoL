// Actualización automática: consulta las releases publicadas, descarga en segundo plano y ofrece reiniciar.
// Solo actúa en la app instalada (empaquetada); en desarrollo no hace nada.
import { app, dialog, type BrowserWindow } from 'electron';
import { autoUpdater } from 'electron-updater';

const CHECK_EVERY_MS = 4 * 60 * 60 * 1000;

export type UpdateState = { kind: 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'error' | 'unsupported'; version?: string; percent?: number; message?: string };

export function setupAutoUpdate(opts: { getWindow: () => BrowserWindow | null; onState: (s: UpdateState) => void }) {
  let state: UpdateState = { kind: app.isPackaged ? 'idle' : 'unsupported' };
  const set = (s: UpdateState) => { state = s; opts.onState(s); };
  if (!app.isPackaged) { opts.onState(state); return { check: async () => state, getState: () => state }; }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true; // si el usuario pospone, se instala al cerrar la app
  autoUpdater.allowPrerelease = false;
  autoUpdater.on('checking-for-update', () => set({ kind: 'checking' }));
  autoUpdater.on('update-available', (i) => set({ kind: 'available', version: i.version }));
  autoUpdater.on('update-not-available', () => set({ kind: 'idle' }));
  autoUpdater.on('download-progress', (p) => set({ kind: 'downloading', version: state.version, percent: Math.round(p.percent) }));
  autoUpdater.on('error', (e) => set({ kind: 'error', message: String(e?.message ?? e).slice(0, 200) }));
  autoUpdater.on('update-downloaded', async (i) => {
    set({ kind: 'ready', version: i.version });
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
    try { await autoUpdater.checkForUpdates(); } catch (e) { set({ kind: 'error', message: String((e as Error)?.message ?? e).slice(0, 200) }); }
    return state;
  };
  setTimeout(() => { void check(); }, 20_000);
  setInterval(() => { void check(); }, CHECK_EVERY_MS);
  return { check, getState: () => state };
}
