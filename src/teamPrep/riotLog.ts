/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Registro acumulado de partidas reales (Match-V5) y agregación por campeón / cola.
 * Procedencia explícita: todo lo calculado acá sale de partidas descargadas de Riot API; el récord oficial por cola
 * (League-V4) y la maestría de por vida (Champion-Mastery-V4) son fuentes distintas y no se mezclan con este conteo.
 */

import { Role } from '../types';
import {
  PlayerRiotStats,
  RiotAccountRef,
  RiotMasteryEntry,
  RiotMatchLogEntry,
  RiotQueueGroup,
} from './types';

/**
 * Tope del registro de partidas con detalle. IMPORTANTE: antes era 400 y, al llenarse, las partidas más viejas recién
 * descargadas se descartaban del registro sin quedar como "conocidas"; el servidor las volvía a ofrecer en cada ronda,
 * se gastaba el presupuesto de descargas siempre en las mismas y el historial nunca se agotaba.
 * Ahora lo que no entra en el registro se archiva como ID conocido (IGNORED_IDS_CAP) y no se vuelve a descargar.
 */
export const MATCH_LOG_CAP = 1000;
export const IGNORED_IDS_CAP = 3500;
/** IDs que el cliente informa al servidor como ya conocidos (registro + archivados). */
export const KNOWN_IDS_SENT_CAP = MATCH_LOG_CAP + IGNORED_IDS_CAP;
export const QUEUE_GROUPS: RiotQueueGroup[] = ['SOLO', 'FLEX', 'NORMAL', 'CLASH'];

export const QUEUE_GROUP_LABEL: Record<RiotQueueGroup, string> = {
  SOLO: 'SoloQ/DuoQ',
  FLEX: 'Flex',
  NORMAL: 'Normales',
  CLASH: 'Clash',
};

export function mergeMatchLog(
  previous: RiotMatchLogEntry[] | undefined,
  incoming: RiotMatchLogEntry[]
): RiotMatchLogEntry[] {
  const byId = new Map<string, RiotMatchLogEntry>();
  for (const m of previous || []) byId.set(m.matchId, m);
  for (const m of incoming) byId.set(m.matchId, m);
  return [...byId.values()].sort((a, b) => b.endMs - a.endMs).slice(0, MATCH_LOG_CAP);
}

/**
 * Fusiona el registro con partidas nuevas respetando el tope y devuelve además los IDs que quedaron fuera por antigüedad,
 * para archivarlos como conocidos (así no se vuelven a pedir ni a descargar).
 */
export function mergeMatchLogWithOverflow(
  previous: RiotMatchLogEntry[] | undefined,
  incoming: RiotMatchLogEntry[]
): { log: RiotMatchLogEntry[]; overflowIds: string[] } {
  const byId = new Map<string, RiotMatchLogEntry>();
  for (const m of previous || []) byId.set(m.matchId, m);
  for (const m of incoming) byId.set(m.matchId, m);
  const sorted = [...byId.values()].sort((a, b) => b.endMs - a.endMs);
  return { log: sorted.slice(0, MATCH_LOG_CAP), overflowIds: sorted.slice(MATCH_LOG_CAP).map((m) => m.matchId) };
}

export function mergeIgnoredIds(previous: string[] | undefined, incoming: string[]): string[] {
  return Array.from(new Set([...(incoming || []), ...(previous || [])])).slice(0, IGNORED_IDS_CAP);
}

/** IDs que el servidor no necesita volver a descargar. */
export function getKnownRiotMatchIds(account: RiotAccountRef | null | undefined): string[] {
  if (!account) return [];
  return [...(account.matchLog || []).map((m) => m.matchId), ...(account.ignoredMatchIds || [])].slice(0, KNOWN_IDS_SENT_CAP);
}

export interface QueueRecord {
  games: number;
  wins: number;
  losses: number;
}

export function summarizeLogByQueue(log: RiotMatchLogEntry[] | undefined): Record<RiotQueueGroup, QueueRecord> {
  const out = Object.fromEntries(QUEUE_GROUPS.map((g) => [g, { games: 0, wins: 0, losses: 0 }])) as Record<
    RiotQueueGroup,
    QueueRecord
  >;
  for (const m of log || []) {
    const r = out[m.queueGroup];
    if (!r) continue;
    r.games++;
    if (m.win) r.wins++;
    else r.losses++;
  }
  return out;
}

/** Estadísticas por campeón a partir del registro completo (no de una muestra fija) + maestría de por vida. */
export function aggregateRiotLogByChampion(
  log: RiotMatchLogEntry[],
  masteries: RiotMasteryEntry[] | undefined,
  syncedAt: string
): Map<string, { stats: PlayerRiotStats; observedRoles: Role[] }> {
  const masteryBy = new Map((masteries || []).map((m) => [m.championId.toLowerCase(), m]));
  const groups = new Map<string, RiotMatchLogEntry[]>();
  for (const m of log) {
    const k = m.championId.toLowerCase();
    groups.set(k, [...(groups.get(k) || []), m]);
  }
  const out = new Map<string, { stats: PlayerRiotStats; observedRoles: Role[] }>();

  const build = (championId: string, entries: RiotMatchLogEntry[]) => {
    const sorted = [...entries].sort((a, b) => b.endMs - a.endMs);
    const wins = sorted.filter((e) => e.win).length;
    const kills = sorted.reduce((s, e) => s + e.kills, 0);
    const deaths = sorted.reduce((s, e) => s + e.deaths, 0);
    const assists = sorted.reduce((s, e) => s + e.assists, 0);
    const recent = sorted.slice(0, 5);
    const recentWins = recent.filter((e) => e.win).length;
    const byRole: Partial<Record<Role, { games: number; wins: number }>> = {};
    const byQueue: NonNullable<PlayerRiotStats['byQueue']> = {};
    for (const e of sorted) {
      if (e.role) {
        const r = byRole[e.role] || { games: 0, wins: 0 };
        byRole[e.role] = { games: r.games + 1, wins: r.wins + (e.win ? 1 : 0) };
      }
      const q = byQueue[e.queueGroup] || { games: 0, wins: 0, losses: 0 };
      byQueue[e.queueGroup] = { games: q.games + 1, wins: q.wins + (e.win ? 1 : 0), losses: q.losses + (e.win ? 0 : 1) };
    }
    const m = masteryBy.get(championId.toLowerCase());
    const stats: PlayerRiotStats = {
      source: 'RIOT_API',
      syncedAt,
      lastPlayedAt: sorted.length && sorted[0].endMs > 0 ? new Date(sorted[0].endMs).toISOString() : null,
      games: sorted.length,
      wins,
      losses: sorted.length - wins,
      kda: sorted.length ? ((kills + assists) / Math.max(1, deaths)).toFixed(2) : null,
      masteryLevel: m?.masteryLevel ?? null,
      masteryPoints: m?.masteryPoints ?? null,
      recentTrend: sorted.length >= 5 ? `${recentWins}W-${recent.length - recentWins}L últimos ${recent.length}J` : null,
      byRole,
      byQueue,
      matchIds: sorted.slice(0, 60).map((e) => e.matchId),
    };
    const observedRoles = (Object.entries(byRole) as Array<[Role, { games: number }]>)
      .sort((a, b) => b[1].games - a[1].games)
      .map(([r]) => r);
    out.set(championId, { stats, observedRoles });
  };

  for (const entries of groups.values()) build(entries[0].championId, entries);
  for (const m of masteries || []) {
    if (!groups.has(m.championId.toLowerCase())) build(m.championId, []);
  }
  return out;
}

/** Parámetros de sincronización incremental: qué partidas ya se conocen y cuántas descargar como máximo. */
export function buildSyncKnowledge(account: RiotAccountRef | null | undefined): {
  knownMatchIds: string[];
  expectedPuuid?: string;
  maxNewMatches: number;
} {
  return {
    knownMatchIds: getKnownRiotMatchIds(account),
    ...(account?.puuid ? { expectedPuuid: account.puuid } : {}),
    maxNewMatches: 40,
  };
}
