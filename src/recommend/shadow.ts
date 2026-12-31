/**
 * Modo sombra: compara el ranking visible heredado con el ranking v2 SIN alterar lo que se muestra.
 * El informe es determinista (sin marcas de tiempo) y solo contiene ids de campeón, posiciones y conteos: nada personal ni PUUID.
 */
import type { RankedItem } from './types';

export interface ShadowInputs {
  topK?: number;
  /** Orden heredado con perfil (lo que hoy ve el usuario cuando el heredado es el visible). */
  legacyVisible: readonly string[];
  /** Orden heredado sin perfil (sin maestría). */
  legacyNoProfile: readonly string[];
  /** Ranking v2 calculado con perfil y sin perfil (deben ser idénticos en orden). */
  v2: readonly RankedItem[];
  v2NoProfile: readonly RankedItem[];
  /** Bono de maestría que el heredado aplicó a cada campeón (puntos). */
  legacyMasteryBonus?: ReadonlyMap<string, number>;
}

export interface ShadowMove { id: string; legacyPos: number | null; v2Pos: number | null; delta: number | null }
export interface ShadowReport {
  schema: 1;
  topK: number;
  legacyTop: string[];
  v2Top: string[];
  appeared: string[];
  disappeared: string[];
  moves: ShadowMove[];
  inversions: { comparedChampions: number; discordantPairs: number; totalPairs: number };
  profileDependence: { legacyChangedTopK: number; legacyIdenticalTopK: boolean; v2Identical: boolean };
  masteryImpact: Array<{ id: string; bonus: number | null; posWithProfile: number | null; posWithoutProfile: number | null }>;
  evidence: { states: Record<string, number>; bands: Record<string, number>; lowOrNoEvidenceInV2Top: string[]; legacyTopWithoutEstimate: string[] };
}

const posMap = (ids: readonly string[]) => { const m = new Map<string, number>(); ids.forEach((id, i) => { if (!m.has(id)) m.set(id, i + 1); }); return m; };
const bump = (o: Record<string, number>, k: string) => { o[k] = (o[k] ?? 0) + 1; };

export function buildShadowReport(inp: ShadowInputs): ShadowReport {
  const topK = Math.max(1, Math.floor(inp.topK ?? 10));
  const lp = posMap(inp.legacyVisible), np = posMap(inp.legacyNoProfile);
  const v2Ids = inp.v2.map((i) => i.championId), v2np = inp.v2NoProfile.map((i) => i.championId);
  const vp = posMap(v2Ids);
  const legacyTop = inp.legacyVisible.slice(0, topK), v2Top = v2Ids.slice(0, topK);
  const inV2 = new Set(v2Top), inLegacy = new Set(legacyTop);
  const appeared = v2Top.filter((id) => !inLegacy.has(id)), disappeared = legacyTop.filter((id) => !inV2.has(id));
  const union = [...new Set([...legacyTop, ...v2Top])];
  const moves: ShadowMove[] = union.map((id) => {
    const l = lp.get(id) ?? null, v = vp.get(id) ?? null;
    return { id, legacyPos: l, v2Pos: v, delta: l !== null && v !== null ? l - v : null };
  });
  const common = [...lp.keys()].filter((id) => vp.has(id)).slice(0, 25);
  let discordant = 0, total = 0;
  for (let i = 0; i < common.length; i++) for (let j = i + 1; j < common.length; j++) {
    total++;
    if ((lp.get(common[i])! - lp.get(common[j])!) * (vp.get(common[i])! - vp.get(common[j])!) < 0) discordant++;
  }
  const legacyNp = inp.legacyNoProfile.slice(0, topK);
  let changed = 0; legacyTop.forEach((id, i) => { if (legacyNp[i] !== id) changed++; });
  const states: Record<string, number> = {}, bands: Record<string, number> = {};
  const lowOrNo: string[] = [];
  for (const it of inp.v2.slice(0, topK)) {
    bump(states, it.estimate.state);
    if (it.estimate.band) bump(bands, it.estimate.band);
    if (it.estimate.state !== 'ESTIMATED' || it.estimate.band === 'LOW') lowOrNo.push(it.championId);
  }
  const estById = new Map(inp.v2.map((i) => [i.championId, i.estimate] as const));
  const legacyTopWithoutEstimate = legacyTop.filter((id) => (estById.get(id)?.state ?? 'NO_DATA') !== 'ESTIMATED');
  return {
    schema: 1, topK, legacyTop, v2Top, appeared, disappeared, moves,
    inversions: { comparedChampions: common.length, discordantPairs: discordant, totalPairs: total },
    profileDependence: {
      legacyChangedTopK: changed,
      legacyIdenticalTopK: changed === 0,
      v2Identical: v2Ids.length === v2np.length && v2Ids.every((id, i) => id === v2np[i]),
    },
    masteryImpact: legacyTop.map((id) => ({ id, bonus: inp.legacyMasteryBonus?.get(id) ?? null, posWithProfile: lp.get(id) ?? null, posWithoutProfile: np.get(id) ?? null })),
    evidence: { states, bands, lowOrNoEvidenceInV2Top: lowOrNo, legacyTopWithoutEstimate },
  };
}

/** Bitácora en memoria (últimos 50 informes). No persiste ni envía nada. */
const LOG_CAPACITY = 50;
const log: ShadowReport[] = [];
export function recordShadowReport(r: ShadowReport): void {
  const last = log[log.length - 1];
  if (last && JSON.stringify(last) === JSON.stringify(r)) return; // no repite informes idénticos consecutivos
  log.push(r);
  if (log.length > LOG_CAPACITY) log.shift();
}
export function getShadowLog(): readonly ShadowReport[] { return log; }
export function clearShadowLog(): void { log.length = 0; }
export function shadowLogAsJson(): string { return JSON.stringify({ schema: 1, reports: log }, null, 2); }
