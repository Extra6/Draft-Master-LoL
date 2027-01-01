/**
 * Estimación empírica Bayes (método de momentos) de la fuerza de contracción K por rol.
 *
 * Modelo: win rate observado de un campeón en un rol = μ_rol + efecto verdadero (var τ²) + ruido binomial.
 * K = μ(1−μ)/τ²: cuántas partidas "vale" la prior. Un τ pequeño (los campeones no difieren tanto) → K grande →
 * las muestras chicas casi no se separan de la media del rol.
 *
 * Tamaño muestral: las partidas están ponderadas por recencia (w ≤ 1). Σw NO es el N efectivo: ESS=(Σw)²/Σw² ≥ Σw. Tratar Σw
 * como N SOBREestima el ruido (pq/Σw > pq/ESS), por lo que τ² sale SUBestimado y K SOBREestimado (más contracción de la debida).
 * Corrección (Fase 4): si la fila trae `effectiveGames` (Kish) se usa ese N en el método de momentos.
 * Limitaciones: τ se asume homogénea dentro del rol; no se modela la dependencia entre partidas de un mismo jugador.
 */
import type { Role } from '../types';
import type { RoleEvidence } from './types';

export interface RoleShrinkage {
  role: Role;
  /** Media de partidas ganadas ponderada por partidas de las filas usadas (0..1). */
  mu: number;
  /** τ estimado (fracción, p. ej. 0.015 = 1,5 pp) o 0 si el estimador de momentos dio ≤ 0. */
  tau: number;
  /** K final usado (acotado). */
  kappa: number;
  /** Filas campeón×rol usadas. */
  rows: number;
  /** true si se usó el piso por falta de filas o de heterogeneidad estimable. */
  usedFloor: boolean;
}

export interface ShrinkageConfig {
  /** Piso de K (= contracción heredada: 40 + 100). */
  floor: number;
  /** Techo de K (evita contracción total). */
  ceiling: number;
  /** Partidas mínimas por fila para participar en el ajuste. */
  minRowGames: number;
  /** Filas mínimas por rol para estimar τ. */
  minRows: number;
}

export const DEFAULT_SHRINKAGE_CONFIG: ShrinkageConfig = { floor: 140, ceiling: 2500, minRowGames: 30, minRows: 8 };

export function estimateRoleShrinkage(rows: readonly RoleEvidence[], role: Role, cfg: ShrinkageConfig = DEFAULT_SHRINKAGE_CONFIG): RoleShrinkage {
  const s = rows.filter((r) => r.role === role && Number.isFinite(r.games) && Number.isFinite(r.wins) && r.games >= cfg.minRowGames && r.wins >= 0 && r.wins <= r.games * (1 + 1e-9));
  const fallback: RoleShrinkage = { role, mu: 0.5, tau: 0, kappa: cfg.floor, rows: s.length, usedFloor: true };
  if (s.length < cfg.minRows) return fallback;
  // Se trabaja en unidades de N EFECTIVO (Kish): x̄_i = wins/games con varianza p(1−p)/ESS_i.
  const ess = (r: RoleEvidence) => Math.max(1e-9, Math.min(r.effectiveGames ?? r.games, r.games * 1.5));
  let N = 0; let W = 0; let N2 = 0;
  for (const r of s) { const e = ess(r); N += e; W += e * (r.wins / r.games); N2 += e * e; }
  if (N <= 0) return fallback;
  const mu = W / N;
  if (!(mu > 0 && mu < 1)) return fallback;
  let Q = 0;
  for (const r of s) Q += ess(r) * (r.wins / r.games - mu) ** 2;
  const denom = N - N2 / N;
  if (!(denom > 0)) return fallback;
  const tau2 = Math.max(0, (Q - (s.length - 1) * mu * (1 - mu)) / denom);
  if (tau2 <= 0) return { role, mu, tau: 0, kappa: cfg.ceiling, rows: s.length, usedFloor: false };
  const kappa = Math.min(cfg.ceiling, Math.max(cfg.floor, (mu * (1 - mu)) / tau2));
  return { role, mu, tau: Math.sqrt(tau2), kappa, rows: s.length, usedFloor: kappa === cfg.floor };
}
