/** Utilidades para el espacio completo de combinaciones: memoización por observación y subconjuntos declarados. */
import type { CandidateRanker, NamedRanker } from './recommenderEval';
import { makeBordaEnsemble } from './featureSumRankers';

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

export function allBordaCombos(pool: readonly NamedRanker[], minSize = 2): NamedRanker[] {
  const memo = pool.map((p) => ({ name: p.name, ranker: memoizeRanker(p.ranker) }));
  return allSubsets(memo, minSize).map((sub) => ({ name: `Σ{${sub.map((s) => s.name).join("+")}}`, ranker: makeBordaEnsemble(sub.map((s) => s.ranker)) }));
}
