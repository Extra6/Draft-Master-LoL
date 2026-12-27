/**
 * Draftmaster Companion — proceso principal de Electron.
 * Lee el champ select del cliente de LoL (solo lectura) y lo muestra en un overlay siempre visible.
 */
import { clampBoundsToWorkArea, pickSavedBounds, shouldPersistBounds, showAction, type Bounds } from './windowState';
import { app, BrowserWindow, Menu, Tray, globalShortcut, ipcMain, nativeImage, screen, shell, session, dialog } from 'electron';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { autoUpdater } from 'electron-updater';
import { log, logDir, readRecentErrors } from './logger';
import { MAX_RECENT_ERRORS, redactSecrets, stringifyArg } from './logCore';
import { createStaticHandler, isTrustedSender } from './securityCore';
import {
  formatShortcutLabel,
  isAllowedShortcut,
  normalizeShortcuts,
  registerShortcuts,
  SHORTCUT_ALTERNATIVES,
  unregisterAllShortcuts,
  type ShortcutId,
  type ShortcutRegistrationResult,
} from './shortcuts';
import { setupAutoUpdate, type UpdateState } from './updater';
import { applyItemSet, applyRunePage, requesterFor } from '../../src/companion/buildImportLcu';
import { watchChampSelect, fetchLiveClientData, discoverCredentials, type LcuStatus } from '../../src/companion/lcuClient';
import { stepLiveSignal, initialLiveSignal, markGameEnded } from '../../src/companion/liveSignal';
import type { LcuSession } from '../../src/companion/lcuMapper';

const WEB_ROOT = path.join(__dirname, '..', 'web');
const ICON_PATH = path.join(__dirname, '..', 'assets', 'icon.png');
const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');

interface Settings { autoShowOverlay: boolean; welcomed?: boolean; overlayBounds?: Bounds; appBounds?: Bounds; historyBounds?: Bounds; shortcuts?: Partial<Record<ShortcutId, string>> }
const loadSettings = (): Settings => {
  try { return { autoShowOverlay: true, ...JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8')) }; } catch { return { autoShowOverlay: true }; }
};
const saveSettings = (s: Settings) => { try { fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(s)); } catch { /* sin permisos: se ignora */ } };

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};

/** Sirve la web empaquetada solo en 127.0.0.1 (puerto aleatorio). */
function startStaticServer(): Promise<{ port: number; close: () => void }> {
  const server: http.Server = http.createServer(createStaticHandler(WEB_ROOT, () => (server.address() as { port: number } | null)?.port ?? -1, MIME));
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({
    port: (server.address() as { port: number }).port,
    close: () => { try { server.close(); } catch { /* ya cerrado */ } },
  })));
}

// La web (UI del overlay + motor de recomendaciones) se carga desde producción: cada push al repo la actualiza sin reinstalar.
// Si no hay conexión o el sitio no responde, se usa la copia empaquetada en esta instalación.
const REMOTE_URL = (process.env.DRAFTMASTER_URL || 'https://draftmaster-five.vercel.app').replace(/\/+$/, '');
let port = 0;
let webOrigin = '';
let lastReload = Date.now();
let overlay: BrowserWindow | null = null;
let appWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let settings: Settings = { autoShowOverlay: true };
let lastSession: LcuSession | null = null;
let lastStatus: LcuStatus = 'CLIENT_CLOSED';
let lastProfile: unknown = null;
let lastGame: unknown = null;
let lastPostGame: unknown = null;
let lastLive: unknown = null;
let liveSignal = initialLiveSignal();
let historyWindow: BrowserWindow | null = null;
let clickThrough = false;
let quitting = false;
let firstStatus = true;
let closeStaticServer: (() => void) | null = null;
let stopWatcher: (() => void) | null = null;
let refreshInterval: NodeJS.Timeout | null = null;
let liveTimer: NodeJS.Timeout | null = null;

async function pickWebOrigin(): Promise<string> {
  try {
    const r = await fetch(`${REMOTE_URL}/`, { method: 'HEAD', signal: AbortSignal.timeout(4000) });
    if (r.ok) return REMOTE_URL;
  } catch { /* sin red: copia local */ }
  return `http://127.0.0.1:${port}`;
}

const loadWeb = (win: BrowserWindow, hash = '') => {
  const localOrigin = `http://127.0.0.1:${port}`;
  let blankTimer: NodeJS.Timeout | undefined;
  const clearBlank = () => { if (blankTimer) { clearTimeout(blankTimer); blankTimer = undefined; } };
  win.once('closed', clearBlank);
  win.webContents.once('did-fail-load', (_e, _code, _desc, _url, isMainFrame) => {
    clearBlank();
    if (isMainFrame && !win.isDestroyed() && webOrigin !== localOrigin) void win.loadURL(`${localOrigin}/${hash}`);
  });
  // Si la web remota carga pero la app queda en blanco (error de JS en un deploy roto: solo queda el splash de carga de index.html), se pasa a la copia local empaquetada.
  if (webOrigin !== localOrigin) {
    win.webContents.once('did-finish-load', () => {
      clearBlank();
      blankTimer = setTimeout(() => {
        if (win.isDestroyed()) return;
        const curUrl = win.webContents.getURL();
        if (curUrl.startsWith(localOrigin)) return;
        win.webContents.executeJavaScript(`document.querySelectorAll('#root *').length`)
          .then((n: unknown) => { if (typeof n !== 'number' || n <= 3) void win.loadURL(`${localOrigin}/${hash}`); })
          .catch(() => { /* ventana cerrada */ });
      }, 8000);
    });
  }
  void win.loadURL(`${webOrigin}/${hash}`);
};

/** Recarga el overlay (trae la última versión desplegada) como máximo cada 10 min y nunca durante un champ select. */
async function refreshOverlay(force = false) {
  if (!overlay || overlay.isDestroyed() || lastStatus === 'CHAMP_SELECT') return;
  if (!force && Date.now() - lastReload < 10 * 60 * 1000) return;
  lastReload = Date.now();
  webOrigin = await pickWebOrigin();
  loadWeb(overlay, '#overlay');
}

const lockWebContents = (win: BrowserWindow) => {
  win.webContents.on('render-process-gone', (_e, d) => log('error', 'proceso de la ventana terminó:', d.reason, d.exitCode));
  win.webContents.on('did-fail-load', (_e, code, desc, url, isMainFrame) => { if (isMainFrame && code !== -3) log('warn', 'falló la carga de la ventana:', code, desc, url); });
  const origins = [REMOTE_URL, `http://127.0.0.1:${port}`];
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!origins.some((o) => url === o || url.startsWith(o + '/'))) e.preventDefault(); });
};

/** Todo mensaje IPC debe venir de una página de un origen propio (producción de Draftmaster o la copia local); el resto se ignora. */
const trustedOrigins = () => [new URL(REMOTE_URL).origin, `http://127.0.0.1:${port}`];
type IpcEvt = Electron.IpcMainEvent | Electron.IpcMainInvokeEvent;
const fromTrusted = (e: IpcEvt) => isTrustedSender(e.senderFrame?.url, trustedOrigins());
function onTrusted(channel: string, fn: (e: IpcEvt, ...a: any[]) => void) { // eslint-disable-line @typescript-eslint/no-explicit-any
  ipcMain.on(channel, (e, ...a) => { if (!fromTrusted(e)) { log('warn', 'IPC rechazado (origen no confiable):', channel); return; } fn(e, ...a); });
}
function handleTrusted(channel: string, fn: (e: IpcEvt, ...a: any[]) => unknown) { // eslint-disable-line @typescript-eslint/no-explicit-any
  ipcMain.handle(channel, (e, ...a) => { if (!fromTrusted(e)) { log('warn', 'IPC rechazado (origen no confiable):', channel); return null; } return fn(e, ...a); });
}

let narrowBounds: Electron.Rectangle | null = null;
function createOverlay(): BrowserWindow {
  const { workArea } = screen.getPrimaryDisplay();
  // Recuerda tamaño y posición de la ventana; solo se reutiliza si sigue visible en algún monitor.
  const areas = screen.getAllDisplays().map((d) => d.workArea);
  const rawSaved = pickSavedBounds(loadSettings().overlayBounds, areas);
  const saved = rawSaved ? clampBoundsToWorkArea(rawSaved, areas, 340, 360) : null;
  const win = new BrowserWindow({
    width: saved?.width ?? 480, height: saved?.height ?? Math.min(900, workArea.height - 60), minWidth: 340, minHeight: 360,
    x: saved?.x ?? workArea.x + workArea.width - 500, y: saved?.y ?? workArea.y + 40,
    show: false, frame: true, resizable: true, minimizable: true, maximizable: true, closable: true, alwaysOnTop: true, autoHideMenuBar: true, title: `Draftmaster Companion v${app.getVersion()}`,
    backgroundColor: '#08101a', icon: nativeImage.createFromPath(ICON_PATH),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, additionalArguments: [`--dm-origins=${REMOTE_URL},http://127.0.0.1:${port}`] },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.on('page-title-updated', (e) => e.preventDefault()); // el título de la ventana muestra la versión instalada
  win.setVisibleOnAllWorkspaces(true);
  lockWebContents(win);
  loadWeb(win, '#overlay');
  let saveTimer: NodeJS.Timeout | undefined;
  const persistBounds = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      // En modo expandido (panel ancho centrado) no se guarda: se conserva el tamaño angosto.
      if (win.isDestroyed() || !shouldPersistBounds({ destroyed: false, minimized: win.isMinimized(), maximized: win.isMaximized(), fullScreen: win.isFullScreen(), expanded: !!narrowBounds })) return;
      saveSettings({ ...loadSettings(), overlayBounds: win.getBounds() });
    }, 600);
  };
  win.on('moved', persistBounds); win.on('resized', persistBounds);
  win.on('closed', () => clearTimeout(saveTimer));
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
  return win;
}

function showOverlay(inactive = true, force = false) {
  if (!overlay || overlay.isDestroyed()) return;
  // Una ventana minimizada solo la restaura una acción explícita (atajo, bandeja): los avisos automáticos respetan que la minimizaste.
  const act = force ? (overlay.isMinimized() ? 'restore' : 'show') : showAction(overlay.isMinimized(), inactive);
  if (act === 'skip') return;
  if (act === 'restore') overlay.restore();
  if (inactive) overlay.showInactive(); else overlay.show();
  overlay.setAlwaysOnTop(true, 'screen-saver');
}
function toggleOverlay() { if (overlay && !overlay.isDestroyed() && overlay.isVisible() && !overlay.isMinimized()) overlay.hide(); else showOverlay(false); }
function setClickThrough(v: boolean) {
  clickThrough = v;
  // forward: el overlay sigue recibiendo el movimiento del mouse para reactivar los botones al pasar por encima.
  overlay?.setIgnoreMouseEvents(v, { forward: true });
  overlay?.webContents.send('overlay:clickthrough-state', v);
}

/** Tamaño y posición recordados para las ventanas normales (principal e historial); maximizada se restaura maximizada. */
function savedBoundsFor(key: 'appBounds' | 'historyBounds', def: { width: number; height: number }): Partial<Electron.BrowserWindowConstructorOptions> {
  const areas = screen.getAllDisplays().map((d) => d.workArea);
  const raw = pickSavedBounds(loadSettings()[key], areas);
  if (!raw) return def;
  const b = clampBoundsToWorkArea(raw, areas, 800, 560);
  return { x: b.x, y: b.y, width: b.width, height: b.height };
}
function trackBounds(win: BrowserWindow, key: 'appBounds' | 'historyBounds') {
  let timer: NodeJS.Timeout | undefined;
  const save = () => { clearTimeout(timer); timer = setTimeout(() => {
    if (win.isDestroyed() || !shouldPersistBounds({ destroyed: false, minimized: win.isMinimized(), maximized: win.isMaximized(), fullScreen: win.isFullScreen(), expanded: false })) return;
    saveSettings({ ...loadSettings(), [key]: win.getBounds() });
  }, 600); };
  win.on('moved', save); win.on('resized', save);
  win.on('closed', () => clearTimeout(timer));
}

function openAppWindow() {
  if (appWindow && !appWindow.isDestroyed()) { appWindow.show(); appWindow.focus(); return; }
  appWindow = new BrowserWindow({
    ...savedBoundsFor('appBounds', { width: 1280, height: 860 }), minWidth: 800, minHeight: 560, title: `Draftmaster v${app.getVersion()}`, icon: nativeImage.createFromPath(ICON_PATH), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  appWindow.on('page-title-updated', (e) => e.preventDefault());
  trackBounds(appWindow, 'appBounds');
  lockWebContents(appWindow);
  loadWeb(appWindow);
  appWindow.on('closed', () => { appWindow = null; });
}

function openHistoryWindow() {
  if (historyWindow && !historyWindow.isDestroyed()) { historyWindow.show(); historyWindow.focus(); return; }
  historyWindow = new BrowserWindow({
    ...savedBoundsFor('historyBounds', { width: 1100, height: 820 }), minWidth: 800, minHeight: 560, title: `Draftmaster v${app.getVersion()} · Historial`, icon: nativeImage.createFromPath(ICON_PATH), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  historyWindow.on('page-title-updated', (e) => e.preventDefault());
  trackBounds(historyWindow, 'historyBounds');
  lockWebContents(historyWindow);
  loadWeb(historyWindow, '#history');
  historyWindow.on('closed', () => { historyWindow = null; });
}

// Un error suelto en un sondeo o una consulta no debe cerrar la app ni mostrar el diálogo de error de Electron: se registra (sin secretos) y se sigue.
const safeErr = (e: unknown) => redactSecrets(stringifyArg(e));
process.on('unhandledRejection', (e) => { console.error('[companion] promesa rechazada sin manejar:', safeErr(e)); log('error', 'promesa rechazada sin manejar:', e); });
process.on('uncaughtException', (e) => { console.error('[companion] excepción sin capturar:', safeErr(e)); log('error', 'excepción sin capturar:', e); });

let updateState: UpdateState = { kind: 'idle' };
let updater: { check: () => Promise<UpdateState>; onBusyChanged: (busy: boolean) => void; dispose: () => void } | null = null;
const isDraftOrGameActive = () => lastStatus === 'CHAMP_SELECT' || Boolean(lastGame);
function updateLabel(): string {
  const v = updateState.version ? ` ${updateState.version}` : '';
  switch (updateState.kind) {
    case 'checking': return 'Buscando actualizaciones…';
    case 'available': return `Descargando actualización${v}…`;
    case 'downloading': return `Descargando actualización${v} (${updateState.percent ?? 0} %)`;
    case 'ready': return updateState.deferred ? `Actualización${v} lista (esperando fin de draft/partida)` : `Actualización${v} lista: reiniciar e instalar`;
    case 'offline': return 'Buscar actualizaciones (sin conexión)';
    case 'error': return updateState.errorReason === 'corrupt' ? 'Buscar actualizaciones (descarga dañada)' : 'Buscar actualizaciones (falló la última)';
    case 'unsupported': return `Versión ${app.getVersion()} (modo desarrollo)`;
    default: return `Buscar actualizaciones (v${app.getVersion()})`;
  }
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: `Draftmaster Companion v${app.getVersion()}`, enabled: false },
    { type: 'separator' },
    { label: 'Abrir Draftmaster', click: openAppWindow },
    { label: 'Abrir carpeta de registros (para reportar problemas)', click: () => { try { fs.mkdirSync(logDir(), { recursive: true }); } catch { /* ya existe */ } void shell.openPath(logDir()); } },
    { type: 'separator' },
    { label: `Mostrar / ocultar overlay (${formatShortcutLabel(normalizeShortcuts(settings.shortcuts).toggle)})`, click: toggleOverlay },
    { label: `Clic a través del overlay (${formatShortcutLabel(normalizeShortcuts(settings.shortcuts).clickThrough)})`, type: 'checkbox', checked: clickThrough, click: (i) => setClickThrough(i.checked) },
    { label: 'Iniciar con Windows', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { type: 'separator' },
    { label: 'Historial de partidas', click: openHistoryWindow },
    { type: 'separator' },
    { label: updateLabel(), enabled: updateState.kind !== 'unsupported' && updateState.kind !== 'checking' && updateState.kind !== 'downloading' && updateState.kind !== 'available',
      click: () => { if (updateState.kind === 'ready') { if (isDraftOrGameActive()) { log('info', 'actualizador: reinicio pospuesto por draft/partida activa'); return; } quitting = true; autoUpdater.quitAndInstall(false, true); } else void updater?.check(); } },
    { label: 'Salir', click: () => { quitting = true; app.quit(); } },
  ]);
}

function send(channel: string, payload: unknown) {
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send(channel, payload);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) { app.quit(); } else {
  app.on('second-instance', () => { openAppWindow(); showOverlay(false); });
  app.whenReady().then(async () => {
    log('info', `inicio v${app.getVersion()} · ${process.platform} · electron ${process.versions.electron}`);
    // El overlay siempre se abre solo al entrar a champ select: se ignora (y se corrige) cualquier valor viejo guardado en false.
    settings = { ...loadSettings(), autoShowOverlay: true };
    saveSettings(settings);
    // Sin permisos de cámara, ubicación, etc. para ninguna ventana.
    session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    const srv = await startStaticServer();
    port = srv.port;
    closeStaticServer = srv.close;
    webOrigin = await pickWebOrigin();
    overlay = createOverlay();
    const reclampWindows = () => {
      const areas = screen.getAllDisplays().map((d) => d.workArea);
      const clampWin = (win: BrowserWindow | null, minW: number, minH: number) => {
        if (!win || win.isDestroyed() || win.isMinimized() || win.isMaximized() || win.isFullScreen()) return;
        const cur = win.getBounds();
        const next = clampBoundsToWorkArea(cur, areas, minW, minH);
        if (next.x !== cur.x || next.y !== cur.y || next.width !== cur.width || next.height !== cur.height) win.setBounds(next);
      };
      clampWin(overlay, 340, 360);
      clampWin(appWindow, 800, 560);
      clampWin(historyWindow, 800, 560);
    };
    screen.on('display-removed', reclampWindows);
    screen.on('display-metrics-changed', reclampWindows);

    tray = new Tray(nativeImage.createFromPath(ICON_PATH).resize({ width: 16, height: 16 }));
    tray.setToolTip(`Draftmaster Companion v${app.getVersion()}`);
    const refreshTray = () => tray?.setContextMenu(buildTrayMenu());
    refreshTray();
    updater = setupAutoUpdate({
      getWindow: () => BrowserWindow.getAllWindows().find((w) => w !== overlay && !w.isDestroyed()) ?? null,
      isBusy: isDraftOrGameActive,
      onState: (st) => {
        if (st.kind === 'error' || st.kind === 'offline') log('warn', 'actualizador:', st);
        updateState = st;
        refreshTray();
        for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('updater:state', st, app.getVersion());
      },
    });
    handleTrusted('updater:get', () => ({ state: updateState, version: app.getVersion() }));
    onTrusted('updater:check', () => { void updater?.check(); });
    onTrusted('updater:install', () => {
      if (updateState.kind !== 'ready') return;
      if (isDraftOrGameActive()) { log('info', 'actualizador: instalación IPC pospuesta por draft/partida activa'); return; }
      quitting = true;
      autoUpdater.quitAndInstall(false, true);
    });
    tray.on('click', openAppWindow);

    let shortcutStatus: ShortcutRegistrationResult = { ok: [], failed: [] };
    const applyShortcuts = (next: Record<ShortcutId, string>) => {
      unregisterAllShortcuts(globalShortcut);
      shortcutStatus = registerShortcuts(globalShortcut, [
        { id: 'toggle', accelerator: next.toggle, handler: toggleOverlay },
        { id: 'clickThrough', accelerator: next.clickThrough, handler: () => { setClickThrough(!clickThrough); refreshTray(); } },
      ]);
      for (const f of shortcutStatus.failed) {
        log('warn', `atajo global no disponible (${f.id}): ${f.accelerator} (${f.reason})`);
      }
      refreshTray();
      return { wanted: next, ok: shortcutStatus.ok, failed: shortcutStatus.failed, alternatives: SHORTCUT_ALTERNATIVES };
    };
    const currentShortcuts = normalizeShortcuts(settings.shortcuts);
    applyShortcuts(currentShortcuts);

    handleTrusted('diagnostics:recent-errors', (_e, limit: unknown) => {
      const n = typeof limit === 'number' && Number.isFinite(limit) ? Math.max(0, Math.min(MAX_RECENT_ERRORS, Math.floor(limit))) : MAX_RECENT_ERRORS;
      return readRecentErrors(n);
    });
    handleTrusted('shortcuts:get', () => ({
      wanted: normalizeShortcuts(settings.shortcuts),
      ok: shortcutStatus.ok,
      failed: shortcutStatus.failed,
      alternatives: SHORTCUT_ALTERNATIVES,
    }));
    handleTrusted('shortcuts:set', (_e, id: unknown, accelerator: unknown) => {
      const cur = normalizeShortcuts(settings.shortcuts);
      if ((id !== 'toggle' && id !== 'clickThrough') || !isAllowedShortcut(id, accelerator)) {
        return { wanted: cur, ok: shortcutStatus.ok, failed: shortcutStatus.failed, alternatives: SHORTCUT_ALTERNATIVES };
      }
      const next: Record<ShortcutId, string> = { ...cur, [id]: accelerator };
      settings = { ...loadSettings(), autoShowOverlay: true, shortcuts: next };
      saveSettings(settings);
      return applyShortcuts(next);
    });

    handleTrusted('companion:get', () => ({ session: lastSession, status: lastStatus, profile: lastProfile, game: lastGame, postGame: lastPostGame, live: lastLive }));
    onTrusted('app:open-history', () => openHistoryWindow());
    // Importar runas / ítems al cliente: solo desde nuestras ventanas (origen propio) y con el pedido revalidado antes de escribir.
    handleTrusted('build:import', async (e, kind: unknown, payload: unknown) => {
      const origin = (() => { try { return new URL(e.senderFrame?.url ?? '').origin; } catch { return ''; } })();
      if (origin !== new URL(REMOTE_URL).origin && origin !== `http://127.0.0.1:${port}`) return { ok: false, code: 'INVALID', reason: 'origen' };
      if (kind !== 'runes' && kind !== 'items') return { ok: false, code: 'INVALID', reason: 'tipo' };
      const creds = await discoverCredentials();
      if (!creds) return { ok: false, code: 'NO_CLIENT' };
      const req = requesterFor(creds);
      return kind === 'runes' ? applyRunePage(req, payload) : applyItemSet(req, payload);
    });
    onTrusted('overlay:clickthrough', (_e, v: unknown) => { setClickThrough(Boolean(v)); refreshTray(); });
    onTrusted('overlay:hide', () => overlay?.hide());
    // Panel completo: ventana ancha centrada en la pantalla; al volver se restaura el tamaño y la posición anteriores.
    onTrusted('overlay:expand', (_e, expanded: unknown) => {
      if (!overlay || overlay.isDestroyed()) return;
      if (overlay.isMaximized()) overlay.unmaximize();
      if (overlay.isMinimized()) overlay.restore();
      const { workArea } = screen.getDisplayMatching(overlay.getBounds());
      if (expanded) {
        narrowBounds = overlay.getBounds();
        const w = Math.min(1180, workArea.width - 40), h = Math.min(720, workArea.height - 40);
        overlay.setBounds({ x: workArea.x + Math.round((workArea.width - w) / 2), y: workArea.y + Math.round((workArea.height - h) / 2), width: w, height: h });
      } else if (narrowBounds) { overlay.setBounds(narrowBounds); narrowBounds = null; }
      else overlay.setSize(480, Math.min(900, workArea.height - 60));
    });
    // Con clic-a-través activo, solo la barra de controles es clicable: el renderer avisa cuándo el mouse está sobre ella.
    onTrusted('overlay:hover', (_e, over: unknown) => { if (clickThrough) overlay?.setIgnoreMouseEvents(!over, { forward: true }); });

    stopWatcher = watchChampSelect(
      (status) => {
        const leftChampSelect = lastStatus === 'CHAMP_SELECT' && status !== 'CHAMP_SELECT';
        const enteredChampSelect = lastStatus !== 'CHAMP_SELECT' && status === 'CHAMP_SELECT';
        lastStatus = status;
        send('companion:status', status);
        if (enteredChampSelect && lastPostGame) { lastPostGame = null; send('companion:postgame', null); }
        if (enteredChampSelect) updater?.onBusyChanged(true);
        if (leftChampSelect) { void refreshOverlay(); updater?.onBusyChanged(isDraftOrGameActive()); }
        if (settings.autoShowOverlay) {
          if (status === 'CHAMP_SELECT') showOverlay(true, enteredChampSelect);
          else if (!lastGame && !lastPostGame && !firstStatus) overlay?.hide();
        }
        firstStatus = false;
        tray?.setToolTip(`Draftmaster Companion v${app.getVersion()} · ${status === 'CHAMP_SELECT' ? 'champ select' : status === 'IN_CLIENT' ? 'cliente conectado' : status === 'DEGRADED_LCU' ? 'cliente en modo degradado' : 'cliente de LoL cerrado'}`);
      },
      (s) => { lastSession = s; send('companion:session', s); },
      800,
      (p) => { lastProfile = p; send('companion:profile', p); },
      (g) => { const wasGame = Boolean(lastGame); lastGame = g; send('companion:game', g); if (Boolean(g) !== wasGame) updater?.onBusyChanged(isDraftOrGameActive()); if (settings.autoShowOverlay && lastStatus !== 'CHAMP_SELECT') { if (g) showOverlay(true); else if (!lastPostGame) overlay?.hide(); } },
      (pg) => { lastPostGame = pg; send('companion:postgame', pg); if (pg) { liveSignal = markGameEnded(liveSignal); if (lastLive) { lastLive = null; send('companion:live', null); } } // terminó la partida: el panel en vivo no convive con el post-game
        if (settings.autoShowOverlay && lastStatus !== 'CHAMP_SELECT' && pg) showOverlay(true); },
    ).stop;

    refreshInterval = setInterval(() => { if (!quitting) void refreshOverlay(); }, 30 * 60 * 1000);

    // Datos en vivo de la partida (Live Client Data API): solo responde mientras hay partida; sin partida no cuesta nada.
    const pollLive = async () => {
      if (quitting) return;
      try {
        const epoch = liveSignal.epoch; // si el post-game llega mientras esta petición vuela, su resultado es de la partida anterior y se descarta
        const live = await fetchLiveClientData();
        // Un fallo suelto del puerto 2999 no borra los datos en vivo (ver liveSignal.ts).
        // gameActive=true siempre: `lastGame` cae a null con la misma carga que hace fallar al puerto 2999 (revisión independiente), así que no sirve de atajo.
        const r = stepLiveSignal(liveSignal, live, true, 3, epoch);
        liveSignal = r.state;
        if (r.publish) { lastLive = r.value; send('companion:live', r.value); }
      } finally { if (!quitting) liveTimer = setTimeout(pollLive, 2000); }
    };
    void pollLive();

    // Primera vez: se muestra el overlay para que se vea que la app corre (luego solo en champ select).
    if (!app.getLoginItemSettings().wasOpenedAtLogin) { openAppWindow(); showOverlay(false); }
    // Bienvenida: una sola vez, con lo esencial para empezar (atajos, bandeja y dónde ver la versión).
    if (!loadSettings().welcomed && !app.getLoginItemSettings().wasOpenedAtLogin) {
      saveSettings({ ...loadSettings(), welcomed: true });
      void dialog.showMessageBox({
        type: 'info', title: 'Bienvenido a Draftmaster Companion', buttons: ['Entendido'], noLink: true,
        message: `Draftmaster Companion v${app.getVersion()} está funcionando.`,
        detail: [
          '• El overlay se abre solo cuando entrás a champ select.',
          '• Ctrl+Shift+O muestra u oculta el overlay.',
          '• Ctrl+Shift+C activa el clic a través (el juego recibe los clics).',
          '• El ícono de la bandeja (junto al reloj) tiene todas las opciones, incluido "Iniciar con Windows".',
          '• La app se actualiza sola; la versión se ve en ⚙ dentro del overlay.',
        ].join('\n'),
      });
    }
  });
  app.on('window-all-closed', () => { /* queda en la bandeja para que el overlay siga disponible */ });
  app.on('activate', () => { openAppWindow(); });
  app.on('before-quit', () => { quitting = true; });
  app.on('will-quit', () => {
    quitting = true;
    stopWatcher?.(); stopWatcher = null;
    if (refreshInterval) { clearInterval(refreshInterval); refreshInterval = null; }
    if (liveTimer) { clearTimeout(liveTimer); liveTimer = null; }
    updater?.dispose();
    closeStaticServer?.(); closeStaticServer = null;
    unregisterAllShortcuts(globalShortcut);
  });
}
