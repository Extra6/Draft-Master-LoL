/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Cliente de la API local del cliente de League of Legends (LCU). Solo Node (proceso principal de Electron).
 * - Descubre puerto y token desde la línea de comandos de LeagueClientUx (o el lockfile).
 * - Solo habla con 127.0.0.1; el certificado autofirmado del cliente se acepta ÚNICAMENTE para ese host.
 * - El token vive solo en memoria: nunca se registra en logs ni se guarda en disco.
 * - Lectura de estado y, solo cuando el usuario lo pide con un botón, escritura de páginas de runas y sets de ítems (ver buildImportLcu.ts).
 * - Nunca elige, banea ni confirma nada en la partida.
 */
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import type { LcuSession } from './lcuMapper';
import type { LcuProfileRaw, LcuMasteryEntry, LcuMatchGame } from './playerProfile';
import { normalizeGameflow, type GameflowSession, type LiveGame } from './liveGame';
import {
  normalizeLcuEogToPostGame,
  normalizeLcuMatchToPostGame,
  type LcuEogStatsBlock,
  type LcuMatchDetailDto,
  type PostGameMatchInput,
  type RawTimelineDto,
} from './postGame';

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

/** Carpetas posibles de LoL: la instalación registrada por Riot Client y las rutas habituales en cualquier disco. */
export function candidateLockfiles(env: NodeJS.ProcessEnv = process.env, exists: (f: string) => boolean = fs.existsSync, read: (f: string) => string = (f) => fs.readFileSync(f, 'utf8')): string[] {
  const out: string[] = [];
  const programData = env.ProgramData || env.PROGRAMDATA;
  if (programData) {
    // Riot Client guarda dónde está instalado el juego (funciona con cualquier disco/carpeta personalizada).
    const yaml = path.join(programData, 'Riot Games', 'Metadata', 'league_of_legends.live', 'league_of_legends.live.product_settings.yaml');
    try {
      if (exists(yaml)) {
        const m = /product_install_full_path:\s*["']?([^"'\r\n]+?)["']?\s*$/m.exec(read(yaml));
        if (m) out.push(path.join(m[1].trim(), 'lockfile'));
      }
    } catch { /* sin permiso: se prueban las rutas habituales */ }
  }
  if (process.platform === 'win32') {
    for (const d of 'CDEFGHIJKLMNOPQRSTUVWXYZ') {
      out.push(`${d}:\\Riot Games\\League of Legends\\lockfile`, `${d}:\\Program Files\\Riot Games\\League of Legends\\lockfile`, `${d}:\\Juegos\\Riot Games\\League of Legends\\lockfile`);
    }
  } else out.push('/Applications/League of Legends.app/Contents/LoL/lockfile');
  return [...new Set(out)];
}

/** Busca el cliente en ejecución. Devuelve null si LoL no está abierto. */
export async function discoverCredentials(): Promise<LcuCredentials | null> {
  let cmd = '';
  if (process.platform === 'win32') {
    cmd = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      "(Get-CimInstance Win32_Process -Filter \"name='LeagueClientUx.exe'\" | Select-Object -ExpandProperty CommandLine) -join \"`n\""]);
    // Respaldo: wmic (algunas instalaciones de Windows no tienen PowerShell CIM disponible).
    if (!parseCommandLine(cmd)) cmd = await run('wmic', ['process', 'where', "name='LeagueClientUx.exe'", 'get', 'commandline', '/format:list']);
  } else {
    cmd = await run('ps', ['-axww', '-o', 'command=']);
    cmd = cmd.split('\n').filter((l) => l.includes('LeagueClientUx')).join('\n');
  }
  const fromCmd = cmd ? parseCommandLine(cmd) : null;
  if (fromCmd) return { port: fromCmd.port, token: fromCmd.token };
  // Con el cliente ejecutado como administrador Windows oculta su línea de comandos: el lockfile sigue siendo legible.
  const install = cmd ? parseCommandLine(cmd)?.installDir : undefined;
  const files = [...(install ? [path.join(install, 'lockfile')] : []), ...candidateLockfiles()];
  for (const f of files) {
    try {
      const creds = parseLockfile(fs.readFileSync(path.normalize(f), 'utf8'));
      if (creds) return creds;
    } catch { /* no existe */ }
  }
  return null;
}

export type LcuFetchResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number };

export type LcuMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';
/** Pedido genérico a la API local (solo 127.0.0.1). Con cuerpo, lo envía como JSON. */
export function lcuRequest<T = unknown>(creds: LcuCredentials, method: LcuMethod, urlPath: string, body?: unknown, timeoutMs = 4000): Promise<LcuFetchResult<T>> {
  return new Promise((resolve) => {
    const payload = body === undefined ? null : Buffer.from(JSON.stringify(body), 'utf8');
    const req = https.request(
      {
        host: '127.0.0.1',
        port: creds.port,
        path: urlPath,
        method,
        headers: {
          Authorization: 'Basic ' + Buffer.from(`riot:${creds.token}`).toString('base64'), Accept: 'application/json',
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': String(payload.length) } : {}),
        },
        // Certificado autofirmado de Riot: se acepta solo porque el destino está fijado a 127.0.0.1.
        rejectUnauthorized: false,
        timeout: timeoutMs,
      },
      (res) => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { text += c; });
        res.on('end', () => {
          const status = res.statusCode ?? 0;
          if (status < 200 || status >= 300) return resolve({ ok: false, status });
          if (!text.trim()) return resolve({ ok: true, status, data: null as T });
          try { resolve({ ok: true, status, data: JSON.parse(text) as T }); } catch { resolve({ ok: false, status }); }
        });
      },
    );
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 0 }); });
    req.on('error', () => resolve({ ok: false, status: 0 }));
    if (payload) req.write(payload);
    req.end();
  });
}

export function lcuGet<T = unknown>(creds: LcuCredentials, urlPath: string, timeoutMs = 4000): Promise<LcuFetchResult<T>> {
  return lcuRequest<T>(creds, 'GET', urlPath, undefined, timeoutMs);
}

/** Live Client Data API del juego en curso (puerto 2999, sin autenticación, solo 127.0.0.1, certificado autofirmado). */
export function fetchLiveClientData(timeoutMs = 1500): Promise<unknown | null> {
  return new Promise((resolve) => {
    const req = https.request(
      { host: '127.0.0.1', port: 2999, path: '/liveclientdata/allgamedata', method: 'GET', headers: { Accept: 'application/json' }, rejectUnauthorized: false, timeout: timeoutMs },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { body += c; });
        res.on('end', () => {
          if ((res.statusCode ?? 0) !== 200) return resolve(null);
          try { resolve(JSON.parse(body)); } catch { resolve(null); }
        });
      },
    );
    req.on('timeout', () => { req.destroy(); resolve(null); });
    req.on('error', () => resolve(null));
    req.end();
  });
}

type LcuGetFn = <T = unknown>(creds: LcuCredentials, urlPath: string, timeoutMs?: number) => Promise<LcuFetchResult<T>>;

/** Maestría e historial reciente del jugador conectado, tal como los tiene el propio cliente (sin API key de Riot). */
export async function fetchProfileRaw(creds: LcuCredentials, get: LcuGetFn = lcuGet): Promise<LcuProfileRaw | null> {
  const [m, h, me] = await Promise.all([
    get<LcuMasteryEntry[]>(creds, '/lol-champion-mastery/v1/local-player/champion-mastery', 8000),
    get<{ games?: { games?: LcuMatchGame[] } }>(creds, '/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=30', 8000),
    get<{ puuid?: string }>(creds, '/lol-summoner/v1/current-summoner'),
  ]);
  const mastery = m.ok && Array.isArray(m.data) ? m.data : [];
  const games = h.ok && Array.isArray(h.data?.games?.games) ? (h.data.games!.games as LcuMatchGame[]) : [];
  if (!mastery.length && !games.length) return null;
  return { mastery, games, puuid: me.ok ? me.data?.puuid ?? null : null };
}

/** Partida en curso (carga o juego) con los rivales ya visibles; null si no hay partida. */
export async function fetchLiveGame(creds: LcuCredentials, cache: { puuid: string | null; region: string | null }, get: LcuGetFn = lcuGet): Promise<LiveGame | null> {
  const ph = await get<string>(creds, '/lol-gameflow/v1/gameflow-phase');
  if (!ph.ok || !['GameStart', 'InProgress', 'Reconnect'].includes(String(ph.data))) return null;
  const sess = await get<GameflowSession>(creds, '/lol-gameflow/v1/session');
  if (!sess.ok) return null;
  if (!cache.puuid) {
    const me = await get<{ puuid?: string }>(creds, '/lol-summoner/v1/current-summoner');
    if (me.ok) cache.puuid = me.data?.puuid ?? null;
  }
  if (!cache.region) {
    const rg = await get<{ region?: string }>(creds, '/riotclient/region-locale');
    if (rg.ok) cache.region = rg.data?.region ?? null;
  }
  return normalizeGameflow(sess.data, cache.puuid, cache.region);
}

async function ensurePuuid(creds: LcuCredentials, cache: { puuid: string | null }, get: LcuGetFn = lcuGet): Promise<string | null> {
  if (!cache.puuid) {
    const me = await get<{ puuid?: string }>(creds, '/lol-summoner/v1/current-summoner');
    if (me.ok) cache.puuid = me.data?.puuid ?? null;
  }
  return cache.puuid;
}

async function fetchFullLcuPostGameById(
  creds: LcuCredentials,
  gameId: number,
  puuid: string | null,
  get: LcuGetFn = lcuGet,
): Promise<PostGameMatchInput | null> {
  if (!Number.isInteger(gameId) || gameId <= 0) return null;
  const [gameRes, tlRes] = await Promise.all([
    get<LcuMatchDetailDto>(creds, `/lol-match-history/v1/games/${gameId}`, 6000),
    get<RawTimelineDto>(creds, `/lol-match-history/v1/game-timelines/${gameId}`, 6000),
  ]);
  if (!gameRes.ok) return null;
  return normalizeLcuMatchToPostGame(gameRes.data, tlRes.ok ? tlRes.data : null, puuid);
}

const IN_GAME_PHASES = ['GameStart', 'InProgress', 'Reconnect'];
/** true solo si la fase del gameflow se pudo leer y no es de partida en curso (fase ilegible = no se puede afirmar que terminó). */
export async function gameNotInProgress(creds: LcuCredentials, get: LcuGetFn = lcuGet): Promise<boolean> {
  const ph = await get<string>(creds, '/lol-gameflow/v1/gameflow-phase');
  return ph.ok && typeof ph.data === 'string' && ph.data !== '' && !IN_GAME_PHASES.includes(ph.data);
}

/**
 * Datos post-partida en pantalla final del cliente (`PreEndOfGame`, `WaitingForStats`, `EndOfGame`).
 * Intenta obtener detalle + timeline completo desde `lol-match-history/v1/games/{id}` y si aún no se
 * indexó devuelve el bloque inmediato `/lol-end-of-game/v1/eog-stats-block` sin inventar timeline.
 */
export async function fetchPostGame(
  creds: LcuCredentials,
  cache: { puuid: string | null; region: string | null },
  get: LcuGetFn = lcuGet,
): Promise<PostGameMatchInput | null> {
  const ph = await get<string>(creds, '/lol-gameflow/v1/gameflow-phase');
  if (!ph.ok || !['PreEndOfGame', 'WaitingForStats', 'EndOfGame'].includes(String(ph.data))) return null;
  const puuid = await ensurePuuid(creds, cache, get);
  const eog = await get<LcuEogStatsBlock>(creds, '/lol-end-of-game/v1/eog-stats-block', 5000);
  const gameId = eog.ok && typeof eog.data?.gameId === 'number' ? eog.data.gameId : 0;
  if (gameId > 0) {
    const full = await fetchFullLcuPostGameById(creds, gameId, puuid, get);
    if (full) return full;
  }
  return eog.ok ? normalizeLcuEogToPostGame(eog.data, puuid) : null;
}

/** Última partida SR jugable (≥5 min) desde el historial del cliente con detalle y línea de tiempo. */
export async function fetchRecentPostGame(
  creds: LcuCredentials,
  cache: { puuid: string | null; region: string | null },
  get: LcuGetFn = lcuGet,
): Promise<PostGameMatchInput | null> {
  const puuid = await ensurePuuid(creds, cache, get);
  const hist = await get<{ games?: { games?: LcuMatchGame[] } }>(
    creds,
    '/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=5',
    6000,
  );
  if (!hist.ok) return null;
  const candidate = (hist.data?.games?.games ?? []).find((g) => (g.gameId ?? 0) > 0 && (g.gameDuration ?? 0) >= 300);
  if (!candidate?.gameId) return null;
  return fetchFullLcuPostGameById(creds, candidate.gameId, puuid, get);
}

export type LcuStatus = 'CLIENT_CLOSED' | 'IN_CLIENT' | 'CHAMP_SELECT' | 'DEGRADED_LCU';

/** Valida la forma mínima esperada de `/lol-champ-select/v1/session` para detectar cambios de versión del LCU sin fallar. */
export function isValidLcuSessionPayload(data: unknown): data is LcuSession {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const o = data as Record<string, unknown>;
  if ('myTeam' in o && o.myTeam !== undefined && !Array.isArray(o.myTeam)) return false;
  if ('theirTeam' in o && o.theirTeam !== undefined && !Array.isArray(o.theirTeam)) return false;
  if ('actions' in o && o.actions !== undefined && !Array.isArray(o.actions)) return false;
  return 'myTeam' in o || 'theirTeam' in o || 'timer' in o;
}

export interface ChampSelectWatcher { stop: () => void }

/**
 * Espera entre búsquedas del cliente cuando no está abierto. Cada búsqueda lanza PowerShell (caro), así que con el cliente cerrado
 * se espacia: 3 s las primeras veces y hasta 15 s después. Al encontrarlo vuelve a 3 s.
 */
export const discoveryDelayMs = (failures: number): number => [3000, 3000, 5000, 8000, 12000, 15000][Math.min(Math.max(0, Math.floor(failures)), 5)];

/**
 * Consulta read-only de la versión del cliente de LoL (U8).
 * Endpoint candidato (NO verificado contra un cliente real en este entorno):
 *   "pendiente de verificar con un cliente real" — por regla de honestidad (R7), en producción NO se llama
 *   a un endpoint no verificado y devuelve `null` (0 llamadas, 0 fallos, sin inventar datos).
 * Solo si se inyecta `endpoint` explícitamente (p. ej. pruebas unitarias con respuesta simulada)
 * consulta usando el mismo mecanismo de auth/timeout (`get`) y valida el resultado de forma segura.
 */
export const LCU_CLIENT_VERSION_ENDPOINT: string | null = null;

export function parseClientVersionPayload(data: unknown): string | null {
  if (typeof data === 'string') {
    const clean = data.trim().replace(/^"|"$/g, '');
    return /^\d+\.\d+(?:\.\d+){0,2}$/.test(clean) ? clean.slice(0, 30) : null;
  }
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const rec = data as Record<string, unknown>;
    const raw = rec.version ?? rec.gameVersion ?? rec.clientVersion ?? rec.patchline;
    if (typeof raw === 'string') {
      const clean = raw.trim();
      return /^\d+\.\d+(?:\.\d+){0,2}$/.test(clean) ? clean.slice(0, 30) : null;
    }
  }
  return null;
}

export async function fetchClientVersion(
  creds: LcuCredentials,
  get: LcuGetFn = lcuGet,
  endpoint: string | null = LCU_CLIENT_VERSION_ENDPOINT,
  timeoutMs = 2000,
): Promise<string | null> {
  if (!endpoint) return null;
  try {
    const r = await Promise.race([
      get<unknown>(creds, endpoint),
      new Promise<LcuFetchResult<unknown>>((resolve) => setTimeout(() => resolve({ ok: false, status: 0 }), timeoutMs)),
    ]);
    if (!r.ok) return null;
    return parseClientVersionPayload(r.data);
  } catch {
    return null;
  }
}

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
  onPostGame?: (pg: PostGameMatchInput | null) => void,
  /** Solo para pruebas: reemplaza el descubrimiento de credenciales y el GET al cliente. */
  io: { discover: () => Promise<LcuCredentials | null>; get: LcuGetFn } = { discover: discoverCredentials, get: lcuGet },
): ChampSelectWatcher {
  let stopped = false;
  let connectionGen = 0;
  let creds: LcuCredentials | null = null;
  let lastStatus: LcuStatus | null = null;
  let lastRaw = '';
  let lastDiscovery = 0;
  let discoveryFailures = 0;
  let consecutiveGetFailures = 0;
  let lastProfile = 0;
  let profileBusy = false;
  let lastGameRaw = '';
  let lastGameCheck = 0;
  let lastPostGameSig = '';
  let lastPostGameCheck = 0;
  let lastAccountCheck = 0;
  let lastPuuid: string | null = null;
  let wasInLiveGame = false;
  const gameCache = { puuid: null as string | null, region: null as string | null };

  const setStatus = (s: LcuStatus) => { if (s !== lastStatus) { lastStatus = s; onStatus(s); } };

  const clearVolatileState = () => {
    if (lastRaw) { lastRaw = ''; onSession(null); }
    if (lastGameRaw) { lastGameRaw = ''; onGame?.(null); }
    if (lastPostGameSig) { lastPostGameSig = ''; onPostGame?.(null); }
  };

  const resetConnectionState = () => {
    connectionGen++;
    profileBusy = false;
    lastProfile = 0;
    lastGameCheck = 0;
    lastPostGameCheck = 0;
    lastAccountCheck = 0;
    wasInLiveGame = false;
    gameCache.puuid = null;
    gameCache.region = null;
    lastPuuid = null;
    clearVolatileState();
  };

  const handleAccountPuuid = (puuid: string | null): boolean => {
    if (!puuid) return false;
    if (lastPuuid && puuid !== lastPuuid) {
      // Cambio de cuenta: invalida promesas previas, limpia estado de la cuenta anterior y fuerza recarga de perfil.
      connectionGen++;
      profileBusy = false;
      lastProfile = 0;
      lastGameCheck = 0;
      lastPostGameCheck = 0;
      wasInLiveGame = false;
      gameCache.puuid = puuid;
      gameCache.region = null;
      lastPuuid = puuid;
      clearVolatileState();
      return true;
    }
    lastPuuid = puuid;
    gameCache.puuid = puuid;
    return false;
  };

  const refreshProfile = (c: LcuCredentials, emitOnSuccess: boolean) => {
    if (!onProfile || profileBusy) return;
    profileBusy = true;
    const gen = connectionGen;
    void fetchProfileRaw(c, io.get)
      .then((p) => {
        if (stopped || gen !== connectionGen) return;
        if (p) {
          handleAccountPuuid(p.puuid ?? null);
          lastProfile = Date.now();
          if (emitOnSuccess) onProfile(p);
        } else {
          lastProfile = Date.now() - 14 * 60 * 1000;
        }
      })
      .catch(() => {
        if (stopped || gen !== connectionGen) return;
        lastProfile = Date.now() - 14 * 60 * 1000;
      })
      .finally(() => {
        if (gen === connectionGen) profileBusy = false;
      });
  };

  const tick = async () => {
    if (stopped) return;
    try {
      if (!creds && Date.now() - lastDiscovery > discoveryDelayMs(discoveryFailures)) {
        lastDiscovery = Date.now();
        creds = await io.discover();
        discoveryFailures = creds ? 0 : discoveryFailures + 1;
      }
      if (!creds) { clearVolatileState(); setStatus('CLIENT_CLOSED'); return; }
      const gen = connectionGen;
      // Perfil del jugador: al conectar y luego cada 15 min (nunca bloquea el sondeo de champ select).
      if (onProfile && !profileBusy && Date.now() - lastProfile > 15 * 60 * 1000) {
        refreshProfile(creds, true);
      }
      const r = await io.get<LcuSession>(creds, '/lol-champ-select/v1/session');
      if (stopped || gen !== connectionGen) return;
      if (r.ok) {
        consecutiveGetFailures = 0;
        discoveryFailures = 0;
        if (!isValidLcuSessionPayload(r.data)) {
          clearVolatileState();
          setStatus('DEGRADED_LCU');
          return;
        }
        setStatus('CHAMP_SELECT');
        wasInLiveGame = false;
        if (lastGameRaw) { lastGameRaw = ''; onGame?.(null); }
        const raw = JSON.stringify(r.data);
        if (raw !== lastRaw) { lastRaw = raw; onSession(r.data); }
      } else if (r.status === 404) {
        consecutiveGetFailures = 0;
        discoveryFailures = 0;
        setStatus('IN_CLIENT');
        // Detectar cambio de cuenta sin reinicio del cliente solo cuando el consumidor escucha perfil.
        if (onProfile && lastPuuid && Date.now() - lastAccountCheck > 5000) {
          lastAccountCheck = Date.now();
          const me = await io.get<{ puuid?: string }>(creds, '/lol-summoner/v1/current-summoner');
          if (stopped || gen !== connectionGen) return;
          if (me.ok && handleAccountPuuid(me.data?.puuid ?? null)) {
            refreshProfile(creds, true);
            return;
          }
        }
        if ((onGame || onPostGame) && Date.now() - lastGameCheck > 3000) {
          lastGameCheck = Date.now();
          const g = await fetchLiveGame(creds, gameCache, io.get);
          if (stopped || gen !== connectionGen) return;
          const raw = g ? JSON.stringify(g) : '';
          if (g) {
            wasInLiveGame = true;
            if (onGame && raw !== lastGameRaw) { lastGameRaw = raw; onGame(g); }
          } else {
            if (onGame && raw !== lastGameRaw) { lastGameRaw = ''; onGame(null); }
            if (onPostGame && Date.now() - lastPostGameCheck > 3000) {
              lastPostGameCheck = Date.now();
              let pg = await fetchPostGame(creds, gameCache, io.get);
              if (stopped || gen !== connectionGen) return;
              // El historial solo sustituye al bloque EOG si la fase del cliente es observable y la partida YA no está en curso:
              // un fallo suelto de /session durante la partida (fetchLiveGame=null con fase InProgress) no es un fin de partida.
              if (!pg && wasInLiveGame && await gameNotInProgress(creds, io.get)) {
                pg = await fetchRecentPostGame(creds, gameCache, io.get);
                if (stopped || gen !== connectionGen) return;
              }
              if (pg) {
                wasInLiveGame = false;
                const sig = `${pg.matchId}:${pg.source}:${pg.timeline ? 1 : 0}`;
                if (sig !== lastPostGameSig) {
                  lastPostGameSig = sig;
                  onPostGame(pg);
                  // Al terminar una partida refrescamos perfil reciente para patrones recurrentes.
                  refreshProfile(creds, true);
                }
              }
            }
          }
        }
        if (lastRaw) { lastRaw = ''; onSession(null); }
      } else {
        // Cliente cerrado/reiniciado o token vencido: se limpia el estado anterior y se vuelve a descubrir.
        // El primer fallo reintenta enseguida (reconexión rápida); fallos consecutivos aplican backoff para no saturar PowerShell/LCU.
        consecutiveGetFailures++;
        creds = null;
        if (consecutiveGetFailures === 1) {
          lastDiscovery = 0;
        } else {
          lastDiscovery = Date.now();
          discoveryFailures++;
        }
        resetConnectionState();
        setStatus('CLIENT_CLOSED');
      }
    } catch {
      // Un error inesperado en un ciclo no debe tumbar el proceso principal ni detener el sondeo: se reintenta en el próximo.
    } finally {
      if (!stopped) setTimeout(tick, intervalMs);
    }
  };
  void tick();
  return { stop: () => { stopped = true; connectionGen++; } };
}
