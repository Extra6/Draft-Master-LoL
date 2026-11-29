/**
 * Orden y jerarquía visual de un pool de campeones.
 * Principio: las partidas RECIENTES definen el pool; la maestría de por vida es solo un indicador
 * secundario (no mete ni sube a un campeón por sí sola). Puro y testeable.
 */
import type { ChampionPoolEntry, RiotMasteryEntry } from './types';

export const TIER_WEIGHT: Record<string, number> = { SIGNATURE: 4, COMFORT: 3, FLEX: 1.5, LEARNING: 0.8, SITUATIONAL: 0.5 };
/** Vida media de la recencia de partidas (días). */
const RECENCY_HALF_LIFE_DAYS = 60;

export interface RankedPoolEntry {
  entry: ChampionPoolEntry;
  games: number;
  winRatePct: number | null;
  daysSince: number | null;
  masteryPoints: number | null;
  /** Puntaje de relevancia (mayor = más central en el pool). */
  score: number;
  /** Campeón central: jugado de verdad (≥ 5 partidas o tier declarado alto). */
  isCore: boolean;
  /** Maestría alta (≥ 100k) — señal secundaria, nunca criterio de pertenencia. */
  highMastery: boolean;
  /** Maestría alta pero sin partidas recientes en el registro: no es parte activa del pool. */
  masteryOnly: boolean;
}

export function rankPoolEntries(
  entries: ChampionPoolEntry[],
  masteries: RiotMasteryEntry[] | undefined,
  nowMs: number = Date.now(),
): RankedPoolEntry[] {
  const mById = new Map((masteries ?? []).map((m) => [m.championId.toLowerCase(), m.masteryPoints]));
  const ranked = entries.map((entry): RankedPoolEntry => {
    const rs = entry.riotStats;
    const games = rs?.games ?? 0;
    const last = rs?.lastPlayedAt ? Date.parse(rs.lastPlayedAt) : NaN;
    const daysSince = Number.isFinite(last) ? Math.max(0, (nowMs - last) / 86_400_000) : null;
    const recency = daysSince === null ? 0.5 : Math.pow(0.5, daysSince / RECENCY_HALF_LIFE_DAYS);
    const masteryPoints = mById.get(entry.championId.toLowerCase()) ?? rs?.masteryPoints ?? null;
    const highMastery = (masteryPoints ?? 0) >= 100_000;
    const tier = TIER_WEIGHT[entry.tier] ?? 0.5;
    // Partidas con rendimientos decrecientes y recencia; la maestría suma muy poco (tope 0.6).
    const gameScore = Math.log2(1 + games) * (0.4 + 0.6 * recency);
    const masteryScore = Math.min(0.6, (masteryPoints ?? 0) / 400_000);
    const score = tier + gameScore * 1.4 + masteryScore;
    const winRatePct = rs && rs.games > 0 ? Math.round((rs.wins / rs.games) * 100) : null;
    return {
      entry,
      games,
      winRatePct,
      daysSince,
      masteryPoints,
      score,
      isCore: games >= 5 || entry.tier === 'SIGNATURE' || entry.tier === 'COMFORT',
      highMastery,
      masteryOnly: highMastery && games === 0,
    };
  });
  return ranked.sort((a, b) => b.score - a.score || a.entry.championId.localeCompare(b.entry.championId));
}

/** Parte un pool ordenado en: núcleo (visible), secundarios (visible hasta `limit`) y resto colapsado. */
export function splitPool(ranked: RankedPoolEntry[], limit = 8): { core: RankedPoolEntry[]; secondary: RankedPoolEntry[]; rest: RankedPoolEntry[] } {
  const core = ranked.filter((r) => r.isCore).slice(0, limit);
  const room = Math.max(0, limit - core.length);
  const secondaryAll = ranked.filter((r) => !core.includes(r));
  return { core, secondary: secondaryAll.slice(0, room), rest: secondaryAll.slice(room) };
}
