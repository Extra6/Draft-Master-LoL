/**
 * Evaluación estratificada de recomendadores y predictores de draft:
 * separa resultados por fase de draft (early / mid / late), por rol (TOP..SUPPORT)
 * y por visibilidad de roles enemigos (revelados vs ocultos inferidos con `inferEnemyRoles`).
 * Sin I/O ni datos inventados: opera exclusivamente sobre las observaciones entregadas.
 */
import type { Role } from '../types';
import { ROLES_ORDER } from '../utils/empiricalResiduals';

export type DraftPhaseBucket = 'early' | 'mid' | 'late';
export type RoleVisibilityMode = 'revealed' | 'hidden_inferred';

export interface StratifiedObservation {
  role: Role;
  enemyPickCount: number;
  visibility: RoleVisibilityMode;
  /** Probabilidad predicha para el pick real / equipo (0..1). */
  predProb: number;
  /** 1 si ganó el equipo, 0 si perdió. */
  won: boolean;
  /** true si el recomendador colocó el pick real en la mitad superior (rank <= N/2). */
  inTopHalf?: boolean;
}

export interface BucketMetrics {
  n: number;
  wins: number;
  brier: number;
  logLoss: number;
  /** Diferencia porcentual entre tasa de victoria de la mitad superior e inferior (cuando `inTopHalf` existe). */
  deltaPct: number | null;
}

export interface StratifiedReport {
  overall: BucketMetrics;
  byPhase: Record<DraftPhaseBucket, BucketMetrics>;
  byRole: Record<Role, BucketMetrics>;
  byVisibility: Record<RoleVisibilityMode, BucketMetrics>;
}

const clampP = (p: number) => Math.min(1 - 1e-6, Math.max(1e-6, Number.isFinite(p) ? p : 0.5));

export function draftPhaseBucket(enemyPickCount: number): DraftPhaseBucket {
  if (enemyPickCount <= 2) return 'early';
  if (enemyPickCount === 3) return 'mid';
  return 'late';
}

function summarizeBucket(obs: readonly StratifiedObservation[]): BucketMetrics {
  const n = obs.length;
  if (n === 0) return { n: 0, wins: 0, brier: 0, logLoss: 0, deltaPct: null };
  let wins = 0, brierSum = 0, llSum = 0;
  let topN = 0, topW = 0, botN = 0, botW = 0;
  for (const o of obs) {
    const y = o.won ? 1 : 0;
    const p = clampP(o.predProb);
    wins += y;
    brierSum += (p - y) ** 2;
    llSum += -(y * Math.log(p) + (1 - y) * Math.log(1 - p));
    if (typeof o.inTopHalf === 'boolean') {
      if (o.inTopHalf) { topN++; topW += y; }
      else { botN++; botW += y; }
    }
  }
  const deltaPct = topN > 0 && botN > 0 ? Math.round(((topW / topN) - (botW / botN)) * 10000) / 100 : null;
  return {
    n,
    wins,
    brier: Math.round((brierSum / n) * 100000) / 100000,
    logLoss: Math.round((llSum / n) * 100000) / 100000,
    deltaPct,
  };
}

export function evaluateStratified(obs: readonly StratifiedObservation[]): StratifiedReport {
  const byPhase: Record<DraftPhaseBucket, StratifiedObservation[]> = { early: [], mid: [], late: [] };
  const byRole: Record<Role, StratifiedObservation[]> = { TOP: [], JUNGLE: [], MID: [], ADC: [], SUPPORT: [] };
  const byVisibility: Record<RoleVisibilityMode, StratifiedObservation[]> = { revealed: [], hidden_inferred: [] };

  for (const o of obs) {
    byPhase[draftPhaseBucket(o.enemyPickCount)].push(o);
    byRole[o.role].push(o);
    byVisibility[o.visibility].push(o);
  }

  return {
    overall: summarizeBucket(obs),
    byPhase: {
      early: summarizeBucket(byPhase.early),
      mid: summarizeBucket(byPhase.mid),
      late: summarizeBucket(byPhase.late),
    },
    byRole: Object.fromEntries(ROLES_ORDER.map((r) => [r, summarizeBucket(byRole[r])])) as Record<Role, BucketMetrics>,
    byVisibility: {
      revealed: summarizeBucket(byVisibility.revealed),
      hidden_inferred: summarizeBucket(byVisibility.hidden_inferred),
    },
  };
}

/** Diferencia pareada (Brier A − Brier B) e intervalo aproximado del 95% (positivo = B mejora a A). */
export function pairedBrierDiffCI(
  obsA: readonly StratifiedObservation[],
  obsB: readonly StratifiedObservation[],
): { n: number; meanDiff: number; ciLow: number; ciHigh: number } {
  const n = Math.min(obsA.length, obsB.length);
  if (n < 2) return { n, meanDiff: 0, ciLow: 0, ciHigh: 0 };
  const diffs: number[] = new Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const y = obsA[i].won ? 1 : 0;
    const d = (clampP(obsA[i].predProb) - y) ** 2 - (clampP(obsB[i].predProb) - y) ** 2;
    diffs[i] = d;
    sum += d;
  }
  const mean = sum / n;
  const variance = diffs.reduce((s, d) => s + (d - mean) ** 2, 0) / (n - 1);
  const half = 1.96 * Math.sqrt(variance / n);
  return {
    n,
    meanDiff: Math.round(mean * 100000) / 100000,
    ciLow: Math.round((mean - half) * 100000) / 100000,
    ciHigh: Math.round((mean + half) * 100000) / 100000,
  };
}

/** Groups observations into ADC vs non-ADC roles to track whether role-specific models diverge on bot carry drafts. */
export function summarizeAdcVsOthers(
  obs: readonly StratifiedObservation[],
): { adc: BucketMetrics; nonAdc: BucketMetrics; deltaBrier: number } {
  const adc: StratifiedObservation[] = [];
  const nonAdc: StratifiedObservation[] = [];
  for (const o of obs) {
    if (o.role === 'ADC') adc.push(o);
    else nonAdc.push(o);
  }
  const adcM = summarizeBucket(adc);
  const nonAdcM = summarizeBucket(nonAdc);
  return {
    adc: adcM,
    nonAdc: nonAdcM,
    deltaBrier: Math.round((adcM.brier - nonAdcM.brier) * 100000) / 100000,
  };
}

/** Paired comparison of top-half winrate lift (`deltaPct`) between two rankers evaluated on the exact same drafts. */
export function pairedDeltaPctSummary(
  obsA: readonly StratifiedObservation[],
  obsB: readonly StratifiedObservation[],
): { n: number; deltaPctA: number | null; deltaPctB: number | null; liftDiffPp: number | null; disagreements: number } {
  const n = Math.min(obsA.length, obsB.length);
  if (n === 0) return { n: 0, deltaPctA: null, deltaPctB: null, liftDiffPp: null, disagreements: 0 };
  const aSlice = obsA.slice(0, n);
  const bSlice = obsB.slice(0, n);
  let disagreements = 0;
  for (let i = 0; i < n; i++) {
    if (typeof aSlice[i].inTopHalf === 'boolean' && typeof bSlice[i].inTopHalf === 'boolean' && aSlice[i].inTopHalf !== bSlice[i].inTopHalf) {
      disagreements++;
    }
  }
  const deltaPctA = summarizeBucket(aSlice).deltaPct;
  const deltaPctB = summarizeBucket(bSlice).deltaPct;
  const liftDiffPp = deltaPctA !== null && deltaPctB !== null ? Math.round((deltaPctB - deltaPctA) * 100) / 100 : null;
  return { n, deltaPctA, deltaPctB, liftDiffPp, disagreements };
}

