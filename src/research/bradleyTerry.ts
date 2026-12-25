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

export interface BradleyTerryModel { beta: Map<string, number>; gamma: number; lambda: number; trainMatches: number; trainLogLoss: number; iterations: number }
export interface BtOptions { lambda: number; iterations?: number; learningRate?: number }

interface Row { idx: number[]; sign: number[]; y: number }
function toRows(entries: readonly EvalDraftEntry[], index: Map<string, number>, grow: boolean): Row[] {
  const rows: Row[] = [];
  for (const e of entries) {
    const idx: number[] = []; const sign: number[] = [];
    for (const [slots, s] of [[e.blue, 1], [e.red, -1]] as const) for (const role of ROLES) {
      const slot = slots.find((x) => x.role === role); if (!slot?.championId) continue;
      const k = key(slot.championId, role); let i = index.get(k);
      if (i === undefined) { if (!grow) continue; i = index.size; index.set(k, i); }
      idx.push(i); sign.push(s);
    }
    rows.push({ idx, sign, y: e.blueWon ? 1 : 0 });
  }
  return rows;
}

export function trainBradleyTerry(entries: readonly EvalDraftEntry[], opts: BtOptions): BradleyTerryModel {
  const index = new Map<string, number>(); const rows = toRows(entries, index, true);
  const P = index.size; const w = new Float64Array(P); let g = 0;
  const iters = opts.iterations ?? 300; const lr = opts.learningRate ?? 0.05; const lam = opts.lambda; const n = Math.max(1, rows.length);
  const m = new Float64Array(P + 1), v = new Float64Array(P + 1); const grad = new Float64Array(P + 1);
  let loss = 0;
  for (let t = 1; t <= iters; t++) {
    grad.fill(0); loss = 0;
    for (const r of rows) {
      let z = g; for (let j = 0; j < r.idx.length; j++) z += r.sign[j] * w[r.idx[j]];
      const p = sigmoid(z); const d = p - r.y;
      loss += -(r.y * Math.log(Math.max(1e-12, p)) + (1 - r.y) * Math.log(Math.max(1e-12, 1 - p)));
      grad[P] += d; for (let j = 0; j < r.idx.length; j++) grad[r.idx[j]] += d * r.sign[j];
    }
    for (let i = 0; i < P; i++) grad[i] = grad[i] / n + (lam / n) * w[i];
    grad[P] /= n;
    // Adam
    const b1 = 0.9, b2 = 0.999; const c1 = 1 - Math.pow(b1, t), c2 = 1 - Math.pow(b2, t);
    for (let i = 0; i <= P; i++) {
      m[i] = b1 * m[i] + (1 - b1) * grad[i]; v[i] = b2 * v[i] + (1 - b2) * grad[i] * grad[i];
      const step = (lr * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + 1e-8);
      if (i < P) w[i] -= step; else g -= step;
    }
  }
  const beta = new Map<string, number>(); for (const [k, i] of index) beta.set(k, w[i]);
  return { beta, gamma: g, lambda: lam, trainMatches: rows.length, trainLogLoss: loss / n, iterations: iters };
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
  const table = lambdas.map((lambda) => ({ lambda, valLogLoss: val.length ? btLogLoss(trainBradleyTerry(inner, { ...opts, lambda }), val) : NaN }));
  const best = table.reduce((a, b) => (b.valLogLoss < a.valLogLoss ? b : a), table[0]);
  return { model: trainBradleyTerry(entries, { ...opts, lambda: best.lambda }), table };
}

/** Fuerza β del campeón en el rol (0 = neutral si no se vio en el entrenamiento). */
export const btStrength = (m: BradleyTerryModel, champ: string, role: string): number => m.beta.get(key(champ, role)) ?? 0;
