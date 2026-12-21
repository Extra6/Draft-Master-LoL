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
