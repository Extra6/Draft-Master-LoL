/**
 * Estimador competitivo v2: winrate de rol contraído con K empírico-Bayes por rol y prior desplazada por la duda funcional.
 *
 *   mean = (wins + μ0·K) / (games + K)
 *   K  = κ_rol  (método de momentos sobre todos los campeones del rol; piso 140 = contracción heredada)
 *   μ0 = 0,5 − δ·(1 − viabilidadFuncional)
 *
 * μ0 solo se mueve cuando hay una duda mecánica del kit para ese rol (ver `viability.ts`); la evidencia de uso real
 * la contrarresta de forma continua. La convencionalidad y el volumen NO entran en la fuerza: son etiquetas.
 * δ_MAX = 4 pp es PROVISIONAL (orden de magnitud del déficit observado en picks raros: 45–49 % agregado), no validado OOS.
 */
import type { Role } from '../types';
import type { CompetitiveEstimate, CompetitiveEstimator, EstimatorMethod, RoleEvidence } from './types';
import { isValidEvidence, volumeBand, DEFAULT_SHRUNK_ESTIMATOR_CONFIG } from './competitiveEstimator';
import { assessViability, DEFAULT_VIABILITY_CONFIG, KIT_NOTES, type KitNote, type ViabilityConfig } from './viability';
import { DEFAULT_SHRINKAGE_CONFIG, estimateRoleShrinkage, type RoleShrinkage, type ShrinkageConfig } from './shrinkage';

export const DELTA_MAX = 0.04;

export interface ViabilityEstimatorConfig {
  rows: readonly RoleEvidence[];
  minGames: number;
  deltaMax: number;
  shrinkage: ShrinkageConfig;
  viability: ViabilityConfig;
  notes: Readonly<Record<string, KitNote>>;
  bands: { moderateFrom: number; robustFrom: number };
}

export function createViabilityShrinkageEstimator(partial: Partial<ViabilityEstimatorConfig> & { rows: readonly RoleEvidence[] }): CompetitiveEstimator {
  const cfg: ViabilityEstimatorConfig = {
    minGames: DEFAULT_SHRUNK_ESTIMATOR_CONFIG.minGames,
    deltaMax: DELTA_MAX,
    shrinkage: DEFAULT_SHRINKAGE_CONFIG,
    viability: DEFAULT_VIABILITY_CONFIG,
    notes: KIT_NOTES,
    bands: DEFAULT_SHRUNK_ESTIMATOR_CONFIG.bands,
    ...partial,
  };
  const roles: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
  const byRole = new Map<Role, RoleShrinkage>(roles.map((r) => [r, estimateRoleShrinkage(cfg.rows, r, cfg.shrinkage)]));
  const details: Record<string, number | string> = { kitDeltaMax: cfg.deltaMax, usageDeltaMax: cfg.viability.usageDeltaMax, usageDeltaScale: cfg.viability.usageDeltaScale };
  for (const r of roles) { const s = byRole.get(r)!; details[`kappa.${r}`] = Math.round(s.kappa); details[`tauPp.${r}`] = Math.round(s.tau * 10000) / 100; }
  const method: EstimatorMethod = {
    id: 'eb-viability-shrinkage/v2',
    priorMean: 0.5,
    priorGames: cfg.shrinkage.floor,
    limitations: ['kappa-estimated-by-moments-not-validated-oos', 'kit-delta-provisional', 'off-role-prior-fitted-on-3-patches', 'ess-exact-only-for-rows-with-per-patch-counts', 'no-per-patch-counts', 'selection-bias-self-selected-picks', 'kit-notes-minimal-table', 'not-a-win-probability'],
    details,
  };
  return {
    method,
    estimate(championId: string, role: Role, evidence: RoleEvidence | null): CompetitiveEstimate {
      const base = { championId, role, method } as const;
      if (evidence === null || evidence === undefined) return { ...base, state: 'NO_DATA', mean: null, games: null, wins: null, band: null, viability: null };
      if (!isValidEvidence(evidence)) return { ...base, state: 'INVALID', mean: null, games: null, wins: null, band: null, viability: null };
      const K = byRole.get(role)?.kappa ?? cfg.shrinkage.floor;
      const viability = assessViability(championId, role, evidence, cfg.viability, cfg.notes, cfg.deltaMax, K);
      if (evidence.games < cfg.minGames) return { ...base, state: 'INSUFFICIENT', mean: null, games: evidence.games, wins: evidence.wins, band: null, viability };
      const mu0 = 0.5 - viability.priorShiftPp / 100;
      // Contracción en unidades de N efectivo: media = μ0 + (x̄ − μ0)·ESS/(ESS+K). Sin ESS conocido, ESS = games (fórmula previa).
      const ess = Math.max(1e-9, Math.min(evidence.effectiveGames ?? evidence.games, evidence.games * 1.5));
      const mean = mu0 + (evidence.wins / evidence.games - mu0) * (ess / (ess + K));
      return { ...base, state: 'ESTIMATED', mean, games: evidence.games, wins: evidence.wins, band: volumeBand(evidence.games, cfg.bands), viability };
    },
  };
}
