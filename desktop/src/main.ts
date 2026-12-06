/**
 * Draftmaster Companion — proceso principal de Electron.
 * Lee el champ select del cliente de LoL (solo lectura) y lo muestra en un overlay siempre visible.
 */
import { app, BrowserWindow, Menu, Tray, globalShortcut, ipcMain, nativeImage, screen, shell, session } from 'electron';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { watchChampSelect, type LcuStatus } from '../../src/companion/lcuClient';
import type { LcuSession } from '../../src/companion/lcuMapper';

const WEB_ROOT = path.join(__dirname, '..', 'web');
const ICON_PATH = path.join(__dirname, '..', 'assets', 'icon.png');
const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');

interface Settings { autoShowOverlay: boolean }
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
function startStaticServer(): Promise<number> {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.normalize(path.join(WEB_ROOT, urlPath));
    if (!file.startsWith(WEB_ROOT)) { res.statusCode = 403; return res.end(); }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      if (urlPath.startsWith('/api/')) { res.statusCode = 404; return res.end(); }
      file = path.join(WEB_ROOT, 'index.html');
    }
    res.setHeader('Content-Type', MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve((server.address() as { port: number }).port)));
}

let port = 0;
let overlay: BrowserWindow | null = null;
let appWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let settings: Settings = { autoShowOverlay: true };
let lastSession: LcuSession | null = null;
let lastStatus: LcuStatus = 'CLIENT_CLOSED';
let clickThrough = false;
let quitting = false;

const lockWebContents = (win: BrowserWindow) => {
  const origin = `http://127.0.0.1:${port}`;
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(origin)) e.preventDefault(); });
};

function createOverlay(): BrowserWindow {
  const { workArea } = screen.getPrimaryDisplay();
  const win = new BrowserWindow({
    width: 340, height: 640, x: workArea.x + workArea.width - 360, y: workArea.y + 60,
    show: false, frame: false, transparent: true, resizable: true, skipTaskbar: true, alwaysOnTop: true,
    hasShadow: false, backgroundColor: '#00000000', icon: nativeImage.createFromPath(ICON_PATH),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true);
  lockWebContents(win);
  void win.loadURL(`http://127.0.0.1:${port}/#overlay`);
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
  return win;
}

function showOverlay(inactive = true) {
  if (!overlay) return;
  if (inactive) overlay.showInactive(); else overlay.show();
  overlay.setAlwaysOnTop(true, 'screen-saver');
}
function toggleOverlay() { if (overlay?.isVisible()) overlay.hide(); else showOverlay(false); }
function setClickThrough(v: boolean) {
  clickThrough = v;
  overlay?.setIgnoreMouseEvents(v, { forward: true });
}

function openAppWindow() {
  if (appWindow && !appWindow.isDestroyed()) { appWindow.show(); appWindow.focus(); return; }
  appWindow = new BrowserWindow({
    width: 1280, height: 860, title: 'Draftmaster', icon: nativeImage.createFromPath(ICON_PATH), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  lockWebContents(appWindow);
  void appWindow.loadURL(`http://127.0.0.1:${port}/`);
  appWindow.on('closed', () => { appWindow = null; });
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: 'Mostrar / ocultar overlay (Ctrl+Mayús+O)', click: toggleOverlay },
    { label: 'Clic a través del overlay (Ctrl+Mayús+C)', type: 'checkbox', checked: clickThrough, click: (i) => setClickThrough(i.checked) },
    { label: 'Mostrar solo al entrar a champ select', type: 'checkbox', checked: settings.autoShowOverlay, click: (i) => { settings.autoShowOverlay = i.checked; saveSettings(settings); } },
    { label: 'Iniciar con Windows', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { type: 'separator' },
    { label: 'Abrir Draftmaster', click: openAppWindow },
    { type: 'separator' },
    { label: 'Salir', click: () => { quitting = true; app.quit(); } },
  ]);
}

function send(channel: string, payload: unknown) {
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send(channel, payload);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) { app.quit(); } else {
  app.on('second-instance', () => { showOverlay(false); });
  app.whenReady().then(async () => {
    settings = loadSettings();
    // Sin permisos de cámara, ubicación, etc. para ninguna ventana.
    session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    port = await startStaticServer();
    overlay = createOverlay();

    tray = new Tray(nativeImage.createFromPath(ICON_PATH).resize({ width: 16, height: 16 }));
    tray.setToolTip('Draftmaster Companion');
    const refreshTray = () => tray?.setContextMenu(buildTrayMenu());
    refreshTray();
    tray.on('click', toggleOverlay);

    globalShortcut.register('CommandOrControl+Shift+O', toggleOverlay);
    globalShortcut.register('CommandOrControl+Shift+C', () => { setClickThrough(!clickThrough); refreshTray(); });

    ipcMain.handle('companion:get', () => ({ session: lastSession, status: lastStatus }));
    ipcMain.on('overlay:clickthrough', (_e, v: unknown) => { setClickThrough(Boolean(v)); refreshTray(); });
    ipcMain.on('overlay:hide', () => overlay?.hide());

    watchChampSelect(
      (status) => {
        lastStatus = status;
        send('companion:status', status);
        if (settings.autoShowOverlay) {
          if (status === 'CHAMP_SELECT') showOverlay(true);
          else overlay?.hide();
        }
      },
      (s) => { lastSession = s; send('companion:session', s); },
    );

    // Primera vez: se muestra el overlay para que se vea que la app corre (luego solo en champ select).
    if (!app.getLoginItemSettings().wasOpenedAtLogin) showOverlay(false);
  });
  app.on('window-all-closed', () => { /* queda en la bandeja */ });
  app.on('before-quit', () => { quitting = true; });
  app.on('will-quit', () => globalShortcut.unregisterAll());
}
