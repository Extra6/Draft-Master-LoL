// Actualización automática: consulta las releases publicadas, descarga en segundo plano y ofrece reiniciar.
// Solo actúa en la app instalada (empaquetada); en desarrollo no hace nada.
// Nunca interrumpe un champ select o una partida en curso.
import { app, dialog, type BrowserWindow } from 'electron';
import { autoUpdater } from 'electron-updater';
import { nextRetryDelayMs, nextUpdateState, shouldPromptUpdateRestart, type UpdateEvent, type UpdateState } from './updateLogic';
export type { UpdateState };

const CHECK_EVERY_MS = 4 * 60 * 60 * 1000;

export function setupAutoUpdate(opts: {
  getWindow: () => BrowserWindow | null;
  onState: (s: UpdateState) => void;
  /** Devuelve true si hay champ select o partida activa (evita diálogo/reinicio). */
  isBusy?: () => boolean;
}) {
  let state: UpdateState = { kind: app.isPackaged ? 'idle' : 'unsupported' };
  let retryTimer: NodeJS.Timeout | undefined;
  let startupTimer: NodeJS.Timeout | undefined;
  let periodicTimer: NodeJS.Timeout | undefined;
  let disposed = false;
  let sawErrorInCheck = false;
  let promptedVersion: string | null = null;
  let prompting = false;
  const isBusy = opts.isBusy ?? (() => false);

  const set = (s: UpdateState) => { state = s; opts.onState(s); };
  const clearRetry = () => { if (retryTimer) { clearTimeout(retryTimer); retryTimer = undefined; } };
  const scheduleRetry = () => {
    clearRetry();
    if (disposed) return;
    const attempt = Math.max(0, (state.retryAttempt ?? 1) - 1);
    retryTimer = setTimeout(() => { if (!disposed) void check(); }, nextRetryDelayMs(attempt));
  };

  const maybePromptRestart = async () => {
    if (prompting || !shouldPromptUpdateRestart(state, isBusy())) return;
    if (!state.version || promptedVersion === state.version) return;
    prompting = true;
    promptedVersion = state.version;
    try {
      const win = opts.getWindow();
      const box = {
        type: 'info' as const, buttons: ['Reiniciar y actualizar', 'Más tarde'], defaultId: 0, cancelId: 1,
        title: 'Actualización lista', message: `Draftmaster Companion ${state.version} está listo para instalarse.`,
        detail: 'Se instalará solo la próxima vez que cierres la app si elegís "Más tarde".',
      };
      const r = win && !win.isDestroyed() ? await dialog.showMessageBox(win, box) : await dialog.showMessageBox(box);
      // Revalidar que el usuario no entró a champ select mientras el diálogo estaba abierto.
      if (r.response === 0 && !isBusy()) autoUpdater.quitAndInstall(false, true);
    } finally {
      prompting = false;
    }
  };

  const apply = (ev: UpdateEvent) => {
    set(nextUpdateState(state, ev));
    if (state.kind === 'error' || state.kind === 'offline') scheduleRetry();
    else if (state.kind === 'idle' || state.kind === 'ready' || state.kind === 'available') clearRetry();
  };

  if (!app.isPackaged) {
    opts.onState(state);
    return {
      check: async () => state,
      getState: () => state,
      onBusyChanged: (_busy: boolean) => {},
      dispose: () => {},
    };
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true; // si el usuario pospone, se instala al cerrar la app
  autoUpdater.allowPrerelease = false;
  autoUpdater.on('checking-for-update', () => apply({ type: 'checking' }));
  autoUpdater.on('update-available', (i) => apply({ type: 'available', version: i.version }));
  autoUpdater.on('update-not-available', () => apply({ type: 'not-available' }));
  autoUpdater.on('download-progress', (p) => apply({ type: 'progress', percent: p.percent }));
  autoUpdater.on('error', (e) => { sawErrorInCheck = true; apply({ type: 'error', message: e }); });
  autoUpdater.on('update-downloaded', (i) => {
    apply({ type: 'downloaded', version: i.version, busy: isBusy() });
    void maybePromptRestart();
  });

  const check = async () => {
    if (disposed) return state;
    if (state.kind === 'checking' || state.kind === 'available' || state.kind === 'downloading' || state.kind === 'ready') return state;
    sawErrorInCheck = false;
    try { await autoUpdater.checkForUpdates(); } catch (e) { if (!sawErrorInCheck) apply({ type: 'error', message: e }); }
    return state;
  };
  const onBusyChanged = (busy: boolean) => {
    if (disposed) return;
    if (busy && state.kind === 'ready' && !state.deferred) {
      apply({ type: 'busy-set' });
      return;
    }
    if (!busy && state.kind === 'ready') {
      if (state.deferred) apply({ type: 'busy-cleared' });
      void maybePromptRestart();
    }
  };
  const dispose = () => {
    disposed = true;
    clearRetry();
    if (startupTimer) { clearTimeout(startupTimer); startupTimer = undefined; }
    if (periodicTimer) { clearInterval(periodicTimer); periodicTimer = undefined; }
  };

  startupTimer = setTimeout(() => { if (!disposed) void check(); }, 20_000);
  periodicTimer = setInterval(() => { if (!disposed) void check(); }, CHECK_EVERY_MS);
  return { check, getState: () => state, onBusyChanged, dispose };
}
