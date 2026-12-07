/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Cliente de la API local del cliente de League of Legends (LCU). Solo Node (proceso principal de Electron).
 * - Descubre puerto y token desde la línea de comandos de LeagueClientUx (o el lockfile).
 * - Solo habla con 127.0.0.1; el certificado autofirmado del cliente se acepta ÚNICAMENTE para ese host.
 * - El token vive solo en memoria: nunca se registra en logs ni se guarda en disco.
 * - Solo lectura: no envía acciones al cliente (no elige, banea ni confirma nada).
 */
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import type { LcuSession } from './lcuMapper';
import type { LcuProfileRaw, LcuMasteryEntry, LcuMatchGame } from './playerProfile';
import { normalizeGameflow, type GameflowSession, type LiveGame } from './liveGame';

export interface LcuCredentials { port: number; token: string }

/** Extrae credenciales de la línea de comandos de LeagueClientUx.exe. */
export function parseCommandLine(cmd: string): (LcuCredentials & { installDir?: string }) | null {
  const port = /--app-port=(\d{2,5})/.exec(cmd)?.[1];
  const token = /--remote-auth-token=([\w-]+)/.exec(cmd)?.[1];
  if (!port || !token) return null;
  const install = /--install-directory=(?:"([^"]+)"|([^\s]+))/.exec(cmd);
  return { port: Number(port), token, installDir: install?.[1] ?? install?.[2] };
}

/** Formato del lockfile: `nombre:pid:puerto:contraseña:protocolo`. */
export function parseLockfile(content: string): LcuCredentials | null {
  const parts = content.trim().split(':');
  if (parts.length < 5) return null;
  const port = Number(parts[2]);
  if (!Number.isInteger(port) || port <= 0 || !parts[3]) return null;
  return { port, token: parts[3] };
}

const run = (file: string, args: string[]): Promise<string> =>
  new Promise((resolve) => {
    execFile(file, args, { windowsHide: true, timeout: 8000, maxBuffer: 1024 * 1024 }, (err, stdout) => resolve(err ? '' : String(stdout)));
  });

/** Busca el cliente en ejecución. Devuelve null si LoL no está abierto. */
export async function discoverCredentials(): Promise<LcuCredentials | null> {
  let cmd = '';
  if (process.platform === 'win32') {
    cmd = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      "(Get-CimInstance Win32_Process -Filter \"name='LeagueClientUx.exe'\" | Select-Object -ExpandProperty CommandLine) -join \"`n\""]);
  } else {
    cmd = await run('ps', ['-axww', '-o', 'command=']);
    cmd = cmd.split('\n').filter((l) => l.includes('LeagueClientUx')).join('\n');
  }
  const fromCmd = cmd ? parseCommandLine(cmd) : null;
  if (fromCmd) return { port: fromCmd.port, token: fromCmd.token };
  // Respaldo: lockfile en rutas de instalación habituales
  const candidates = [
    'C:\\Riot Games\\League of Legends\\lockfile',
    'D:\\Riot Games\\League of Legends\\lockfile',
    '/Applications/League of Legends.app/Contents/LoL/lockfile',
  ];
  for (const f of candidates) {
    try {
      const creds = parseLockfile(fs.readFileSync(path.normalize(f), 'utf8'));
      if (creds) return creds;
    } catch { /* no existe */ }
  }
  return null;
}

export type LcuFetchResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number };

export function lcuGet<T = unknown>(creds: LcuCredentials, urlPath: string, timeoutMs = 4000): Promise<LcuFetchResult<T>> {
  return new Promise((resolve) => {
    const req = https.request(
      {
        host: '127.0.0.1',
        port: creds.port,
        path: urlPath,
        method: 'GET',
        headers: { Authorization: 'Basic ' + Buffer.from(`riot:${creds.token}`).toString('base64'), Accept: 'application/json' },
        // Certificado autofirmado de Riot: se acepta solo porque el destino está fijado a 127.0.0.1.
        rejectUnauthorized: false,
        timeout: timeoutMs,
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { body += c; });
        res.on('end', () => {
          const status = res.statusCode ?? 0;
          if (status < 200 || status >= 300) return resolve({ ok: false, status });
          try { resolve({ ok: true, status, data: JSON.parse(body) as T }); } catch { resolve({ ok: false, status }); }
        });
      },
    );
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 0 }); });
    req.on('error', () => resolve({ ok: false, status: 0 }));
    req.end();
  });
}

/** Maestría e historial reciente del jugador conectado, tal como los tiene el propio cliente (sin API key de Riot). */
export async function fetchProfileRaw(creds: LcuCredentials): Promise<LcuProfileRaw | null> {
  const [m, h] = await Promise.all([
    lcuGet<LcuMasteryEntry[]>(creds, '/lol-champion-mastery/v1/local-player/champion-mastery', 8000),
    lcuGet<{ games?: { games?: LcuMatchGame[] } }>(creds, '/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=30', 8000),
  ]);
  const mastery = m.ok && Array.isArray(m.data) ? m.data : [];
  const games = h.ok && Array.isArray(h.data?.games?.games) ? (h.data.games!.games as LcuMatchGame[]) : [];
  if (!mastery.length && !games.length) return null;
  return { mastery, games };
}

/** Partida en curso (carga o juego) con los rivales ya visibles; null si no hay partida. */
export async function fetchLiveGame(creds: LcuCredentials, cache: { puuid: string | null; region: string | null }): Promise<LiveGame | null> {
  const ph = await lcuGet<string>(creds, '/lol-gameflow/v1/gameflow-phase');
  if (!ph.ok || !['GameStart', 'InProgress', 'Reconnect'].includes(String(ph.data))) return null;
  const sess = await lcuGet<GameflowSession>(creds, '/lol-gameflow/v1/session');
  if (!sess.ok) return null;
  if (!cache.puuid) {
    const me = await lcuGet<{ puuid?: string }>(creds, '/lol-summoner/v1/current-summoner');
    if (me.ok) cache.puuid = me.data.puuid ?? null;
  }
  if (!cache.region) {
    const rg = await lcuGet<{ region?: string }>(creds, '/riotclient/region-locale');
    if (rg.ok) cache.region = rg.data.region ?? null;
  }
  return normalizeGameflow(sess.data, cache.puuid, cache.region);
}

export type LcuStatus = 'CLIENT_CLOSED' | 'IN_CLIENT' | 'CHAMP_SELECT';

export interface ChampSelectWatcher { stop: () => void }

/**
 * Sondea el cliente cada `intervalMs`. Emite el estado de conexión y la sesión de champ select (o null al salir).
 * Re-descubre las credenciales cuando el cliente se reinicia.
 */
export function watchChampSelect(
  onStatus: (s: LcuStatus) => void,
  onSession: (s: LcuSession | null) => void,
  intervalMs = 800,
  onProfile?: (p: LcuProfileRaw) => void,
  onGame?: (g: LiveGame | null) => void,
): ChampSelectWatcher {
  let stopped = false;
  let creds: LcuCredentials | null = null;
  let lastStatus: LcuStatus | null = null;
  let lastRaw = '';
  let lastDiscovery = 0;
  let lastProfile = 0;
  let profileBusy = false;
  let lastGameRaw = '';
  let lastGameCheck = 0;
  const gameCache = { puuid: null as string | null, region: null as string | null };

  const setStatus = (s: LcuStatus) => { if (s !== lastStatus) { lastStatus = s; onStatus(s); } };

  const tick = async () => {
    if (stopped) return;
    try {
      if (!creds && Date.now() - lastDiscovery > 3000) {
        lastDiscovery = Date.now();
        creds = await discoverCredentials();
      }
      if (!creds) { setStatus('CLIENT_CLOSED'); if (lastRaw) { lastRaw = ''; onSession(null); } return; }
      // Perfil del jugador: al conectar y luego cada 15 min (nunca bloquea el sondeo de champ select).
      if (onProfile && !profileBusy && Date.now() - lastProfile > 15 * 60 * 1000) {
        profileBusy = true;
        const c = creds;
        void fetchProfileRaw(c).then((p) => { if (p) { lastProfile = Date.now(); onProfile(p); } else lastProfile = Date.now() - 14 * 60 * 1000; }).finally(() => { profileBusy = false; });
      }
      const r = await lcuGet<LcuSession>(creds, '/lol-champ-select/v1/session');
      if (r.ok) {
        setStatus('CHAMP_SELECT');
        const raw = JSON.stringify(r.data);
        if (raw !== lastRaw) { lastRaw = raw; onSession(r.data); }
      } else if (r.status === 404) {
        setStatus('IN_CLIENT');
        if (onGame && Date.now() - lastGameCheck > 3000) {
          lastGameCheck = Date.now();
          const g = await fetchLiveGame(creds, gameCache);
          const raw = g ? JSON.stringify(g) : '';
          if (raw !== lastGameRaw) { lastGameRaw = raw; onGame(g); }
        }
        if (lastRaw) { lastRaw = ''; onSession(null); }
      } else {
        // Cliente cerrado/reiniciado o token vencido: se vuelve a descubrir.
        creds = null;
        setStatus('CLIENT_CLOSED');
        if (lastRaw) { lastRaw = ''; onSession(null); }
      }
    } finally {
      if (!stopped) setTimeout(tick, intervalMs);
    }
  };
  void tick();
  return { stop: () => { stopped = true; } };
}
