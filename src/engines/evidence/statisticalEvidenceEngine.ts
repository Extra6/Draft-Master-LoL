/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Statistical Evidence Engine — Inteligencia estadística rigurosa para Draftmaster.
 *
 * Principios:
 *  1. Aislamiento estricto de parche: objetivo 26.23 (o alias Match-V5 16.23).
 *     Rechaza explícitamente parches anteriores (26.22 / 16.22 / 25.x) o conjuntos mezclados
 *     cuando no hay partición por parche; si faltan metadatos de parche en el JSON local,
 *     degrada de forma transparente y conservadora (UNVERIFIED_PATCH_FALLBACK).
 *  2. Contracción Bayesiana Empírica + Intervalo de Confianza de Wilson (95%) +
 *     atenuación por baja tasa de juego (<1% share) y tamaño mínimo de muestra.
 *  3. Sinergias residuales reales por canal separado (ADC+SUPPORT, JUNGLE+MID, TOP+JUNGLE,
 *     JUNGLE+SUPPORT) restando la expectativa aditiva marginal de ambos campeones en su rol,
 *     y diferenciando correlación estadística pura de sinergia mecánica/causal verificada.
 *  4. Matchups específicos por rol ajustados por baseline del campeón en ese rol y
 *     compatibles con rivales flexibles sin rol confirmado.
 *  5. Cero datos inventados: si falta evidencia o se rechaza el parche, devuelve señal neutra (0).
 */

import rawLadder from '../../data/ladderMeta.json';
import type { DraftState, Role, Side } from '../../types';
import { getChampionCapabilities } from '../../utils/championCapabilities';
import { getChampionLaneProfile } from '../../utils/championLaneProfiles';
import { getChampionRoleProfile } from '../../utils/championRoles';
import { getAbilityEffectProfile } from '../../utils/abilityEffectProfiles';
import type { LaneRating } from '../../utils/championLaneProfiles';
import type { TeamCompositionParticipant } from '../../utils/compositionValueEngine';
import { isPeelerChampion } from '../../utils/relationshipEngine';
import { scanBoardInteractions } from '../interactions';

function ratingToLevel(rating?: LaneRating): number {
  switch (rating) {
    case 'VERY_HIGH': return 4;
    case 'HIGH': return 3;
    case 'MEDIUM': return 2;
    case 'LOW': return 1;
    case 'NONE':
    default: return 0;
  }
}
import {
  proBotDuo,
  proChampion,
  proJungleMid,
  proJungleSupport,
  proLaneMatchup,
  proPriority,
  proTopJungle,
} from '../../utils/proMeta';

export const TARGET_PATCH = '26.23';

export type PatchIsolationStatus =
  | 'STRICT_PATCH_26_23'
  | 'PARTITIONED_PATCH_26_23'
  | 'UNVERIFIED_PATCH_FALLBACK'
  | 'STALE_PATCH_REJECTED'
  | 'MIXED_PATCH_REJECTED'
  | 'DISABLED'
  | 'EMPTY';

export type SampleReliabilityTier =
  | 'INSUFFICIENT_SAMPLE'
  | 'LOW_SAMPLE_PENALIZED'
  | 'STATISTICALLY_RELIABLE';

export type SynergyChannel =
  | 'ADC+SUPPORT'
  | 'JUNGLE+MID'
  | 'TOP+JUNGLE'
  | 'JUNGLE+SUPPORT';

export type SynergyEvidenceKind =
  | 'CAUSAL_AND_STATISTICAL'
  | 'STATISTICAL_CORRELATION_ONLY'
  | 'STRUCTURAL_ONLY'
  | 'INSUFFICIENT_DATA';

export interface LadderChampionRecord {
  n: number;
  w: number;
  roles: Record<string, number>;
  roleWins: Record<string, number>;
  edge10?: Record<string, number>;
}

export interface LadderEvidenceSlice {
  meta?: {
    games?: number;
    weightedGames?: number;
    refDate?: string;
    halfLifeDays?: number;
    dateRange?: (string | null)[];
    patches?: Record<string, number>;
  };
  champions?: Record<string, LadderChampionRecord>;
  lane?: Record<string, [number, number]>;
  pairs?: Record<string, [number, number]>;
  presence?: Record<string, [number, number]>;
}

export interface EvidenceSnapshot {
  targetPatch?: string;
  /** Si es true, cualquier dataset sin meta.patches verificable para el parche objetivo se rechaza. */
  strictPatchOnly?: boolean;
  /** Particiones explícitas por parche (ej. { '26.23': slice2623, '26.22': slice2622 }). */
  byPatch?: Record<string, LadderEvidenceSlice>;
  /** Slice plano opcional (si no usa byPatch). */
  ladder?: LadderEvidenceSlice;
  /** Desactiva evidencia pro si se quiere aislar solo SoloQ en pruebas. */
  disableProPrior?: boolean;
}

export interface WilsonInterval {
  lower: number;
  upper: number;
  center: number;
  halfWidth: number;
  width: number;
}

export interface PairSynergyEvaluation {
  channel: SynergyChannel;
  champA: string;
  champB: string;
  roleA: Role;
  roleB: Role;
  n: number;
  rawWinRate: number | null;
  shrunkWinRate: number | null;
  expectedBaselineWinRate: number;
  residualLift: number;
  ci95: WilsonInterval | null;
  reliabilityTier: SampleReliabilityTier;
  statisticallySignificant: boolean;
  corroboratedByKit: boolean;
  corroborationReasons: string[];
  evidenceKind: SynergyEvidenceKind;
  /** Shift acotado sugerido para composición (0 si muestra insuficiente o correlación sin sustento fuerte). */
  compositionShift: number;
  source: 'SOLOQ_26_23' | 'PRO_PRIOR' | 'HYBRID' | 'NONE';
  patchStatus: PatchIsolationStatus;
  explanation: string;
}

export interface TeamEmpiricalSynergySummary {
  pairs: PairSynergyEvaluation[];
  confirmedSynergies: PairSynergyEvaluation[];
  correlationWarnings: PairSynergyEvaluation[];
  allyRawShift: number;
  enemyRawShift: number;
  /** Diferencia simétrica acotada [-2.0, +2.0] para ajustar composición sin anular estructura. */
  netShift: number;
  patchStatus: PatchIsolationStatus;
}

export interface MatchupEvidenceEvaluation {
  role: Role;
  champA: string;
  champB: string;
  n: number;
  rawWinRate: number | null;
  shrunkWinRate: number | null;
  expectedBaselineWinRate: number;
  residualEdge: number;
  ci95: WilsonInterval | null;
  reliabilityTier: SampleReliabilityTier;
  statisticallySignificant: boolean;
  /** Delta acotado en escala laneValue ([-3.5, +3.5]), antisimétrico. */
  laneShift: number;
  source: 'SOLOQ_26_23' | 'PRO_PRIOR' | 'HYBRID' | 'NONE';
  patchStatus: PatchIsolationStatus;
  explanation: string;
}

export interface ChampionDraftPriority {
  championId: string;
  role?: Role;
  games: number;
  totalGames: number;
  playRate: number;
  banRate: number;
  presence: number;
  rawWinRate: number | null;
  shrunkWinRate: number | null;
  winRateCI: WilsonInterval | null;
  playRateDampFactor: number;
  reliabilityTier: SampleReliabilityTier;
  /** Prioridad competitiva profesional (0-100 o null). */
  competitivePriority: number | null;
  /** Prioridad en SoloQ del parche actual (0-100 o null). */
  soloqPriority: number | null;
  /** Score compuesto 0-100 para ordenamiento contextual (conservador ante muestras bajas). */
  tierScore: number | null;
  patchStatus: PatchIsolationStatus;
  patchVerified: boolean;
}

export interface PickBanUrgencyAssessment {
  championId: string;
  role?: Role;
  stealRiskScore: number; // 0..1
  urgencyBonus: number;   // -0.4 .. +1.8
  priority: ChampionDraftPriority;
  reasons: string[];
}

export interface ActiveEvidenceContextInfo {
  targetPatch: string;
  patchStatus: PatchIsolationStatus;
  patchVerified: boolean;
  usable: boolean;
  activePatches: Record<string, number>;
  games: number;
  weightedGames: number;
  hasPairs: boolean;
  hasPresence: boolean;
  hasLane: boolean;
  message: string;
}

/* ───────────────────── Primitivas estadísticas ───────────────────── */

const normKey = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function clampProb(p: number): number {
  return Math.max(0.01, Math.min(0.99, p));
}

export function logit(p: number): number {
  const c = clampProb(p);
  return Math.log(c / (1 - c));
}

export function sigmoid(x: number): number {
  if (x > 20) return 0.999999;
  if (x < -20) return 0.000001;
  return 1 / (1 + Math.exp(-x));
}

/**
 * Intervalo de confianza de Wilson exacto para proporciones binomiales (por defecto 95%, z=1.96).
 */
export function wilsonConfidenceInterval(wins: number, n: number, z = 1.96): WilsonInterval {
  if (!Number.isFinite(n) || n <= 0) {
    return { lower: 0, upper: 1, center: 0.5, halfWidth: 0.5, width: 1 };
  }
  const p = Math.max(0, Math.min(1, wins / n));
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return {
    lower: Math.max(0, center - margin),
    upper: Math.min(1, center + margin),
    center,
    halfWidth: margin,
    width: margin * 2,
  };
}

/**
 * Contracción Bayesiana Empírica (prior Beta centrado en `priorMean` con fuerza `k` pseudo-partidas).
 */
export function empiricalBayesShrinkage(
  wins: number,
  n: number,
  priorMean = 0.5,
  k = 40
): number {
  if (!Number.isFinite(n) || n <= 0) return clampProb(priorMean);
  const w = Math.max(0, Math.min(n, wins));
  const mu = clampProb(priorMean);
  return clampProb((w + mu * k) / (n + k));
}

export function isStatisticallySignificant(
  wins: number,
  n: number,
  baseline = 0.5,
  minSample = 20,
  z = 1.96
): boolean {
  if (n < minSample) return false;
  const ci = wilsonConfidenceInterval(wins, n, z);
  return ci.lower > baseline || ci.upper < baseline;
}

/**
 * Atenuación para outliers de muy baja tasa de juego (< minShare, típicamente 1%).
 * Evita que un campeón OTP con 0.2% de pickrate y 72% WR domine la evaluación.
 */
export function playRateDamping(n: number, totalGames: number, minShare = 0.01): number {
  if (n <= 0 || totalGames <= 0) return 0;
  // Cada partida tiene 10 campeones (o 2 por rol), usamos `totalGames` como denominador de partidas globales.
  const share = n / Math.max(1, totalGames);
  if (share >= minShare) return 1;
  return Math.max(0.08, Math.min(1, Math.pow(share / minShare, 0.75)));
}

/* ───────────────────── Aislamiento de parche 26.23 ───────────────────── */

/**
 * Normaliza un tag de parche (`26.23.1`, `16.23.100.1`, `26.22`, `16.22`).
 * Nota: en Match-V5 / DDragon las temporadas 16 y 26 comparten el número de parche menor `.23`.
 */
export function normalizePatchTag(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const m = /(\d+)\.(\d+)/.exec(raw.trim());
  if (!m) return null;
  return `${Number(m[1])}.${Number(m[2])}`;
}

export function isPatchMatchingTarget(patchTag: string | null | undefined, target = TARGET_PATCH): boolean {
  const np = normalizePatchTag(patchTag);
  const nt = normalizePatchTag(target);
  if (!np || !nt) return false;
  if (np === nt) return true;
  // Alias oficial Riot temporada 2026: externo 26.XX == Match-V5/DDragon 16.XX
  const [nMaj, nMin] = np.split('.').map(Number);
  const [tMaj, tMin] = nt.split('.').map(Number);
  if (nMin === tMin && ((tMaj === 26 && nMaj === 16) || (tMaj === 16 && nMaj === 26))) {
    return true;
  }
  return false;
}

interface ResolvedSlice {
  slice: LadderEvidenceSlice;
  patchStatus: PatchIsolationStatus;
  patchVerified: boolean;
  usable: boolean;
  activePatches: Record<string, number>;
  targetPatch: string;
  strictPatchOnly: boolean;
  disableProPrior: boolean;
  champIndex: Map<string, string>;
  laneIndex: Map<string, [number, number]>;
  pairIndex: Map<string, [number, number]>;
  maxPresence: number;
  message: string;
}

const EMPTY_SLICE: LadderEvidenceSlice = {
  meta: { games: 0, weightedGames: 0 },
  champions: {},
  lane: {},
  pairs: {},
  presence: {},
};

let activeSnapshotOverride: EvidenceSnapshot | null = null;
let snapshotVersion = 0;
const cacheResetCallbacks = new Set<() => void>();

// Cachés locales indexadas por versión del snapshot para invalidación instantánea O(1)
let cachedSnapshotVersion = -1;
let cachedEnvFlag: string | undefined;
let cachedResolved: ResolvedSlice | null = null;
let cachedContextInfo: ActiveEvidenceContextInfo | null = null;
const pairEvalCache = new Map<string, PairSynergyEvaluation>();
const teamSynergyCache = new Map<string, TeamEmpiricalSynergySummary>();
const matchupEvalCache = new Map<string, MatchupEvidenceEvaluation>();
const priorityEvalCache = new Map<string, ChampionDraftPriority>();
const corroborationCache = new Map<string, { corroborated: boolean; reasons: string[] }>();

export function registerEvidenceCacheReset(cb: () => void): void {
  cacheResetCallbacks.add(cb);
}

function clearEngineCaches(): void {
  cachedResolved = null;
  cachedContextInfo = null;
  pairEvalCache.clear();
  teamSynergyCache.clear();
  matchupEvalCache.clear();
  priorityEvalCache.clear();
  for (const cb of cacheResetCallbacks) {
    try {
      cb();
    } catch {
      /* noop */
    }
  }
}

export function setActiveEvidenceSnapshot(snapshot: EvidenceSnapshot | null): void {
  activeSnapshotOverride = snapshot;
  snapshotVersion++;
  clearEngineCaches();
}

export function resetActiveEvidenceSnapshot(): void {
  activeSnapshotOverride = null;
  snapshotVersion++;
  clearEngineCaches();
}

export function withEvidenceSnapshot<T>(snapshot: EvidenceSnapshot | null, fn: () => T): T {
  const prev = activeSnapshotOverride;
  activeSnapshotOverride = snapshot;
  snapshotVersion++;
  clearEngineCaches();
  try {
    return fn();
  } finally {
    activeSnapshotOverride = prev;
    snapshotVersion++;
    clearEngineCaches();
  }
}

function buildChampIndex(slice: LadderEvidenceSlice): Map<string, string> {
  const map = new Map<string, string>();
  if (slice.champions) {
    for (const id of Object.keys(slice.champions)) {
      map.set(normKey(id), id);
    }
  }
  if (slice.presence) {
    for (const id of Object.keys(slice.presence)) {
      const k = normKey(id);
      if (!map.has(k)) map.set(k, id);
    }
  }
  return map;
}

function buildTupleIndex(record?: Record<string, [number, number]>): Map<string, [number, number]> {
  const map = new Map<string, [number, number]>();
  if (!record) return map;
  for (const [k, v] of Object.entries(record)) {
    const parts = k.split('|');
    if (parts.length === 3) {
      map.set(`${parts[0]}|${normKey(parts[1])}|${normKey(parts[2])}`, v);
    }
  }
  return map;
}

function computeMaxPresence(slice: LadderEvidenceSlice): number {
  let m = 0;
  if (!slice.presence) return 0;
  for (const [pk, bn] of Object.values(slice.presence)) {
    const tot = (pk || 0) + (bn || 0);
    if (tot > m) m = tot;
  }
  return m;
}

function resolveSlice(): ResolvedSlice {
  const envDisabled = typeof process !== 'undefined' ? process.env?.DM_DISABLE_LADDER : undefined;
  if (cachedResolved && cachedSnapshotVersion === snapshotVersion && cachedEnvFlag === envDisabled) {
    return cachedResolved;
  }
  cachedSnapshotVersion = snapshotVersion;
  cachedEnvFlag = envDisabled;

  const snap = activeSnapshotOverride;
  const targetPatch = snap?.targetPatch || TARGET_PATCH;
  const strictPatchOnly = Boolean(snap?.strictPatchOnly);
  const disableProPrior = Boolean(snap?.disableProPrior);

  if (!snap && envDisabled === '1') {
    cachedResolved = {
      slice: EMPTY_SLICE,
      patchStatus: 'DISABLED',
      patchVerified: false,
      usable: false,
      activePatches: {},
      targetPatch,
      strictPatchOnly,
      disableProPrior,
      champIndex: new Map(),
      laneIndex: new Map(),
      pairIndex: new Map(),
      maxPresence: 0,
      message: 'Evidencia de ladder desactivada por DM_DISABLE_LADDER=1.',
    };
    return cachedResolved;
  }

  let selectedSlice: LadderEvidenceSlice | undefined;
  let partitioned = false;

  if (snap?.byPatch && Object.keys(snap.byPatch).length > 0) {
    // Buscar partición exacta del parche objetivo (sin leer jamás parches anteriores)
    const exactEntry = Object.entries(snap.byPatch).find(([tag]) => isPatchMatchingTarget(tag, targetPatch));
    if (exactEntry) {
      selectedSlice = exactEntry[1];
      partitioned = true;
    } else {
      cachedResolved = {
        slice: EMPTY_SLICE,
        patchStatus: 'STALE_PATCH_REJECTED',
        patchVerified: false,
        usable: false,
        activePatches: Object.fromEntries(
          Object.entries(snap.byPatch).map(([k, v]) => [k, v.meta?.games ?? 0])
        ),
        targetPatch,
        strictPatchOnly,
        disableProPrior,
        champIndex: new Map(),
        laneIndex: new Map(),
        pairIndex: new Map(),
        maxPresence: 0,
        message: `Partición de parche ${targetPatch} ausente en byPatch (solo parches anteriores): rechazada para evitar contaminación.`,
      };
      return cachedResolved;
    }
  } else {
    selectedSlice = snap?.ladder ?? (typeof process !== 'undefined' && process.env?.DM_DISABLE_LADDER === '1' ? EMPTY_SLICE : (rawLadder as unknown as LadderEvidenceSlice)); // DM_DISABLE_LADDER=1: medición sin evidencia de ladder (backtests)
  }

  const games = selectedSlice?.meta?.games ?? 0;
  if (!selectedSlice || games <= 0) {
    cachedResolved = {
      slice: EMPTY_SLICE,
      patchStatus: 'EMPTY',
      patchVerified: false,
      usable: false,
      activePatches: {},
      targetPatch,
      strictPatchOnly,
      disableProPrior,
      champIndex: new Map(),
      laneIndex: new Map(),
      pairIndex: new Map(),
      maxPresence: 0,
      message: 'Sin partidas estadísticas en el dataset activo.',
    };
    return cachedResolved;
  }

  const patches = selectedSlice.meta?.patches ?? {};
  const patchEntries = Object.entries(patches).filter(([, count]) => typeof count === 'number' && count > 0);

  if (partitioned) {
    cachedResolved = {
      slice: selectedSlice,
      patchStatus: 'PARTITIONED_PATCH_26_23',
      patchVerified: true,
      usable: true,
      activePatches: Object.keys(patches).length ? patches : { [targetPatch]: games },
      targetPatch,
      strictPatchOnly,
      disableProPrior,
      champIndex: buildChampIndex(selectedSlice),
      laneIndex: buildTupleIndex(selectedSlice.lane),
      pairIndex: buildTupleIndex(selectedSlice.pairs),
      maxPresence: computeMaxPresence(selectedSlice),
      message: `Partición aislada estrictamente en parche ${targetPatch} (${games} partidas).`,
    };
    return cachedResolved;
  }

  if (patchEntries.length > 0) {
    const totalPatchGames = patchEntries.reduce((s, [, n]) => s + n, 0) || games;
    const targetGames = patchEntries
      .filter(([tag]) => isPatchMatchingTarget(tag, targetPatch))
      .reduce((s, [, n]) => s + n, 0);
    const foreignGames = totalPatchGames - targetGames;
    const foreignShare = foreignGames / totalPatchGames;

    if (targetGames <= 0) {
      cachedResolved = {
        slice: EMPTY_SLICE,
        patchStatus: 'STALE_PATCH_REJECTED',
        patchVerified: false,
        usable: false,
        activePatches: patches,
        targetPatch,
        strictPatchOnly,
        disableProPrior,
        champIndex: new Map(),
        laneIndex: new Map(),
        pairIndex: new Map(),
        maxPresence: 0,
        message: `Datos rechazados: corresponden a parche(s) [${patchEntries.map(([t]) => t).join(', ')}] y no contienen partidas de ${targetPatch}.`,
      };
      return cachedResolved;
    }

    // Si hay >=10% de partidas de parches anteriores mezcladas sin partición, rechazar por contaminación
    if (foreignShare >= 0.10) {
      cachedResolved = {
        slice: EMPTY_SLICE,
        patchStatus: 'MIXED_PATCH_REJECTED',
        patchVerified: false,
        usable: false,
        activePatches: patches,
        targetPatch,
        strictPatchOnly,
        disableProPrior,
        champIndex: new Map(),
        laneIndex: new Map(),
        pairIndex: new Map(),
        maxPresence: 0,
        message: `Datos rechazados por mezcla de parches (${Math.round(foreignShare * 100)}% fuera de ${targetPatch}): se requiere partición limpia.`,
      };
      return cachedResolved;
    }

    cachedResolved = {
      slice: selectedSlice,
      patchStatus: 'STRICT_PATCH_26_23',
      patchVerified: true,
      usable: true,
      activePatches: patches,
      targetPatch,
      strictPatchOnly,
      disableProPrior,
      champIndex: buildChampIndex(selectedSlice),
      laneIndex: buildTupleIndex(selectedSlice.lane),
      pairIndex: buildTupleIndex(selectedSlice.pairs),
      maxPresence: computeMaxPresence(selectedSlice),
      message: `Evidencia verificada exclusivamente para parche ${targetPatch} (${targetGames}/${totalPatchGames} partidas).`,
    };
    return cachedResolved;
  }

  // Sin `meta.patches` (como el bundled ladderMeta.json actual): nunca fingir verificación 26.23.
  if (strictPatchOnly) {
    cachedResolved = {
      slice: EMPTY_SLICE,
      patchStatus: 'UNVERIFIED_PATCH_FALLBACK',
      patchVerified: false,
      usable: false,
      activePatches: {},
      targetPatch,
      strictPatchOnly,
      disableProPrior,
      champIndex: new Map(),
      laneIndex: new Map(),
      pairIndex: new Map(),
      maxPresence: 0,
      message: `Modo estricto de parche ${targetPatch}: el dataset carece de meta.patches verificable y queda bloqueado.`,
    };
    return cachedResolved;
  }

  cachedResolved = {
    slice: selectedSlice,
    patchStatus: 'UNVERIFIED_PATCH_FALLBACK',
    patchVerified: false,
    usable: true,
    activePatches: {},
    targetPatch,
    strictPatchOnly,
    disableProPrior,
    champIndex: buildChampIndex(selectedSlice),
    laneIndex: buildTupleIndex(selectedSlice.lane),
    pairIndex: buildTupleIndex(selectedSlice.pairs),
    maxPresence: computeMaxPresence(selectedSlice),
    message: `Advertencia: dataset sin etiqueta meta.patches verificada para ${targetPatch}; se aplica atenuación conservadora de confianza.`,
  };
  return cachedResolved;
}

export function getActiveEvidenceContextInfo(): ActiveEvidenceContextInfo {
  const r = resolveSlice();
  if (cachedContextInfo && cachedSnapshotVersion === snapshotVersion) {
    return cachedContextInfo;
  }
  const s = r.slice;
  cachedContextInfo = {
    targetPatch: r.targetPatch,
    patchStatus: r.patchStatus,
    patchVerified: r.patchVerified,
    usable: r.usable,
    activePatches: { ...r.activePatches },
    games: s.meta?.games ?? 0,
    weightedGames: s.meta?.weightedGames ?? (s.meta?.games ?? 0),
    hasPairs: r.pairIndex.size > 0,
    hasPresence: Boolean(s.presence && Object.keys(s.presence).length > 0),
    hasLane: r.laneIndex.size > 0,
    message: r.message,
  };
  return cachedContextInfo;
}

function resolveChampId(r: ResolvedSlice, id: string): string {
  return r.champIndex.get(normKey(id)) || id;
}

function lookupRoleBaselineWinRate(r: ResolvedSlice, champId: string, role: Role): { wr: number; n: number } {
  if (!r.usable || !r.slice.champions) return { wr: 0.5, n: 0 };
  const rid = resolveChampId(r, champId);
  const c = r.slice.champions[rid];
  const n = c?.roles?.[role] ?? 0;
  if (!c || n <= 0) return { wr: 0.5, n: 0 };
  const w = c.roleWins?.[role] ?? 0;
  return { wr: empiricalBayesShrinkage(w, n, 0.5, 45), n };
}

function lookupPairTuple(
  r: ResolvedSlice,
  channel: SynergyChannel,
  champA: string,
  champB: string
): [number, number] | null {
  if (!r.usable || r.pairIndex.size === 0) return null;
  const direct = r.slice.pairs?.[`${channel}|${resolveChampId(r, champA)}|${resolveChampId(r, champB)}`];
  if (direct) return direct;
  return r.pairIndex.get(`${channel}|${normKey(champA)}|${normKey(champB)}`) ?? null;
}

function lookupLaneTuple(
  r: ResolvedSlice,
  role: Role,
  champA: string,
  champB: string
): [number, number] | null {
  if (!r.usable || r.laneIndex.size === 0) return null;
  const direct = r.slice.lane?.[`${role}|${resolveChampId(r, champA)}|${resolveChampId(r, champB)}`];
  if (direct) return direct;
  return r.laneIndex.get(`${role}|${normKey(champA)}|${normKey(champB)}`) ?? null;
}

/* ───────────────────── Corroboración causal vs correlación ───────────────────── */

const CHANNEL_ROLES: Record<SynergyChannel, [Role, Role]> = {
  'ADC+SUPPORT': ['ADC', 'SUPPORT'],
  'JUNGLE+MID': ['JUNGLE', 'MID'],
  'TOP+JUNGLE': ['TOP', 'JUNGLE'],
  'JUNGLE+SUPPORT': ['JUNGLE', 'SUPPORT'],
};

function corroboratePairMechanism(
  channel: SynergyChannel,
  champA: string,
  champB: string
): { corroborated: boolean; reasons: string[] } {
  const cKey = `${channel}|${normKey(champA)}|${normKey(champB)}`;
  const cHit = corroborationCache.get(cKey);
  if (cHit) return cHit;
  const reasons: string[] = [];
  const capA = getChampionCapabilities(champA);
  const capB = getChampionCapabilities(champB);
  const profA = getChampionLaneProfile(champA);
  const profB = getChampionLaneProfile(champB);
  const effA = getAbilityEffectProfile(champA);
  const effB = getAbilityEffectProfile(champB);

  // 1. Interacciones causales de habilidades verificadas (niveles 1-3)
  try {
    const scan = scanBoardInteractions([champA, champB], [], { max: 40 });
    for (const inter of scan.relevant) {
      if (inter.relation === 'ALLY' && inter.tier <= 3) {
        reasons.push(`Interacción mecánica confirmada: ${inter.headline}`);
        break;
      }
    }
  } catch {
    /* noop */
  }

  const hasHardCC = (c: typeof capA) =>
    Boolean(
      c.crowdControl.hasPointAndClickCC ||
        c.crowdControl.hasKnockup ||
        c.crowdControl.hasHook ||
        c.crowdControl.hasSuppression ||
        c.crowdControl.hasPerimeterStun ||
        c.crowdControl.hasWallStun ||
        c.offensive.hasAOEInitiation
    );

  if (channel === 'ADC+SUPPORT') {
    const adcIsHyperAA = Boolean(
      capA.offensive.isOnHitHypercarry ||
        (!capA.isMelee && capA.offensive.isAutoAttackReliant && !capA.mobility.hasBlinks)
    );
    const supIsEnchanterBuff = Boolean(
      capB.utility.hasEnchanterSteroid &&
        (effB?.onHitBuffProvider || effB?.grantsAttackSpeed || isPeelerChampion(champB) || capB.defensive.hasAllyRescue)
    );
    if (adcIsHyperAA && supIsEnchanterBuff) {
      reasons.push(`Esteroide/peel de ${champB} habilita DPS sostenido de ${champA}`);
    }
    const adcAllIn = ratingToLevel(profA?.allIn) >= 3 || ratingToLevel(profA?.earlyPower) >= 3;
    const supEngage = Boolean(capB.isMelee && hasHardCC(capB));
    if (adcAllIn && supEngage) {
      reasons.push(`Cadena de all-in 2v2 entre iniciación de ${champB} y seguimiento temprano de ${champA}`);
    }
    const adcPoke = !capA.isMelee && ratingToLevel(profA?.poke) >= 3;
    const supPoke = !capB.isMelee && ratingToLevel(profB?.poke) >= 3;
    if (adcPoke && supPoke) {
      reasons.push(`Doble hostigamiento y presión de línea de largo alcance`);
    }
    if (capB.defensive.hasAllyRescue && (adcIsHyperAA || capA.offensive.hasAOEInitiation)) {
      reasons.push(`Rescate aliado de ${champB} habilita agresividad de ${champA}`);
    }
  } else if (channel === 'JUNGLE+MID' || channel === 'TOP+JUNGLE') {
    const [jgCap, laneCap, jgProf, laneProf, jgName, laneName] =
      channel === 'JUNGLE+MID'
        ? [capA, capB, profA, profB, champA, champB]
        : [capB, capA, profB, profA, champB, champA];

    const jgIsNoCCCarry = !hasHardCC(jgCap) && (ratingToLevel(jgProf?.earlyPower) >= 2 || ratingToLevel(jgProf?.scaling) >= 3);
    const laneSetsUp = hasHardCC(laneCap);
    if (jgIsNoCCCarry && laneSetsUp) {
      reasons.push(`Setup de CC de ${laneName} habilita el daño sin CC propio de ${jgName}`);
    } else if (hasHardCC(jgCap) && hasHardCC(laneCap)) {
      reasons.push(`Encadenamiento fiable de control de masas 2v2 entre ${champA} y ${champB}`);
    }

    const laneHasPrio = ratingToLevel(laneProf?.lanePriority) >= 3 || ratingToLevel(laneProf?.waveclear) >= 3;
    const jgAggressive = ratingToLevel(jgProf?.earlyPower) >= 3 || ratingToLevel(jgProf?.roamPressure) >= 3;
    if (jgAggressive && laneHasPrio) {
      reasons.push(`Prioridad de empuje de ${laneName} escolta invasiones y peleas de río de ${jgName}`);
    }

    const mixedDmg =
      (capA.damageProfile.primaryStyle === 'PHYSICAL' && (capB.damageProfile.primaryStyle === 'MAGIC' || capB.damageProfile.primaryStyle === 'MIXED')) ||
      ((capA.damageProfile.primaryStyle === 'MAGIC' || capA.damageProfile.primaryStyle === 'MIXED') && capB.damageProfile.primaryStyle === 'PHYSICAL');
    if (mixedDmg && (hasHardCC(capA) || hasHardCC(capB))) {
      reasons.push(`Daño mixto físico/mágico difícil de itemizar en escaramuzas 2v2`);
    }
  } else if (channel === 'JUNGLE+SUPPORT') {
    if (hasHardCC(capA) && hasHardCC(capB)) {
      reasons.push(`Control de visión y doble iniciación de mapa entre jungla y soporte`);
    }
    if (
      (ratingToLevel(profA?.earlyPower) >= 3 || ratingToLevel(profA?.roamPressure) >= 3) &&
      (ratingToLevel(profB?.roamPressure) >= 3 || capB.crowdControl.hasHook || capB.defensive.hasAllyRescue)
    ) {
      reasons.push(`Rotación conjunta de roaming y captura de objetivos neutros`);
    }
  }

  // Wombo AoE shared or explicit knockup/displacement reaction
  const reactsToKnockup = (eff?: ReturnType<typeof getAbilityEffectProfile>) =>
    Boolean(eff?.reactsToStates?.some(sr => sr.requiredState === 'KNOCKUP' || sr.conditionType === 'ALLY_PROVIDES_DISPLACEMENT'));
  if (
    (capA.offensive.hasAOEInitiation || capA.crowdControl.hasKnockup) &&
    (capB.offensive.hasAOEInitiation || capB.crowdControl.hasKnockup || reactsToKnockup(effB) || reactsToKnockup(effA))
  ) {
    reasons.push(`Sinergia directa de iniciación en área / knockup`);
  }

  const res = { corroborated: reasons.length > 0, reasons: [...new Set(reasons)].slice(0, 3) };
  corroborationCache.set(`${channel}|${normKey(champA)}|${normKey(champB)}`, res);
  return res;
}

/* ───────────────────── A. Sinergias reales entre campeones ───────────────────── */

const MIN_SOLOQ_PAIR_GAMES = 20;
const RELIABLE_SOLOQ_PAIR_GAMES = 60;
const K_PAIR_RESIDUAL = 45;

export function evaluatePairSynergy(
  channel: SynergyChannel,
  champA: string,
  champB: string
): PairSynergyEvaluation {
  const r = resolveSlice();
  const key = `${channel}|${normKey(champA)}|${normKey(champB)}`;
  const hit = pairEvalCache.get(key);
  if (hit) return hit;

  const [roleA, roleB] = CHANNEL_ROLES[channel];
  const baseA = lookupRoleBaselineWinRate(r, champA, roleA);
  const baseB = lookupRoleBaselineWinRate(r, champB, roleB);
  const expectedBaseline = clampProb(sigmoid(logit(baseA.wr) + logit(baseB.wr) - logit(0.5)));

  const tuple = lookupPairTuple(r, channel, champA, champB);
  const proEv = r.disableProPrior
    ? null
    : channel === 'ADC+SUPPORT'
      ? proBotDuo(champA, champB)
      : channel === 'JUNGLE+MID'
        ? proJungleMid(champA, champB)
        : channel === 'TOP+JUNGLE'
          ? proTopJungle(champA, champB)
          : proJungleSupport(champA, champB);

  const hasStatisticalSample = Boolean((tuple && tuple[0] >= MIN_SOLOQ_PAIR_GAMES) || (proEv && proEv.reliable));
  const mech = hasStatisticalSample
    ? corroboratePairMechanism(channel, champA, champB)
    : { corroborated: false, reasons: [] as string[] };

  let result: PairSynergyEvaluation;

  if (tuple && tuple[0] >= MIN_SOLOQ_PAIR_GAMES) {
    const [n, wins] = tuple;
    const rawWR = Math.max(0, Math.min(1, wins / n));
    // Contracción centrada en la expectativa aditiva de ambos campeones: si dos 54% ganan 57%, residualLift ≈ 0.
    const shrunkWR = empiricalBayesShrinkage(wins, n, expectedBaseline, K_PAIR_RESIDUAL);
    const residualLift = shrunkWR - expectedBaseline;
    const ci95 = wilsonConfidenceInterval(wins, n);
    const significant = ci95.lower > expectedBaseline || ci95.upper < expectedBaseline;
    const tier: SampleReliabilityTier = n >= RELIABLE_SOLOQ_PAIR_GAMES ? 'STATISTICALLY_RELIABLE' : 'LOW_SAMPLE_PENALIZED';
    const sampleScale = n >= RELIABLE_SOLOQ_PAIR_GAMES ? 1.0 : Math.sqrt(n / RELIABLE_SOLOQ_PAIR_GAMES);
    const patchFactor = r.patchVerified ? 1.0 : 0.45;

    // Penalizar elevación residual por incertidumbre del IC
    const conservativeLift =
      residualLift > 0
        ? Math.max(0, residualLift - 0.3 * ci95.halfWidth)
        : Math.min(0, residualLift + 0.3 * ci95.halfWidth);

    let evidenceKind: SynergyEvidenceKind;
    let rawShift = 0;

    if (conservativeLift > 0.002) {
      if (mech.corroborated) {
        evidenceKind = 'CAUSAL_AND_STATISTICAL';
        rawShift = conservativeLift * 24 * sampleScale * patchFactor;
      } else {
        // Correlación sin sustento mecánico claro: fuertemente atenuada y jamás afirmada como causal
        evidenceKind = 'STATISTICAL_CORRELATION_ONLY';
        rawShift = Math.min(0.42, conservativeLift * 10 * sampleScale * patchFactor);
      }
    } else if (conservativeLift < -0.005) {
      evidenceKind = mech.corroborated ? 'STRUCTURAL_ONLY' : 'STATISTICAL_CORRELATION_ONLY';
      rawShift = conservativeLift * 14 * sampleScale * patchFactor;
    } else {
      evidenceKind = mech.corroborated ? 'STRUCTURAL_ONLY' : 'INSUFFICIENT_DATA';
      rawShift = 0;
    }

    // Prior profesional como respaldo adicional si coincide (acotado)
    let source: PairSynergyEvaluation['source'] = 'SOLOQ_26_23';
    if (proEv && proEv.reliable && Math.sign(proEv.edge) === Math.sign(residualLift)) {
      source = 'HYBRID';
      rawShift += Math.max(-0.25, Math.min(0.35, proEv.edge * 4));
    }

    const compositionShift = Math.max(-1.4, Math.min(1.6, Math.round(rawShift * 1000) / 1000));
    const explanation =
      evidenceKind === 'CAUSAL_AND_STATISTICAL'
        ? `${channel} (${champA}+${champB}): +${(residualLift * 100).toFixed(1)}% lift residual sobre expectativa marginal (${(expectedBaseline * 100).toFixed(1)}%→${(shrunkWR * 100).toFixed(1)}%, n=${Math.round(n)}), corroborado por ${mech.reasons[0]}.`
        : evidenceKind === 'STATISTICAL_CORRELATION_ONLY'
          ? `${channel} (${champA}+${champB}): diferencia estadística ${(residualLift * 100).toFixed(1)}% (n=${Math.round(n)}), tratada como correlación atenuada sin mecanismo causal confirmado.`
          : `${channel} (${champA}+${champB}): rendimiento conjunto en línea con su expectativa individual (${(expectedBaseline * 100).toFixed(1)}%, n=${Math.round(n)}); sin sinergia residual extra.`;

    result = {
      channel,
      champA,
      champB,
      roleA,
      roleB,
      n,
      rawWinRate: rawWR,
      shrunkWinRate: shrunkWR,
      expectedBaselineWinRate: expectedBaseline,
      residualLift,
      ci95,
      reliabilityTier: tier,
      statisticallySignificant: significant,
      corroboratedByKit: mech.corroborated,
      corroborationReasons: mech.reasons,
      evidenceKind,
      compositionShift,
      source,
      patchStatus: r.patchStatus,
      explanation,
    };
  } else if (proEv && proEv.reliable) {
    // Sin muestra suficiente de SoloQ 26.23: solo prior profesional histórico muy conservador
    const ci95 = wilsonConfidenceInterval(proEv.rawWinRate * proEv.n, proEv.n);
    const residual = proEv.winRate - 0.5;
    const rawShift = mech.corroborated ? residual * 8 : residual * 3.5;
    const compositionShift = Math.max(-0.7, Math.min(0.8, Math.round(rawShift * 1000) / 1000));
    result = {
      channel,
      champA,
      champB,
      roleA,
      roleB,
      n: proEv.n,
      rawWinRate: proEv.rawWinRate,
      shrunkWinRate: proEv.winRate,
      expectedBaselineWinRate: 0.5,
      residualLift: residual,
      ci95,
      reliabilityTier: proEv.n >= 15 ? 'STATISTICALLY_RELIABLE' : 'LOW_SAMPLE_PENALIZED',
      statisticallySignificant: ci95.lower > 0.5 || ci95.upper < 0.5,
      corroboratedByKit: mech.corroborated,
      corroborationReasons: mech.reasons,
      evidenceKind: mech.corroborated ? 'CAUSAL_AND_STATISTICAL' : 'STATISTICAL_CORRELATION_ONLY',
      compositionShift,
      source: 'PRO_PRIOR',
      patchStatus: r.patchStatus,
      explanation: `${channel} (${champA}+${champB}): respaldo pro histórico (${proEv.n.toFixed(1)} eff, ${(proEv.winRate * 100).toFixed(1)}%), acotado sin datos SoloQ ${r.targetPatch}.`,
    };
  } else {
    const smallN = tuple ? tuple[0] : proEv?.n ?? 0;
    result = {
      channel,
      champA,
      champB,
      roleA,
      roleB,
      n: smallN,
      rawWinRate: tuple && tuple[0] > 0 ? tuple[1] / tuple[0] : null,
      shrunkWinRate: null,
      expectedBaselineWinRate: expectedBaseline,
      residualLift: 0,
      ci95: null,
      reliabilityTier: 'INSUFFICIENT_SAMPLE',
      statisticallySignificant: false,
      corroboratedByKit: mech.corroborated,
      corroborationReasons: mech.reasons,
      evidenceKind: mech.corroborated ? 'STRUCTURAL_ONLY' : 'INSUFFICIENT_DATA',
      compositionShift: 0,
      source: 'NONE',
      patchStatus: r.patchStatus,
      explanation: `${channel} (${champA}+${champB}): muestra estadística insuficiente (n=${Math.round(smallN)} < ${MIN_SOLOQ_PAIR_GAMES}); solo criterio estructural.`,
    };
  }

  pairEvalCache.set(key, result);
  return result;
}

function collectTeamPairs(team: TeamCompositionParticipant[]): PairSynergyEvaluation[] {
  const byRole = new Map<Role, string>();
  for (const p of team) {
    if (p.roleConfirmed !== false && String(p.role) !== 'UNKNOWN' && p.championId) {
      byRole.set(p.role, p.championId);
    }
  }
  const out: PairSynergyEvaluation[] = [];
  const adc = byRole.get('ADC'), sup = byRole.get('SUPPORT'), jg = byRole.get('JUNGLE'), mid = byRole.get('MID'), top = byRole.get('TOP');
  if (adc && sup) out.push(evaluatePairSynergy('ADC+SUPPORT', adc, sup));
  if (jg && mid) out.push(evaluatePairSynergy('JUNGLE+MID', jg, mid));
  if (top && jg) out.push(evaluatePairSynergy('TOP+JUNGLE', top, jg));
  if (jg && sup) out.push(evaluatePairSynergy('JUNGLE+SUPPORT', jg, sup));
  return out;
}

export function evaluateTeamEmpiricalSynergies(
  ally: TeamCompositionParticipant[],
  enemy: TeamCompositionParticipant[]
): TeamEmpiricalSynergySummary {
  const r = resolveSlice();
  const k = `${ally.filter(p => p.roleConfirmed !== false).map(p => `${normKey(p.championId)}@${p.role}`).sort().join(',')}|${enemy.filter(p => p.roleConfirmed !== false).map(p => `${normKey(p.championId)}@${p.role}`).sort().join(',')}`;
  const hit = teamSynergyCache.get(k);
  if (hit) return hit;

  const allyPairs = collectTeamPairs(ally);
  const enemyPairs = collectTeamPairs(enemy);

  const allyRawShift = allyPairs.reduce((s, p) => s + p.compositionShift, 0);
  const enemyRawShift = enemyPairs.reduce((s, p) => s + p.compositionShift, 0);

  // Diferencia simétrica: si ambos lados tienen la misma sinergia se compensan; espejo => 0.
  const netShift = Math.max(-2.0, Math.min(2.0, Math.round((allyRawShift - enemyRawShift) * 1000) / 1000));

  const res: TeamEmpiricalSynergySummary = {
    pairs: allyPairs,
    confirmedSynergies: allyPairs.filter(p => p.evidenceKind === 'CAUSAL_AND_STATISTICAL' && p.compositionShift > 0.1),
    correlationWarnings: allyPairs.filter(p => p.evidenceKind === 'STATISTICAL_CORRELATION_ONLY' && Math.abs(p.residualLift) > 0.01),
    allyRawShift,
    enemyRawShift,
    netShift,
    patchStatus: r.patchStatus,
  };
  if (teamSynergyCache.size > 20000) teamSynergyCache.clear();
  teamSynergyCache.set(k, res);
  return res;
}

/* ───────────────────── B. Matchups específicos por rol ───────────────────── */

const MIN_SOLOQ_MATCHUP_GAMES = 15;
const RELIABLE_SOLOQ_MATCHUP_GAMES = 40;
const K_MATCHUP_RESIDUAL = 40;

function rawSingleDirectionMatchup(
  r: ResolvedSlice,
  role: Role,
  champA: string,
  champB: string
): MatchupEvidenceEvaluation {
  const baseA = lookupRoleBaselineWinRate(r, champA, role);
  const baseB = lookupRoleBaselineWinRate(r, champB, role);
  const expectedBaseline = clampProb(sigmoid(logit(baseA.wr) - logit(baseB.wr)));

  const tuple = lookupLaneTuple(r, role, champA, champB);
  const proEv = r.disableProPrior ? null : proLaneMatchup(role, champA, champB);

  if (tuple && tuple[0] >= MIN_SOLOQ_MATCHUP_GAMES) {
    const [n, wins] = tuple;
    const rawWR = Math.max(0, Math.min(1, wins / n));
    const shrunkWR = empiricalBayesShrinkage(wins, n, expectedBaseline, K_MATCHUP_RESIDUAL);
    const residualEdge = shrunkWR - expectedBaseline;
    const ci95 = wilsonConfidenceInterval(wins, n);
    const significant = ci95.lower > expectedBaseline || ci95.upper < expectedBaseline;
    const tier: SampleReliabilityTier = n >= RELIABLE_SOLOQ_MATCHUP_GAMES ? 'STATISTICALLY_RELIABLE' : 'LOW_SAMPLE_PENALIZED';
    const sampleScale = n >= RELIABLE_SOLOQ_MATCHUP_GAMES ? 1.0 : Math.sqrt(n / RELIABLE_SOLOQ_MATCHUP_GAMES);
    const patchFactor = r.patchVerified ? 1.0 : 0.55;

    const penalizedEdge =
      residualEdge > 0
        ? Math.max(0, residualEdge - 0.35 * ci95.halfWidth)
        : residualEdge < 0
          ? Math.min(0, residualEdge + 0.35 * ci95.halfWidth)
          : 0;

    let laneShift = penalizedEdge * 60 * sampleScale * patchFactor;
    let source: MatchupEvidenceEvaluation['source'] = 'SOLOQ_26_23';
    if (proEv && proEv.reliable) {
      source = 'HYBRID';
      laneShift += Math.max(-0.8, Math.min(0.8, proEv.edge * 12));
    }
    laneShift = Math.max(-3.5, Math.min(3.5, Math.round(laneShift * 1000) / 1000));

    return {
      role,
      champA,
      champB,
      n,
      rawWinRate: rawWR,
      shrunkWinRate: shrunkWR,
      expectedBaselineWinRate: expectedBaseline,
      residualEdge,
      ci95,
      reliabilityTier: tier,
      statisticallySignificant: significant,
      laneShift,
      source,
      patchStatus: r.patchStatus,
      explanation: `Matchup ${role} ${champA} vs ${champB}: WR ${(rawWR * 100).toFixed(1)}% (esperado ${(expectedBaseline * 100).toFixed(1)}%, n=${Math.round(n)}, IC95 [${(ci95.lower * 100).toFixed(0)}–${(ci95.upper * 100).toFixed(0)}%]).`,
    };
  }

  if (proEv && proEv.reliable) {
    const ci95 = wilsonConfidenceInterval(proEv.rawWinRate * proEv.n, proEv.n);
    const residualEdge = proEv.winRate - 0.5;
    const laneShift = Math.max(-1.6, Math.min(1.6, Math.round(residualEdge * 22 * 1000) / 1000));
    return {
      role,
      champA,
      champB,
      n: proEv.n,
      rawWinRate: proEv.rawWinRate,
      shrunkWinRate: proEv.winRate,
      expectedBaselineWinRate: 0.5,
      residualEdge,
      ci95,
      reliabilityTier: proEv.n >= 12 ? 'STATISTICALLY_RELIABLE' : 'LOW_SAMPLE_PENALIZED',
      statisticallySignificant: ci95.lower > 0.5 || ci95.upper < 0.5,
      laneShift,
      source: 'PRO_PRIOR',
      patchStatus: r.patchStatus,
      explanation: `Prior profesional ${role} ${champA} vs ${champB}: ${(proEv.rawWinRate * 100).toFixed(0)}% en ${proEv.n.toFixed(1)} partidas efectivas.`,
    };
  }

  const smallN = tuple ? tuple[0] : proEv?.n ?? 0;
  return {
    role,
    champA,
    champB,
    n: smallN,
    rawWinRate: tuple && tuple[0] > 0 ? tuple[1] / tuple[0] : null,
    shrunkWinRate: null,
    expectedBaselineWinRate: expectedBaseline,
    residualEdge: 0,
    ci95: null,
    reliabilityTier: 'INSUFFICIENT_SAMPLE',
    statisticallySignificant: false,
    laneShift: 0,
    source: 'NONE',
    patchStatus: r.patchStatus,
    explanation: `Sin muestra estadística suficiente en ${role} para ${champA} vs ${champB} (n=${Math.round(smallN)} < ${MIN_SOLOQ_MATCHUP_GAMES}).`,
  };
}

export function evaluateEmpiricalMatchup(
  role: Role,
  champA: string,
  champB: string
): MatchupEvidenceEvaluation {
  const r = resolveSlice();
  const key = `${role}|${normKey(champA)}|${normKey(champB)}`;
  const hit = matchupEvalCache.get(key);
  if (hit) return hit;

  const fwd = rawSingleDirectionMatchup(r, role, champA, champB);
  const rev = rawSingleDirectionMatchup(r, role, champB, champA);
  // Antisimetría estricta: shift(A, B) === -shift(B, A)
  const antiSymShift = Math.round(((fwd.laneShift - rev.laneShift) / 2) * 1000) / 1000;
  const out: MatchupEvidenceEvaluation = {
    ...fwd,
    laneShift: antiSymShift,
  };
  matchupEvalCache.set(key, out);
  return out;
}

export function evaluateBoardMatchupEvidence(
  draft: DraftState,
  side: Side,
  champId: string,
  role: Role,
  unconfirmedCandidates: { championId: string; weight: number }[] = []
): { laneShift: number; detail: string | null } {
  const enemy: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const slots = enemy === 'BLUE' ? draft.bluePicks : draft.redPicks;
  const confirmed = slots.find(p => p.role === role && p.championId && p.isAssigned !== false)?.championId;
  if (confirmed) {
    const ev = evaluateEmpiricalMatchup(role, champId, confirmed);
    return {
      laneShift: ev.laneShift,
      detail: Math.abs(ev.laneShift) >= 0.25 ? ev.explanation : null,
    };
  }
  if (!unconfirmedCandidates.length) return { laneShift: 0, detail: null };

  // Integración probabilística sobre candidatos rivales con rol sin confirmar (nunca bloquea flex prematuramente)
  let weightedShift = 0;
  const details: string[] = [];
  for (const u of unconfirmedCandidates) {
    const ev = evaluateEmpiricalMatchup(role, champId, u.championId);
    weightedShift += u.weight * ev.laneShift;
    if (Math.abs(ev.laneShift) >= 0.3 && u.weight >= 0.15) {
      details.push(`${u.championId} (~${Math.round(u.weight * 100)}%): ${ev.laneShift >= 0 ? '+' : ''}${ev.laneShift.toFixed(1)}`);
    }
  }
  const laneShift = Math.max(-3.0, Math.min(3.0, Math.round(weightedShift * 1000) / 1000));
  return {
    laneShift,
    detail: details.length ? `Expectativa empírica ante flex rival: ${details.join(', ')}` : null,
  };
}

/* ───────────────────── C. Prioridad, presencia, robos y bans ───────────────────── */

const MIN_SOLOQ_PRIORITY_GAMES = 25;
const RELIABLE_SOLOQ_PRIORITY_GAMES = 80;
const K_CHAMP_WR = 50;

export function evaluateChampionDraftPriority(
  champId: string,
  role?: Role
): ChampionDraftPriority {
  const r = resolveSlice();
  const key = `${normKey(champId)}|${role || '*'}`;
  const hit = priorityEvalCache.get(key);
  if (hit) return hit;

  const rid = resolveChampId(r, champId);
  const c = r.usable ? r.slice.champions?.[rid] : undefined;
  const totalGames = Math.max(1, r.slice.meta?.weightedGames ?? r.slice.meta?.games ?? 1);

  let games = 0;
  let wins = 0;
  if (c) {
    if (role) {
      games = c.roles?.[role] ?? 0;
      wins = c.roleWins?.[role] ?? 0;
    } else {
      games = c.n ?? 0;
      wins = c.w ?? 0;
    }
  }

  const presRow = r.usable ? r.slice.presence?.[rid] : undefined;
  const pickedN = presRow ? presRow[0] : games;
  const bannedN = presRow ? presRow[1] : 0;
  const playRate = r.usable && totalGames > 0 ? pickedN / totalGames : 0;
  const banRate = r.usable && totalGames > 0 ? bannedN / totalGames : 0;
  const presence = r.usable && totalGames > 0 ? (pickedN + bannedN) / totalGames : 0;

  const damp = playRateDamping(games, totalGames, 0.01);
  const rawWR = games > 0 ? Math.max(0, Math.min(1, wins / games)) : null;
  const shrunkWR = games >= MIN_SOLOQ_PRIORITY_GAMES ? empiricalBayesShrinkage(wins, games, 0.5, K_CHAMP_WR) : null;
  const winRateCI = games > 0 ? wilsonConfidenceInterval(wins, games) : null;

  const reliabilityTier: SampleReliabilityTier =
    games >= RELIABLE_SOLOQ_PRIORITY_GAMES
      ? 'STATISTICALLY_RELIABLE'
      : games >= MIN_SOLOQ_PRIORITY_GAMES
        ? 'LOW_SAMPLE_PENALIZED'
        : 'INSUFFICIENT_SAMPLE';

  let soloqPriority: number | null = null;
  if (r.usable && r.maxPresence > 0 && presRow && pickedN + bannedN >= 30) {
    soloqPriority = Math.round((1000 * (pickedN + bannedN)) / r.maxPresence) / 10;
  } else if (r.usable && games >= MIN_SOLOQ_PRIORITY_GAMES) {
    // Fallback basado en presencia implícita por tasa de pick en este parche
    soloqPriority = Math.round(Math.min(100, playRate * 320) * 10) / 10;
  }

  const competitivePriority = r.disableProPrior ? null : proPriority(champId);

  let tierScore: number | null = null;
  if (shrunkWR !== null || soloqPriority !== null || competitivePriority !== null) {
    const wrEdge = shrunkWR !== null && winRateCI
      ? Math.sign(shrunkWR - 0.5) * Math.max(0, Math.abs(shrunkWR - 0.5) - 0.25 * winRateCI.halfWidth) * damp
      : 0;
    const base = 50 + wrEdge * 180;
    const soloPrioBoost = soloqPriority !== null ? ((soloqPriority - 50) * 0.16) : 0;
    const compPrioBoost = competitivePriority !== null ? ((competitivePriority - 50) * 0.12) : 0;
    const patchScale = r.patchVerified ? 1.0 : 0.65;
    tierScore = Math.max(15, Math.min(85, Math.round((50 + (base - 50 + soloPrioBoost + compPrioBoost) * patchScale) * 10) / 10));
  }

  const out: ChampionDraftPriority = {
    championId: champId,
    role,
    games,
    totalGames: r.usable ? (r.slice.meta?.games ?? 0) : 0,
    playRate,
    banRate,
    presence,
    rawWinRate: rawWR,
    shrunkWinRate: shrunkWR,
    winRateCI,
    playRateDampFactor: damp,
    reliabilityTier,
    competitivePriority,
    soloqPriority,
    tierScore,
    patchStatus: r.patchStatus,
    patchVerified: r.patchVerified,
  };

  priorityEvalCache.set(key, out);
  return out;
}

export function evaluatePickBanUrgency(
  champId: string,
  role: Role | undefined,
  context: {
    oppPicksBeforeNext: number;
    oppBansBeforeNext: number;
    substituteDrop: number;
    rivalOpenRoles: Role[];
    rivalNeeds: string[];
  }
): PickBanUrgencyAssessment {
  const prio = evaluateChampionDraftPriority(champId, role);
  const prof = getChampionRoleProfile(champId);
  const flexBreadth = prof.plausibleRoles.filter(r => context.rivalOpenRoles.includes(r)).length;
  const contestedPresence = Math.max(prio.presence, prio.competitivePriority ? prio.competitivePriority / 120 : 0);

  const reasons: string[] = [];
  const turnPressure = Math.min(1, context.oppPicksBeforeNext * 0.35 + context.oppBansBeforeNext * 0.2);
  const subPressure = Math.min(1, Math.max(0, context.substituteDrop) / 5);
  const flexPressure = flexBreadth >= 2 ? 0.18 : flexBreadth === 1 ? 0.08 : 0;

  const stealRiskScore = Math.max(
    0,
    Math.min(0.95, 0.35 * turnPressure + 0.30 * contestedPresence + 0.20 * subPressure + flexPressure)
  );

  let urgencyBonus = 0;
  if (context.oppPicksBeforeNext > 0 && stealRiskScore >= 0.45 && context.substituteDrop >= 1.5) {
    urgencyBonus += Math.min(1.1, stealRiskScore * 0.8 + Math.min(0.5, context.substituteDrop * 0.08));
    reasons.push(`riesgo de robo/ban antes del siguiente turno (${Math.round(stealRiskScore * 100)}%)`);
  }
  if (prio.patchVerified && prio.tierScore !== null && prio.reliabilityTier === 'STATISTICALLY_RELIABLE') {
    const statEdge = (prio.tierScore - 50) * 0.025; // acotado <= ±0.85
    urgencyBonus += statEdge;
    if (Math.abs(statEdge) >= 0.2) {
      reasons.push(`prioridad parche ${TARGET_PATCH} (${prio.shrunkWinRate !== null ? `WR ${(prio.shrunkWinRate * 100).toFixed(1)}%` : `presencia ${(prio.presence * 100).toFixed(0)}%`}, n=${Math.round(prio.games)})`);
    }
  } else if (!prio.patchVerified && prio.tierScore !== null && prio.reliabilityTier === 'STATISTICALLY_RELIABLE') {
    urgencyBonus += (prio.tierScore - 50) * 0.01;
  }

  urgencyBonus = Math.max(-0.4, Math.min(1.6, Math.round(urgencyBonus * 100) / 100));

  return {
    championId: champId,
    role,
    stealRiskScore: Math.round(stealRiskScore * 100) / 100,
    urgencyBonus,
    priority: prio,
    reasons,
  };
}
