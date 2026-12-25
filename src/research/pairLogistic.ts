/**
 * Regresión logística ridge de EQUIPOS con efectos de campeón + sinergia de pares aliados + cruces aliado↔enemigo (todos contra todos).
 *   P(gana azul) = σ(γ + Σ_azul β[c|rol] − Σ_rojo β[c|rol] + Σ_pares-aliados(azul) s − Σ_pares-aliados(rojo) s + Σ_cruces x(azul vs rojo))
 * Es la extensión natural de Bradley–Terry: cada par se estima DESCONTANDO la fuerza individual de sus miembros (no es un winrate crudo de par).
 * λ de campeones y λ de pares (más fuerte) se eligen por validación temporal DENTRO del entrenamiento. Determinista.
 */
import type { CandidateRanker, EvalDraftEntry } from './recommenderEval';
import { computeRecencyWeights } from './bradleyTerry';

const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
const ck = (champ: string, role: string) => `${champ.toLowerCase()}|${role}`;
const allyKey = (a: string, b: string) => (a < b ? `a:${a}~${b}` : `a:${b}~${a}`);
/** Cruce con signo: contribución al logit AZUL de (azul=ka, rojo=kb). */
const crossKey = (ka: string, kb: string): { key: string; sign: number } => (ka < kb ? { key: `x:${ka}>${kb}`, sign: 1 } : { key: `x:${kb}>${ka}`, sign: -1 });

export interface PairLogisticModel { w: Map<string, number>; gamma: number; lamChamp: number; lamPair: number; trainMatches: number }
export interface PairLogisticOptions { lamChamp: number; lamPair: number; iterations?: number; learningRate?: number; /** Opcional: pesa más las partidas recientes (vida media en días; media de pesos = 1). Sin esto, pesos uniformes (resultado idéntico al anterior). */ recencyHalfLifeDays?: number }

interface Row { idx: number[]; sign: number[]; y: number }

function rowsOf(entries: readonly EvalDraftEntry[], index: Map<string, number>, grow: boolean): Row[] {
  const rows: Row[] = [];
  const id = (k: string): number => { let i = index.get(k); if (i === undefined) { if (!grow) return -1; i = index.size; index.set(k, i); } return i; };
  for (const e of entries) {
    const idx: number[] = []; const sign: number[] = [];
    const push = (k: string, s: number) => { const i = id(k); if (i >= 0) { idx.push(i); sign.push(s); } };
    const bl: string[] = [], rd: string[] = [];
    for (const role of ROLES) {
      const b = e.blue.find((x) => x.role === role); const r = e.red.find((x) => x.role === role);
      if (b?.championId) bl.push(ck(b.championId, role)); if (r?.championId) rd.push(ck(r.championId, role));
    }
    for (const k of bl) push(k, 1); for (const k of rd) push(k, -1);
    for (let i = 0; i < bl.length; i++) for (let j = i + 1; j < bl.length; j++) push(allyKey(bl[i], bl[j]), 1);
    for (let i = 0; i < rd.length; i++) for (let j = i + 1; j < rd.length; j++) push(allyKey(rd[i], rd[j]), -1);
    for (const a of bl) for (const b of rd) { if (a === b) continue; /* espejo (mismo campeón y rol en ambos equipos): simétrico, aporta 0 */ const c = crossKey(a, b); push(c.key, c.sign); }
    rows.push({ idx, sign, y: e.blueWon ? 1 : 0 });
  }
  return rows;
}

export function trainPairLogistic(entries: readonly EvalDraftEntry[], opts: PairLogisticOptions): PairLogisticModel {
  const index = new Map<string, number>(); const rows = rowsOf(entries, index, true);
  const P = index.size; const w = new Float64Array(P); let g = 0;
  const lamVec = new Float64Array(P); for (const [k, i] of index) lamVec[i] = k.startsWith('a:') || k.startsWith('x:') ? opts.lamPair : opts.lamChamp;
  const iters = opts.iterations ?? 200, lr = opts.learningRate ?? 0.05; const N = Math.max(1, rows.length);
  const wt = opts.recencyHalfLifeDays && opts.recencyHalfLifeDays > 0 ? computeRecencyWeights(entries, opts.recencyHalfLifeDays) : null;
  const m = new Float64Array(P + 1), v = new Float64Array(P + 1), grad = new Float64Array(P + 1);
  for (let t = 1; t <= iters; t++) {
    grad.fill(0);
    for (let ri = 0; ri < rows.length; ri++) {
      const r = rows[ri];
      let z = g; for (let j = 0; j < r.idx.length; j++) z += r.sign[j] * w[r.idx[j]];
      const d = (sigmoid(z) - r.y) * (wt ? wt[ri] : 1); grad[P] += d; for (let j = 0; j < r.idx.length; j++) grad[r.idx[j]] += d * r.sign[j];
    }
    for (let i = 0; i < P; i++) grad[i] = grad[i] / N + (lamVec[i] / N) * w[i];
    grad[P] /= N;
    const b1 = 0.9, b2 = 0.999, c1 = 1 - Math.pow(b1, t), c2 = 1 - Math.pow(b2, t);
    for (let i = 0; i <= P; i++) {
      m[i] = b1 * m[i] + (1 - b1) * grad[i]; v[i] = b2 * v[i] + (1 - b2) * grad[i] * grad[i];
      const step = (lr * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + 1e-8);
      if (i < P) w[i] -= step; else g -= step;
    }
  }
  const out = new Map<string, number>(); for (const [k, i] of index) out.set(k, w[i]);
  return { w: out, gamma: g, lamChamp: opts.lamChamp, lamPair: opts.lamPair, trainMatches: rows.length };
}

export function pairLogLoss(model: PairLogisticModel, entries: readonly EvalDraftEntry[]): number {
  const idx = new Map<string, number>(); const arr: number[] = [];
  for (const [k, v] of model.w) { idx.set(k, arr.length); arr.push(v); }
  const rows = rowsOf(entries, idx, false); let s = 0;
  rows.forEach((r) => {
    let z = model.gamma; for (let j = 0; j < r.idx.length; j++) z += r.sign[j] * arr[r.idx[j]];
    const p = Math.min(1 - 1e-9, Math.max(1e-9, sigmoid(z))); s += -(r.y * Math.log(p) + (1 - r.y) * Math.log(1 - p));
  });
  return rows.length ? s / rows.length : NaN;
}

export function trainPairLogisticSelect(entries: readonly EvalDraftEntry[], lamChamp: number, lamPairs: readonly number[] = [100, 400, 1600], iterations = 200, recencyHalfLifeDays?: number): { model: PairLogisticModel; table: { lamPair: number; valLogLoss: number }[] } {
  const sorted = [...entries].sort((a, b) => a.timestampMs - b.timestampMs || a.id.localeCompare(b.id));
  const cut = Math.floor(sorted.length * 0.75); const inner = sorted.slice(0, cut), val = sorted.slice(cut);
  const table = lamPairs.map((lamPair) => ({ lamPair, valLogLoss: val.length ? pairLogLoss(trainPairLogistic(inner, { lamChamp, lamPair, iterations, recencyHalfLifeDays }), val) : NaN }));
  const best = table.reduce((a, b) => (b.valLogLoss < a.valLogLoss ? b : a), table[0]);
  return { model: trainPairLogistic(entries, { lamChamp, lamPair: best.lamPair, iterations, recencyHalfLifeDays }), table };
}

export interface PairRankerParts { champ: boolean; ally: boolean; cross: boolean }

const ROLE_TO_IDX: Record<string, number> = { TOP: 0, JUNGLE: 1, MID: 2, ADC: 3, SUPPORT: 4 };
const MAX_LOWER_CACHE = 4096;
const _lowerCache = new Map<string, string>();
function lowerCached(s: string): string {
  const hit = _lowerCache.get(s);
  if (hit !== undefined) return hit;
  const v = s.toLowerCase();
  if (_lowerCache.size < MAX_LOWER_CACHE) _lowerCache.set(s, v);
  return v;
}

/** Ranker: contribución del candidato al logit de SU equipo = β + sinergias con aliados visibles + cruces con enemigos visibles (según `parts`). */
export function makePairLogisticRanker(model: PairLogisticModel, parts: PairRankerParts = { champ: true, ally: true, cross: true }): CandidateRanker {
  const champIdx = new Map<string, number>();
  const getIdx = (cLower: string): number => {
    let i = champIdx.get(cLower);
    if (i === undefined) {
      i = champIdx.size;
      champIdx.set(cLower, i);
    }
    return i;
  };

  // Pass 1: discover all champions referenced in model.w
  for (const k of model.w.keys()) {
    if (k.startsWith('a:')) {
      if (!parts.ally) continue;
      const rest = k.slice(2);
      const sep = rest.indexOf('~');
      if (sep < 0) continue;
      const p1 = rest.slice(0, sep), p2 = rest.slice(sep + 1);
      const b1 = p1.lastIndexOf('|'), b2 = p2.lastIndexOf('|');
      if (b1 >= 0) getIdx(p1.slice(0, b1));
      if (b2 >= 0) getIdx(p2.slice(0, b2));
    } else if (k.startsWith('x:')) {
      if (!parts.cross) continue;
      const rest = k.slice(2);
      const sep = rest.indexOf('>');
      if (sep < 0) continue;
      const p1 = rest.slice(0, sep), p2 = rest.slice(sep + 1);
      const b1 = p1.lastIndexOf('|'), b2 = p2.lastIndexOf('|');
      if (b1 >= 0) getIdx(p1.slice(0, b1));
      if (b2 >= 0) getIdx(p2.slice(0, b2));
    } else if (parts.champ) {
      const b = k.lastIndexOf('|');
      if (b >= 0) getIdx(k.slice(0, b));
    }
  }

  const C = champIdx.size;
  const baseByRole = Array.from({ length: 5 }, () => new Float64Array(C));
  const allyAdj = new Map<string, Float64Array>();
  const crossAdj = new Map<string, Float64Array>();

  const addVec = (map: Map<string, Float64Array>, key: string, targetIdx: number, delta: number) => {
    let arr = map.get(key);
    if (!arr) {
      arr = new Float64Array(C);
      map.set(key, arr);
    }
    arr[targetIdx] += delta;
  };

  // Pass 2: populate typed adjacency vectors.
  // For x:${p1}>${p2} (by construction p1 < p2):
  //   - candidate me = p1 facing enemy e = p2 contributes +w on BOTH blue and red sides
  //   - candidate me = p2 facing enemy e = p1 contributes -w on BOTH blue and red sides
  for (const [k, v] of model.w) {
    if (v === 0) continue;
    if (k.startsWith('a:')) {
      if (!parts.ally) continue;
      const rest = k.slice(2);
      const sep = rest.indexOf('~');
      if (sep < 0) continue;
      const p1 = rest.slice(0, sep), p2 = rest.slice(sep + 1);
      const b1 = p1.lastIndexOf('|'), b2 = p2.lastIndexOf('|');
      if (b1 < 0 || b2 < 0) continue;
      const c1 = p1.slice(0, b1), r1 = p1.slice(b1 + 1);
      const c2 = p2.slice(0, b2), r2 = p2.slice(b2 + 1);
      const i1 = champIdx.get(c1), i2 = champIdx.get(c2);
      if (i1 !== undefined) addVec(allyAdj, `${p2}|${r1}`, i1, v);
      if (i2 !== undefined) addVec(allyAdj, `${p1}|${r2}`, i2, v);
    } else if (k.startsWith('x:')) {
      if (!parts.cross) continue;
      const rest = k.slice(2);
      const sep = rest.indexOf('>');
      if (sep < 0) continue;
      const p1 = rest.slice(0, sep), p2 = rest.slice(sep + 1);
      const b1 = p1.lastIndexOf('|'), b2 = p2.lastIndexOf('|');
      if (b1 < 0 || b2 < 0) continue;
      const c1 = p1.slice(0, b1), r1 = p1.slice(b1 + 1);
      const c2 = p2.slice(0, b2), r2 = p2.slice(b2 + 1);
      const i1 = champIdx.get(c1), i2 = champIdx.get(c2);
      if (i1 !== undefined) addVec(crossAdj, `${p2}|${r1}`, i1, v);
      if (i2 !== undefined) addVec(crossAdj, `${p1}|${r2}`, i2, -v);
    } else if (parts.champ) {
      const b = k.lastIndexOf('|');
      if (b < 0) continue;
      const ri = ROLE_TO_IDX[k.slice(b + 1)];
      const ci = champIdx.get(k.slice(0, b));
      if (ri !== undefined && ci !== undefined) baseByRole[ri][ci] = v;
    }
  }

  const scores = new Float64Array(C);

  return ({ draft, role, side, availableCandidates }) => {
    const ri = ROLE_TO_IDX[role];
    if (parts.champ && ri !== undefined) {
      scores.set(baseByRole[ri]);
    } else {
      scores.fill(0);
    }

    if (parts.ally) {
      const mine = side === 'BLUE' ? draft.bluePicks : draft.redPicks;
      for (let i = 0; i < mine.length; i++) {
        const s = mine[i];
        if (!s.championId || s.role === role) continue;
        const vec = allyAdj.get(`${lowerCached(s.championId)}|${s.role}|${role}`);
        if (vec) {
          for (let j = 0; j < C; j++) scores[j] += vec[j];
        }
      }
    }

    if (parts.cross) {
      const theirs = side === 'BLUE' ? draft.redPicks : draft.bluePicks;
      for (let i = 0; i < theirs.length; i++) {
        const s = theirs[i];
        if (!s.championId) continue;
        const vec = crossAdj.get(`${lowerCached(s.championId)}|${s.role}|${role}`);
        if (vec) {
          for (let j = 0; j < C; j++) scores[j] += vec[j];
        }
      }
    }

    const scored = new Array<{ id: string; s: number }>(availableCandidates.length);
    for (let i = 0; i < availableCandidates.length; i++) {
      const id = availableCandidates[i];
      const ci = champIdx.get(lowerCached(id));
      scored[i] = { id, s: ci !== undefined ? scores[ci] : 0 };
    }
    scored.sort((a, b) => b.s - a.s || a.id.localeCompare(b.id));
    const out = new Array<string>(scored.length);
    for (let i = 0; i < scored.length; i++) out[i] = scored[i].id;
    return out;
  };
}

/** P(gana azul) del modelo de pares con el draft completo (null si falta algún pick). */
export function pairBlueProb(model: PairLogisticModel, e: EvalDraftEntry): number | null {
  const bl: string[] = [], rd: string[] = [];
  for (const role of ROLES) {
    const b = e.blue.find((x) => x.role === role); const r = e.red.find((x) => x.role === role);
    if (!b?.championId || !r?.championId) return null;
    bl.push(ck(b.championId, role)); rd.push(ck(r.championId, role));
  }
  let z = model.gamma; const w = (k: string) => model.w.get(k) ?? 0;
  for (const k of bl) z += w(k); for (const k of rd) z -= w(k);
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) { z += w(allyKey(bl[i], bl[j])); z -= w(allyKey(rd[i], rd[j])); }
  for (const a of bl) for (const b of rd) { if (a === b) continue; const c = crossKey(a, b); z += c.sign * w(c.key); }
  return sigmoid(z);
}
