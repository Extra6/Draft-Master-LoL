/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Cliente oficial server-side para Riot Games API:
 *  - Account-V1 (by-riot-id, by-puuid)
 *  - Summoner-V4 (by-puuid)
 *  - Champion-Mastery-V4 (by-puuid, by-puuid/by-champion)
 *  - League-V4 (entries/by-puuid)
 *  - Match-V5 (matches/by-puuid/ids, matches/{matchId})
 *
 * Garantías de seguridad y robustez:
 *  - RIOT_API_KEY permanece estrictamente en el servidor (nunca se loguea ni se devuelve al cliente).
 *  - Dominios construidos únicamente desde la tabla verificada de `riotRegions.ts` (anti-SSRF).
 *  - Caché TTL acotada + coalescing de solicitudes simultáneas + respeto de `Retry-After` y rate limits.
 *  - Separación honesta de partidas SR, remakes, maestría sin partidas y muestras pequeñas.
 */

import { computeMasteryProfile, MASTERY_MIN_LEVEL } from '../src/teamPrep/masteryProfile';
import { getRiotRoutingForRegion, RiotRoutingInfo } from '../src/teamPrep/riotRegions';
import {
  RiotMasteryEntry,
  RiotMasteryHighlight,
  RiotMatchLogEntry,
  RiotQueueGroup,
  RiotRankedEntry,
  RiotResolveAccountResult,
  RiotSyncPlayerResult,
} from '../src/teamPrep/types';
import { Role } from '../src/types';
import {
  normalizeRiotMatchToPostGame,
  type PostGameMatchInput,
  type RawTimelineDto,
  type RiotMatchV5Dto,
} from '../src/companion/postGame';
import {
  buildChampionKeyMapFromDdragonData,
  resolveDraftmasterChampionId,
} from '../src/utils/championNumericKeys';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface RiotServiceOptions {
  apiKey?: string;
  fetchFn?: FetchLike;
  nowFn?: () => number;
  sleepFn?: (ms: number) => Promise<void>;
}

export class RiotApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSec?: number;

  constructor(status: number, code: string, message: string, retryAfterSec?: number) {
    super(message);
    this.name = 'RiotApiError';
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class BoundedTtlCache {
  private map = new Map<string, CacheEntry<unknown>>();
  private readonly maxEntries: number;

  constructor(maxEntries = 2000) {
    this.maxEntries = maxEntries;
  }

  get<T>(key: string, now: number): T | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (now >= entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number, now: number): void {
    if (this.map.size >= this.maxEntries && !this.map.has(key)) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) this.map.delete(oldestKey);
    }
    this.map.set(key, { value, expiresAt: now + ttlMs });
  }

  clear(): void {
    this.map.clear();
  }
}

const TTL_ACCOUNT_MS = 10 * 60 * 1000;
const TTL_SUMMONER_MS = 10 * 60 * 1000;
const TTL_LEAGUE_MS = 5 * 60 * 1000;
const TTL_MASTERY_MS = 10 * 60 * 1000;
const TTL_LIVE_MS = 15 * 1000;
const TTL_MATCH_IDS_MS = 3 * 60 * 1000;
const TTL_MATCH_DETAIL_MS = 24 * 60 * 60 * 1000;
const TTL_DDRAGON_MAP_MS = 6 * 60 * 60 * 1000;

const MAX_RETRY_WAIT_MS = 4500;
const FETCH_TIMEOUT_MS = 10_000;
const PUUID_REGEX = /^[a-zA-Z0-9_-]{30,140}$/;
const MATCH_ID_REGEX = /^[A-Z0-9]{2,8}_\d{1,20}$/;

/** Cola → grupo. Solo colas 5v5 de Grieta relevantes para preparación competitiva. */
const QUEUE_GROUP: Record<number, RiotQueueGroup> = {
  420: 'SOLO', // Ranked Solo/Duo
  440: 'FLEX', // Ranked Flex
  400: 'NORMAL', // Normal Draft
  430: 'NORMAL', // Blind Pick
  490: 'NORMAL', // Quickplay
  700: 'CLASH',
};

/** Consultas de IDs por grupo (Match-V5 filtra por `queue` o por `type`). */
const ID_QUERIES: Array<{ group: RiotQueueGroup; params: { queue?: number; type?: string } }> = [
  { group: 'SOLO', params: { queue: 420 } },
  { group: 'FLEX', params: { queue: 440 } },
  { group: 'NORMAL', params: { type: 'normal' } },
  { group: 'CLASH', params: { queue: 700 } },
];

const ID_PAGE_SIZE = 100;
const ID_MAX_PAGES = 12; // Match-V5 expone hasta ~1000 IDs por cola: se pagina hasta agotarlos
const DEFAULT_NEW_MATCH_BUDGET = 40;
const MAX_NEW_MATCH_BUDGET = 60;
const MAX_KNOWN_IDS = 5000; // registro (1000) + archivados (3500), ver MATCH_LOG_CAP en src/teamPrep/riotLog.ts
/** Presupuesto de tiempo por llamada (la función serverless tiene maxDuration 30 s): lo que no entre queda como backlog. */
const SYNC_DISCOVERY_BUDGET_MS = 11_000;
const SYNC_TOTAL_BUDGET_MS = 22_000;

const RIOT_POSITION_TO_ROLE: Record<string, Role> = {
  TOP: 'TOP',
  JUNGLE: 'JUNGLE',
  MIDDLE: 'MID',
  MID: 'MID',
  BOTTOM: 'ADC',
  ADC: 'ADC',
  UTILITY: 'SUPPORT',
  SUPPORT: 'SUPPORT',
};

interface RiotAccountDto {
  puuid: string;
  gameName?: string;
  tagLine?: string;
}

interface RiotSummonerDto {
  id?: string;
  accountId?: string;
  puuid: string;
  profileIconId?: number;
  summonerLevel?: number;
}

interface RiotChampionMasteryDto {
  puuid?: string;
  championId: number;
  championLevel: number;
  championPoints: number;
  lastPlayTime?: number;
}

interface RiotLeagueEntryDto {
  queueType?: string;
  tier?: string;
  rank?: string;
  leaguePoints?: number;
  wins?: number;
  losses?: number;
  hotStreak?: boolean;
}

interface RiotMatchDto {
  metadata?: {
    matchId?: string;
    participants?: string[];
  };
  info?: {
    gameDuration?: number;
    gameEndTimestamp?: number;
    gameCreation?: number;
    queueId?: number;
    gameVersion?: string;
    teams?: Array<{ teamId?: number; win?: boolean; bans?: Array<{ championId?: number; pickTurn?: number }> }>;
    participants?: Array<{
      teamId?: number;
      puuid?: string;
      championId?: number;
      championName?: string;
      teamPosition?: string;
      individualPosition?: string;
      win?: boolean;
      kills?: number;
      deaths?: number;
      assists?: number;
      gameEndedInEarlySurrender?: boolean;
    }>;
  };
}

export interface MatchDraftSide {
  /** Picks por rol (TOP, JUNGLE, MID, ADC, SUPPORT); null si Riot no informó el rol. */
  picks: Array<{ role: 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT' | null; championKey: number; championName: string }>;
  /** Bans en orden de turno (championKey -1 = sin ban). */
  bans: number[];
  win: boolean | null;
}
/** Draft de una partida real: solo campeones, roles y bans (sin invocadores ni PUUIDs). */
export interface MatchDraft { matchId: string; patch: string | null; queueId: number | null; durationSec: number | null; blue: MatchDraftSide; red: MatchDraftSide }

/** Convierte una partida de Match-V5 en su draft, sin datos personales de los jugadores. */
export function parseMatchDraft(dto: RiotMatchDto | null | undefined, matchId: string): MatchDraft | null {
  const info = dto?.info;
  if (!info?.participants?.length) return null;
  const roleMap: Record<string, MatchDraftSide['picks'][number]['role']> = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MID', BOTTOM: 'ADC', UTILITY: 'SUPPORT' };
  const side = (teamId: number): MatchDraftSide => {
    const team = info.teams?.find((t) => t.teamId === teamId);
    return {
      picks: info.participants!.filter((p) => p.teamId === teamId && typeof p.championId === 'number').map((p) => ({
        role: roleMap[String(p.teamPosition || p.individualPosition || '').toUpperCase()] ?? null,
        championKey: p.championId as number,
        championName: String(p.championName ?? ''),
      })),
      bans: [...(team?.bans ?? [])].sort((a, b) => (a.pickTurn ?? 0) - (b.pickTurn ?? 0)).map((b) => (typeof b.championId === 'number' ? b.championId : -1)),
      win: typeof team?.win === 'boolean' ? team.win : null,
    };
  };
  const v = /^(\d+)\.(\d+)/.exec(String(info.gameVersion ?? ''));
  const blue = side(100), red = side(200);
  if (!blue.picks.length || !red.picks.length) return null;
  return { matchId, patch: v ? `${Number(v[1]) + 10}.${Number(v[2])}` : null, queueId: typeof info.queueId === 'number' ? info.queueId : null, durationSec: typeof info.gameDuration === 'number' ? info.gameDuration : null, blue, red };
}

export function sanitizeSecret(text: string, secret?: string): string {
  if (!secret) return text;
  return text.split(secret).join('[REDACTED]');
}

export function normalizeRiotIdInput(
  rawGameName: unknown,
  rawTagLine: unknown
): { gameName: string; tagLine: string } {
  if (typeof rawGameName !== 'string' || typeof rawTagLine !== 'string') {
    throw new RiotApiError(400, 'RIOT_INVALID_INPUT', 'Debés enviar gameName y tagLine válidos.');
  }
  const gameName = rawGameName.trim();
  const tagLine = rawTagLine.trim().replace(/^#+/, '');

  if (gameName.length < 1 || gameName.length > 32) {
    throw new RiotApiError(400, 'RIOT_INVALID_INPUT', 'gameName debe tener entre 1 y 32 caracteres.');
  }
  if (tagLine.length < 1 || tagLine.length > 10) {
    throw new RiotApiError(400, 'RIOT_INVALID_INPUT', 'tagLine debe tener entre 1 y 10 caracteres.');
  }
  if (/[/?#\\]/.test(gameName) || /[/?#\\]/.test(tagLine)) {
    throw new RiotApiError(400, 'RIOT_INVALID_INPUT', 'gameName o tagLine contiene caracteres inválidos.');
  }
  return { gameName, tagLine };
}

export function validatePuuidInput(rawPuuid: unknown): string {
  if (typeof rawPuuid !== 'string') {
    throw new RiotApiError(400, 'RIOT_INVALID_PUUID', 'PUUID inválido.');
  }
  const puuid = rawPuuid.trim();
  if (!PUUID_REGEX.test(puuid)) {
    throw new RiotApiError(400, 'RIOT_INVALID_PUUID', 'Formato de PUUID inválido.');
  }
  return puuid;
}

export function validateMatchIdInput(rawMatchId: unknown): string {
  if (typeof rawMatchId !== 'string') {
    throw new RiotApiError(400, 'RIOT_INVALID_MATCH_ID', 'matchId inválido.');
  }
  const matchId = rawMatchId.trim();
  if (!MATCH_ID_REGEX.test(matchId)) {
    throw new RiotApiError(400, 'RIOT_INVALID_MATCH_ID', 'Formato de matchId inválido.');
  }
  return matchId;
}

export function validateNumericChampionId(rawChampId: unknown): number {
  const num =
    typeof rawChampId === 'number'
      ? rawChampId
      : typeof rawChampId === 'string' && /^\d+$/.test(rawChampId.trim())
        ? Number(rawChampId.trim())
        : NaN;
  if (!Number.isInteger(num) || num <= 0 || num > 99999) {
    throw new RiotApiError(400, 'RIOT_INVALID_CHAMPION_ID', 'ID numérico de campeón inválido.');
  }
  return num;
}

export function requireRouting(rawRegion: unknown): RiotRoutingInfo {
  const routing = getRiotRoutingForRegion(rawRegion);
  if (!routing) {
    throw new RiotApiError(400, 'RIOT_INVALID_REGION', 'Región de Riot no soportada.');
  }
  return routing;
}

export function parseRateLimitHeader(header: string | null): Array<{ count: number; windowSec: number }> {
  if (!header) return [];
  return header
    .split(',')
    .map((part) => {
      const [c, w] = part.trim().split(':').map(Number);
      return Number.isFinite(c) && Number.isFinite(w) && w > 0 ? { count: c, windowSec: w } : null;
    })
    .filter((x): x is { count: number; windowSec: number } => x !== null);
}

function normalizeRiotApiKey(raw: string): string {
  let cleaned = raw.replace(/[\r\n]+/g, '').trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  cleaned = cleaned.replace(/^(?:RIOT_API_KEY\s*=\s*|X-Riot-Token\s*:\s*)/i, '').trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}

export function createRiotService(opts: RiotServiceOptions = {}) {
  const cache = new BoundedTtlCache(2500);
  const inFlight = new Map<string, Promise<unknown>>();
  let globalCooldownUntilMs = 0;

  const getApiKey = (): string => normalizeRiotApiKey(opts.apiKey ?? process.env.RIOT_API_KEY ?? '');
  const fetchImpl: FetchLike = opts.fetchFn ?? ((url, init) => fetch(url, init));
  const nowFn = opts.nowFn ?? (() => Date.now());
  const sleepFn =
    opts.sleepFn ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  const isConfigured = (): boolean => getApiKey().length > 0;

  async function riotFetchJson<T>(
    url: string,
    cacheKey: string,
    ttlMs: number,
    options: { forceRefresh?: boolean; allow404Null?: boolean } = {}
  ): Promise<T> {
    const apiKey = getApiKey();
    if (!apiKey) {
      throw new RiotApiError(
        503,
        'RIOT_API_NOT_CONFIGURED',
        'La integración con Riot API no está configurada en el servidor (falta RIOT_API_KEY).'
      );
    }

    const now = nowFn();
    if (!options.forceRefresh) {
      const cached = cache.get<T>(cacheKey, now);
      if (cached !== undefined) return cached;
    }

    const existingPromise = inFlight.get(cacheKey);
    if (existingPromise) {
      return existingPromise as Promise<T>;
    }

    const run = async (): Promise<T> => {
      const currentNow = nowFn();
      if (globalCooldownUntilMs > currentNow) {
        const waitMs = globalCooldownUntilMs - currentNow;
        if (waitMs <= MAX_RETRY_WAIT_MS) {
          await sleepFn(waitMs);
        } else {
          throw new RiotApiError(
            429,
            'RIOT_RATE_LIMITED',
            'Límite de solicitudes de Riot API activo. Esperá unos segundos antes de reintentar.',
            Math.ceil(waitMs / 1000)
          );
        }
      }

      const maxAttempts = 3;
      let lastError: RiotApiError | null = null;

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        let response: Response;
        try {
          response = await fetchImpl(url, {
            method: 'GET',
            headers: {
              'X-Riot-Token': apiKey,
              Accept: 'application/json',
            },
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          });
        } catch (err: any) {
          lastError = new RiotApiError(
            502,
            'RIOT_NETWORK_ERROR',
            sanitizeSecret(`Error de red al conectar con Riot API: ${err?.message || 'sin conexión'}`, apiKey)
          );
          if (attempt < maxAttempts - 1) {
            await sleepFn(300 * (attempt + 1));
            continue;
          }
          throw lastError;
        }

        // Inspección de headers de rate limit para prevenir saturación
        const appLimits = parseRateLimitHeader(response.headers?.get?.('x-app-rate-limit') ?? null);
        const appCounts = parseRateLimitHeader(response.headers?.get?.('x-app-rate-limit-count') ?? null);
        for (const lim of appLimits) {
          const used = appCounts.find((c) => c.windowSec === lim.windowSec);
          if (used && used.count >= lim.count) {
            const softWait = Math.min(1000, lim.windowSec * 100);
            globalCooldownUntilMs = Math.max(globalCooldownUntilMs, nowFn() + softWait);
          }
        }

        if (response.ok) {
          const data = (await response.json()) as T;
          cache.set(cacheKey, data, ttlMs, nowFn());
          return data;
        }

        const status = response.status;

        if (status === 404 && options.allow404Null) {
          cache.set(cacheKey, null as unknown as T, ttlMs, nowFn());
          return null as unknown as T;
        }

        if (status === 429) {
          const retryRaw = response.headers?.get?.('retry-after');
          const retrySec = retryRaw && /^\d+$/.test(retryRaw.trim()) ? Number(retryRaw.trim()) : 2;
          const waitMs = Math.max(500, retrySec * 1000);
          globalCooldownUntilMs = Math.max(globalCooldownUntilMs, nowFn() + waitMs);

          if (attempt < maxAttempts - 1 && waitMs <= MAX_RETRY_WAIT_MS) {
            await sleepFn(waitMs);
            continue;
          }
          throw new RiotApiError(
            429,
            'RIOT_RATE_LIMITED',
            `Límite de solicitudes de Riot API alcanzado (HTTP 429). Reintentá en ${retrySec}s.`,
            retrySec
          );
        }

        if (status >= 500 && status <= 599) {
          lastError = new RiotApiError(
            502,
            'RIOT_UPSTREAM_ERROR',
            `Riot API devolvió un error temporal del servidor (HTTP ${status}).`
          );
          if (attempt < maxAttempts - 1) {
            await sleepFn(350 * (attempt + 1));
            continue;
          }
          throw lastError;
        }

        if (status === 401 || status === 403) {
          let upstreamMsg = '';
          try {
            const errBody = (await response.json()) as { status?: { message?: string } };
            if (typeof errBody?.status?.message === 'string') {
              upstreamMsg = sanitizeSecret(errBody.status.message, apiKey).slice(0, 120);
            }
          } catch {
            upstreamMsg = '';
          }
          const hasRgapiFormat = /^RGAPI-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            apiKey
          );
          const formatHint = !hasRgapiFormat
            ? ' El formato de RIOT_API_KEY no coincide con una clave RGAPI-<UUID>.'
            : upstreamMsg
              ? ` (${upstreamMsg}).`
              : '.';
          throw new RiotApiError(
            status,
            'RIOT_AUTH_ERROR',
            `Riot API rechazó la credencial del servidor (HTTP ${status})${formatHint} Verificá que RIOT_API_KEY sea válida y esté vigente.`
          );
        }

        if (status === 404) {
          throw new RiotApiError(
            404,
            'RIOT_NOT_FOUND',
            'No se encontró el jugador o recurso solicitado en esa región de Riot.'
          );
        }

        if (status === 400) {
          throw new RiotApiError(
            400,
            'RIOT_BAD_REQUEST',
            'La solicitud a Riot API contiene parámetros inválidos (HTTP 400).'
          );
        }

        throw new RiotApiError(
          status || 502,
          'RIOT_HTTP_ERROR',
          `Riot API devolvió un estado inesperado (HTTP ${status}).`
        );
      }

      throw lastError ?? new RiotApiError(502, 'RIOT_UPSTREAM_ERROR', 'Error al consultar Riot API.');
    };

    const promise = run().finally(() => {
      inFlight.delete(cacheKey);
    });
    inFlight.set(cacheKey, promise);
    return promise;
  }

  async function getChampionKeyMap(): Promise<Map<number, string>> {
    const cacheKey = 'ddragon:championKeyMap';
    const cached = cache.get<Map<number, string>>(cacheKey, nowFn());
    if (cached) return cached;

    try {
      const versionsRes = await fetchImpl('https://ddragon.leagueoflegends.com/api/versions.json', { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (versionsRes.ok) {
        const versions = (await versionsRes.json()) as string[];
        const latest = Array.isArray(versions) && versions[0] ? versions[0] : null;
        if (latest) {
          const champRes = await fetchImpl(
            `https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(latest)}/data/en_US/champion.json`,
            { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }
          );
          if (champRes.ok) {
            const champJson = await champRes.json();
            const map = buildChampionKeyMapFromDdragonData(champJson);
            cache.set(cacheKey, map, TTL_DDRAGON_MAP_MS, nowFn());
            return map;
          }
        }
      }
    } catch {
      // Fallback limpio al mapa estático oficial de 173 campeones
    }

    const fallback = buildChampionKeyMapFromDdragonData(null);
    cache.set(cacheKey, fallback, 5 * 60 * 1000, nowFn());
    return fallback;
  }

  async function getAccountByRiotId(
    rawGameName: unknown,
    rawTagLine: unknown,
    rawRegion: unknown,
    forceRefresh = false
  ): Promise<RiotAccountDto> {
    const { gameName, tagLine } = normalizeRiotIdInput(rawGameName, rawTagLine);
    const routing = requireRouting(rawRegion);
    const url = `${routing.accountHost}/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(
      gameName
    )}/${encodeURIComponent(tagLine)}`;
    const key = `account:riot-id:${routing.accountRouting}:${gameName.toLowerCase()}#${tagLine.toLowerCase()}`;
    return riotFetchJson<RiotAccountDto>(url, key, TTL_ACCOUNT_MS, { forceRefresh });
  }

  async function getAccountByPuuid(
    rawPuuid: unknown,
    rawRegion: unknown,
    forceRefresh = false
  ): Promise<RiotAccountDto> {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.accountHost}/riot/account/v1/accounts/by-puuid/${encodeURIComponent(puuid)}`;
    const key = `account:puuid:${routing.accountRouting}:${puuid}`;
    return riotFetchJson<RiotAccountDto>(url, key, TTL_ACCOUNT_MS, { forceRefresh });
  }

  async function getSummonerByPuuid(
    rawPuuid: unknown,
    rawRegion: unknown,
    forceRefresh = false
  ): Promise<RiotSummonerDto> {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.platformHost}/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(puuid)}`;
    const key = `summoner:puuid:${routing.platform}:${puuid}`;
    return riotFetchJson<RiotSummonerDto>(url, key, TTL_SUMMONER_MS, { forceRefresh });
  }

  async function getChampionMasteriesByPuuid(
    rawPuuid: unknown,
    rawRegion: unknown,
    forceRefresh = false
  ): Promise<RiotChampionMasteryDto[]> {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.platformHost}/lol/champion-mastery/v4/champion-masteries/by-puuid/${encodeURIComponent(
      puuid
    )}`;
    const key = `mastery:all:${routing.platform}:${puuid}`;
    return riotFetchJson<RiotChampionMasteryDto[]>(url, key, TTL_MASTERY_MS, { forceRefresh });
  }

  async function getChampionMasteryByChampion(
    rawPuuid: unknown,
    rawRegion: unknown,
    rawChampionId: unknown,
    forceRefresh = false
  ): Promise<RiotChampionMasteryDto | null> {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const championId = validateNumericChampionId(rawChampionId);
    const url = `${routing.platformHost}/lol/champion-mastery/v4/champion-masteries/by-puuid/${encodeURIComponent(
      puuid
    )}/by-champion/${championId}`;
    const key = `mastery:one:${routing.platform}:${puuid}:${championId}`;
    return riotFetchJson<RiotChampionMasteryDto | null>(url, key, TTL_MASTERY_MS, {
      forceRefresh,
      allow404Null: true,
    });
  }

  /** Partida en curso (Spectator-V5). null si el jugador no está en partida. */
  async function getActiveGameByPuuid(
    rawPuuid: unknown,
    rawRegion: unknown,
    forceRefresh = false
  ): Promise<Record<string, unknown> | null> {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.platformHost}/lol/spectator/v5/active-games/by-summoner/${encodeURIComponent(puuid)}`;
    const key = `live:${routing.platform}:${puuid}`;
    return riotFetchJson<Record<string, unknown> | null>(url, key, TTL_LIVE_MS, { forceRefresh, allow404Null: true });
  }

  async function getLeagueEntriesByPuuid(
    rawPuuid: unknown,
    rawRegion: unknown,
    forceRefresh = false
  ): Promise<RiotLeagueEntryDto[]> {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.platformHost}/lol/league/v4/entries/by-puuid/${encodeURIComponent(puuid)}`;
    const key = `league:puuid:${routing.platform}:${puuid}`;
    return riotFetchJson<RiotLeagueEntryDto[]>(url, key, TTL_LEAGUE_MS, { forceRefresh });
  }

  async function getMatchIdsByPuuid(
    rawPuuid: unknown,
    rawRegion: unknown,
    options: { count?: number; start?: number; queue?: number; type?: string; forceRefresh?: boolean } = {}
  ): Promise<string[]> {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const count = Math.max(1, Math.min(ID_PAGE_SIZE, Math.floor(options.count ?? 15)));
    const start = Math.max(0, Math.floor(options.start ?? 0));
    const params = new URLSearchParams({
      start: String(start),
      count: String(count),
    });
    if (typeof options.queue === 'number' && Number.isInteger(options.queue) && options.queue > 0) {
      params.set('queue', String(options.queue));
    }
    if (typeof options.type === 'string' && ['ranked', 'normal', 'tourney', 'tutorial'].includes(options.type)) {
      params.set('type', options.type);
    }
    const url = `${routing.matchHost}/lol/match/v5/matches/by-puuid/${encodeURIComponent(
      puuid
    )}/ids?${params.toString()}`;
    const key = `matchIds:${routing.matchRouting}:${puuid}:${params.toString()}`;
    return riotFetchJson<string[]>(url, key, TTL_MATCH_IDS_MS, {
      forceRefresh: options.forceRefresh,
    });
  }

  async function getMatchById(
    rawMatchId: unknown,
    rawRegion: unknown
  ): Promise<RiotMatchDto | null> {
    const matchId = validateMatchIdInput(rawMatchId);
    const routing = requireRouting(rawRegion);
    const url = `${routing.matchHost}/lol/match/v5/matches/${encodeURIComponent(matchId)}`;
    const key = `match:${routing.matchRouting}:${matchId}`;
    return riotFetchJson<RiotMatchDto | null>(url, key, TTL_MATCH_DETAIL_MS, {
      allow404Null: true,
    });
  }

  async function getMatchDraft(rawMatchId: unknown, rawRegion: unknown): Promise<MatchDraft | null> {
    const matchId = validateMatchIdInput(rawMatchId);
    return parseMatchDraft(await getMatchById(matchId, rawRegion), matchId);
  }

  async function getMatchTimeline(rawMatchId: unknown, rawRegion: unknown): Promise<RawTimelineDto | null> {
    const matchId = validateMatchIdInput(rawMatchId);
    const routing = requireRouting(rawRegion);
    const url = `${routing.matchHost}/lol/match/v5/matches/${encodeURIComponent(matchId)}/timeline`;
    const key = `matchTimeline:${routing.matchRouting}:${matchId}`;
    return riotFetchJson<RawTimelineDto | null>(url, key, TTL_MATCH_DETAIL_MS, {
      allow404Null: true,
    });
  }

  async function getMatchAnalysis(
    rawMatchId: unknown,
    rawRegion: unknown,
    rawPuuid: unknown
  ): Promise<PostGameMatchInput | null> {
    const matchId = validateMatchIdInput(rawMatchId);
    const routing = requireRouting(rawRegion);
    const puuid = validatePuuidInput(rawPuuid);
    const [matchDto, timelineDto, keyMap] = await Promise.all([
      getMatchById(matchId, routing.region),
      getMatchTimeline(matchId, routing.region).catch(() => null),
      getChampionKeyMap(),
    ]);
    if (!matchDto) return null;
    return normalizeRiotMatchToPostGame(matchDto as unknown as RiotMatchV5Dto, timelineDto, puuid, keyMap);
  }

  function extractRankedSummary(entries: RiotLeagueEntryDto[]): {
    rankedSolo: RiotRankedEntry | null;
    rankedFlex: RiotRankedEntry | null;
  } {
    const toEntry = (raw: RiotLeagueEntryDto | undefined): RiotRankedEntry | null => {
      if (!raw || !raw.tier) return null;
      return {
        queueType: raw.queueType || 'UNKNOWN',
        tier: raw.tier,
        rank: raw.rank || '',
        leaguePoints: typeof raw.leaguePoints === 'number' ? raw.leaguePoints : 0,
        wins: typeof raw.wins === 'number' ? raw.wins : 0,
        losses: typeof raw.losses === 'number' ? raw.losses : 0,
        hotStreak: Boolean(raw.hotStreak),
      };
    };
    const solo = entries.find((e) => e.queueType === 'RANKED_SOLO_5x5');
    const flex = entries.find((e) => e.queueType === 'RANKED_FLEX_SR');
    return {
      rankedSolo: toEntry(solo),
      rankedFlex: toEntry(flex),
    };
  }

  async function resolveAccount(input: {
    gameName?: unknown;
    tagLine?: unknown;
    puuid?: unknown;
    region: unknown;
    forceRefresh?: boolean;
  }): Promise<RiotResolveAccountResult> {
    const routing = requireRouting(input.region);
    const force = Boolean(input.forceRefresh);

    const account = input.puuid
      ? await getAccountByPuuid(input.puuid, routing.region, force)
      : await getAccountByRiotId(input.gameName, input.tagLine, routing.region, force);

    const puuid = validatePuuidInput(account.puuid);

    let summoner: RiotSummonerDto;
    try {
      summoner = await getSummonerByPuuid(puuid, routing.region, force);
    } catch (err) {
      if (err instanceof RiotApiError && err.status === 404) {
        throw new RiotApiError(
          404,
          'RIOT_SUMMONER_NOT_IN_REGION',
          `La cuenta ${account.gameName || ''}#${account.tagLine || ''} existe en Riot, pero no tiene perfil de League of Legends en ${routing.region}. Verificá la región elegida.`
        );
      }
      throw err;
    }

    const leagueEntries = await getLeagueEntriesByPuuid(puuid, routing.region, force).catch(() => []);
    const { rankedSolo, rankedFlex } = extractRankedSummary(leagueEntries);

    return {
      puuid,
      gameName: account.gameName || String(input.gameName || '').trim(),
      tagLine: account.tagLine || String(input.tagLine || '').trim(),
      region: routing.region,
      accountRouting: routing.accountRouting,
      matchRouting: routing.matchRouting,
      summonerLevel: typeof summoner.summonerLevel === 'number' ? summoner.summonerLevel : null,
      profileIconId: typeof summoner.profileIconId === 'number' ? summoner.profileIconId : null,
      rankedSolo,
      rankedFlex,
      resolvedAt: new Date(nowFn()).toISOString(),
      ownershipVerified: false,
    };
  }

  function sanitizeKnownIds(raw: unknown): Set<string> {
    const out = new Set<string>();
    if (!Array.isArray(raw)) return out;
    for (const id of raw.slice(0, MAX_KNOWN_IDS)) {
      if (typeof id === 'string' && MATCH_ID_REGEX.test(id.trim())) out.add(id.trim());
    }
    return out;
  }

  /**
   * Sincronización incremental y honesta:
   *  - Récord oficial por cola (League-V4) y maestría de por vida de TODOS los campeones (Champion-Mastery-V4).
   *  - Historial de partidas Match-V5 por grupo de cola; solo se descargan IDs que el cliente aún no conoce, con un
   *    presupuesto por sincronización (límite de Riot). Lo pendiente se informa en `backlogRemaining`.
   */
  async function syncPlayer(input: {
    gameName?: unknown;
    tagLine?: unknown;
    puuid?: unknown;
    region: unknown;
    /** @deprecated usar maxNewMatches */
    matchCount?: number;
    maxNewMatches?: number;
    knownMatchIds?: unknown;
    /** Los IDs conocidos solo valen si pertenecen a esta cuenta (PUUID). */
    expectedPuuid?: unknown;
    forceRefresh?: boolean;
  }): Promise<RiotSyncPlayerResult> {
    const resolved = await resolveAccount(input);
    const routing = requireRouting(resolved.region);
    const force = Boolean(input.forceRefresh);
    const budget = Math.max(
      1,
      Math.min(MAX_NEW_MATCH_BUDGET, Math.floor(input.maxNewMatches ?? input.matchCount ?? DEFAULT_NEW_MATCH_BUDGET))
    );
    const syncedAt = new Date(nowFn()).toISOString();
    const known =
      typeof input.expectedPuuid === 'string' && input.expectedPuuid === resolved.puuid
        ? sanitizeKnownIds(input.knownMatchIds)
        : new Set<string>();

    const [masteries, keyMap] = await Promise.all([
      getChampionMasteriesByPuuid(resolved.puuid, routing.region, force),
      getChampionKeyMap(),
    ]);

    const masteryEntries: RiotMasteryEntry[] = [];
    const numericByChamp = new Map<string, number>();
    for (const m of [...masteries].sort((a, b) => b.championPoints - a.championPoints)) {
      const champId = resolveDraftmasterChampionId({ numericKey: m.championId, dynamicKeyMap: keyMap });
      if (!champId) continue;
      numericByChamp.set(champId, m.championId);
      masteryEntries.push({
        championId: champId,
        masteryLevel: m.championLevel,
        masteryPoints: m.championPoints,
        lastPlayTime: m.lastPlayTime ? new Date(m.lastPlayTime).toISOString() : null,
      });
    }
    const masteryHighlights: RiotMasteryHighlight[] = masteryEntries
      .slice(0, 12)
      .map((m) => ({ ...m, numericChampionId: numericByChamp.get(m.championId) ?? 0 }));

    // 1. Descubrir IDs por grupo de cola (colas en paralelo), paginando solo si todo lo anterior ya era conocido.
    //    Con un presupuesto de tiempo: si el historial conocido es enorme, se corta y se marca `moreHistoryPossible`
    //    para que la próxima ronda continúe (en vez de agotar el tiempo de la función y fallar entera).
    const startedAt = Date.now();
    const pending: Array<{ id: string; group: RiotQueueGroup }> = [];
    let moreHistoryPossible = false;
    const discovered = await Promise.all(
      ID_QUERIES.map(async (q) => {
        const items: Array<{ id: string; group: RiotQueueGroup }> = [];
        let more = false;
        for (let page = 0; page < ID_MAX_PAGES; page++) {
          if (Date.now() - startedAt > SYNC_DISCOVERY_BUDGET_MS) {
            more = true;
            break;
          }
          let ids: string[] = [];
          try {
            ids = await getMatchIdsByPuuid(resolved.puuid, routing.region, {
              count: ID_PAGE_SIZE,
              start: page * ID_PAGE_SIZE,
              ...q.params,
              forceRefresh: force,
            });
          } catch (err) {
            // Una cola sin historial o un fallo puntual no invalida el resto de la sincronización.
            if (err instanceof RiotApiError && (err.status === 401 || err.status === 403 || err.status === 429)) throw err;
            break;
          }
          const unknown = ids.filter((id) => !known.has(id));
          unknown.forEach((id) => items.push({ id, group: q.group }));
          const fullPage = ids.length >= ID_PAGE_SIZE;
          if (unknown.length > 0) {
            if (fullPage) more = true;
            break;
          }
          if (!fullPage) break;
          if (page === ID_MAX_PAGES - 1 && fullPage) more = true;
        }
        return { items, more };
      })
    );
    for (const d of discovered) {
      pending.push(...d.items);
      if (d.more) moreHistoryPossible = true;
    }

    // 2. Orden de descarga: más reciente primero según el orden de Riot, intercalando grupos para no sesgar a una sola cola.
    const byGroup = new Map<RiotQueueGroup, string[]>();
    for (const p of pending) byGroup.set(p.group, [...(byGroup.get(p.group) || []), p.id]);
    const order: Array<{ id: string }> = [];
    let more = true;
    for (let i = 0; more; i++) {
      more = false;
      for (const q of ID_QUERIES) {
        const list = byGroup.get(q.group) || [];
        if (i < list.length) {
          order.push({ id: list[i] });
          more = true;
        }
      }
    }
    const seen = new Set<string>();
    const toFetch = order.filter((o) => (seen.has(o.id) ? false : (seen.add(o.id), true)));
    const batchIds = toFetch.slice(0, budget).map((o) => o.id);

    // 3. Descargar detalles con concurrencia acotada.
    const matches: Array<{ id: string; dto: RiotMatchDto }> = [];
    let matchesFailed = 0;
    let rateLimitError: RiotApiError | null = null;
    let timeBudgetHit = false;
    for (let i = 0; i < batchIds.length; i += 4) {
      if (Date.now() - startedAt > SYNC_TOTAL_BUDGET_MS) {
        timeBudgetHit = true;
        break;
      }
      const settled = await Promise.all(
        batchIds.slice(i, i + 4).map((mid) =>
          getMatchById(mid, routing.region)
            .then((dto) => (dto ? { id: mid, dto } : null))
            .catch((err) => {
              matchesFailed++;
              if (err instanceof RiotApiError && err.status === 429 && !rateLimitError) rateLimitError = err;
              return null;
            })
        )
      );
      for (const m of settled) if (m) matches.push(m);
      // Límite de Riot alcanzado: no seguir golpeando la API; lo no descargado queda pendiente para la próxima ronda.
      if (rateLimitError) break;
    }
    // Si el límite impidió descargar CUALQUIER partida, se propaga el 429 (con su "Reintentá en Ns") en lugar de
    // devolver una ronda vacía que el cliente interpretaría como "sin partidas nuevas".
    if (rateLimitError && matches.length === 0) throw rateLimitError;
    // Pendiente = todo lo descubierto que NO se llegó a descargar (por presupuesto de partidas, de tiempo o por fallo).
    const backlogRemaining = Math.max(0, toFetch.length - matches.length);
    if (timeBudgetHit && backlogRemaining > 0) moreHistoryPossible = true;

    const newMatches: RiotMatchLogEntry[] = [];
    const ignoredMatchIds: string[] = [];
    let remakesSkipped = 0;
    let nonSrSkipped = 0;

    for (const { id: requestedId, dto: match } of matches) {
      const info = match.info;
      const matchId = requestedId;
      if (!info || !Array.isArray(info.participants)) {
        ignoredMatchIds.push(requestedId);
        continue;
      }
      const group = typeof info.queueId === 'number' ? QUEUE_GROUP[info.queueId] : undefined;
      if (!group) {
        nonSrSkipped++;
        ignoredMatchIds.push(matchId);
        continue;
      }
      const duration = typeof info.gameDuration === 'number' ? info.gameDuration : 0;
      const me = info.participants.find((p) => p.puuid === resolved.puuid);
      if (!me) {
        ignoredMatchIds.push(matchId);
        continue;
      }
      if (duration < 300 || me.gameEndedInEarlySurrender) {
        remakesSkipped++;
        ignoredMatchIds.push(matchId);
        continue;
      }
      const champId = resolveDraftmasterChampionId({
        numericKey: me.championId,
        riotChampionName: me.championName,
        dynamicKeyMap: keyMap,
      });
      if (!champId) {
        ignoredMatchIds.push(matchId);
        continue;
      }
      const endMs =
        typeof info.gameEndTimestamp === 'number'
          ? info.gameEndTimestamp
          : typeof info.gameCreation === 'number'
            ? info.gameCreation + duration * 1000
            : 0;
      newMatches.push({
        matchId,
        endMs,
        queueGroup: group,
        championId: champId,
        role: RIOT_POSITION_TO_ROLE[(me.teamPosition || '').trim().toUpperCase()] ?? null,
        win: Boolean(me.win),
        kills: typeof me.kills === 'number' ? me.kills : 0,
        deaths: typeof me.deaths === 'number' ? me.deaths : 0,
        assists: typeof me.assists === 'number' ? me.assists : 0,
        durationSec: duration,
      });
    }

    return {
      account: resolved,
      analyzedMatchesCount: newMatches.length,
      remakesSkipped,
      nonSrSkipped,
      matchesFailed,
      // Solo campeones distintos que existen en el juego (la API puede devolver ids sin campeón jugable o repetidos).
      // Solo campeones con maestría nivel 4+ (los puntos residuales de niveles 1-3 no cuentan).
      totalMasteryCount: masteryEntries.filter((m) => m.masteryLevel >= MASTERY_MIN_LEVEL).length,
      masteryProfile: computeMasteryProfile(masteryEntries),
      newMatches,
      ignoredMatchIds,
      backlogRemaining,
      moreHistoryPossible,
      masteries: masteryEntries.slice(0, 80),
      masteryHighlights,
      syncedAt,
    };
  }

  return {
    isConfigured,
    clearCache: () => cache.clear(),
    getChampionKeyMap,
    getAccountByRiotId,
    getAccountByPuuid,
    getSummonerByPuuid,
    getChampionMasteriesByPuuid,
    getChampionMasteryByChampion,
    getLeagueEntriesByPuuid,
    getActiveGameByPuuid,
    getMatchIdsByPuuid,
    getMatchById,
    getMatchDraft,
    getMatchTimeline,
    getMatchAnalysis,
    resolveAccount,
    syncPlayer,
  };
}
