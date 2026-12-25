/**
 * Modelo tipo Bradley–Terry / regresión logística ridge de equipos: P(gana azul) = σ(γ + Σ_azul β[c|rol] − Σ_rojo β[c|rol]).
 * A diferencia del winrate crudo, cada β es la fuerza de un campeón EN SU ROL descontando la fuerza de sus aliados y de sus rivales
 * en las mismas partidas (el winrate crudo está confundido: un campeón que suele jugarse con aliados fuertes parece mejor de lo que es).
 * Se entrena solo con las partidas dadas; λ se elige por validación temporal DENTRO del entrenamiento. Determinista (sin azar).
 */
import type { EvalDraftEntry } from './recommenderEval';

const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
const key = (champ: string, role: string) => `${champ.toLowerCase()}|${role}`;
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

export interface BradleyTerryModel { beta: Map<string, number>; gamma: number; lambda: number; trainMatches: number; trainLogLoss: number; iterations: number; weighted?: boolean }
export interface BtOptions {
  lambda: number;
  iterations?: number;
  learningRate?: number;
  /** Pesos explícitos por partida (mismo largo que `entries`). Si falta, peso uniforme 1. */
  sampleWeights?: readonly number[];
  /** Vida media temporal en días para ponderar más las partidas recientes (OFF si es undefined o <= 0). */
  recencyHalfLifeDays?: number;
  /** Referencia temporal en ms (por defecto el máximo `timestampMs` de `entries`). */
  refTimestampMs?: number;
}

const DAY_MS = 86_400_000;

/** Calcula pesos exponenciales por recencia `0.5 ^ (ageDays / halfLifeDays)` con normalización media = 1. */
export function computeRecencyWeights(
  entries: readonly EvalDraftEntry[],
  halfLifeDays: number,
  refTimestampMs?: number,
): number[] {
  if (!entries.length) return [];
  if (!Number.isFinite(halfLifeDays) || halfLifeDays <= 0) return entries.map(() => 1);
  const ref = refTimestampMs ?? entries.reduce((m, e) => Math.max(m, e.timestampMs), -Infinity);
  const raw = entries.map((e) => {
    const ageDays = Math.max(0, (ref - e.timestampMs) / DAY_MS);
    return Math.pow(0.5, ageDays / halfLifeDays);
  });
  const mean = raw.reduce((s, w) => s + w, 0) / raw.length;
  return mean > 0 ? raw.map((w) => w / mean) : raw;
}

interface Row { idx: number[]; sign: number[]; y: number; weight: number }
function toRows(entries: readonly EvalDraftEntry[], index: Map<string, number>, grow: boolean, weights?: readonly number[]): Row[] {
  const rows: Row[] = [];
  for (let ei = 0; ei < entries.length; ei++) {
    const e = entries[ei];
    const idx: number[] = []; const sign: number[] = [];
    for (const [slots, s] of [[e.blue, 1], [e.red, -1]] as const) for (const role of ROLES) {
      const slot = slots.find((x) => x.role === role); if (!slot?.championId) continue;
      const k = key(slot.championId, role); let i = index.get(k);
      if (i === undefined) { if (!grow) continue; i = index.size; index.set(k, i); }
      idx.push(i); sign.push(s);
    }
    const rawW = weights ? weights[ei] : 1;
    const weight = Number.isFinite(rawW) && rawW > 0 ? rawW : 0;
    rows.push({ idx, sign, y: e.blueWon ? 1 : 0, weight });
  }
  return rows;
}

function resolveWeights(entries: readonly EvalDraftEntry[], opts: Pick<BtOptions, 'sampleWeights' | 'recencyHalfLifeDays' | 'refTimestampMs'>): { weights?: number[]; weighted: boolean } {
  if (opts.sampleWeights) {
    return { weights: [...opts.sampleWeights], weighted: true };
  }
  if (typeof opts.recencyHalfLifeDays === 'number' && Number.isFinite(opts.recencyHalfLifeDays) && opts.recencyHalfLifeDays > 0) {
    return { weights: computeRecencyWeights(entries, opts.recencyHalfLifeDays, opts.refTimestampMs), weighted: true };
  }
  return { weights: undefined, weighted: false };
}

export function trainBradleyTerry(entries: readonly EvalDraftEntry[], opts: BtOptions): BradleyTerryModel {
  const { weights, weighted } = resolveWeights(entries, opts);
  const index = new Map<string, number>(); const rows = toRows(entries, index, true, weights);
  const P = index.size; const w = new Float64Array(P); let g = 0;
  const iters = opts.iterations ?? 300; const lr = opts.learningRate ?? 0.05; const lam = opts.lambda;
  const totalW = Math.max(1e-9, rows.reduce((s, r) => s + r.weight, 0));
  const m = new Float64Array(P + 1), v = new Float64Array(P + 1); const grad = new Float64Array(P + 1);
  let loss = 0;
  for (let t = 1; t <= iters; t++) {
    grad.fill(0); loss = 0;
    for (const r of rows) {
      if (r.weight <= 0) continue;
      let z = g; for (let j = 0; j < r.idx.length; j++) z += r.sign[j] * w[r.idx[j]];
      const p = sigmoid(z); const d = (p - r.y) * r.weight;
      loss += r.weight * -(r.y * Math.log(Math.max(1e-12, p)) + (1 - r.y) * Math.log(Math.max(1e-12, 1 - p)));
      grad[P] += d; for (let j = 0; j < r.idx.length; j++) grad[r.idx[j]] += d * r.sign[j];
    }
    for (let i = 0; i < P; i++) grad[i] = grad[i] / totalW + (lam / totalW) * w[i];
    grad[P] /= totalW;
    // Adam
    const b1 = 0.9, b2 = 0.999; const c1 = 1 - Math.pow(b1, t), c2 = 1 - Math.pow(b2, t);
    for (let i = 0; i <= P; i++) {
      m[i] = b1 * m[i] + (1 - b1) * grad[i]; v[i] = b2 * v[i] + (1 - b2) * grad[i] * grad[i];
      const step = (lr * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + 1e-8);
      if (i < P) w[i] -= step; else g -= step;
    }
  }
  const beta = new Map<string, number>(); for (const [k, i] of index) beta.set(k, w[i]);
  return { beta, gamma: g, lambda: lam, trainMatches: rows.length, trainLogLoss: loss / totalW, iterations: iters, ...(weighted ? { weighted: true } : {}) };
}

export function btLogLoss(model: BradleyTerryModel, entries: readonly EvalDraftEntry[]): number {
  let s = 0; let k = 0;
  for (const e of entries) {
    let z = model.gamma;
    for (const [slots, sg] of [[e.blue, 1], [e.red, -1]] as const) for (const role of ROLES) { const slot = slots.find((x) => x.role === role); if (slot?.championId) z += sg * (model.beta.get(key(slot.championId, role)) ?? 0); }
    const p = Math.min(1 - 1e-9, Math.max(1e-9, sigmoid(z))); s += -((e.blueWon ? 1 : 0) * Math.log(p) + (e.blueWon ? 0 : 1) * Math.log(1 - p)); k++;
  }
  return k ? s / k : NaN;
}

/** Elige λ con un corte temporal DENTRO del entrenamiento (último 25 % de validación) y reentrena con todo el entrenamiento. */
export function trainBradleyTerrySelectLambda(entries: readonly EvalDraftEntry[], lambdas: readonly number[] = [5, 20, 80, 320], opts: Omit<BtOptions, 'lambda'> = {}): { model: BradleyTerryModel; table: { lambda: number; valLogLoss: number }[] } {
  const sorted = [...entries].sort((a, b) => a.timestampMs - b.timestampMs || a.id.localeCompare(b.id));
  const cut = Math.floor(sorted.length * 0.75); const inner = sorted.slice(0, cut), val = sorted.slice(cut);
  const innerOpts: Omit<BtOptions, 'lambda'> = opts.sampleWeights ? { ...opts, sampleWeights: undefined } : opts;
  const table = lambdas.map((lambda) => ({ lambda, valLogLoss: val.length ? btLogLoss(trainBradleyTerry(inner, { ...innerOpts, lambda }), val) : NaN }));
  const best = table.reduce((a, b) => (b.valLogLoss < a.valLogLoss ? b : a), table[0]);
  return { model: trainBradleyTerry(entries, { ...opts, lambda: best.lambda }), table };
}

/** Fuerza β del campeón en el rol (0 = neutral si no se vio en el entrenamiento). */
export const btStrength = (m: BradleyTerryModel, champ: string, role: string): number => m.beta.get(key(champ, role)) ?? 0;

/** P(gana azul) del modelo con el draft completo (null si falta algún pick). */
export function btBlueProb(m: BradleyTerryModel, e: EvalDraftEntry): number | null {
  let z = m.gamma;
  for (const [slots, sg] of [[e.blue, 1], [e.red, -1]] as const) for (const role of ROLES) { const slot = slots.find((x) => x.role === role); if (!slot?.championId) return null; z += sg * (m.beta.get(key(slot.championId, role)) ?? 0); }
  return sigmoid(z);
}
