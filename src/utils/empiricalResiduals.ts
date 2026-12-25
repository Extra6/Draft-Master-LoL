/**
 * Helpers matemáticos puros para residuos empíricos en espacio log-odds (Bradley–Terry / Empirical Bayes).
 * Cero campeones o listas hardcodeadas: todo se calcula a partir de tasas base, muestras y metadatos de parche.
 */
import type { Role } from '../types';

export const ROLES_ORDER: readonly Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export function safeLogit(p: number): number {
  const c = Math.min(0.995, Math.max(0.005, Number.isFinite(p) ? p : 0.5));
  return Math.log(c / (1 - c));
}

export function sigmoid(z: number): number {
  if (!Number.isFinite(z)) return 0.5;
  if (z >= 20) return 1;
  if (z <= -20) return 0;
  return 1 / (1 + Math.exp(-z));
}

/** Convierte un delta en log-odds centrado en 0 a puntos de winrate equivalentes alrededor del 50%. */
export function logitToWrPts(z: number): number {
  return (sigmoid(z) - 0.5) * 100;
}

/** Winrate esperado de A enfrentando a B dado el winrate base de cada uno: σ(logit(wrA) − logit(wrB)). */
export function expectedMatchupWinRate(wrA: number, wrB: number): number {
  return sigmoid(safeLogit(wrA) - safeLogit(wrB));
}

/** Winrate esperado de A jugando junto a B dado el winrate base de cada uno: σ(logit(wrA) + logit(wrB)). */
export function expectedSynergyWinRate(wrA: number, wrB: number): number {
  return sigmoid(safeLogit(wrA) + safeLogit(wrB));
}

export interface PairResidualResult {
  /** Winrate del par contraído hacia `priorWr` (NO hacia 0.50). */
  shrunkWr: number;
  /** Expectativa previa basada en la fuerza base de ambos campeones. */
  priorWr: number;
  /** Residuo real en espacio log-odds: logit(shrunkWr) − logit(priorWr). */
  residualLogit: number;
  /** Residuo expresado en puntos de winrate equivalentes (centrado en 0). */
  residualPts: number;
  /** Muestra ponderada utilizada. */
  games: number;
}

/**
 * Contracción bayesiana empírica de un par (matchup o sinergia) hacia su expectativa previa `priorWr`.
 * Evita el doble conteo de la fuerza base de cada campeón cuando se suma junto al winrate de rol.
 */
export function shrunkPairResidual(
  wins: number,
  games: number,
  priorWr: number,
  k = 30,
): PairResidualResult {
  const safePrior = Math.min(0.95, Math.max(0.05, Number.isFinite(priorWr) ? priorWr : 0.5));
  const safeGames = Math.max(0, Number.isFinite(games) ? games : 0);
  const safeK = Math.max(1, Number.isFinite(k) ? k : 30);
  const safeWins = Math.max(0, Math.min(safeGames, Number.isFinite(wins) ? wins : 0));
  const shrunkWr = (safeWins + safeK * safePrior) / (safeGames + safeK);
  const residualLogit = safeLogit(shrunkWr) - safeLogit(safePrior);
  return {
    shrunkWr,
    priorWr: safePrior,
    residualLogit,
    residualPts: logitToWrPts(residualLogit),
    games: safeGames,
  };
}

export interface MarginalizedResidual {
  residualLogit: number;
  residualPts: number;
  /** Fracción de masa de probabilidad posterior cubierta por datos reales (0–1). */
  coveredMass: number;
  /** Cantidad de roles rivales con muestra suficiente que aportaron. */
  rolesUsed: number;
}

/**
 * Marginaliza un residuo de cruce enemigo sobre la distribución posterior de roles `P(r | rival)`.
 * Renormaliza sobre los roles con datos reales para no sesgar hacia 0 cuando un rol raro no tiene muestra.
 */
export function marginalizedEnemyResidual(
  posteriors: Readonly<Record<Role, number>>,
  evaluateRole: (role: Role) => { residualLogit: number } | null,
): MarginalizedResidual | null {
  let mass = 0;
  let weightedLogit = 0;
  let rolesUsed = 0;
  for (const r of ROLES_ORDER) {
    const p = posteriors[r] ?? 0;
    if (p <= 0.01) continue;
    const ev = evaluateRole(r);
    if (!ev || !Number.isFinite(ev.residualLogit)) continue;
    mass += p;
    weightedLogit += p * ev.residualLogit;
    rolesUsed++;
  }
  if (rolesUsed === 0 || mass <= 0) return null;
  const residualLogit = weightedLogit / mass;
  return {
    residualLogit,
    residualPts: logitToWrPts(residualLogit),
    coveredMass: Math.min(1, mass),
    rolesUsed,
  };
}

/**
 * Ajusta la constante de contracción `K` según el estado de frescura del campeón en `patchChanges.json`.
 * Cuando un campeón tuvo cambios recientes o grandes, se contrae más fuerte hacia 0.50 para no depender de datos viejos.
 */
export function patchAdjustedShrinkK(
  baseK: number,
  confidence: 'NORMAL' | 'REDUCED' | 'LOW',
): number {
  const safeBase = Math.max(1, Number.isFinite(baseK) ? baseK : 100);
  if (confidence === 'LOW') return Math.round(safeBase * 2.2);
  if (confidence === 'REDUCED') return Math.round(safeBase * 1.4);
  return safeBase;
}

/**
 * Peso monótono por rango individual (`dmRanks`) para ponderación opcional en recolección/evaluación.
 * Sin sesgo regional: depende únicamente de la jerarquía competitiva oficial.
 */
export function rankTierWeight(rank: string | null | undefined): number {
  switch ((rank ?? '').toUpperCase()) {
    case 'CHALLENGER': return 1.4;
    case 'GRANDMASTER': return 1.3;
    case 'MASTER': return 1.2;
    case 'D1': return 1.12;
    case 'D2': return 1.06;
    case 'D3': return 1.0;
    case 'D4': return 0.94;
    default: return 1.0;
  }
}

/**
 * Estimates a cross-patch drift multiplier (>= 1.0) from recent per-patch win rates.
 * When a champion swings sharply across consecutive patches, increasing shrinkage K prevents
 * over-trusting stale or volatile patch estimates. Zero hardcoded champions or patch names.
 */
export function computePatchDriftFactor(
  patchWinRates: ReadonlyArray<{ winRate: number; games: number }>,
  minGamesPerPatch = 30,
): number {
  const valid = patchWinRates.filter(
    (p) => Number.isFinite(p.winRate) && Number.isFinite(p.games) && p.games >= minGamesPerPatch,
  );
  if (valid.length < 2) return 1.0;
  const mean = valid.reduce((s, p) => s + p.winRate, 0) / valid.length;
  const variance = valid.reduce((s, p) => s + (p.winRate - mean) ** 2, 0) / (valid.length - 1);
  const std = Math.sqrt(variance);
  // Standard deviation above 1.5 percentage points starts raising K smoothly (capped at 2.2x).
  if (std <= 0.015) return 1.0;
  return Math.round(Math.min(2.2, 1 + (std - 0.015) * 25) * 100) / 100;
}

