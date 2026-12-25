/**
 * MODELO ÚNICO («todo en uno»): una sola regresión logística ridge cuyos insumos son TODOS los componentes ya medidos, con pesos APRENDIDOS en conjunto
 * (no votados): rol WR, línea, sinergia (media y suma), cruces (media y suma), fuerza Bradley–Terry (estática y con recencia),
 * sinergia/cruces de BT-pairs (estático y con recencia) e historia propia del jugador con el campeón.
 *
 * Antifuga: las características de las filas de ENTRENAMIENTO se calculan FUERA DE PLIEGUE (K pliegos por hash del id de partida):
 * los modelos componentes que alimentan una fila nunca vieron esa partida. En test se usan los componentes entrenados con todo el train.
 * λ elegido por validación temporal interna (solo train). Determinista. Experimental: no reemplaza al motor sin presentar resultados.
 */
import type { CandidateRanker, EvalDraftEntry } from './recommenderEval';
import { buildMaskedDraft } from './recommenderEval';
import { trainBradleyTerry, btStrength, type BradleyTerryModel } from './bradleyTerry';
import { trainPairLogistic, pairContributionParts, type PairLogisticModel } from './pairLogistic';
import { buildPlayerChampStats, playerOfSlot, playerResidual, type PlayerChampStats } from './playerHistory';
import { buildLogisticStats, extractCandidateFeatures, DEFAULT_SHRINKAGE_CONFIG, type LogisticFeatureConfig, type LogisticStatsBundle } from './logisticRecommender';
import type { DraftState, Role } from '../types';

const ROLES: readonly Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as Role[];
const CFG: LogisticFeatureConfig = { roleWR: true, supportFeature: false, laneMatchup: true, allySynergy: true, crossEnemy: true, compFeatures: false, side: false, interactions: false };
export const UNIFIED_FEATURE_NAMES = [
  'rol WR', 'línea', 'sinergia (media)', 'cruce (media)', 'sinergia (suma)', 'cruce (suma)',
  'BT fuerza', 'BT fuerza (rec)', 'pares: sinergia', 'pares: cruces', 'pares (rec): sinergia', 'pares (rec): cruces', 'historia propia con el campeón',
] as const;

export interface UnifiedHyper { lamBT: number; lamBTRec: number; lamChamp: number; lamPair: number; lamPairRec: number; recencyDays: number; btIterations?: number; pairIterations?: number }
export interface UnifiedComponents { stats: LogisticStatsBundle; bt: BradleyTerryModel; btRec: BradleyTerryModel; pairs: PairLogisticModel; pairsRec: PairLogisticModel; player: PlayerChampStats }

export function buildUnifiedComponents(entries: readonly EvalDraftEntry[], h: UnifiedHyper): UnifiedComponents {
  const it = h.btIterations ?? 300, pit = h.pairIterations ?? 200;
  return {
    stats: buildLogisticStats(entries),
    bt: trainBradleyTerry(entries, { lambda: h.lamBT, iterations: it }),
    btRec: trainBradleyTerry(entries, { lambda: h.lamBTRec, iterations: it, recencyHalfLifeDays: h.recencyDays }),
    pairs: trainPairLogistic(entries, { lamChamp: h.lamChamp, lamPair: h.lamPair, iterations: pit }),
    pairsRec: trainPairLogistic(entries, { lamChamp: h.lamChamp, lamPair: h.lamPairRec, iterations: pit, recencyHalfLifeDays: h.recencyDays }),
    player: buildPlayerChampStats(entries),
  };
}

/** Vector de características del candidato (sin estandarizar). `entry` solo aporta el jugador del slot (si se conoce) para la historia propia. */
export function unifiedFeatures(c: UnifiedComponents, draft: DraftState, side: 'BLUE' | 'RED', role: Role, id: string, entry?: EvalDraftEntry): number[] {
  const { values, support } = extractCandidateFeatures(c.stats, CFG, DEFAULT_SHRINKAGE_CONFIG, draft, side, role, id);
  const [roleRes, laneRes, synMean, crossMean] = values;
  const p = pairContributionParts(c.pairs, draft, side, role, id), pr = pairContributionParts(c.pairsRec, draft, side, role, id);
  const who = entry ? playerOfSlot(entry, side, role) : null;
  return [roleRes, laneRes, synMean, crossMean, synMean * support.synergyPairs, crossMean * support.crossPairs,
    btStrength(c.bt, id, role), btStrength(c.btRec, id, role), p.ally, p.cross, pr.ally, pr.cross, who ? playerResidual(c.player, who, id, role) : 0];
}

export interface UnifiedModel { comps: UnifiedComponents; means: number[]; stds: number[]; weights: number[]; bias: number; lambda: number; trainRows: number; table: { lambda: number; valLogLoss: number }[] }

const fnv = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length; const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null; [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = s / M[i][i]; }
  return x;
}

/** Ridge logística (Newton/IRLS) sobre X estandarizada; el sesgo no se penaliza. */
function fitRidge(X: number[][], y: number[], lambda: number): { w: number[]; b: number } {
  const n = X.length, d = n ? X[0].length : 0; let theta = new Array(d + 1).fill(0);
  const pos = y.reduce((a, v) => a + v, 0) / Math.max(1, n); theta[d] = Math.log(Math.max(1e-4, pos) / Math.max(1e-4, 1 - pos));
  for (let it = 0; it < 25; it++) {
    const g = new Array(d + 1).fill(0); const H = Array.from({ length: d + 1 }, () => new Array(d + 1).fill(0));
    for (let i = 0; i < n; i++) {
      const x = X[i]; let z = theta[d]; for (let j = 0; j < d; j++) z += theta[j] * x[j];
      const p = sigmoid(z), r = p - y[i], wgt = Math.max(1e-6, p * (1 - p));
      for (let j = 0; j < d; j++) { g[j] += r * x[j]; for (let k = j; k < d; k++) H[j][k] += wgt * x[j] * x[k]; H[j][d] += wgt * x[j]; }
      g[d] += r; H[d][d] += wgt;
    }
    for (let j = 0; j < d; j++) { g[j] += lambda * theta[j]; H[j][j] += lambda; for (let k = j + 1; k <= d; k++) H[k][j] = H[j][k]; }
    for (let k = 0; k < d; k++) H[d][k] = H[k][d];
    const step = solve(H, g); if (!step) break;
    let mx = 0; for (let j = 0; j <= d; j++) { theta[j] -= step[j]; mx = Math.max(mx, Math.abs(step[j])); }
    if (mx < 1e-7) break;
  }
  return { w: theta.slice(0, d), b: theta[d] };
}

const stdz = (row: number[], means: number[], stds: number[]) => row.map((v, j) => (stds[j] > 1e-9 ? Math.max(-5, Math.min(5, (v - means[j]) / stds[j])) : 0));
const logLoss = (X: number[][], y: number[], w: number[], b: number) => { let s = 0; for (let i = 0; i < X.length; i++) { let z = b; for (let j = 0; j < w.length; j++) z += w[j] * X[i][j]; const p = Math.min(1 - 1e-9, Math.max(1e-9, sigmoid(z))); s -= y[i] ? Math.log(p) : Math.log(1 - p); } return X.length ? s / X.length : NaN; };

export interface UnifiedTrainOptions { folds?: number; revealKs?: readonly number[]; lambdas?: readonly number[] }

export interface UnifiedVariant { name: string; /** índices de características a anular (p. ej. la historia propia, que en partida real no se conoce). */ zero: readonly number[] }
export const HISTORY_FEATURE_INDEX = UNIFIED_FEATURE_NAMES.length - 1;

/** Entrena una o varias variantes (mismas filas fuera de pliegue; difieren en las características activas). */
export function trainUnifiedVariants(train: readonly EvalDraftEntry[], h: UnifiedHyper, variants: readonly UnifiedVariant[], opts: UnifiedTrainOptions = {}): Record<string, UnifiedModel> {
  const K = opts.folds ?? 5, revealKs = opts.revealKs ?? [0, 3, 6, 9], lambdas = opts.lambdas ?? [10, 1000, 100000];
  const rows: { x: number[]; y: number; ts: number }[] = [];
  for (let f = 0; f < K; f++) {
    const inFold = train.filter((e) => fnv(e.id) % K === f), rest = train.filter((e) => fnv(e.id) % K !== f);
    if (!inFold.length || !rest.length) continue;
    const comps = buildUnifiedComponents(rest, h);
    for (const e of inFold) for (const rk of revealKs) for (const side of ['BLUE', 'RED'] as const) {
      const slots = side === 'BLUE' ? e.blue : e.red; const won = side === 'BLUE' ? e.blueWon : !e.blueWon;
      for (const role of ROLES) {
        const t = slots.find((s) => s.role === role); if (!t?.championId) continue;
        rows.push({ x: unifiedFeatures(comps, buildMaskedDraft(e, side, role, rk), side, role, t.championId, e), y: won ? 1 : 0, ts: e.timestampMs });
      }
    }
  }
  const d = UNIFIED_FEATURE_NAMES.length, n = rows.length;
  const baseMeans = new Array(d).fill(0), baseStds = new Array(d).fill(0);
  for (const r of rows) for (let j = 0; j < d; j++) baseMeans[j] += r.x[j] / Math.max(1, n);
  for (const r of rows) for (let j = 0; j < d; j++) baseStds[j] += (r.x[j] - baseMeans[j]) ** 2 / Math.max(1, n);
  for (let j = 0; j < d; j++) baseStds[j] = Math.sqrt(baseStds[j]);
  const sorted = [...rows].sort((a, b) => a.ts - b.ts); const cut = Math.floor(sorted.length * 0.75);
  const comps = buildUnifiedComponents(train, h); const out: Record<string, UnifiedModel> = {};
  for (const v of variants) {
    const means = [...baseMeans], stds = baseStds.map((sd, j) => (v.zero.includes(j) ? 0 : sd));
    const Xi = sorted.slice(0, cut).map((r) => stdz(r.x, means, stds)), yi = sorted.slice(0, cut).map((r) => r.y);
    const Xv = sorted.slice(cut).map((r) => stdz(r.x, means, stds)), yv = sorted.slice(cut).map((r) => r.y);
    const table = lambdas.map((lambda) => { const m = fitRidge(Xi, yi, lambda); return { lambda, valLogLoss: logLoss(Xv, yv, m.w, m.b) }; });
    const best = table.reduce((a, b) => (b.valLogLoss < a.valLogLoss ? b : a), table[0]);
    const fin = fitRidge(rows.map((r) => stdz(r.x, means, stds)), rows.map((r) => r.y), best.lambda);
    out[v.name] = { comps, means, stds, weights: fin.w, bias: fin.b, lambda: best.lambda, trainRows: n, table };
  }
  return out;
}

export function trainUnified(train: readonly EvalDraftEntry[], h: UnifiedHyper, opts: UnifiedTrainOptions = {}): UnifiedModel {
  return trainUnifiedVariants(train, h, [{ name: 'full', zero: [] }], opts).full;
}

export function unifiedScore(m: UnifiedModel, draft: DraftState, side: 'BLUE' | 'RED', role: Role, id: string, entry?: EvalDraftEntry): number {
  const z = stdz(unifiedFeatures(m.comps, draft, side, role, id, entry), m.means, m.stds); let s = m.bias; for (let j = 0; j < z.length; j++) s += m.weights[j] * z[j]; return s;
}
export const unifiedProb = (m: UnifiedModel, draft: DraftState, side: 'BLUE' | 'RED', role: Role, id: string, entry?: EvalDraftEntry) => sigmoid(unifiedScore(m, draft, side, role, id, entry));

export function makeUnifiedRanker(m: UnifiedModel): CandidateRanker {
  return ({ draft, role, side, availableCandidates, entry }) =>
    availableCandidates.map((id) => ({ id, s: unifiedScore(m, draft, side, role, id, entry) })).sort((a, b) => b.s - a.s || a.id.localeCompare(b.id)).map((x) => x.id);
}
