/**
 * Predicción del ganador a partir del draft COMPLETO (10 picks), medida con accuracy, Brier, log loss y calibración.
 * Es una métrica distinta del ranking de picks (Δpct / top-K): no se mezclan en los informes.
 * La probabilidad de azul es la media de las probabilidades por pick: q = (mean_azul(p) + 1 − mean_rojo(p)) / 2, donde p = P(gana el equipo de ese pick)
 * con ese pick insertado en el draft de los otros 9 (asociativa, no causal). Las funciones de acá son puras y no leen resultados en la predicción.
 */
import type { Role } from '../types';
import type { EvalDraftEntry } from './recommenderEval';
type Side = 'BLUE' | 'RED';

export interface WinPredictionCounts {
  n: number;
  correct: number;
  blueWins: number;
  brierSum: number;
  logLossSum: number;
  /** 10 intervalos de probabilidad de azul: [partidas, suma de q, azul ganó]. */
  bins: [number, number, number][];
}
export const emptyWinPrediction = (): WinPredictionCounts => ({ n: 0, correct: 0, blueWins: 0, brierSum: 0, logLossSum: 0, bins: Array.from({ length: 10 }, () => [0, 0, 0] as [number, number, number]) });
export type PickProb = (entry: EvalDraftEntry, side: Side, role: Role, championId: string) => number | null;
const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const clamp = (x: number) => Math.min(1 - 1e-6, Math.max(1e-6, x));

/** Probabilidad de que gane azul para una partida, o null si algún pick no se pudo evaluar. */
export function blueWinProbability(entry: EvalDraftEntry, pickProb: PickProb): number | null {
  const mean = (slots: { role: Role; championId: string }[], side: Side): number | null => {
    let s = 0; let k = 0;
    for (const role of ROLES) {
      const slot = slots.find((x) => x.role === role); if (!slot?.championId) return null;
      const p = pickProb(entry, side, role, slot.championId); if (p === null || !Number.isFinite(p)) return null;
      s += p; k++;
    }
    return k ? s / k : null;
  };
  const b = mean(entry.blue as never, 'BLUE'); const r = mean(entry.red as never, 'RED');
  return b === null || r === null ? null : clamp((b + 1 - r) / 2);
}

export function evaluateWinPrediction(entries: readonly EvalDraftEntry[], pickProb: PickProb): WinPredictionCounts {
  const c = emptyWinPrediction();
  for (const e of entries) {
    const q = blueWinProbability(e, pickProb); if (q === null) continue;
    const y = e.blueWon ? 1 : 0;
    c.n++; c.blueWins += y; c.correct += (q > 0.5) === !!y ? 1 : 0;
    c.brierSum += (q - y) ** 2; c.logLossSum += -(y * Math.log(q) + (1 - y) * Math.log(1 - q));
    const b = c.bins[Math.min(9, Math.floor(q * 10))]; b[0]++; b[1] += q; b[2] += y;
  }
  return c;
}
/** Variante para modelos que dan P(azul) directamente a partir del draft completo (p. ej. Bradley–Terry de equipos). */
export function evaluateDirectWinPrediction(entries: readonly EvalDraftEntry[], probBlue: (e: EvalDraftEntry) => number | null): WinPredictionCounts {
  const c = emptyWinPrediction();
  for (const e of entries) {
    const raw = probBlue(e); if (raw === null || !Number.isFinite(raw)) continue; const q = clamp(raw);
    const y = e.blueWon ? 1 : 0;
    c.n++; c.blueWins += y; c.correct += (q > 0.5) === !!y ? 1 : 0;
    c.brierSum += (q - y) ** 2; c.logLossSum += -(y * Math.log(q) + (1 - y) * Math.log(1 - q));
    const b = c.bins[Math.min(9, Math.floor(q * 10))]; b[0]++; b[1] += q; b[2] += y;
  }
  return c;
}
export function mergeWinPrediction(parts: readonly WinPredictionCounts[]): WinPredictionCounts {
  const t = emptyWinPrediction();
  for (const p of parts) { t.n += p.n; t.correct += p.correct; t.blueWins += p.blueWins; t.brierSum += p.brierSum; t.logLossSum += p.logLossSum; p.bins.forEach((b, i) => { t.bins[i][0] += b[0]; t.bins[i][1] += b[1]; t.bins[i][2] += b[2]; }); }
  return t;
}
export interface WinPredictionSummary { n: number; accuracy: number; accCiLow: number; accCiHigh: number; majorityAccuracy: number; brier: number; logLoss: number; brierConst: number; logLossConst: number; ece: number }
/** `baseRate`: tasa de victoria azul del ENTRENAMIENTO (constante honesta); la mayoritaria se calcula sobre la prueba. */
export function summarizeWinPrediction(c: WinPredictionCounts, baseRate = 0.5): WinPredictionSummary {
  const n = Math.max(1, c.n); const p = c.correct / n; const z = 1.96;
  const den = 1 + (z * z) / n; const mid = (p + (z * z) / (2 * n)) / den; const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  const bw = c.blueWins / n; const br = clamp(baseRate);
  let ece = 0; for (const [k, sq, w] of c.bins) if (k) ece += (k / n) * Math.abs(sq / k - w / k);
  return {
    n: c.n, accuracy: p, accCiLow: mid - half, accCiHigh: mid + half, majorityAccuracy: Math.max(bw, 1 - bw),
    brier: c.brierSum / n, logLoss: c.logLossSum / n,
    brierConst: bw * (1 - br) ** 2 + (1 - bw) * br ** 2, logLossConst: -(bw * Math.log(br) + (1 - bw) * Math.log(1 - br)), ece,
  };
}
