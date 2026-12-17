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

/** lane y comp en escala 0–100 (50 = parejo) desde la perspectiva del equipo evaluado. */
export function winProbabilityFromScores(lane: number, comp: number): number {
  const z = WIN_PROB_WEIGHTS.lane * ((lane - 50) / 10) + WIN_PROB_WEIGHTS.comp * ((comp - 50) / 10);
  const p = 1 / (1 + Math.exp(-z));
  return Math.min(WIN_PROB_MAX, Math.max(WIN_PROB_MIN, p));
}

export interface ProbSlot { championId: string | null; role: Role | null }

/** Devuelve null si falta algún campeón o rol (sin los 10 con línea no hay estimación fiable). */
export function estimateWinProbability(mine: ProbSlot[], theirs: ProbSlot[]): number | null {
  const ok = (t: ProbSlot[]) => t.length === 5 && t.every((s) => !!s.championId && !!s.role) && new Set(t.map((s) => s.role)).size === 5;
  if (!ok(mine) || !ok(theirs)) return null;
  const side = (t: ProbSlot[]) => t.map((s) => ({ championId: s.championId, role: s.role as Role, isAssigned: true }));
  const draft = { bluePicks: side(mine), redPicks: side(theirs), blueBans: [], redBans: [], turnIndex: 20, playerSide: 'BLUE' } as unknown as DraftState;
  try {
    const rv = realizedValue(draft, 'BLUE');
    return winProbabilityFromScores(rv.lane, rv.comp);
  } catch { return null; }
}
