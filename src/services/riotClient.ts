/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Cliente frontend para consultar capacidades del servidor y las rutas seguras `/api/riot/*`.
 * Nunca maneja claves ni llama directamente a riotgames.com.
 */

import {
  IntegrationCapabilities,
  RiotRegion,
  RiotResolveAccountResult,
  RiotSyncPlayerResult,
} from '../teamPrep/types';
import { getIntegrationCapabilities } from '../teamPrep/storage';

export class RiotClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSec?: number;

  constructor(status: number, code: string, message: string, retryAfterSec?: number) {
    super(message);
    this.name = 'RiotClientError';
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  let body: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = await res.json();
    body = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    body = null;
  }

  if (!res.ok) {
    const code = typeof body?.code === 'string' ? body.code : `HTTP_${res.status}`;
    const msg =
      typeof body?.error === 'string'
        ? body.error
        : `Error al consultar el servidor (HTTP ${res.status}).`;
    const retryAfterSec =
      typeof body?.retryAfterSec === 'number' ? body.retryAfterSec : undefined;
    throw new RiotClientError(res.status, code, msg, retryAfterSec);
  }

  return body as T;
}

export async function fetchIntegrationCapabilitiesWithStatus(): Promise<{
  capabilities: IntegrationCapabilities;
  fromServer: boolean;
}> {
  try {
    const res = await fetch('/api/capabilities', {
      method: 'GET',
      credentials: 'include',
    });
    if (!res.ok) {
      return { capabilities: getIntegrationCapabilities(), fromServer: false };
    }
    const data = (await res.json()) as Partial<IntegrationCapabilities>;
    return {
      fromServer: true,
      capabilities: {
        googleOAuthConfigured: Boolean(data.googleOAuthConfigured),
        riotApiConfigured: Boolean(data.riotApiConfigured),
        riotRsoConfigured: Boolean(data.riotRsoConfigured),
        databaseConfigured: Boolean(data.databaseConfigured),
        databaseMode:
          data.databaseMode === 'POSTGRESQL' || data.databaseMode === 'LOCAL_SQLITE'
            ? data.databaseMode
            : 'UNCONFIGURED',
        emailDeliveryConfigured: Boolean(data.emailDeliveryConfigured),
        roflBinaryParserConfigured: Boolean(data.roflBinaryParserConfigured),
        workspaceStorageMode:
          data.workspaceStorageMode === 'CLOUD_POSTGRES' ||
          data.workspaceStorageMode === 'LOCAL_SERVER_SQLITE'
            ? data.workspaceStorageMode
            : 'LOCAL_BROWSER_STORAGE',
      },
    };
  } catch {
    return { capabilities: getIntegrationCapabilities(), fromServer: false };
  }
}

export async function fetchIntegrationCapabilities(): Promise<IntegrationCapabilities> {
  const { capabilities } = await fetchIntegrationCapabilitiesWithStatus();
  return capabilities;
}

export async function resolveRiotAccount(params: {
  gameName?: string;
  tagLine?: string;
  puuid?: string;
  region: RiotRegion;
  forceRefresh?: boolean;
}): Promise<RiotResolveAccountResult> {
  const res = await fetch('/api/riot/resolve-account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow<RiotResolveAccountResult>(res);
}

export async function syncRiotPlayer(params: {
  gameName?: string;
  tagLine?: string;
  puuid?: string;
  region: RiotRegion;
  maxNewMatches?: number;
  knownMatchIds?: string[];
  expectedPuuid?: string;
  forceRefresh?: boolean;
}): Promise<RiotSyncPlayerResult> {
  // Tiempo máximo por ronda: la función del servidor corta a los 30 s; si la red se cuelga, no se queda esperando para siempre
  // (un fetch colgado dejaba la sincronización "en curso" sin avanzar nunca).
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45_000);
  try {
    const res = await fetch('/api/riot/sync-player', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: ctrl.signal,
    });
    return await parseJsonOrThrow<RiotSyncPlayerResult>(res);
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') {
      throw new RiotClientError(504, 'TIMEOUT', 'Tiempo de espera agotado consultando Riot (timeout); se reintenta.');
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** Draft (campeones, roles y bans) de una partida real; la región sale del prefijo del ID (p. ej. LA2_123). */
export async function fetchMatchDraft(matchId: string): Promise<import('../utils/matchDraftImport').ImportedMatchDraft> {
  const region = matchId.split('_')[0];
  const res = await fetch(`/api/riot/match-draft/${encodeURIComponent(region)}/${encodeURIComponent(matchId)}`);
  const data = await parseJsonOrThrow<{ draft: import('../utils/matchDraftImport').ImportedMatchDraft }>(res);
  return data.draft;
}

/** Partida + línea de tiempo normalizada para el análisis post-partida de la companion app. */
export async function fetchMatchAnalysis(
  matchId: string,
  puuid: string,
  regionOverride?: RiotRegion,
): Promise<import('../companion/postGame').PostGameMatchInput> {
  const region = regionOverride ?? (matchId.split('_')[0] as RiotRegion);
  const res = await fetch(
    `/api/riot/match-analysis/${encodeURIComponent(region)}/${encodeURIComponent(matchId)}?puuid=${encodeURIComponent(puuid)}`,
  );
  const data = await parseJsonOrThrow<{ match: import('../companion/postGame').PostGameMatchInput }>(res);
  return data.match;
}

/** IDs de las partidas más recientes de un jugador (más nueva primero). */
export async function fetchRecentMatchIds(region: RiotRegion, puuid: string, count = 10): Promise<string[]> {
  const res = await fetch(`/api/riot/matches/${encodeURIComponent(region)}/${encodeURIComponent(puuid)}?count=${count}`);
  const data = await parseJsonOrThrow<{ matchIds?: string[] }>(res);
  return Array.isArray(data.matchIds) ? data.matchIds : [];
}

export interface RiotMasteryRow { championId: number; championLevel: number; championPoints: number; lastPlayTime?: number }
/** Maestría de campeones (ordenada por puntos desde Riot). */
export async function fetchMasteries(region: RiotRegion, puuid: string): Promise<RiotMasteryRow[]> {
  const res = await fetch(`/api/riot/mastery/${encodeURIComponent(region)}/${encodeURIComponent(puuid)}`);
  const data = await parseJsonOrThrow<{ masteries?: RiotMasteryRow[] }>(res);
  return Array.isArray(data.masteries) ? data.masteries : [];
}

export interface LiveParticipant { puuid?: string; riotId?: string; summonerName?: string; championId: number; teamId: number; spell1Id?: number; spell2Id?: number; perks?: { perkIds?: number[]; perkStyle?: number; perkSubStyle?: number } }
export interface LiveGame { gameId?: number; gameMode?: string; gameType?: string; gameQueueConfigId?: number; gameStartTime?: number; gameLength?: number; participants: LiveParticipant[]; bannedChampions?: { championId: number; teamId: number }[] }
/** Partida en curso del jugador (Spectator-V5); null si no está jugando. */
export async function fetchLiveGame(region: RiotRegion, puuid: string): Promise<LiveGame | null> {
  const res = await fetch(`/api/riot/live/${encodeURIComponent(region)}/${encodeURIComponent(puuid)}`);
  const data = await parseJsonOrThrow<{ game?: LiveGame | null }>(res);
  return data.game && Array.isArray(data.game.participants) ? data.game : null;
}
