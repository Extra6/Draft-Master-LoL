/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Modelo experimental aislado de regresión logística regularizada L2 para recomendación por candidato.
 * Especificación completa: docs/logistic_recommender_spec.md
 *
 * Propiedades clave:
 *  - NO modifica el motor de producción, el overlay ni el modo híbrido 75/25.
 *  - Las probabilidades son ASOCIACIONALES, nunca efectos causales.
 *  - Inferencia estrictamente antifuga: nunca lee picks ocultos ni `blueWon`.
 *  - Puro y determinista (cero dependencias nuevas, cero red, cero aleatoriedad).
 *  - Separa métricas de ranking (vía CandidateRanker / evaluateRecommender) de métricas
 *    probabilísticas (Brier, Log Loss, ECE / calibración).
 */

import type { DraftState, Role, Side } from '../types';
import { ATTRIBUTE_FEATURE_METADATA, teamAttributeFeaturesWithDetails } from './attributeFeatures';
import {
  brierScore,
  expectedCalibrationError,
  logLoss,
  pairedDiffCI95,
  type PairedDiffCI,
} from './hierarchicalEstimates';
import {
  buildMaskedDraft,
  computePairTrainingStats,
  computeTrainingRoleStats,
  EVAL_ROLES,
  type CandidateRanker,
  type EvalDraftEntry,
  type PairTrainingStats,
  type RoleTrainingStats,
} from './recommenderEval';

export type PickOrderMode = 'simulated' | 'real';

export interface PickOrderStep {
  side: Side;
  role: Role;
  championId: string;
}

/** Extensión opcional de EvalDraftEntry para cuando existan logs con orden real de draft. */
export interface EvalDraftEntryWithOrder extends EvalDraftEntry {
  pickOrder?: PickOrderStep[];
  pickOrderMode?: PickOrderMode;
}

export interface LogisticFeatureConfig {
  roleWR: boolean;
  /** Opcional (default false): separa tamaño muestral de la señal pura de winrate de rol para evitar sesgo por popularidad. */
  supportFeature?: boolean;
  laneMatchup: boolean;
  allySynergy: boolean;
  crossEnemy: boolean;
  compFeatures: boolean;
  /** Opcional (default false): usa los 20 atributos canónicos de `attributeFeatures.ts` en lugar del subconjunto de 6. */
  fullAttributeFeatures?: boolean;
  /** Opcional (default false): considera los 10 pares posibles de roles aliados para sinergia (no solo los 4 clásicos). */
  allSynergyPairs?: boolean;
  side: boolean;
  interactions: boolean;
}

export const DEFAULT_LOGISTIC_FEATURE_CONFIG: LogisticFeatureConfig = {
  roleWR: true,
  supportFeature: false,
  laneMatchup: true,
  allySynergy: true,
  crossEnemy: false,
  compFeatures: true,
  side: true,
  interactions: false,
};

export interface ShrinkageConfig {
  kRole: number;
  kLane: number;
  kSyn: number;
  kCross: number;
}

export const DEFAULT_SHRINKAGE_CONFIG: ShrinkageConfig = {
  kRole: 40,
  kLane: 30,
  kSyn: 30,
  kCross: 60,
};

export interface LogisticTrainOptions {
  /** Fuerza de regularización L2 sobre pesos w (no penaliza el sesgo b). */
  lambda?: number;
  /** Parámetros de contracción por grupo. */
  shrinkage?: Partial<ShrinkageConfig>;
  /** Visibilidad parcial usada al construir filas de entrenamiento (default: 9 = draft completo menos el pick). */
  revealKs?: readonly number[];
  /** Origen del orden de visibilidad (Match-V5 carece de orden real). */
  pickOrderMode?: PickOrderMode;
  /** Iteraciones máximas de Newton-Raphson / IRLS. */
  maxIter?: number;
  /** Tolerancia en norma infinito del gradiente. */
  tol?: number;
  /**
   * Codificación de las estadísticas para las FILAS DE ENTRENAMIENTO. Por defecto `undefined` = leave-one-out (comportamiento histórico, sin cambios).
   * Con `oofFolds >= 2` cada partida usa estadísticas calculadas SIN su pliegue (pliegues por hash del id de partida, nunca se parte una partida):
   * evita el sesgo del leave-one-out, donde dentro de un mismo campeón la característica queda determinada por la etiqueta y el peso se atenúa.
   */
  oofFolds?: number;
  /** Semilla determinista para visibilidad parcial simulada. */
  seed?: number;
  /** Manifiesto sellado opcional: impide entrenar sobre el conjunto sellado (chequeo de hash SHA-256). */
  sealedManifestGuard?: SealedManifest;
  /** Lista o conjunto opcional de matchIds sellados: bloquea incluso solapamientos parciales de 1 sola partida. */
  sealedMatchIds?: readonly string[] | ReadonlySet<string>;
  /** Vida media temporal en días para ponderar más las partidas recientes (OFF por defecto). */
  recencyHalfLifeDays?: number;
}

export interface LogisticStatsBundle {
  roleStats: RoleTrainingStats;
  pairStats: PairTrainingStats;
  /** `${champ}|${role}|${enemyChamp}|${enemyRole}` (enemigos fuera de línea directa) */
  crossEnemy: Map<string, { games: number; wins: number }>;
}

export interface LogisticTrainingArtifacts {
  version: 1;
  featureConfig: LogisticFeatureConfig;
  featureNames: string[];
  shrinkage: ShrinkageConfig;
  means: number[];
  stds: number[];
  weights: number[];
  bias: number;
  lambda: number;
  trainMatchCount: number;
  trainRowCount: number;
  trainPositiveRate: number;
  converged: boolean;
  iterations: number;
  finalLoss: number;
  pickOrderMode: PickOrderMode;
  stats: LogisticStatsBundle;
  /** Características con desvío estándar ~0 en el entrenamiento: quedan anuladas (peso efectivo 0). Se informa para que no pasen inadvertidas. */
  zeroedFeatures?: string[];
}

export interface CandidateSupportInfo {
  roleGames: number;
  laneGames: number;
  synergyPairs: number;
  synergyGames: number;
  crossPairs: number;
  crossGames: number;
  visiblePicks: number;
}

export interface CandidatePrediction {
  /** Probabilidad ASOCIACIONAL estimada P(win | tablero visible, candidato). No es causal. */
  prob: number;
  logit: number;
  rawFeatures: number[];
  standardizedFeatures: number[];
  featureNames: string[];
  support: CandidateSupportInfo;
}

export interface CalibrationBin {
  binIndex: number;
  low: number;
  high: number;
  count: number;
  meanPred: number;
  obsRate: number;
}

export interface ProbabilisticEvalReport {
  name: string;
  n: number;
  matches: number;
  positiveRate: number;
  brier: number;
  logLoss: number;
  constantBaselineBrier: number;
  constantBaselineLogLoss: number;
  brierDiffVsConstant: PairedDiffCI;
  logLossDiffVsConstant: PairedDiffCI;
  ece: number;
  bins: CalibrationBin[];
  revealK: number;
  pickOrderMode: PickOrderMode;
  note: string;
}

export interface SealedManifest {
  count: number;
  minTimestampMs: number;
  maxTimestampMs: number;
  patches: string[];
  sha256: string;
}

export interface SerializedLogisticModel {
  version: 1;
  featureConfig: LogisticFeatureConfig;
  featureNames: string[];
  shrinkage: ShrinkageConfig;
  means: number[];
  stds: number[];
  weights: number[];
  bias: number;
  lambda: number;
  trainMatchCount: number;
  trainRowCount: number;
  trainPositiveRate: number;
  converged: boolean;
  iterations: number;
  finalLoss: number;
  pickOrderMode: PickOrderMode;
  roleEntries: Array<[string, number, number]>;
  priorGames: number;
  priorWinRate: number;
  laneEntries: Array<[string, number, number]>;
  synergyEntries: Array<[string, number, number]>;
  crossEntries: Array<[string, number, number]>;
}

const SYNERGY_ROLE_PAIRS: ReadonlyArray<readonly [Role, Role]> = [
  ['ADC', 'SUPPORT'],
  ['JUNGLE', 'MID'],
  ['JUNGLE', 'TOP'],
  ['JUNGLE', 'SUPPORT'],
];

const SYNERGY_SET = new Set<string>(
  SYNERGY_ROLE_PAIRS.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`])
);

const LOGIT_EPS = 1e-4;
const PROB_MIN = 0.01;
const PROB_MAX = 0.99;

function norm(s: string): string {
  return s.trim().toLowerCase();
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function sigmoid(z: number): number {
  if (z >= 35) return 1;
  if (z <= -35) return 0;
  return 1 / (1 + Math.exp(-z));
}

function safeLogit(p: number): number {
  const c = clamp(p, LOGIT_EPS, 1 - LOGIT_EPS);
  return Math.log(c / (1 - c));
}

// -----------------------------------------------------------------------------
// SHA-256 puro en TypeScript (cero dependencias Node, válido en navegador/CI)
// -----------------------------------------------------------------------------

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  view.setUint32(paddedLen - 8, hi, false);
  view.setUint32(paddedLen - 4, lo, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((x) => x.toString(16).padStart(8, '0')).join('');
}

/** Manifiesto inmutable (SHA-256 sobre los matchId ordenados) para gobernar conjuntos sellados. */
export function computeSealedManifest(entries: readonly Pick<EvalDraftEntry, 'id' | 'timestampMs' | 'patch'>[]): SealedManifest {
  if (entries.length === 0) {
    return { count: 0, minTimestampMs: 0, maxTimestampMs: 0, patches: [], sha256: sha256Hex('') };
  }
  const ids = entries.map((e) => e.id).sort((a, b) => a.localeCompare(b));
  let minTs = Infinity;
  let maxTs = -Infinity;
  const patchSet = new Set<string>();
  for (const e of entries) {
    if (e.timestampMs < minTs) minTs = e.timestampMs;
    if (e.timestampMs > maxTs) maxTs = e.timestampMs;
    patchSet.add(e.patch || 'unknown');
  }
  return {
    count: entries.length,
    minTimestampMs: minTs,
    maxTimestampMs: maxTs,
    patches: [...patchSet].sort(),
    sha256: sha256Hex(ids.join('\n')),
  };
}

/** Comprueba que dos particiones (ej. entrenamiento y sellado) sean estrictamente disjuntas por matchId. */
export function checkDisjointPartitions(
  partA: readonly Pick<EvalDraftEntry, 'id'>[],
  partB: readonly Pick<EvalDraftEntry, 'id'>[]
): { disjoint: boolean; overlapCount: number; sampleOverlapIds: string[] } {
  const idsA = new Set(partA.map((e) => e.id));
  const overlap: string[] = [];
  for (const e of partB) {
    if (idsA.has(e.id)) overlap.push(e.id);
  }
  return { disjoint: overlap.length === 0, overlapCount: overlap.length, sampleOverlapIds: overlap.slice(0, 5) };
}

/** Verifica que `entries` no coincida con el manifiesto sellado ni comparta ningún matchId con `sealedMatchIds`. */
export function assertNoSealedOverlap(
  entries: readonly Pick<EvalDraftEntry, 'id' | 'timestampMs' | 'patch'>[],
  guard?: { sealedManifestGuard?: SealedManifest; sealedMatchIds?: readonly string[] | ReadonlySet<string> }
): void {
  if (!guard) return;
  if (guard.sealedManifestGuard && guard.sealedManifestGuard.count > 0) {
    const trainManifest = computeSealedManifest(entries);
    if (trainManifest.sha256 === guard.sealedManifestGuard.sha256) {
      throw new Error('Barrera de validación violada: el hash SHA-256 coincide con el conjunto sellado.');
    }
  }
  if (guard.sealedMatchIds) {
    const sealedSet = guard.sealedMatchIds instanceof Set
      ? guard.sealedMatchIds
      : new Set<string>(guard.sealedMatchIds as readonly string[]);
    if (sealedSet.size > 0) {
      const overlap: string[] = [];
      for (const e of entries) {
        if (sealedSet.has(e.id)) overlap.push(e.id);
      }
      if (overlap.length > 0) {
        throw new Error(
          `Barrera de validación violada: ${overlap.length} partida(s) selladas presentes en entrenamiento (ej. ${overlap.slice(0, 3).join(', ')}).`
        );
      }
    }
  }
}

// -----------------------------------------------------------------------------
// Features y estadísticas antifuga
// -----------------------------------------------------------------------------

export function getFeatureNames(config: LogisticFeatureConfig): string[] {
  const names: string[] = [];
  if (config.roleWR) {
    names.push('role_wr_logit_residual');
  }
  if (config.supportFeature) {
    names.push('role_wr_log_support');
  }
  if (config.laneMatchup) {
    names.push('lane_matchup_logit_residual');
  }
  if (config.allySynergy) {
    names.push('ally_synergy_logit_residual');
  }
  if (config.crossEnemy) {
    names.push('cross_enemy_logit_residual');
  }
  if (config.compFeatures) {
    if (config.fullAttributeFeatures) {
      for (const m of ATTRIBUTE_FEATURE_METADATA) names.push(`comp_full_${m.name}`);
    } else {
      names.push(
        'comp_diff_hard_engage',
        'comp_diff_peel_disengage',
        'comp_diff_frontline_tank',
        'comp_diff_mixed_dmg_balance',
        'comp_diff_hard_cc',
        'comp_diff_early_minus_late'
      );
    }
  }
  if (config.side) {
    names.push('is_blue_side');
  }
  if (config.interactions) {
    names.push('role_wr_x_visible_frac');
  }
  return names;
}

function buildCrossEnemyStats(trainEntries: readonly EvalDraftEntry[]): Map<string, { games: number; wins: number }> {
  const out = new Map<string, { games: number; wins: number }>();
  const bump = (k: string, won: boolean) => {
    const cur = out.get(k) ?? { games: 0, wins: 0 };
    cur.games += 1;
    if (won) cur.wins += 1;
    out.set(k, cur);
  };
  for (const e of trainEntries) {
    for (const bs of e.blue) {
      for (const rs of e.red) {
        if (bs.role === rs.role) continue;
        bump(`${norm(bs.championId)}|${bs.role}|${norm(rs.championId)}|${rs.role}`, e.blueWon);
        bump(`${norm(rs.championId)}|${rs.role}|${norm(bs.championId)}|${bs.role}`, !e.blueWon);
      }
    }
  }
  return out;
}

export function buildLogisticStats(
  trainEntries: readonly EvalDraftEntry[],
  kRole = DEFAULT_SHRINKAGE_CONFIG.kRole
): LogisticStatsBundle {
  return {
    roleStats: computeTrainingRoleStats(trainEntries, kRole),
    pairStats: computePairTrainingStats(trainEntries),
    crossEnemy: buildCrossEnemyStats(trainEntries),
  };
}

interface LeaveOneOutOutcome {
  won: boolean;
}

/**
 * Extrae el vector de características crudo SOLO desde `stats`, el tablero visible `draft`
 * y el candidato simulado `(side, role, candidateId)`.
 * En entrenamiento, `loo` descuenta la propia observación para evitar autofuga.
 */
export function extractCandidateFeatures(
  stats: LogisticStatsBundle,
  config: LogisticFeatureConfig,
  shrinkage: ShrinkageConfig,
  draft: DraftState,
  side: Side,
  role: Role,
  candidateId: string,
  loo?: LeaveOneOutOutcome
): { values: number[]; support: CandidateSupportInfo } {
  const cNorm = norm(candidateId);
  const p0 = stats.roleStats.priorWinRate;
  const logitP0 = safeLogit(p0);

  const roleRec = stats.roleStats.entries.get(`${cNorm}|${role}`);
  let roleGames = roleRec?.games ?? 0;
  let roleWins = roleRec?.wins ?? 0;
  if (loo) {
    roleGames = Math.max(0, roleGames - 1);
    roleWins = Math.max(0, Math.min(roleGames, roleWins - (loo.won ? 1 : 0)));
  }
  const pRole = (roleWins + shrinkage.kRole * p0) / (roleGames + shrinkage.kRole);
  const logitRole = safeLogit(pRole);
  const roleRes = logitRole - logitP0;
  const logSup = Math.log(1 + roleGames);
  const roleLogSupport = logSup / (logSup + 3);

  const mine = side === 'BLUE' ? draft.bluePicks : draft.redPicks;
  const theirs = side === 'BLUE' ? draft.redPicks : draft.bluePicks;

  let visiblePicks = 0;
  for (const s of mine) if (s.role !== role && s.championId) visiblePicks += 1;
  for (const s of theirs) if (s.championId) visiblePicks += 1;

  // Rival directo de línea
  const oppSlot = theirs.find((s) => s.role === role && s.championId);
  let laneGames = 0;
  let laneRes = 0;
  if (oppSlot?.championId) {
    const rec = stats.pairStats.lane.get(`${cNorm}|${role}|${norm(oppSlot.championId)}`);
    let g = rec?.games ?? 0;
    let w = rec?.wins ?? 0;
    if (loo && rec) {
      g = Math.max(0, g - 1);
      w = Math.max(0, Math.min(g, w - (loo.won ? 1 : 0)));
    }
    laneGames = g;
    if (g > 0) {
      const pLane = (w + shrinkage.kLane * pRole) / (g + shrinkage.kLane);
      laneRes = safeLogit(pLane) - logitRole;
    }
  }

  // Sinergia aliada (pares canónicos visibles)
  let synPairs = 0;
  let synGames = 0;
  let synSum = 0;
  for (const a of mine) {
    if (a.role === role || !a.championId) continue;
    if (!config.allSynergyPairs && !SYNERGY_SET.has(`${role}|${a.role}`)) continue;
    const rec = stats.pairStats.synergy.get(`${cNorm}|${role}|${norm(a.championId)}|${a.role}`);
    if (!rec) continue;
    let g = rec.games;
    let w = rec.wins;
    if (loo) {
      g = Math.max(0, g - 1);
      w = Math.max(0, Math.min(g, w - (loo.won ? 1 : 0)));
    }
    if (g > 0) {
      const pSyn = (w + shrinkage.kSyn * pRole) / (g + shrinkage.kSyn);
      synSum += safeLogit(pSyn) - logitRole;
      synPairs += 1;
      synGames += g;
    }
  }
  const synRes = synPairs > 0 ? synSum / synPairs : 0;

  // Cruce enemigo cruzado (fuera de línea directa)
  let crossPairs = 0;
  let crossGames = 0;
  let crossSum = 0;
  if (config.crossEnemy) {
    for (const e of theirs) {
      if (e.role === role || !e.championId) continue;
      const rec = stats.crossEnemy.get(`${cNorm}|${role}|${norm(e.championId)}|${e.role}`);
      if (!rec) continue;
      let g = rec.games;
      let w = rec.wins;
      if (loo) {
        g = Math.max(0, g - 1);
        w = Math.max(0, Math.min(g, w - (loo.won ? 1 : 0)));
      }
      if (g > 0) {
        const pCross = (w + shrinkage.kCross * pRole) / (g + shrinkage.kCross);
        crossSum += safeLogit(pCross) - logitRole;
        crossPairs += 1;
        crossGames += g;
      }
    }
  }
  const crossRes = crossPairs > 0 ? crossSum / crossPairs : 0;

  const values: number[] = [];
  if (config.roleWR) {
    values.push(roleRes);
  }
  if (config.supportFeature) {
    values.push(roleLogSupport);
  }
  if (config.laneMatchup) {
    values.push(laneRes);
  }
  if (config.allySynergy) {
    values.push(synRes);
  }
  if (config.crossEnemy) {
    values.push(crossRes);
  }
  if (config.compFeatures) {
    const simBlue = draft.bluePicks.map((s) =>
      side === 'BLUE' && s.role === role ? { championId: candidateId, role } : { championId: s.championId, role: s.role }
    );
    const simRed = draft.redPicks.map((s) =>
      side === 'RED' && s.role === role ? { championId: candidateId, role } : { championId: s.championId, role: s.role }
    );
    const det = teamAttributeFeaturesWithDetails(simBlue, simRed);
    const sign = side === 'BLUE' ? 1 : -1;
    if (config.fullAttributeFeatures) {
      for (let j = 0; j < ATTRIBUTE_FEATURE_METADATA.length; j++) {
        values.push(sign * (det.values[j] ?? 0));
      }
    } else {
      // Índices verificados de ATTRIBUTE_FEATURE_METADATA: 0=hardEngage, 1=peel, 2=frontline, 4=hardCc, 13=late-early.
      values.push(
        sign * det.values[0],
        sign * det.values[1],
        sign * det.values[2],
        sign * (det.blue.mixedDamageBalance - det.red.mixedDamageBalance),
        sign * det.values[4],
        sign * -det.values[13]
      );
    }
  }
  if (config.side) {
    values.push(side === 'BLUE' ? 0.5 : -0.5);
  }
  if (config.interactions) {
    values.push(roleRes * (visiblePicks / 9));
  }

  return {
    values,
    support: {
      roleGames,
      laneGames,
      synergyPairs: synPairs,
      synergyGames: synGames,
      crossPairs,
      crossGames,
      visiblePicks,
    },
  };
}

/** Construye un DraftState respetando un orden real de picks si se provee; si no, usa `buildMaskedDraft`. */
export function buildDraftForObservation(
  entry: EvalDraftEntryWithOrder,
  side: Side,
  role: Role,
  revealK: number,
  seed: number
): { draft: DraftState; mode: PickOrderMode } {
  if (entry.pickOrder && entry.pickOrder.length > 0) {
    const idx = entry.pickOrder.findIndex((p) => p.side === side && p.role === role);
    if (idx >= 0) {
      const prior = entry.pickOrder.slice(0, idx).filter((p) => !(p.side === side && p.role === role));
      const makeSide = (s: Side) =>
        EVAL_ROLES.map((r) => {
          const found = s === side && r === role ? undefined : prior.find((p) => p.side === s && p.role === r);
          return { championId: found?.championId ?? null, role: r, isAssigned: Boolean(found?.championId) };
        });
      return {
        mode: 'real',
        draft: {
          bluePicks: makeSide('BLUE'),
          redPicks: makeSide('RED'),
          blueBans: [...entry.blueBans],
          redBans: [...entry.redBans],
          turnIndex: Math.min(19, entry.blueBans.length + entry.redBans.length + prior.length),
          playerSide: side,
        },
      };
    }
  }
  return { mode: 'simulated', draft: buildMaskedDraft(entry, side, role, revealK, seed) };
}

// -----------------------------------------------------------------------------
// Solver lineal + Newton-Raphson / IRLS regularizado L2
// -----------------------------------------------------------------------------

function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const mat = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    let best = Math.abs(mat[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(mat[r][col]);
      if (v > best) { best = v; pivot = r; }
    }
    if (!Number.isFinite(best) || best < 1e-12) return null;
    if (pivot !== col) {
      const tmp = mat[col];
      mat[col] = mat[pivot];
      mat[pivot] = tmp;
    }
    const diag = mat[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = mat[r][col] / diag;
      if (factor === 0) continue;
      for (let k = col; k <= n; k++) mat[r][k] -= factor * mat[col][k];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = mat[r][n];
    for (let k = r + 1; k < n; k++) sum -= mat[r][k] * x[k];
    x[r] = sum / mat[r][r];
    if (!Number.isFinite(x[r])) return null;
  }
  return x;
}

function objectiveLoss(X: number[][], y: number[], theta: number[], lambda: number, sampleWeights?: readonly number[]): number {
  const n = X.length;
  const d = theta.length - 1;
  let loss = 0;
  let wSum = 0;
  for (let i = 0; i < n; i++) {
    const sw = sampleWeights ? sampleWeights[i] : 1;
    if (sw <= 0) continue;
    let z = theta[d];
    const row = X[i];
    for (let j = 0; j < d; j++) z += row[j] * theta[j];
    // Entropía cruzada binaria numéricamente exacta para todo z ∈ (-∞, +∞):
    //   -[y*log(σ(z)) + (1-y)*log(1-σ(z))] = max(z, 0) - z*y + log1p(exp(-|z|))
    loss += sw * (Math.max(z, 0) - z * y[i] + Math.log1p(Math.exp(-Math.abs(z))));
    wSum += sw;
  }
  const denom = Math.max(1e-9, wSum);
  let reg = 0;
  for (let j = 0; j < d; j++) reg += theta[j] * theta[j];
  return loss / denom + (0.5 * lambda * reg) / denom;
}

function fitRegularizedLogistic(
  X: number[][],
  y: number[],
  lambda: number,
  maxIter: number,
  tol: number,
  sampleWeights?: readonly number[]
): { weights: number[]; bias: number; converged: boolean; iterations: number; finalLoss: number } {
  const n = X.length;
  const d = n > 0 ? X[0].length : 0;
  if (n === 0) {
    return { weights: new Array<number>(d).fill(0), bias: 0, converged: true, iterations: 0, finalLoss: NaN };
  }
  const wSum = sampleWeights ? Math.max(1e-9, sampleWeights.reduce((a, b) => a + Math.max(0, b), 0)) : n;
  const posNum = sampleWeights ? y.reduce((a, b, i) => a + b * Math.max(0, sampleWeights[i]), 0) : y.reduce((a, b) => a + b, 0);
  const posRate = clamp(posNum / wSum, LOGIT_EPS, 1 - LOGIT_EPS);
  const theta = new Array<number>(d + 1).fill(0);
  theta[d] = Math.log(posRate / (1 - posRate));

  const reg = Math.max(1e-6, lambda);
  let curLoss = objectiveLoss(X, y, theta, reg, sampleWeights);
  let converged = false;
  let iter = 0;

  for (; iter < maxIter; iter++) {
    const grad = new Array<number>(d + 1).fill(0);
    const H: number[][] = Array.from({ length: d + 1 }, () => new Array<number>(d + 1).fill(0));
    for (let j = 0; j < d; j++) {
      grad[j] = (reg * theta[j]) / wSum;
      H[j][j] = reg / wSum;
    }
    H[d][d] = 1e-9; // estabilidad numérica mínima del sesgo

    for (let i = 0; i < n; i++) {
      const sw = sampleWeights ? Math.max(0, sampleWeights[i]) : 1;
      if (sw <= 0) continue;
      const row = X[i];
      let z = theta[d];
      for (let j = 0; j < d; j++) z += row[j] * theta[j];
      const p = sigmoid(z);
      const diff = (sw * (p - y[i])) / wSum;
      const w = (sw * Math.max(1e-9, p * (1 - p))) / wSum;

      for (let j = 0; j < d; j++) {
        const xj = row[j];
        grad[j] += diff * xj;
        for (let k = j; k < d; k++) H[j][k] += w * xj * row[k];
        H[j][d] += w * xj;
      }
      grad[d] += diff;
      H[d][d] += w;
    }

    for (let j = 0; j < d + 1; j++) {
      for (let k = j + 1; k < d + 1; k++) H[k][j] = H[j][k];
    }

    let maxGrad = 0;
    for (let j = 0; j < d + 1; j++) maxGrad = Math.max(maxGrad, Math.abs(grad[j]));
    if (maxGrad < tol) {
      converged = true;
      break;
    }

    const negGrad = grad.map((g) => -g);
    let delta = solveLinearSystem(H, negGrad);
    if (!delta) {
      delta = negGrad;
    } else {
      // Garantizar dirección de descenso
      let dot = 0;
      for (let j = 0; j < d + 1; j++) dot += grad[j] * delta[j];
      if (dot >= 0) delta = negGrad;
    }

    let step = 1;
    let accepted = false;
    let nextLoss = curLoss;
    let nextTheta = theta;
    const dirDeriv = grad.reduce((s, g, j) => s + g * delta![j], 0);
    for (let ls = 0; ls < 18; ls++) {
      const cand = theta.map((t, j) => t + step * delta![j]);
      const candLoss = objectiveLoss(X, y, cand, reg, sampleWeights);
      if (Number.isFinite(candLoss) && candLoss <= curLoss + 1e-4 * step * dirDeriv) {
        nextTheta = cand;
        nextLoss = candLoss;
        accepted = true;
        break;
      }
      step *= 0.5;
    }

    if (!accepted) {
      converged = maxGrad < 1e-4;
      break;
    }
    for (let j = 0; j < d + 1; j++) theta[j] = nextTheta[j];
    const improved = curLoss - nextLoss;
    curLoss = nextLoss;
    if (improved >= 0 && improved < tol * 1e-2) {
      converged = true;
      iter += 1;
      break;
    }
  }

  return {
    weights: theta.slice(0, d),
    bias: theta[d],
    converged,
    iterations: iter,
    finalLoss: curLoss,
  };
}

// -----------------------------------------------------------------------------
// API principal: entrenar, predecir, rankear, evaluar probabilidad, serializar
// -----------------------------------------------------------------------------

export function trainLogisticRecommender(
  trainEntries: readonly EvalDraftEntryWithOrder[],
  config: LogisticFeatureConfig = DEFAULT_LOGISTIC_FEATURE_CONFIG,
  options: LogisticTrainOptions = {}
): LogisticTrainingArtifacts {
  assertNoSealedOverlap(trainEntries, {
    sealedManifestGuard: options.sealedManifestGuard,
    sealedMatchIds: options.sealedMatchIds,
  });
  const seenIds = new Set<string>();
  for (const e of trainEntries) {
    if (seenIds.has(e.id)) {
      throw new Error(`trainLogisticRecommender recibió matchId duplicado (${e.id}): invalida leave-one-out exacto.`);
    }
    seenIds.add(e.id);
  }

  const shrinkage: ShrinkageConfig = {
    kRole: Math.max(1, options.shrinkage?.kRole ?? DEFAULT_SHRINKAGE_CONFIG.kRole),
    kLane: Math.max(1, options.shrinkage?.kLane ?? DEFAULT_SHRINKAGE_CONFIG.kLane),
    kSyn: Math.max(1, options.shrinkage?.kSyn ?? DEFAULT_SHRINKAGE_CONFIG.kSyn),
    kCross: Math.max(1, options.shrinkage?.kCross ?? DEFAULT_SHRINKAGE_CONFIG.kCross),
  };
  const lambda = Math.max(1e-4, options.lambda ?? 10);
  const revealKs = options.revealKs?.length ? options.revealKs : [9];
  const seed = options.seed ?? 20261222;
  const maxIter = options.maxIter ?? 40;
  const tol = options.tol ?? 1e-7;

  const featureNames = getFeatureNames(config);
  const stats = buildLogisticStats(trainEntries, shrinkage.kRole);
  const folds = options.oofFolds && options.oofFolds >= 2 ? Math.floor(options.oofFolds) : 0;
  const foldOf = (id: string): number => { let h = 2166136261; for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h % folds; };
  const foldStats = folds ? Array.from({ length: folds }, (_, f) => buildLogisticStats(trainEntries.filter((e) => foldOf(e.id) !== f), shrinkage.kRole)) : [];

  const rawX: number[][] = [];
  const y: number[] = [];
  const useRecency = typeof options.recencyHalfLifeDays === 'number' && Number.isFinite(options.recencyHalfLifeDays) && options.recencyHalfLifeDays > 0;
  const maxTs = useRecency ? trainEntries.reduce((m, e) => Math.max(m, e.timestampMs), -Infinity) : 0;
  const rowWeights: number[] | undefined = useRecency ? [] : undefined;
  let sawRealOrder = false;

  for (const entry of trainEntries) {
    const entryW = useRecency
      ? Math.pow(0.5, Math.max(0, (maxTs - entry.timestampMs) / 86_400_000) / (options.recencyHalfLifeDays as number))
      : 1;
    for (const rk of revealKs) {
      for (const side of ['BLUE', 'RED'] as const) {
        const slots = side === 'BLUE' ? entry.blue : entry.red;
        const won = side === 'BLUE' ? entry.blueWon : !entry.blueWon;
        for (const role of EVAL_ROLES) {
          const target = slots.find((s) => s.role === role);
          if (!target?.championId) continue;
          const built = buildDraftForObservation(entry, side, role, rk, seed);
          if (built.mode === 'real') sawRealOrder = true;
          const { values } = extractCandidateFeatures(
            folds ? foldStats[foldOf(entry.id)] : stats,
            config,
            shrinkage,
            built.draft,
            side,
            role,
            target.championId,
            folds ? undefined : { won } // leave-one-out exacto (por defecto) o estadísticas fuera de pliegue
          );
          rawX.push(values);
          y.push(won ? 1 : 0);
          if (rowWeights) rowWeights.push(entryW);
        }
      }
    }
  }

  const d = featureNames.length;
  const n = rawX.length;
  const means = new Array<number>(d).fill(0);
  const stds = new Array<number>(d).fill(1);

  if (n > 0) {
    for (const row of rawX) {
      for (let j = 0; j < d; j++) means[j] += row[j];
    }
    for (let j = 0; j < d; j++) means[j] /= n;
    for (let j = 0; j < d; j++) {
      let v = 0;
      for (const row of rawX) {
        const diff = row[j] - means[j];
        v += diff * diff;
      }
      const sd = Math.sqrt(v / n);
      stds[j] = sd > 1e-2 ? sd : 0;
    }
  }

  const stdX = rawX.map((row) =>
    row.map((val, j) => (stds[j] > 1e-2 ? clamp((val - means[j]) / stds[j], -5, 5) : 0))
  );

  const fit = fitRegularizedLogistic(stdX, y, lambda, maxIter, tol, rowWeights);
  const posRate = n > 0 ? y.reduce((a, b) => a + b, 0) / n : 0.5;

  return {
    version: 1,
    featureConfig: { ...config },
    featureNames,
    shrinkage,
    means,
    stds,
    weights: fit.weights,
    bias: fit.bias,
    lambda,
    trainMatchCount: trainEntries.length,
    trainRowCount: n,
    trainPositiveRate: posRate,
    converged: fit.converged,
    iterations: fit.iterations,
    finalLoss: fit.finalLoss,
    pickOrderMode: options.pickOrderMode ?? (sawRealOrder ? 'real' : 'simulated'),
    stats,
    zeroedFeatures: featureNames.filter((_, j) => !(stds[j] > 1e-2)),
  };
}

/**
 * Predicción strictly antifuga para un candidato hipotético colocado en `(side, role)`
 * dado únicamente el tablero visible `draft`. No recibe `entry` ni `blueWon`.
 */
export function predictCandidateWinProb(
  artifacts: LogisticTrainingArtifacts,
  draft: DraftState,
  side: Side,
  role: Role,
  candidateId: string
): CandidatePrediction {
  const { values, support } = extractCandidateFeatures(
    artifacts.stats,
    artifacts.featureConfig,
    artifacts.shrinkage,
    draft,
    side,
    role,
    candidateId
  );
  const standardizedFeatures = values.map((val, j) =>
    artifacts.stds[j] > 1e-2 ? clamp((val - artifacts.means[j]) / artifacts.stds[j], -5, 5) : 0
  );
  let z = artifacts.bias;
  for (let j = 0; j < standardizedFeatures.length; j++) {
    z += artifacts.weights[j] * standardizedFeatures[j];
  }
  const prob = clamp(sigmoid(z), PROB_MIN, PROB_MAX);
  return {
    prob,
    logit: z,
    rawFeatures: values,
    standardizedFeatures,
    featureNames: [...artifacts.featureNames],
    support,
  };
}

export interface RankedCandidateDetail {
  id: string;
  prob: number;
  logit: number;
  support: CandidateSupportInfo;
  /** true si no hay suficiente muestra directa en rol (n < 15) y la estimación descansa mayormente en el prior. */
  lowSupportFallback: boolean;
}

/**
 * Evalúa y ordena de forma transparente todos los candidatos elegibles bajo exactamente el mismo tablero visible.
 * No lee picks futuros ni resultados. Deduplica candidatos conservando el primero.
 */
export function rankCandidatesWithDetails(
  artifacts: LogisticTrainingArtifacts,
  draft: DraftState,
  side: Side,
  role: Role,
  availableCandidates: readonly string[],
  lowSupportThreshold = 15
): RankedCandidateDetail[] {
  const seen = new Set<string>();
  const scored: RankedCandidateDetail[] = [];
  for (const id of availableCandidates) {
    const k = norm(id);
    if (seen.has(k)) continue;
    seen.add(k);
    const pred = predictCandidateWinProb(artifacts, draft, side, role, id);
    scored.push({
      id,
      prob: pred.prob,
      logit: pred.logit,
      support: pred.support,
      lowSupportFallback: pred.support.roleGames < lowSupportThreshold,
    });
  }
  scored.sort((a, b) =>
    b.prob !== a.prob ? b.prob - a.prob : b.support.roleGames !== a.support.roleGames ? b.support.roleGames - a.support.roleGames : a.id.localeCompare(b.id)
  );
  return scored;
}

/**
 * Adapta el modelo logístico a `CandidateRanker`.
 * Importante: ignora `input.entry` completamente para garantizar ausencia de fuga.
 */
export function makeLogisticRanker(
  artifacts: LogisticTrainingArtifacts,
  options: { /** Apagado por defecto. Si es true, los candidatos con poco soporte directo en el rol van al final (orden relativo estable). */ demoteLowSupport?: boolean; lowSupportThreshold?: number } = {}
): CandidateRanker {
  return ({ draft, role, side, availableCandidates }) => {
    const ranked = rankCandidatesWithDetails(artifacts, draft, side, role, availableCandidates, options.lowSupportThreshold ?? 15);
    if (!options.demoteLowSupport) return ranked.map((s) => s.id);
    return [...ranked.filter((s) => !s.lowSupportFallback), ...ranked.filter((s) => s.lowSupportFallback)].map((s) => s.id);
  };
}

/**
 * Evaluación PROBABILÍSTICA estrictamente separada de las métricas de ranking (Δpct / Top-K).
 * Reutiliza brierScore, logLoss, expectedCalibrationError y pairedDiffCI95 de hierarchicalEstimates.ts.
 */
export function evaluateProbabilisticMetrics(
  name: string,
  artifacts: LogisticTrainingArtifacts,
  entries: readonly EvalDraftEntryWithOrder[],
  options: { revealK?: number; bins?: number; seed?: number } = {}
): ProbabilisticEvalReport {
  const revealK = options.revealK ?? 9;
  const numBins = Math.max(2, options.bins ?? 10);
  const seed = options.seed ?? 20261222;
  const probs: number[] = [];
  const outcomes: number[] = [];
  const p0 = clamp(artifacts.trainPositiveRate, LOGIT_EPS, 1 - LOGIT_EPS);
  const constProbs: number[] = [];
  let sawReal = false;

  for (const entry of entries) {
    for (const side of ['BLUE', 'RED'] as const) {
      const slots = side === 'BLUE' ? entry.blue : entry.red;
      const won = side === 'BLUE' ? entry.blueWon : !entry.blueWon;
      for (const role of EVAL_ROLES) {
        const target = slots.find((s) => s.role === role);
        if (!target?.championId) continue;
        const built = buildDraftForObservation(entry, side, role, revealK, seed);
        if (built.mode === 'real') sawReal = true;
        const pred = predictCandidateWinProb(artifacts, built.draft, side, role, target.championId);
        probs.push(pred.prob);
        outcomes.push(won ? 1 : 0);
        constProbs.push(p0);
      }
    }
  }

  const n = probs.length;
  const brier = brierScore(probs, outcomes);
  const ll = logLoss(probs, outcomes);
  const constBrier = brierScore(constProbs, outcomes);
  const constLL = logLoss(constProbs, outcomes);
  const ece = expectedCalibrationError(probs, outcomes, numBins);

  const brierModelArr = probs.map((p, i) => (p - outcomes[i]) ** 2);
  const brierConstArr = constProbs.map((p, i) => (p - outcomes[i]) ** 2);
  const llModelArr = probs.map((p, i) => {
    const c = clamp(p, 1e-15, 1 - 1e-15);
    return -(outcomes[i] * Math.log(c) + (1 - outcomes[i]) * Math.log(1 - c));
  });
  const llConstArr = constProbs.map((p, i) => {
    const c = clamp(p, 1e-15, 1 - 1e-15);
    return -(outcomes[i] * Math.log(c) + (1 - outcomes[i]) * Math.log(1 - c));
  });

  const binCounts = new Array<number>(numBins).fill(0);
  const binSumP = new Array<number>(numBins).fill(0);
  const binSumY = new Array<number>(numBins).fill(0);
  for (let i = 0; i < n; i++) {
    const idx = Math.min(numBins - 1, Math.floor(clamp(probs[i], 0, 1) * numBins));
    binCounts[idx] += 1;
    binSumP[idx] += probs[i];
    binSumY[idx] += outcomes[i];
  }
  const bins: CalibrationBin[] = [];
  for (let b = 0; b < numBins; b++) {
    const c = binCounts[b];
    bins.push({
      binIndex: b,
      low: b / numBins,
      high: (b + 1) / numBins,
      count: c,
      meanPred: c > 0 ? binSumP[b] / c : NaN,
      obsRate: c > 0 ? binSumY[b] / c : NaN,
    });
  }

  return {
    name,
    n,
    matches: entries.length,
    positiveRate: n > 0 ? outcomes.reduce((a, b) => a + b, 0) / n : NaN,
    brier,
    logLoss: ll,
    constantBaselineBrier: constBrier,
    constantBaselineLogLoss: constLL,
    brierDiffVsConstant: pairedDiffCI95(brierModelArr, brierConstArr),
    logLossDiffVsConstant: pairedDiffCI95(llModelArr, llConstArr),
    ece,
    bins,
    revealK,
    pickOrderMode: sawReal ? 'real' : 'simulated',
    note: 'Métricas probabilísticas ASOCIACIONALES (separadas de Δpct y Top-K). Valores negativos en DiffVsConstant indican mejora sobre p0.',
  };
}

/**
 * Selección interna temporal de λ (NUNCA usar el conjunto sellado).
 * Divide `trainEntries` cronológicamente en innerTrain / innerVal.
 */
export function selectLambdaTemporalCV(
  trainEntries: readonly EvalDraftEntryWithOrder[],
  config: LogisticFeatureConfig,
  lambdas: readonly number[] = [0.1, 1, 10, 100],
  options: {
    innerTrainFrac?: number;
    revealK?: number;
    /** Mismas opciones de entrenamiento que `trainLogisticRecommender` para que λ se elija con la codificación que se usará. */
    oofFolds?: number;
    trainRevealKs?: readonly number[];
    shrinkage?: Partial<ShrinkageConfig>;
    sealedManifestGuard?: SealedManifest;
    sealedMatchIds?: readonly string[] | ReadonlySet<string>;
  } = {}
): { bestLambda: number; results: Array<{ lambda: number; valLogLoss: number; valBrier: number; valEce: number; converged: boolean }> } {
  assertNoSealedOverlap(trainEntries, {
    sealedManifestGuard: options.sealedManifestGuard,
    sealedMatchIds: options.sealedMatchIds,
  });
  const frac = clamp(options.innerTrainFrac ?? 0.75, 0.3, 0.9);
  const sorted = [...trainEntries].sort((a, b) =>
    a.timestampMs !== b.timestampMs ? a.timestampMs - b.timestampMs : a.id.localeCompare(b.id)
  );
  const cut = Math.max(1, Math.min(sorted.length - 1, Math.floor(sorted.length * frac)));
  const innerTrain = sorted.slice(0, cut);
  const innerVal = sorted.slice(cut);
  const revealK = options.revealK ?? 9;

  const results = lambdas.map((lambda) => {
    const model = trainLogisticRecommender(innerTrain, config, {
      lambda,
      shrinkage: options.shrinkage,
      revealKs: options.trainRevealKs?.length ? options.trainRevealKs : [revealK],
      oofFolds: options.oofFolds,
      sealedManifestGuard: options.sealedManifestGuard,
      sealedMatchIds: options.sealedMatchIds,
    });
    const probRep = evaluateProbabilisticMetrics(`cv_lambda_${lambda}`, model, innerVal, { revealK });
    return {
      lambda,
      valLogLoss: probRep.logLoss,
      valBrier: probRep.brier,
      valEce: probRep.ece,
      converged: model.converged,
    };
  });

  const best = [...results].sort((a, b) =>
    (Number.isFinite(a.valLogLoss) ? a.valLogLoss : Infinity) -
    (Number.isFinite(b.valLogLoss) ? b.valLogLoss : Infinity)
  )[0];
  return { bestLambda: best?.lambda ?? 10, results };
}

export function serializeLogisticModel(artifacts: LogisticTrainingArtifacts): SerializedLogisticModel {
  const sortMap = (m: Map<string, { games: number; wins: number }>): Array<[string, number, number]> =>
    [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, v.games, v.wins]);
  return {
    version: 1,
    featureConfig: { ...artifacts.featureConfig },
    featureNames: [...artifacts.featureNames],
    shrinkage: { ...artifacts.shrinkage },
    means: [...artifacts.means],
    stds: [...artifacts.stds],
    weights: [...artifacts.weights],
    bias: artifacts.bias,
    lambda: artifacts.lambda,
    trainMatchCount: artifacts.trainMatchCount,
    trainRowCount: artifacts.trainRowCount,
    trainPositiveRate: artifacts.trainPositiveRate,
    converged: artifacts.converged,
    iterations: artifacts.iterations,
    finalLoss: artifacts.finalLoss,
    pickOrderMode: artifacts.pickOrderMode,
    roleEntries: sortMap(artifacts.stats.roleStats.entries),
    priorGames: artifacts.stats.roleStats.priorGames,
    priorWinRate: artifacts.stats.roleStats.priorWinRate,
    laneEntries: sortMap(artifacts.stats.pairStats.lane),
    synergyEntries: sortMap(artifacts.stats.pairStats.synergy),
    crossEntries: sortMap(artifacts.stats.crossEnemy),
  };
}

export function deserializeLogisticModel(data: SerializedLogisticModel): LogisticTrainingArtifacts {
  const toMap = (rows: Array<[string, number, number]>) =>
    new Map(rows.map(([k, games, wins]) => [k, { games, wins }]));
  return {
    version: data.version,
    featureConfig: { ...data.featureConfig },
    featureNames: [...data.featureNames],
    shrinkage: { ...data.shrinkage },
    means: [...data.means],
    stds: [...data.stds],
    weights: [...data.weights],
    bias: data.bias,
    lambda: data.lambda,
    trainMatchCount: data.trainMatchCount,
    trainRowCount: data.trainRowCount,
    trainPositiveRate: data.trainPositiveRate,
    converged: data.converged,
    iterations: data.iterations,
    finalLoss: data.finalLoss,
    pickOrderMode: data.pickOrderMode,
    stats: {
      roleStats: {
        entries: toMap(data.roleEntries),
        priorGames: data.priorGames,
        priorWinRate: data.priorWinRate,
      },
      pairStats: {
        lane: toMap(data.laneEntries),
        synergy: toMap(data.synergyEntries),
      },
      crossEnemy: toMap(data.crossEntries),
    },
  };
}
