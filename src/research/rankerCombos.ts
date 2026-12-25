/** Utilidades para el espacio completo de combinaciones: memoización por observación y subconjuntos declarados. */
import { computeRankAndPercentile, type CandidateRanker, type NamedRanker } from './recommenderEval';

export type RankerInput = Parameters<CandidateRanker>[0];
export interface RankResult {
  rank: number;
  percentile: number;
  inRanked: boolean;
}
export type FastRankCandidateRanker = CandidateRanker & {
  rankActual?: (input: RankerInput, actualChampionId: string) => RankResult;
};

/** Memoiza un ranker por (objeto `draft`, lado, rol): en la cohorte común cada observación comparte el mismo `draft` entre sistemas. */
export function memoizeRanker(r: CandidateRanker): CandidateRanker {
  const cache = new WeakMap<object, Map<string, string[]>>();
  return (input) => {
    const d = input.draft as unknown as object; let m = cache.get(d);
    if (!m) { m = new Map(); cache.set(d, m); }
    const k = `${input.side}|${input.role}|${input.availableCandidates.length}`;
    const hit = m.get(k); if (hit) return hit;
    const out = r(input); m.set(k, out); return out;
  };
}

/** Todos los subconjuntos de tamaño ≥ minSize (orden determinista por máscara). */
export function allSubsets<T>(items: readonly T[], minSize = 2): T[][] {
  const out: T[][] = [];
  for (let mask = 1; mask < 1 << items.length; mask++) {
    const sub = items.filter((_, i) => (mask >> i) & 1);
    if (sub.length >= minSize) out.push(sub);
  }
  return out;
}

interface BordaObsContext {
  cands: readonly string[];
  C: number;
  tieRank: Int32Array;
  posMats: Int32Array[];
  hasMats: Uint8Array[];
  allComplete: boolean;
  normIdx: Map<string, number>;
  hasNormDup: boolean;
  hasCandDup: boolean;
  dupIdxMap: Int32Array | null;
  sums: Int32Array;
  hasAny: Uint8Array;
  order: Int32Array;
}

const MAX_NORM_CACHE = 4096;
const _normCache = new Map<string, string>();
function norm(s: string): string {
  const hit = _normCache.get(s);
  if (hit !== undefined) return hit;
  const v = s.trim().toLowerCase();
  if (_normCache.size < MAX_NORM_CACHE) _normCache.set(s, v);
  return v;
}

export function allBordaCombos(pool: readonly NamedRanker[], minSize = 2): NamedRanker[] {
  const M = pool.length;
  const memo = pool.map((p) => ({ name: p.name, ranker: memoizeRanker(p.ranker) }));
  const indexSubsets = allSubsets(Array.from({ length: M }, (_, i) => i), minSize);
  const ctxCache = new WeakMap<object, Map<string, BordaObsContext>>();

  const getContext = (input: RankerInput): BordaObsContext => {
    const d = input.draft as unknown as object;
    let byKey = ctxCache.get(d);
    if (!byKey) {
      byKey = new Map();
      ctxCache.set(d, byKey);
    }
    const key = `${input.side}|${input.role}|${input.availableCandidates.length}`;
    const hit = byKey.get(key);
    if (hit) return hit;

    const cands = input.availableCandidates.slice();
    const C = cands.length;
    const candIdx = new Map<string, number>();
    const normIdx = new Map<string, number>();
    let hasCandDup = false;
    let hasNormDup = false;
    for (let i = 0; i < C; i++) {
      const id = cands[i];
      if (candIdx.has(id)) hasCandDup = true;
      else candIdx.set(id, i);
      const nk = norm(id);
      if (normIdx.has(nk)) hasNormDup = true;
      else normIdx.set(nk, i);
    }
    let dupIdxMap: Int32Array | null = null;
    if (hasCandDup) {
      dupIdxMap = new Int32Array(C);
      for (let i = 0; i < C; i++) dupIdxMap[i] = candIdx.get(cands[i])!;
    }

    // Precompute localeCompare tie-break order once per observation instead of once per combo.
    const tieOrder = new Int32Array(C);
    for (let i = 0; i < C; i++) tieOrder[i] = i;
    tieOrder.sort((a, b) => cands[a].localeCompare(cands[b]));
    const tieRank = new Int32Array(C);
    for (let r = 0; r < C; r++) tieRank[tieOrder[r]] = r;

    const posMats: Int32Array[] = new Array(M);
    const hasMats: Uint8Array[] = new Array(M);
    let allComplete = true;
    for (let m = 0; m < M; m++) {
      const pm = new Int32Array(C);
      const hm = new Uint8Array(C);
      const ranked = memo[m].ranker(input);
      let seenUnique = 0;
      for (let pos = 0; pos < ranked.length; pos++) {
        const ci = candIdx.get(ranked[pos]);
        if (ci !== undefined) {
          if (hm[ci] === 0) seenUnique++;
          hm[ci] = 1;
          pm[ci] += pos;
        }
      }
      if (seenUnique < C) allComplete = false;
      posMats[m] = pm;
      hasMats[m] = hm;
    }

    const ctx: BordaObsContext = {
      cands,
      C,
      tieRank,
      posMats,
      hasMats,
      allComplete,
      normIdx,
      hasNormDup,
      hasCandDup,
      dupIdxMap,
      sums: new Int32Array(C),
      hasAny: new Uint8Array(C),
      order: new Int32Array(C),
    };
    byKey.set(key, ctx);
    return ctx;
  };

  return indexSubsets.map((sub) => {
    const subLen = sub.length;
    const ranker: FastRankCandidateRanker = (input) => {
      const ctx = getContext(input);
      const { cands, C, tieRank, posMats, hasMats, allComplete, sums, hasAny, order, dupIdxMap } = ctx;
      sums.fill(0);
      if (allComplete) {
        for (let k = 0; k < subLen; k++) {
          const pm = posMats[sub[k]];
          for (let i = 0; i < C; i++) sums[i] += pm[i];
        }
      } else {
        hasAny.fill(0);
        for (let k = 0; k < subLen; k++) {
          const m = sub[k];
          const pm = posMats[m];
          const hm = hasMats[m];
          for (let i = 0; i < C; i++) {
            sums[i] += pm[i];
            hasAny[i] |= hm[i];
          }
        }
      }
      for (let i = 0; i < C; i++) order[i] = i;
      if (allComplete && !dupIdxMap) {
        order.sort((a, b) => sums[a] - sums[b] || tieRank[a] - tieRank[b]);
      } else if (!dupIdxMap) {
        order.sort((a, b) => (hasAny[a] ? sums[a] : 1e9) - (hasAny[b] ? sums[b] : 1e9) || tieRank[a] - tieRank[b]);
      } else {
        order.sort((a, b) => {
          const ia = dupIdxMap[a];
          const ib = dupIdxMap[b];
          const sa = hasAny[ia] || allComplete ? sums[ia] : 1e9;
          const sb = hasAny[ib] || allComplete ? sums[ib] : 1e9;
          return sa - sb || tieRank[a] - tieRank[b];
        });
      }
      const out = new Array<string>(C);
      for (let i = 0; i < C; i++) out[i] = cands[order[i]];
      return out;
    };

    ranker.rankActual = (input, actualChampionId) => {
      const ctx = getContext(input);
      const { C, tieRank, posMats, hasMats, allComplete, normIdx, hasNormDup, hasCandDup, sums, hasAny } = ctx;
      if (hasNormDup || hasCandDup || C === 0) {
        return computeRankAndPercentile(actualChampionId, ranker(input), C);
      }
      const actualIdx = normIdx.get(norm(actualChampionId));
      if (actualIdx === undefined) {
        return computeRankAndPercentile(actualChampionId, ranker(input), C);
      }
      sums.fill(0);
      let better = 0;
      const myTie = tieRank[actualIdx];
      if (allComplete) {
        for (let k = 0; k < subLen; k++) {
          const pm = posMats[sub[k]];
          for (let i = 0; i < C; i++) sums[i] += pm[i];
        }
        const myS = sums[actualIdx];
        for (let i = 0; i < C; i++) {
          const si = sums[i];
          if (si < myS || (si === myS && tieRank[i] < myTie)) better++;
        }
      } else {
        hasAny.fill(0);
        for (let k = 0; k < subLen; k++) {
          const m = sub[k];
          const pm = posMats[m];
          const hm = hasMats[m];
          for (let i = 0; i < C; i++) {
            sums[i] += pm[i];
            hasAny[i] |= hm[i];
          }
        }
        const myS = hasAny[actualIdx] ? sums[actualIdx] : 1e9;
        for (let i = 0; i < C; i++) {
          const si = hasAny[i] ? sums[i] : 1e9;
          if (si < myS || (si === myS && tieRank[i] < myTie)) better++;
        }
      }
      const rank = better + 1;
      const percentile = C === 1 ? 1 : (C - rank) / (C - 1);
      return { rank, percentile, inRanked: true };
    };

    return {
      name: `Σ{${sub.map((i) => memo[i].name).join('+')}}`,
      ranker,
    };
  });
}
