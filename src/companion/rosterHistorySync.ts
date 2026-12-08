/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Historial automático del roster: cada ciclo revisa las partidas recientes de los jugadores del equipo propio
 * con cuenta Riot vinculada, descarga las nuevas (partida + línea de tiempo), las analiza y las guarda en el
 * historial. Primero siembra lo que Team Prep ya descargó (matchLog) para que el historial no empiece vacío.
 * Lógica pura con dependencias inyectadas (testeable sin red).
 */
import type { Role } from '../types';
import type { RiotMatchLogEntry, RiotRegion, TeamPrepWorkspaceState } from '../teamPrep/types';
import type { PostGameMatchInput } from './postGame';
import { analyzePostGame } from './postGame';
import { entryKey, toHistoryEntry, type HistoryEntry } from './historyStore';

export interface RosterTarget { playerId: string; name: string; puuid: string; region: RiotRegion; role: Role }

/** Jugadores a seguir: roster del equipo propio activo (o de todos los propios si no hay activo) con cuenta vinculada. */
export function rosterTargets(ws: TeamPrepWorkspaceState): RosterTarget[] {
  const teams = ws.teams.filter((t) => (ws.activeOwnTeamId ? t.id === ws.activeOwnTeamId : true));
  const out: RosterTarget[] = [];
  const seen = new Set<string>();
  for (const t of teams) {
    for (const p of t.roster) {
      const acc = p.riotAccount;
      if (!acc?.puuid || seen.has(acc.puuid)) continue;
      seen.add(acc.puuid);
      out.push({ playerId: p.id, name: p.displayName || acc.gameName, puuid: acc.puuid, region: acc.region || t.region, role: p.position });
    }
  }
  return out;
}

const QUEUE_ID: Record<RiotMatchLogEntry['queueGroup'], number> = { SOLO: 420, FLEX: 440, NORMAL: 400, CLASH: 700 };

/** Partidas ya descargadas por Team Prep → entradas resumidas (sin CS/oro/daño); el análisis completo las reemplaza luego. */
export function seedFromMatchLog(ws: TeamPrepWorkspaceState): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  for (const target of rosterTargets(ws)) {
    const player = ws.teams.flatMap((t) => t.roster).find((p) => p.id === target.playerId);
    for (const m of player?.riotAccount?.matchLog ?? []) {
      out.push({
        matchId: m.matchId, source: 'RIOT_MATCH_V5', puuid: target.puuid, playerName: target.name,
        ts: m.endMs - m.durationSec * 1000, queueId: QUEUE_ID[m.queueGroup] ?? null, win: m.win,
        championId: m.championId, role: m.role, opponentChampionId: null,
        kills: m.kills, deaths: m.deaths, assists: m.assists, cs: 0, durationSec: m.durationSec, gold: 0, damage: 0, vision: 0,
        wardsPlaced: 0, controlWards: 0, hasTimeline: false, partial: true,
      });
    }
  }
  return out;
}

export interface SyncDeps {
  targets: RosterTarget[];
  history: HistoryEntry[];
  fetchIds: (region: RiotRegion, puuid: string, count: number) => Promise<string[]>;
  fetchMatch: (matchId: string, puuid: string, region: RiotRegion) => Promise<PostGameMatchInput>;
  /** matchId#puuid → instante del último fallo (para no reintentar en bucle). */
  failed: Record<string, number>;
  now?: number;
  maxAnalyses?: number;
  retryFailedAfterMs?: number;
}
export interface SyncResult { entries: HistoryEntry[]; failed: Record<string, number>; checked: number; errors: string[]; /** Partidas que siguen sin analizar tras este ciclo. */ pending: number }

/** Partidas del historial de un jugador que aún no tienen análisis (resúmenes sembrados), de la más nueva a la más vieja. */
export function pendingFor(history: HistoryEntry[], puuid: string): string[] {
  return history.filter((e) => e.puuid === puuid && !e.analysis && e.matchId.includes('_')).sort((a, b) => b.ts - a.ts).map((e) => e.matchId);
}

/** Descarga y analiza una partida concreta (también se usa a demanda desde el historial). */
export async function analyzeOne(matchId: string, tg: Pick<RosterTarget, 'puuid' | 'region' | 'name'>, fetchMatch: SyncDeps['fetchMatch']): Promise<HistoryEntry> {
  const match = await fetchMatch(matchId, tg.puuid, tg.region);
  const entry = toHistoryEntry(match, analyzePostGame(match));
  return { ...entry, matchId, puuid: tg.puuid, playerName: tg.name };
}

export async function runRosterSync(d: SyncDeps): Promise<SyncResult> {
  const now = d.now ?? Date.now();
  const max = d.maxAnalyses ?? 4;
  const retry = d.retryFailedAfterMs ?? 6 * 3600_000;
  const failed = { ...d.failed };
  const have = new Map(d.history.map((e) => [entryKey(e), e]));
  const entries: HistoryEntry[] = [];
  const errors: string[] = [];
  let pending = 0, checked = 0;

  // Candidatas por jugador: las más recientes de Riot + los resúmenes que faltan completar (sin repetir).
  const queues = new Map<RosterTarget, string[]>();
  for (const tg of d.targets) {
    let ids: string[] = [];
    try { ids = await d.fetchIds(tg.region, tg.puuid, 10); } catch (e) { errors.push(`${tg.name}: ${e instanceof Error ? e.message : 'error'}`); }
    const all = [...new Set([...ids, ...pendingFor(d.history, tg.puuid)])];
    const todo = all.filter((id) => {
      const k = entryKey({ matchId: id, puuid: tg.puuid });
      if (have.get(k)?.analysis) return false;
      if (failed[k] && now - failed[k] < retry) return false;
      return true;
    });
    pending += todo.length;
    queues.set(tg, todo);
  }
  // Reparto equitativo entre jugadores (ninguno se queda sin turno por otro con muchas pendientes).
  let budget = max, progressed = true;
  while (budget > 0 && progressed) {
    progressed = false;
    for (const [tg, q] of queues) {
      if (budget <= 0) break;
      const id = q.shift();
      if (!id) continue;
      progressed = true; budget--; checked++;
      const k = entryKey({ matchId: id, puuid: tg.puuid });
      try { entries.push(await analyzeOne(id, tg, d.fetchMatch)); delete failed[k]; pending--; }
      catch (e) { failed[k] = now; errors.push(`${tg.name} ${id}: ${e instanceof Error ? e.message : 'error'}`); }
    }
  }
  return { entries, failed, checked, errors, pending };
}

// ---------- Persistencia del registro de fallos ----------
const FAILED_KEY = 'dm_history_failed_v1';
export function loadFailed(): Record<string, number> {
  try { const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(FAILED_KEY) : null; const p = raw ? JSON.parse(raw) : {}; return p && typeof p === 'object' ? p : {}; } catch { return {}; }
}
export function saveFailed(f: Record<string, number>): void {
  try { const keep = Object.fromEntries(Object.entries(f).slice(-200)); localStorage.setItem(FAILED_KEY, JSON.stringify(keep)); } catch { /* sin almacenamiento */ }
}
