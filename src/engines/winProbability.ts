/**
 * Probabilidad de victoria estimada a partir del draft completo (campeones + líneas).
 *
 * Es una calibración honesta del motor: logística sobre los puntajes de línea y composición (0–100, desde la perspectiva
 * del equipo), con los pesos ajustados en `scripts/backtest_ladder.ts` (sección "PESOS_CALIBRACION") sobre partidas
 * de ladder de prueba cuyo resultado el motor no había visto (n=2913, 2026-12-17). Sin término de lado: es antisimétrica
 * (P(tú) + P(rival) = 1).
 *
 * La señal real del draft es baja (≈52 % de acierto): por eso la salida se limita a 40–60 % y la UI debe decirlo.
 */
import type { DraftState, Role } from '../types';
import { realizedValue } from './decision/evaluator';
import { ladderAvailable, ladderChampionStats, ladderMatchup } from '../utils/ladderMeta';
import { expectedMatchupWinRate, safeLogit, shrunkPairResidual } from '../utils/empiricalResiduals';

export const WIN_PROB_WEIGHTS = { lane: 0.092, comp: 0.1195 } as const;
export const WIN_PROB_MIN = 0.4;
export const WIN_PROB_MAX = 0.6;

export interface WinProbOptions {
  /** EXPERIMENTAL (default 0 = apagado): contrae la probabilidad hacia 0.5 (p' = 0.5 + (p - 0.5) * (1 - shrink)). */
  shrink?: number;
}

export type WinProbConfidence = 'LOW' | 'MEDIUM' | 'HIGH';

export interface WinProbEstimate {
  probability: number;
  confidence: WinProbConfidence;
  range: [number, number];
  reasons: Array<'incomplete_draft' | 'low_patch_data' | 'small_edge'>;
}

/** lane y comp en escala 0–100 (50 = parejo) desde la perspectiva del equipo evaluado. */
export function winProbabilityFromScores(lane: number, comp: number, options?: WinProbOptions): number {
  const z = WIN_PROB_WEIGHTS.lane * ((lane - 50) / 10) + WIN_PROB_WEIGHTS.comp * ((comp - 50) / 10);
  const raw = 1 / (1 + Math.exp(-z));
  const p = Math.min(WIN_PROB_MAX, Math.max(WIN_PROB_MIN, raw));
  const shrink = options?.shrink;
  if (!shrink) return p;
  const s = Math.min(1, Math.max(0, Number.isFinite(shrink) ? shrink : 0));
  if (s === 0) return p;
  return Math.min(1, Math.max(0, 0.5 + (p - 0.5) * (1 - s)));
}

export interface ProbSlot { championId: string | null; role: Role | null }

/** Devuelve null si falta algún campeón o rol (sin los 10 con línea no hay estimación fiable). */
export function estimateWinProbability(mine: ProbSlot[], theirs: ProbSlot[], options?: WinProbOptions): number | null {
  const ok = (t: ProbSlot[]) => t.length === 5 && t.every((s) => !!s.championId && !!s.role) && new Set(t.map((s) => s.role)).size === 5;
  if (!ok(mine) || !ok(theirs)) return null;
  const side = (t: ProbSlot[]) => t.map((s) => ({ championId: s.championId, role: s.role as Role, isAssigned: true }));
  const draft = { bluePicks: side(mine), redPicks: side(theirs), blueBans: [], redBans: [], turnIndex: 20, playerSide: 'BLUE' } as unknown as DraftState;
  try {
    const rv = realizedValue(draft, 'BLUE');
    return winProbabilityFromScores(rv.lane, rv.comp, options);
  } catch { return null; }
}

/**
 * Estimación honesta con nivel de confianza y banda de incertidumbre.
 * Nunca devuelve HIGH mientras el backtest no supere a la constante en Brier.
 */
export function estimateWinProbabilityWithConfidence(
  mine: ProbSlot[],
  theirs: ProbSlot[],
  options?: WinProbOptions & { patchGames?: number | null },
): WinProbEstimate | null {
  const probability = estimateWinProbability(mine, theirs, options);
  if (probability === null) return null;
  const reasons: WinProbEstimate['reasons'] = [];
  const filled = mine.filter((s) => s.championId).length + theirs.filter((s) => s.championId).length;
  if (filled < 10) reasons.push('incomplete_draft');
  if (typeof options?.patchGames === 'number' && options.patchGames < 500) reasons.push('low_patch_data');
  if (Math.abs(probability - 0.5) < 0.03) reasons.push('small_edge');
  const confidence: WinProbConfidence = reasons.length > 0 ? 'LOW' : 'MEDIUM';
  const half = confidence === 'LOW' ? 0.04 : 0.025;
  return {
    probability,
    confidence,
    range: [Math.max(0, probability - half), Math.min(1, probability + half)],
    reasons,
  };
}

export interface EmpiricalWinProbEstimate extends WinProbEstimate {
  source: 'empirical_ladder' | 'deterministic_fallback';
  /** Diferencia de evidencia en log-odds (positivo = favorece a tu equipo). */
  logitEdge: number;
  /** Cantidad de campeones con datos reales usados en el cálculo. */
  championsWithData: number;
  /** Cantidad de duelos directos de línea con muestra suficiente. */
  laneMatchupsUsed: number;
}

const EMP_ROLE_K = 140; // misma contracción probada en CI (40 base + 100 extra)
const EMP_LANE_K = 40;
const logit = (p: number) => Math.log(Math.min(0.99, Math.max(0.01, p)) / (1 - Math.min(0.99, Math.max(0.01, p))));

/**
 * Estimación empírica calibrada en log-odds a partir de winrates de rol contraídos y cruces directos de ladder.
 * Antisimétrica: P(tú) + P(rival) = 1. Limitada honestamente a [0.40, 0.60] mientras no se demuestre calibración fuera de muestra más amplia.
 */
export function estimateEmpiricalWinProbabilityWithConfidence(
  mine: ProbSlot[],
  theirs: ProbSlot[],
  options?: WinProbOptions & { patchGames?: number | null },
): EmpiricalWinProbEstimate | null {
  if (!ladderAvailable()) {
    const fb = estimateWinProbabilityWithConfidence(mine, theirs, options);
    if (!fb) return null;
    return { ...fb, source: 'deterministic_fallback', logitEdge: logit(fb.probability), championsWithData: 0, laneMatchupsUsed: 0 };
  }

  let z = 0;
  let champsUsed = 0;
  let laneUsed = 0;

  const roleWrMap = new Map<string, number>();
  const getRoleWr = (champId: string, role: Role): number | null => {
    const k = `${champId}|${role}`;
    if (roleWrMap.has(k)) return roleWrMap.get(k) ?? null;
    const st = ladderChampionStats(champId, role);
    if (!st || st.games < 30) { roleWrMap.set(k, 0.5); return null; }
    const wr = (st.wins + 0.5 * EMP_ROLE_K) / (st.games + EMP_ROLE_K);
    roleWrMap.set(k, wr);
    return wr;
  };

  const sideSum = (slots: ProbSlot[], sign: 1 | -1) => {
    for (const s of slots) {
      if (!s?.championId || !s.role) continue;
      const wr = getRoleWr(s.championId, s.role);
      if (wr === null) continue;
      z += sign * safeLogit(wr);
      champsUsed++;
    }
  };
  sideSum(mine, 1);
  sideSum(theirs, -1);

  for (const m of mine) {
    if (!m?.championId || !m.role) continue;
    const opp = theirs.find((e) => e?.role === m.role && e.championId);
    if (!opp?.championId) continue;
    const lm = ladderMatchup(m.role, m.championId, opp.championId);
    if (!lm || lm.games < 15) continue;
    const myWr = roleWrMap.get(`${m.championId}|${m.role}`) ?? 0.5;
    const oppWr = roleWrMap.get(`${opp.championId}|${m.role}`) ?? 0.5;
    // Residuo antisimétrico respecto al winrate esperado σ(logit(wrA) − logit(wrB)): sin doble conteo de fuerza base.
    const prior = expectedMatchupWinRate(myWr, oppWr);
    const res = shrunkPairResidual(lm.winRate * lm.games, lm.games, prior, EMP_LANE_K);
    z += 0.55 * res.residualLogit;
    laneUsed++;
  }

  if (champsUsed < 6) {
    const fb = estimateWinProbabilityWithConfidence(mine, theirs, options);
    if (!fb) return null;
    return { ...fb, source: 'deterministic_fallback', logitEdge: logit(fb.probability), championsWithData: champsUsed, laneMatchupsUsed: laneUsed };
  }

  // Escala conservadora hacia 50% (factor 0.55) para evitar sobreconfianza en draft.
  const scaledZ = z * 0.55;
  const rawP = 1 / (1 + Math.exp(-scaledZ));
  let p = Math.min(WIN_PROB_MAX, Math.max(WIN_PROB_MIN, rawP));
  if (options?.shrink) {
    const s = Math.min(1, Math.max(0, Number.isFinite(options.shrink) ? options.shrink : 0));
    p = 0.5 + (p - 0.5) * (1 - s);
  }

  const reasons: WinProbEstimate['reasons'] = [];
  const filled = mine.filter((s) => s?.championId).length + theirs.filter((s) => s?.championId).length;
  if (filled < 10) reasons.push('incomplete_draft');
  if (typeof options?.patchGames === 'number' && options.patchGames < 500) reasons.push('low_patch_data');
  if (Math.abs(p - 0.5) < 0.03) reasons.push('small_edge');
  const confidence: WinProbConfidence = reasons.length > 0 ? 'LOW' : 'MEDIUM';
  const half = confidence === 'LOW' ? 0.04 : 0.025;
  return {
    probability: p,
    confidence,
    range: [Math.max(0, p - half), Math.min(1, p + half)],
    reasons,
    source: 'empirical_ladder',
    logitEdge: Math.round(scaledZ * 1000) / 1000,
    championsWithData: champsUsed,
    laneMatchupsUsed: laneUsed,
  };
}

