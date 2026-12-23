import type { Role } from '../types';
import { ladderChampionEdge } from '../utils/ladderMeta';

/**
 * Modo de recomendación de picks del overlay.
 * - engine: orden del motor (comportamiento histórico, por defecto).
 * - hybrid: mezcla 75 % winrate de rol / 25 % motor de la posición del motor y de la posición por winrate de rol (ladder).
 * - winrate: solo winrate de rol (contraído) entre los candidatos viables.
 * Evidencia (docs/recommender_eval.md, n=800, split temporal): el motor solo no separa picks ganadores de perdedores;
 * el winrate de rol sí (Δpct +2,24 [+0,64, +3,84]); los híbridos sobre el pool completo con 50 % y 75 % de winrate: +1,57 [+0,08, +3,06] y +2,02 [+0,45, +3,59].
 */
export type RecommendMode = 'engine' | 'hybrid' | 'winrate';
export const RECOMMEND_MODES: readonly RecommendMode[] = ['engine', 'hybrid', 'winrate'];
/** Por defecto el híbrido: es la única opción con evidencia a favor (n=800, pool completo, 75 % winrate: Δpct +2,02 [+0,45, +3,59] vs motor +0,76 [−0,34, +1,85]). El motor puro sigue disponible en Ajustes. */
export const DEFAULT_RECOMMEND_MODE: RecommendMode = 'hybrid';

export function normalizeRecommendMode(v: unknown): RecommendMode {
  return v === 'engine' || v === 'hybrid' || v === 'winrate' ? v : DEFAULT_RECOMMEND_MODE;
}

/** Peso del winrate en la mezcla (0 = solo motor, 1 = solo winrate). */
export function modeAlpha(mode: RecommendMode): number {
  return mode === 'hybrid' ? 0.75 : mode === 'winrate' ? 1 : 0;
}

/** Con modos distintos de `engine` el motor debe puntuar todo el pool para que el winrate pueda reordenar sin perder candidatos. */
export function modeEngineOptions(mode: RecommendMode): { maxPickRecs: number; prescreenSize?: number } {
  return mode === 'engine' ? { maxPickRecs: 24 } : { maxPickRecs: 173, prescreenSize: 173 };
}

/**
 * Reordena por mezcla de posiciones (posición del motor vs posición por ventaja de winrate de rol).
 * Determinista: desempata por el orden original del motor. No agrega ni quita candidatos.
 * Campeones sin muestra suficiente (edge null) cuentan como ventaja 0: no suben ni bajan por azar.
 */
export function reorderByRoleWinrate<T extends { championId: string }>(
  recs: readonly T[],
  role: Role,
  alpha: number,
  edgeOf: (id: string, role: Role) => number | null = ladderChampionEdge,
): T[] {
  if (alpha <= 0 || recs.length < 2) return [...recs];
  const a = Math.min(1, alpha);
  // Sin muestra suficiente (edge null) cuenta como ventaja 0: ni sube ni baja por azar.
  const ranked = recs.map((r, i) => ({ i, e: edgeOf(r.championId, role) ?? 0 }))
    .sort((x, y) => (y.e !== x.e ? y.e - x.e : x.i - y.i));
  const posW = new Map<number, number>(ranked.map((x, k) => [x.i, k + 1]));
  return recs
    .map((r, i) => ({ r, i, score: a * (posW.get(i) as number) + (1 - a) * (i + 1) }))
    .sort((x, y) => (x.score !== y.score ? x.score - y.score : x.i - y.i))
    .map((x) => x.r);
}

/** Calcula el mapa de posición 1-based del motor antes de reordenar por winrate de rol. */
export function buildEngineRankMap<T extends { championId: string }>(recs: readonly T[]): Map<string, number> {
  const m = new Map<string, number>();
  for (let i = 0; i < recs.length; i++) {
    const id = recs[i].championId;
    if (!m.has(id)) m.set(id, i + 1);
  }
  return m;
}

export type ModePoolTier = 'engine' | 'full';
export const poolTierForMode = (mode: RecommendMode): ModePoolTier => (mode === 'engine' ? 'engine' : 'full');

export interface ModePickCacheEntry<T extends { championId: string }> {
  engineRecs: readonly T[];
  engineRanks: ReadonlyMap<string, number>;
  failed: boolean;
}

/**
 * Caché de un solo draft (por `draftKey`) separada por tier de pool (`engine` 24 vs `full` 173).
 * Garantiza:
 * - Cambiar entre `hybrid` y `winrate` reutiliza el pool completo ya puntuado (0 llamadas extra al motor).
 * - Volver a `engine` recupera exactamente el resultado de `engine` (0 llamadas extra dentro del mismo draft).
 * - El polling con el mismo `draftKey` nunca vuelve a ejecutar el motor.
 * - Al cambiar `draftKey`, la caché anterior se descarta por completo (nunca sirve datos viejos).
 */
export function createModePickCache<T extends { championId: string }>(
  compute: (draftKey: string, mode: RecommendMode) => { recs: readonly T[]; failed: boolean },
) {
  let cachedDraftKey: string | null = null;
  let byTier = new Map<ModePoolTier, ModePickCacheEntry<T>>();
  return {
    get(draftKey: string, mode: RecommendMode): ModePickCacheEntry<T> {
      if (draftKey !== cachedDraftKey) {
        cachedDraftKey = draftKey;
        byTier = new Map();
      }
      const tier = poolTierForMode(mode);
      const hit = byTier.get(tier);
      if (hit) return hit;
      const res = compute(draftKey, mode);
      const entry: ModePickCacheEntry<T> = {
        engineRecs: res.recs,
        engineRanks: buildEngineRankMap(res.recs),
        failed: res.failed,
      };
      if (!res.failed) byTier.set(tier, entry);
      return entry;
    },
    clear(): void {
      cachedDraftKey = null;
      byTier = new Map();
    },
  };
}

/** Diferencia de puestos respecto al orden del motor: positivo = subió por winrate, negativo = bajó frente al motor. */
export function engineRankDelta(displayRank: number, engineRank: number | undefined): number {
  if (typeof engineRank !== 'number' || !Number.isFinite(engineRank) || !Number.isFinite(displayRank)) return 0;
  return engineRank - displayRank;
}

