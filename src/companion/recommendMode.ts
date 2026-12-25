import type { Role } from '../types';
import { ladderChampionEdge, ladderChampionStats } from '../utils/ladderMeta';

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

/** Constantes base de `ladderChampionEdge` (src/utils/ladderMeta.ts). */
/**
 * Contracción extra del winrate de rol que usan los modos Híbrido y Winrate del overlay.
 * Medido en CI (corte temporal, 9.600 partidas, run 51346093819): hybrid75 + edgeShrink k=100 supera a hybrid75 sin contracción
 * por +0,27 pp [+0,18, +0,37] (comparación pareada). Efecto chico pero significativo y sin costo de latencia.
 */
export const DEFAULT_EDGE_SHRINK_K = 100;
export const LADDER_EDGE_BASE_K = 40;
export const LADDER_EDGE_MIN_GAMES = 30;

/**
 * Contracción Bayesiana adicional (OFF por defecto) derivada de `ladderChampionEdge` (K=40, minGames=30).
 * - `edgeShrinkK` ausente o `<= 0`: OFF → delega directo a `ladderChampionEdge` (salida bit-idéntica).
 * - `edgeShrinkK > 0`: usa `K_total = 40 + edgeShrinkK` hacia 0.5 y devuelve null si `games < 30`.
 */
export function ladderChampionEdgeWithShrink(
  id: string,
  role: Role,
  edgeShrinkK = 0,
  statsOf: (id: string, role: string) => { games: number; wins: number; winRate: number } | null = ladderChampionStats,
): number | null {
  if (!Number.isFinite(edgeShrinkK) || edgeShrinkK <= 0) return ladderChampionEdge(id, role);
  const s = statsOf(id, role);
  if (!s || s.games < LADDER_EDGE_MIN_GAMES) return null;
  const totalK = LADDER_EDGE_BASE_K + edgeShrinkK;
  return (s.wins + 0.5 * totalK) / (s.games + totalK) - 0.5;
}

/**
 * Reordena por mezcla de posiciones (posición del motor vs posición por ventaja de winrate de rol).
 * Determinista: desempata por el orden original del motor. No agrega ni quita candidatos.
 * Campeones sin muestra suficiente (edge null) cuentan como ventaja 0: no suben ni bajan por azar.
 * `edgeShrinkK` (OFF por defecto = 0) aplica contracción extra hacia 0.5 sin cambiar la salida cuando está apagado.
 */
export function reorderByRoleWinrate<T extends { championId: string }>(
  recs: readonly T[],
  role: Role,
  alpha: number,
  edgeOf: (id: string, role: Role) => number | null = ladderChampionEdge,
  edgeShrinkK = 0,
): T[] {
  if (alpha <= 0 || recs.length < 2) return [...recs];
  const a = Math.min(1, alpha);
  const resolveEdge =
    edgeOf === ladderChampionEdge && Number.isFinite(edgeShrinkK) && edgeShrinkK > 0
      ? (id: string, r: Role) => ladderChampionEdgeWithShrink(id, r, edgeShrinkK)
      : edgeOf;
  // Sin muestra suficiente (edge null) cuenta como ventaja 0: ni sube ni baja por azar.
  const ranked = recs.map((r, i) => ({ i, e: resolveEdge(r.championId, role) ?? 0 }))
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

export interface VisibleReasonInput {
  displayRank: number;
  rankDelta: number;
  showModeMeta: boolean;
  causalReasons?: ReadonlyArray<{ label: string; direction: 'POSITIVE' | 'NEGATIVE' }>;
  resolvedNeeds?: readonly string[];
  reasoning: string;
  ladder: { winRate: number; games: number } | null;
}

export interface VisibleReasonResult {
  kind: 'wr_boost' | 'wr_low_sample' | 'no_sample' | 'engine_down' | 'causal' | 'need' | 'fallback';
  text: string;
}

/**
 * Resuelve la primera línea visible de explicación en `RecList` sin cambiar el orden del modo.
 * En `hybrid` / `winrate`:
 *  (a) Si el desplazamiento por winrate es >= 3 puestos, la primera razón menciona el winrate de rol y `n` real.
 *  (b) En el puesto #1 nunca se muestra una penalización (`NEGATIVE`) sin contexto como primera razón.
 *  (c) Si la muestra es <30 partidas, la razón lo declara explícitamente.
 * En `engine` mantiene el comportamiento histórico intacto.
 */
export function resolveVisibleRecReason(
  input: VisibleReasonInput,
  t: (key: string, params?: Record<string, string | number>) => string,
): VisibleReasonResult {
  const { displayRank, rankDelta, showModeMeta, causalReasons, resolvedNeeds, reasoning, ladder } = input;
  const legacyLine = (): VisibleReasonResult => {
    if (causalReasons?.[0]) return { kind: 'causal', text: causalReasons[0].label };
    if (resolvedNeeds?.[0]) return { kind: 'need', text: `+ ${resolvedNeeds[0]}` };
    return { kind: 'fallback', text: reasoning };
  };
  if (!showModeMeta) return legacyLine();

  const isLowSample = !!ladder && ladder.games < LADDER_EDGE_MIN_GAMES;
  const wrStr = ladder ? (ladder.winRate * 100).toFixed(1) : '0.0';
  const wrText = (): VisibleReasonResult => {
    if (!ladder) return { kind: 'no_sample', text: t('ovl.mode.reason.noSample') };
    if (isLowSample) return { kind: 'wr_low_sample', text: t('ovl.mode.reason.wrLowSample', { wr: wrStr, n: ladder.games }) };
    return { kind: 'wr_boost', text: t('ovl.mode.reason.wrBoost', { wr: wrStr, n: ladder.games }) };
  };

  // (a) Desplazamiento grande por winrate (>= 3 puestos)
  if (rankDelta >= 3) return wrText();
  if (rankDelta <= -3 && ladder && !isLowSample) {
    return { kind: 'engine_down', text: t('ovl.mode.reason.engineDown', { wr: wrStr, n: ladder.games }) };
  }
  if (rankDelta <= -3 && isLowSample) return wrText();

  // (b) Nunca mostrar una penalización contradictoria como razón #1 del pick #1
  const firstCausal = causalReasons?.[0];
  if (displayRank === 1 && firstCausal?.direction === 'NEGATIVE') {
    const firstPositive = causalReasons?.find((cr) => cr.direction === 'POSITIVE');
    if (firstPositive) {
      return {
        kind: 'causal',
        text: isLowSample
          ? `${firstPositive.label} · ${t('ovl.mode.reason.lowSampleSuffix', { n: ladder!.games })}`
          : firstPositive.label,
      };
    }
    return wrText();
  }

  // (c) Si la muestra es <30 partidas, siempre hacerlo visible en la primera línea
  const base = legacyLine();
  if (isLowSample) {
    return {
      kind: base.kind === 'causal' ? 'causal' : 'wr_low_sample',
      text: base.text
        ? `${base.text} · ${t('ovl.mode.reason.lowSampleSuffix', { n: ladder!.games })}`
        : t('ovl.mode.reason.wrLowSample', { wr: wrStr, n: ladder!.games }),
    };
  }
  return base;
}

/** Evidencia continua opcional (en puntos de winrate centrados en 0, usando logit) para mezclar señales reales sin depender de rangos ordinales. */
export interface EvidenceScoreBreakdown {
  /** Ventaja de winrate de rol contraída (puntos WR, p. ej. +1.8). */
  rolePts: number;
  /** Ajuste por duelo directo de línea (puntos WR). */
  lanePts: number;
  /** Ajuste por sinergia aliada (puntos WR). */
  synergyPts: number;
  /** Ajuste por cruces contra enemigos de otros roles (puntos WR). */
  crossPts: number;
  /** Ventaja total combinada en espacio logit convertida a puntos WR equivalentes. */
  totalEvidencePts: number;
  /** Puntos de soporte del rol (juegos). */
  roleGames: number;
  /** Total de pares usados (línea + sinergia + cruces). */
  pairCount: number;
}

export interface EvidenceWeights {
  role: number;
  lane: number;
  synergy: number;
  cross: number;
  engine: number;
}

export const DEFAULT_EVIDENCE_WEIGHTS: EvidenceWeights = {
  role: 1.0,
  lane: 0.7,
  synergy: 0.45,
  cross: 0.35,
  engine: 0.25,
};

const safeLogit = (p: number): number => {
  const c = Math.min(0.995, Math.max(0.005, p));
  return Math.log(c / (1 - c));
};
const logitToWrPts = (z: number): number => (1 / (1 + Math.exp(-z)) - 0.5) * 100;

export interface EvidenceLookup {
  roleEdge: (id: string, role: Role) => { edge: number; games: number } | null;
  laneEdge?: (id: string, role: Role, enemyId: string, enemyRole: Role) => { edge: number; games: number } | null;
  synergyEdge?: (id: string, role: Role, allyId: string, allyRole: Role) => { edge: number; games: number } | null;
}

export function defaultEvidenceLookup(): EvidenceLookup {
  return {
    roleEdge(id, role) {
      const s = ladderChampionStats(id, role);
      if (!s || s.games < LADDER_EDGE_MIN_GAMES) return null;
      const totalK = LADDER_EDGE_BASE_K + DEFAULT_EDGE_SHRINK_K;
      const wr = (s.wins + 0.5 * totalK) / (s.games + totalK);
      return { edge: wr - 0.5, games: s.games };
    },
  };
}

/**
 * Calcula un puntaje continuo en espacio logit (centrado en 0) para un candidato dado el estado del draft.
 * No usa rangos ordinales: una diferencia de +4 pp pesa el doble que +2 pp.
 */
export function computeEvidenceScore(
  championId: string,
  role: Role,
  ctx: {
    allies?: ReadonlyArray<{ championId: string; role: Role }>;
    enemies?: ReadonlyArray<{ championId: string; role?: Role | null }>;
    engineZ?: number;
  },
  lookup: EvidenceLookup = defaultEvidenceLookup(),
  weights: Partial<EvidenceWeights> = {},
): EvidenceScoreBreakdown {
  const w = { ...DEFAULT_EVIDENCE_WEIGHTS, ...weights };
  const roleData = lookup.roleEdge(championId, role);
  const roleWr = roleData ? 0.5 + roleData.edge : 0.5;
  const roleLogit = roleData ? safeLogit(roleWr) : 0;

  let laneSum = 0;
  let laneCount = 0;
  let crossSum = 0;
  let crossCount = 0;
  if (lookup.laneEdge && ctx.enemies) {
    for (const e of ctx.enemies) {
      if (!e.championId) continue;
      if (e.role && e.role === role) {
        const l = lookup.laneEdge(championId, role, e.championId, e.role);
        if (l) {
          laneSum += safeLogit(0.5 + l.edge) - roleLogit;
          laneCount++;
        }
      } else {
        const c = lookup.laneEdge(championId, role, e.championId, e.role ?? role);
        if (c) {
          crossSum += safeLogit(0.5 + c.edge) - roleLogit;
          crossCount++;
        }
      }
    }
  }

  let synSum = 0;
  let synCount = 0;
  if (lookup.synergyEdge && ctx.allies) {
    for (const a of ctx.allies) {
      if (!a.championId || a.championId === championId || a.role === role) continue;
      const s = lookup.synergyEdge(championId, role, a.championId, a.role);
      if (s) {
        synSum += safeLogit(0.5 + s.edge) - roleLogit;
        synCount++;
      }
    }
  }

  const laneLogit = laneCount > 0 ? laneSum / laneCount : 0;
  const synLogit = synCount > 0 ? synSum / synCount : 0;
  const crossLogit = crossCount > 0 ? crossSum / crossCount : 0;
  const engLogit = Number.isFinite(ctx.engineZ) ? (ctx.engineZ as number) : 0;

  const totalLogit =
    w.role * roleLogit +
    w.lane * laneLogit +
    w.synergy * synLogit +
    w.cross * crossLogit +
    w.engine * engLogit;

  return {
    rolePts: Math.round(logitToWrPts(roleLogit) * 100) / 100,
    lanePts: Math.round(logitToWrPts(laneLogit) * 100) / 100,
    synergyPts: Math.round(logitToWrPts(synLogit) * 100) / 100,
    crossPts: Math.round(logitToWrPts(crossLogit) * 100) / 100,
    totalEvidencePts: Math.round(logitToWrPts(totalLogit) * 100) / 100,
    roleGames: roleData?.games ?? 0,
    pairCount: laneCount + synCount + crossCount,
  };
}

/**
 * Reordena candidatos por evidencia continua (espacio logit) en vez de rangos ordinales.
 * Normaliza opcionalmente `overallScore` del motor en z-score para evitar que la escala del motor domine.
 * Determinista: desempata por índice original.
 */
export function reorderByEvidence<T extends { championId: string; overallScore?: number }>(
  recs: readonly T[],
  role: Role,
  alpha: number,
  ctx: {
    allies?: ReadonlyArray<{ championId: string; role: Role }>;
    enemies?: ReadonlyArray<{ championId: string; role?: Role | null }>;
  } = {},
  lookup: EvidenceLookup = defaultEvidenceLookup(),
  weights: Partial<EvidenceWeights> = {},
): Array<T & { evidence?: EvidenceScoreBreakdown }> {
  if (alpha <= 0 || recs.length < 2) return recs.map((r) => ({ ...r }));
  const a = Math.min(1, alpha);
  const scores = recs.map((r) => (typeof r.overallScore === 'number' && Number.isFinite(r.overallScore) ? r.overallScore : 50));
  const mean = scores.reduce((s, x) => s + x, 0) / scores.length;
  const variance = scores.reduce((s, x) => s + (x - mean) * (x - mean), 0) / scores.length;
  const std = Math.sqrt(variance);
  // Escala conservadora: 1σ del motor equivale a ~0.04 logit (~1 pp WR) para no tapar la evidencia real.
  const engScale = (1 - a) * 0.04;
  const mergedWeights: Partial<EvidenceWeights> = {
    ...weights,
    role: (weights.role ?? DEFAULT_EVIDENCE_WEIGHTS.role) * a,
    lane: (weights.lane ?? DEFAULT_EVIDENCE_WEIGHTS.lane) * a,
    synergy: (weights.synergy ?? DEFAULT_EVIDENCE_WEIGHTS.synergy) * a,
    cross: (weights.cross ?? DEFAULT_EVIDENCE_WEIGHTS.cross) * a,
    engine: 1,
  };
  return recs
    .map((r, i) => {
      const engineZ = std > 1e-6 ? ((scores[i] - mean) / std) * engScale : 0;
      const evidence = computeEvidenceScore(r.championId, role, { ...ctx, engineZ }, lookup, mergedWeights);
      return { r: { ...r, evidence }, i, total: evidence.totalEvidencePts };
    })
    .sort((x, y) => (y.total !== x.total ? y.total - x.total : x.i - y.i))
    .map((x) => x.r);
}


