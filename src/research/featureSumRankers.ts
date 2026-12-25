/**
 * Rankers de PESOS UNITARIOS (sin ajustar nada): suman componentes ya contraídos del candidato con el draft visible.
 * Sirven para comparar, de forma limpia y sin sobreajuste, qué componentes aportan: rol, cruce directo de línea, cruce contra TODOS los
 * enemigos visibles (cualquier rol), sinergia con aliados y la suma «equipo vs equipo».
 * `mean`: sinergia y cruces promediados por cantidad de pares (peso total constante); `sum`: sumados (cada par aporta).
 */
import type { CandidateRanker } from './recommenderEval';
import { extractCandidateFeatures, DEFAULT_SHRINKAGE_CONFIG, type LogisticFeatureConfig, type LogisticStatsBundle, type ShrinkageConfig } from './logisticRecommender';
import type { Role } from '../types';

export interface FeatureSumSpec {
  role: boolean; lane: boolean; syn: boolean; cross: boolean;
  /** Suma por par en vez de promedio. */
  sum?: boolean;
  /** Sustituye el componente de rol (en unidades logit, ya centrado), p. ej. la fuerza Bradley–Terry. */
  roleOverride?: (champion: string, role: Role) => number;
}
const CFG: LogisticFeatureConfig = { roleWR: true, supportFeature: false, laneMatchup: true, allySynergy: true, crossEnemy: true, compFeatures: false, side: false, interactions: false };

export function makeFeatureSumRanker(stats: LogisticStatsBundle, spec: FeatureSumSpec, shrinkage: ShrinkageConfig = DEFAULT_SHRINKAGE_CONFIG): CandidateRanker {
  return ({ draft, role, side, availableCandidates }) => {
    const scored = availableCandidates.map((id) => {
      const { values, support } = extractCandidateFeatures(stats, CFG, shrinkage, draft, side, role, id);
      const [roleRes, laneRes, synRes, crossRes] = values;
      let s = 0;
      if (spec.role) s += spec.roleOverride ? spec.roleOverride(id, role) : roleRes;
      if (spec.lane) s += laneRes;
      if (spec.syn) s += spec.sum ? synRes * support.synergyPairs : synRes;
      if (spec.cross) s += spec.sum ? crossRes * support.crossPairs : crossRes;
      return { id, s };
    });
    return scored.sort((a, b) => b.s - a.s || a.id.localeCompare(b.id)).map((x) => x.id);
  };
}

/** Familia declarada ANTES de medir (sin ajuste de pesos). */
export const FEATURE_SUM_FAMILY: { name: string; spec: FeatureSumSpec }[] = [
  { name: 'fs: rol+cruce-todos-enemigos', spec: { role: true, lane: false, syn: false, cross: true } },
  { name: 'fs: rol+línea+cruce-todos', spec: { role: true, lane: true, syn: false, cross: true } },
  { name: 'fs: rol+sinergia+cruce-todos', spec: { role: true, lane: false, syn: true, cross: true } },
  { name: 'fs: equipo-vs-equipo (promedios)', spec: { role: true, lane: true, syn: true, cross: true } },
  { name: 'fs: equipo-vs-equipo (suma por par)', spec: { role: true, lane: true, syn: true, cross: true, sum: true } },
  { name: 'fs: solo enemigos (línea+cruce, sin rol)', spec: { role: false, lane: true, syn: false, cross: true } },
  { name: 'fs: solo aliados (sinergia, sin rol)', spec: { role: false, lane: false, syn: true, cross: false } },
];

/**
 * Conjunto por votación de rangos (Borda): suma de posiciones (menor = mejor) de varios rankers, con desempate por id.
 * Sin ajustar pesos: cada miembro vota igual (salvo `weights` declarados de antemano).
 */
export function makeBordaEnsemble(members: readonly CandidateRanker[], weights?: readonly number[]): CandidateRanker {
  return (input) => {
    const score = new Map<string, number>();
    members.forEach((m, i) => {
      const w = weights?.[i] ?? 1;
      m(input).forEach((id, pos) => score.set(id, (score.get(id) ?? 0) + w * pos));
    });
    return [...input.availableCandidates].sort((a, b) => (score.get(a) ?? 1e9) - (score.get(b) ?? 1e9) || a.localeCompare(b));
  };
}
