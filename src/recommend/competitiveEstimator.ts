/**
 * Estimador competitivo BASELINE PROVISIONAL: winrate de rol contraído hacia 0,5 con una fuerza previa fija.
 *
 * Metodología: mean = (wins + 0,5·K) / (games + K), K = 140 (= 40 base + 100 de `DEFAULT_EDGE_SHRINK_K`, el valor del sistema heredado).
 * Limitaciones conocidas (no resueltas aquí):
 *  - K es un valor heredado, no estimado con empirical Bayes ni validado fuera de muestra.
 *  - `games` son partidas ponderadas por recencia; no hay N efectivo (Σw² no se guarda) → no se ofrecen intervalos.
 *  - Sin control por nivel de jugador, matchup, composición ni parche (los agregados no tienen conteos por parche).
 *  - El winrate histórico de rol no es una probabilidad de ganar la partida.
 * La interfaz `CompetitiveEstimator` permite sustituirlo sin tocar el ranking ni la UI.
 */
import type { Role } from '../types';
import type { CompetitiveEstimate, CompetitiveEstimator, EstimatorMethod, RoleEvidence, VolumeBand } from './types';

export interface ShrunkEstimatorConfig {
  priorMean: number;
  priorGames: number;
  /** Piso de disponibilidad de datos: debajo de esto no se emite estimación (no se inventa una neutral). */
  minGames: number;
  /** Bandas SOLO descriptivas (provisionales) para mostrar volumen. No ordenan ni excluyen. */
  bands: { moderateFrom: number; robustFrom: number };
}

export const DEFAULT_SHRUNK_ESTIMATOR_CONFIG: ShrunkEstimatorConfig = {
  priorMean: 0.5,
  priorGames: 140,
  minGames: 15, // = LADDER_MIN_GAMES: piso del sistema heredado
  bands: { moderateFrom: 300, robustFrom: 1000 },
};

export function volumeBand(games: number, bands: ShrunkEstimatorConfig['bands']): VolumeBand {
  return games >= bands.robustFrom ? 'ROBUST' : games >= bands.moderateFrom ? 'MODERATE' : 'LOW';
}

/** Evidencia utilizable: números finitos, sin negativos y con victorias ≤ partidas. */
export function isValidEvidence(e: RoleEvidence | null | undefined): e is RoleEvidence {
  return !!e
    && Number.isFinite(e.games) && Number.isFinite(e.wins)
    && e.games >= 0 && e.wins >= 0
    && e.wins <= e.games * (1 + 1e-9) + 1e-9;
}

export function createShrunkRoleWinrateEstimator(config: Partial<ShrunkEstimatorConfig> = {}): CompetitiveEstimator {
  const cfg: ShrunkEstimatorConfig = { ...DEFAULT_SHRUNK_ESTIMATOR_CONFIG, ...config, bands: { ...DEFAULT_SHRUNK_ESTIMATOR_CONFIG.bands, ...config.bands } };
  const method: EstimatorMethod = {
    id: 'shrunk-role-winrate/v1',
    priorMean: cfg.priorMean,
    priorGames: cfg.priorGames,
    limitations: ['fixed-prior-K-inherited', 'recency-weighted-games-not-effective-n', 'no-per-patch-counts', 'no-player-skill-or-matchup-control', 'not-a-win-probability'],
  };
  return {
    method,
    estimate(championId: string, role: Role, evidence: RoleEvidence | null): CompetitiveEstimate {
      const base = { championId, role, method } as const;
      if (evidence === null || evidence === undefined) return { ...base, state: 'NO_DATA', mean: null, games: null, wins: null, band: null };
      if (!isValidEvidence(evidence)) return { ...base, state: 'INVALID', mean: null, games: null, wins: null, band: null };
      if (evidence.games < cfg.minGames) return { ...base, state: 'INSUFFICIENT', mean: null, games: evidence.games, wins: evidence.wins, band: null };
      const mean = (evidence.wins + cfg.priorMean * cfg.priorGames) / (evidence.games + cfg.priorGames);
      return { ...base, state: 'ESTIMATED', mean, games: evidence.games, wins: evidence.wins, band: volumeBand(evidence.games, cfg.bands) };
    },
  };
}
