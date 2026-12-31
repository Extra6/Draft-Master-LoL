/**
 * Señales personales SEPARADAS: familiaridad (maestría, nivel, recencia, partidas) y rendimiento individual
 * (resultados propios del campeón en el rol pedido frente a la referencia competitiva). Ninguna altera el orden competitivo.
 * Sin historial: UNKNOWN y aporte 0 (jamás una penalización).
 */
import type { Role } from '../types';
import type { PlayerProfile, ChampionComfort } from '../companion/playerProfile';
import type { CompetitiveEstimate, FamiliaritySignal, FamiliarityState, PerformanceSignal, PersonalSignals } from './types';

export interface PersonalizationConfig {
  /** Partidas propias mínimas (ponderadas) para mostrar rendimiento. Descriptivo; no excluye nada. */
  minPerformanceGames: number;
  /** Contracción del residuo: k partidas "virtuales" que valen como la referencia competitiva. */
  residualShrinkGames: number;
  confidenceMediumFrom: number;
  confidenceHighFrom: number;
}
export const DEFAULT_PERSONALIZATION_CONFIG: PersonalizationConfig = { minPerformanceGames: 3, residualShrinkGames: 10, confidenceMediumFrom: 8, confidenceHighFrom: 20 };

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d);

/** Familiaridad: SOLO puntos, nivel, partidas recientes y recencia. No usa resultados (victorias). */
export function familiarityOf(c: ChampionComfort | undefined | null): FamiliaritySignal {
  const points = num(c?.points), level = num(c?.level), recentGames = num(c?.recentGames);
  const days = typeof c?.daysSincePlayed === 'number' && Number.isFinite(c.daysSincePlayed) && c.daysSincePlayed >= 0 ? c.daysSincePlayed : null;
  if (!c || (points <= 0 && recentGames <= 0 && level <= 0)) return { state: 'UNKNOWN', level: 0, points: 0, recentGames: 0, daysSincePlayed: days };
  const fromPoints = Math.min(1, Math.sqrt(points / 100000));
  const fromLevel = Math.min(1, Math.max(0, level - 3) / 4);
  const fromGames = Math.min(1, recentGames / 4);
  const staleness = recentGames > 0 || days === null ? 1 : Math.max(0.6, 1 - Math.max(0, days - 90) / 450);
  const value = (0.55 * fromPoints + 0.15 * fromLevel + 0.30 * fromGames) * staleness;
  const state: FamiliarityState = value < 0.25 ? 'LOW' : value < 0.6 ? 'MEDIUM' : 'HIGH';
  return { state, level, points, recentGames, daysSincePlayed: days };
}

/** Rendimiento individual en el rol pedido (nunca se extrapola desde maestría ni desde otros roles). */
export function performanceOf(
  c: ChampionComfort | undefined | null, role: Role, estimate: CompetitiveEstimate | null,
  cfg: PersonalizationConfig = DEFAULT_PERSONALIZATION_CONFIG,
): PerformanceSignal {
  const h = c?.byRole?.[role];
  const games = num(h?.weightedGames), wins = Math.min(games, num(h?.weightedWins));
  if (!h || games < cfg.minPerformanceGames) return { state: 'UNKNOWN', games, wins, observedWinRate: null, residualPp: null, confidence: null };
  const observed = wins / games;
  const confidence = games >= cfg.confidenceHighFrom ? 'HIGH' : games >= cfg.confidenceMediumFrom ? 'MEDIUM' : 'LOW';
  if (!estimate || estimate.state !== 'ESTIMATED' || estimate.mean === null) return { state: 'NO_REFERENCE', games, wins, observedWinRate: observed, residualPp: null, confidence };
  const residualPp = ((wins - estimate.mean * games) / (games + cfg.residualShrinkGames)) * 100;
  return { state: 'KNOWN', games, wins, observedWinRate: observed, residualPp, confidence };
}

export interface PersonalizationProvider {
  signals(championId: string, role: Role, estimate: CompetitiveEstimate | null, profile: PlayerProfile | null | undefined): PersonalSignals;
}

export function createPersonalizationProvider(cfg: PersonalizationConfig = DEFAULT_PERSONALIZATION_CONFIG): PersonalizationProvider {
  return {
    signals(championId, role, estimate, profile) {
      const c = profile?.champions?.[championId];
      return { familiarity: familiarityOf(c), performance: performanceOf(c, role, estimate, cfg) };
    },
  };
}
