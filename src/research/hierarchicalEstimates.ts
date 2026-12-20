/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * H2 + H4 + H5 — Estimadores jerárquicos con contracción (Empirical Bayes),
 * residuales de par sin doble conteo, decaimiento temporal/por parche,
 * calibración de probabilidad (Platt / isotónica) y métricas de evaluación.
 *
 * Pre-registro y criterios de falsación: ver docs/research_signals.md.
 * Puro y determinista: sin red, sin aleatoriedad, sin efectos secundarios.
 */

export interface MatchRecord {
  /** Claves del lado azul (ej. "Aatrox|TOP"). */
  blueKeys: readonly string[];
  /** Claves del lado rojo (ej. "Ornn|TOP"). */
  redKeys: readonly string[];
  blueWon: boolean;
  weight?: number;
  patch?: string;
  timestampMs?: number;
}

export interface HierarchicalFitOptions {
  /** Fuerza de contracción del nivel campeón-rol hacia la media de su rol. */
  kChamp?: number;
  /** Fuerza de contracción de los residuales de par (ALLY/ENEMY) hacia 0. */
  kPair?: number;
  /** Fuerza de contracción de la media de rol hacia 0. */
  kRole?: number;
  /** Límite máximo de |theta(a) ± theta(b)| al descontar fuerza individual del par. */
  expectedDeltaClamp?: number;
  /** Función opcional para ponderar partidas (ej. H4 patch/recency decay). */
  weightFn?: (record: MatchRecord) => number;
}

export interface AggregateBucket {
  sumWeight: number;
  sumResidual: number;
}

export interface HierarchicalModel {
  blueBaseRate: number;
  totalWeight: number;
  matchCount: number;
  kChamp: number;
  kPair: number;
  kRole: number;
  expectedDeltaClamp: number;
  roleMeans: Map<string, number>;
  roleStats: Map<string, AggregateBucket>;
  champStats: Map<string, AggregateBucket>;
  champStrength: Map<string, number>;
  allyPairStats: Map<string, AggregateBucket>;
  allyPairResiduals: Map<string, number>;
  enemyPairStats: Map<string, AggregateBucket>;
  enemyPairResiduals: Map<string, number>;
}

export interface LeaveOneOutContext {
  won: boolean;
  isBlue: boolean;
  weight?: number;
}

export interface PairLeaveOneOutContext extends LeaveOneOutContext {
  /** Para ALLY: otro campeón del mismo lado; para ENEMY: clave rival en el match dejado fuera. */
  partnerKey?: string;
}

export interface HierarchicalScoreOptions {
  /** Escala sobre la suma de fuerzas individuales (default 1.0). */
  champScale?: number;
  /** Escala sobre los residuales aliados (default 0.5). */
  allyPairScale?: number;
  /** Escala sobre los residuales enemigos (default 0.5). */
  enemyPairScale?: number;
  /** Límite inferior/superior de probabilidad devuelta (default [0.02, 0.98]). */
  minProb?: number;
  maxProb?: number;
}

export interface CombinedWeightOptions {
  targetPatch?: string;
  targetTimestampMs?: number;
  patchDecayFactor?: number;
  halfLifeDays?: number;
  minWeight?: number;
  maxWeight?: number;
}

export interface PlattModel {
  a: number;
  b: number;
  useLogit: boolean;
  eps: number;
}

export interface PlattFitOptions {
  useLogit?: boolean;
  eps?: number;
  /** Regularización L2 ligera hacia a=1 (o 0 si no logit) y b=0 para estabilidad. */
  l2?: number;
  maxIter?: number;
  tol?: number;
}

export interface IsotonicBlock {
  minScore: number;
  maxScore: number;
  value: number;
  weight: number;
}

export interface IsotonicModel {
  blocks: IsotonicBlock[];
  eps: number;
}

export interface PairedDiffCI {
  meanDiff: number;
  se: number;
  ciLow: number;
  ciHigh: number;
  n: number;
}

const DEFAULT_K_CHAMP = 40;
const DEFAULT_K_PAIR = 80;
const DEFAULT_K_ROLE = 100;
const DEFAULT_DELTA_CLAMP = 0.45;
const MS_PER_DAY = 86_400_000;

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

function sigmoid(z: number): number {
  if (z >= 35) return 1;
  if (z <= -35) return 0;
  return 1 / (1 + Math.exp(-z));
}

function logit(p: number, eps = 1e-6): number {
  const c = clamp(p, eps, 1 - eps);
  return Math.log(c / (1 - c));
}

function safeWeight(w: number | undefined): number {
  if (w === undefined || !Number.isFinite(w) || w <= 0) return 1;
  return w;
}

export function normalizeSlotKey(key: string): string {
  const trimmed = key.trim();
  const sep = trimmed.indexOf('|');
  if (sep < 0) return trimmed;
  return `${trimmed.slice(0, sep).trim()}|${trimmed.slice(sep + 1).trim().toUpperCase()}`;
}

export function parseChampionRoleKey(key: string): { championId: string; role: string } {
  const normalized = normalizeSlotKey(key);
  const sep = normalized.indexOf('|');
  if (sep < 0) return { championId: normalized, role: 'UNKNOWN' };
  return {
    championId: normalized.slice(0, sep),
    role: normalized.slice(sep + 1) || 'UNKNOWN',
  };
}

export function canonicalAllyPairKey(keyA: string, keyB: string): string {
  const a = normalizeSlotKey(keyA);
  const b = normalizeSlotKey(keyB);
  return a <= b ? `${a}||${b}` : `${b}||${a}`;
}

export function directionalEnemyPairKey(keyA: string, keyB: string): string {
  const a = normalizeSlotKey(keyA);
  const b = normalizeSlotKey(keyB);
  return `${a}>>${b}`;
}

function addBucket(map: Map<string, AggregateBucket>, key: string, w: number, residual: number): void {
  const cur = map.get(key);
  if (cur) {
    cur.sumWeight += w;
    cur.sumResidual += w * residual;
  } else {
    map.set(key, { sumWeight: w, sumResidual: w * residual });
  }
}

// -----------------------------------------------------------------------------
// H2 — Estimadores jerárquicos y residuales de par
// -----------------------------------------------------------------------------

/**
 * Estima la fuerza de contracción K (prior pseudo-counts) por método de momentos
 * Empirical Bayes a partir de grupos con media residual estimada.
 */
export function estimatePriorStrength(
  buckets: Iterable<AggregateBucket>,
  fallbackK = DEFAULT_K_CHAMP,
  minK = 5,
  maxK = 500
): number {
  const valid: Array<{ mean: number; n: number; varWithin: number }> = [];
  for (const b of buckets) {
    if (b.sumWeight >= 5) {
      const mean = b.sumResidual / b.sumWeight;
      // Para residuales Bernoulli centrados, varianza muestral ≈ 0.25 / n.
      valid.push({ mean, n: b.sumWeight, varWithin: 0.25 / b.sumWeight });
    }
  }
  if (valid.length < 3) return fallbackK;

  const avgMean = valid.reduce((acc, v) => acc + v.mean, 0) / valid.length;
  const totalVar =
    valid.reduce((acc, v) => acc + (v.mean - avgMean) ** 2, 0) / (valid.length - 1);
  const avgVarWithin = valid.reduce((acc, v) => acc + v.varWithin, 0) / valid.length;
  const tau2 = totalVar - avgVarWithin;
  if (!Number.isFinite(tau2) || tau2 <= 1e-6) return maxK;
  return clamp(0.25 / tau2, minK, maxK);
}

/**
 * Ajusta el modelo jerárquico H2 en 4 pasadas:
 *   0) Tasa base de victoria azul (`blueBaseRate`).
 *   1) Medias residuales por rol (`roleMeans`) contraídas hacia 0.
 *   2) Fuerzas campeón-rol (`champStrength`) contraídas hacia `roleMeans[role]`.
 *   3) Residuales de par `ALLY` y `ENEMY` descontando fuerza individual y contraídos hacia 0.
 */
export function fitHierarchicalModel(
  records: readonly MatchRecord[],
  options: HierarchicalFitOptions = {}
): HierarchicalModel {
  const kChamp = Math.max(1e-6, options.kChamp ?? DEFAULT_K_CHAMP);
  const kPair = Math.max(1e-6, options.kPair ?? DEFAULT_K_PAIR);
  const kRole = Math.max(1e-6, options.kRole ?? DEFAULT_K_ROLE);
  const expectedDeltaClamp = clamp(options.expectedDeltaClamp ?? DEFAULT_DELTA_CLAMP, 0.05, 0.49);

  const weights: number[] = records.map(r => {
    const base = safeWeight(r.weight);
    const extra = options.weightFn ? options.weightFn(r) : 1;
    return Number.isFinite(extra) && extra > 0 ? base * extra : 0;
  });

  // Nivel 0: tasa base azul
  let totalWeight = 0;
  let blueWinsWeighted = 0;
  for (let i = 0; i < records.length; i++) {
    const w = weights[i];
    if (w <= 0) continue;
    totalWeight += w;
    if (records[i].blueWon) blueWinsWeighted += w;
  }
  const blueBaseRate =
    totalWeight > 0 ? clamp(blueWinsWeighted / totalWeight, 0.05, 0.95) : 0.5;

  // Nivel 1 y 2: estadísticas por rol y por campeón-rol
  const roleStats = new Map<string, AggregateBucket>();
  const champStats = new Map<string, AggregateBucket>();

  for (let i = 0; i < records.length; i++) {
    const w = weights[i];
    if (w <= 0) continue;
    const rec = records[i];
    const blueRes = (rec.blueWon ? 1 : 0) - blueBaseRate;
    const redRes = (rec.blueWon ? 0 : 1) - (1 - blueBaseRate);

    for (const rawKey of rec.blueKeys) {
      if (!rawKey) continue;
      const key = normalizeSlotKey(rawKey);
      const { role } = parseChampionRoleKey(key);
      addBucket(roleStats, role, w, blueRes);
      addBucket(champStats, key, w, blueRes);
    }
    for (const rawKey of rec.redKeys) {
      if (!rawKey) continue;
      const key = normalizeSlotKey(rawKey);
      const { role } = parseChampionRoleKey(key);
      addBucket(roleStats, role, w, redRes);
      addBucket(champStats, key, w, redRes);
    }
  }

  const roleMeans = new Map<string, number>();
  for (const [role, b] of roleStats.entries()) {
    roleMeans.set(role, b.sumResidual / (b.sumWeight + kRole));
  }

  const champStrength = new Map<string, number>();
  for (const [key, b] of champStats.entries()) {
    const { role } = parseChampionRoleKey(key);
    const prior = roleMeans.get(role) ?? 0;
    champStrength.set(key, (b.sumResidual + kChamp * prior) / (b.sumWeight + kChamp));
  }

  // Nivel 3: residuales de par (sin doble conteo de fuerza individual)
  const allyPairStats = new Map<string, AggregateBucket>();
  const enemyPairStats = new Map<string, AggregateBucket>();

  for (let i = 0; i < records.length; i++) {
    const w = weights[i];
    if (w <= 0) continue;
    const rec = records[i];
    const blueRes = (rec.blueWon ? 1 : 0) - blueBaseRate;
    const redRes = (rec.blueWon ? 0 : 1) - (1 - blueBaseRate);

    const blueNorm = rec.blueKeys.filter(Boolean).map(normalizeSlotKey);
    const redNorm = rec.redKeys.filter(Boolean).map(normalizeSlotKey);

    // Pares aliados (azul y rojo)
    for (let a = 0; a < blueNorm.length; a++) {
      const ka = blueNorm[a];
      const ta = champStrength.get(ka) ?? 0;
      for (let b = a + 1; b < blueNorm.length; b++) {
        const kb = blueNorm[b];
        if (ka === kb) continue;
        const tb = champStrength.get(kb) ?? 0;
        const expected = clamp(ta + tb, -expectedDeltaClamp, expectedDeltaClamp);
        addBucket(allyPairStats, canonicalAllyPairKey(ka, kb), w, blueRes - expected);
      }
    }
    for (let a = 0; a < redNorm.length; a++) {
      const ka = redNorm[a];
      const ta = champStrength.get(ka) ?? 0;
      for (let b = a + 1; b < redNorm.length; b++) {
        const kb = redNorm[b];
        if (ka === kb) continue;
        const tb = champStrength.get(kb) ?? 0;
        const expected = clamp(ta + tb, -expectedDeltaClamp, expectedDeltaClamp);
        addBucket(allyPairStats, canonicalAllyPairKey(ka, kb), w, redRes - expected);
      }
    }

    // Pares enemigos (simétricos: residual(a>>b) = -residual(b>>a))
    for (const ka of blueNorm) {
      const ta = champStrength.get(ka) ?? 0;
      for (const kb of redNorm) {
        const tb = champStrength.get(kb) ?? 0;
        const expectedBlueVsRed = clamp(ta - tb, -expectedDeltaClamp, expectedDeltaClamp);
        const residual = blueRes - expectedBlueVsRed;
        addBucket(enemyPairStats, directionalEnemyPairKey(ka, kb), w, residual);
        addBucket(enemyPairStats, directionalEnemyPairKey(kb, ka), w, -residual);
      }
    }
  }

  const allyPairResiduals = new Map<string, number>();
  for (const [pk, b] of allyPairStats.entries()) {
    allyPairResiduals.set(pk, b.sumResidual / (b.sumWeight + kPair));
  }

  const enemyPairResiduals = new Map<string, number>();
  for (const [pk, b] of enemyPairStats.entries()) {
    enemyPairResiduals.set(pk, b.sumResidual / (b.sumWeight + kPair));
  }

  return {
    blueBaseRate,
    totalWeight,
    matchCount: records.length,
    kChamp,
    kPair,
    kRole,
    expectedDeltaClamp,
    roleMeans,
    roleStats,
    champStats,
    champStrength,
    allyPairStats,
    allyPairResiduals,
    enemyPairStats,
    enemyPairResiduals,
  };
}

/**
 * Devuelve la fuerza estimada campeón-rol contraída hacia la media del rol.
 * Soporta `leaveOneOut` exacto para evitar autofuga en diagnósticos internos.
 */
export function estimateChampionStrength(
  model: HierarchicalModel,
  rawKey: string,
  options: { leaveOneOut?: LeaveOneOutContext } = {}
): number {
  const key = normalizeSlotKey(rawKey);
  const { role } = parseChampionRoleKey(key);
  const b = model.champStats.get(key);
  let sumW = b?.sumWeight ?? 0;
  let sumR = b?.sumResidual ?? 0;
  let prior = model.roleMeans.get(role) ?? 0;

  if (options.leaveOneOut) {
    const loo = options.leaveOneOut;
    const w = safeWeight(loo.weight);
    const pSide = loo.isBlue ? model.blueBaseRate : 1 - model.blueBaseRate;
    const r = (loo.won ? 1 : 0) - pSide;
    sumW = Math.max(0, sumW - w);
    sumR = sumW === 0 ? 0 : sumR - w * r;

    const rb = model.roleStats.get(role);
    if (rb) {
      const rSumW = Math.max(0, rb.sumWeight - w);
      const rSumR = rSumW === 0 ? 0 : rb.sumResidual - w * r;
      prior = rSumR / (rSumW + model.kRole);
    }
  }

  return (sumR + model.kChamp * prior) / (sumW + model.kChamp);
}

/**
 * Devuelve el residual de sinergia aliada (a, b) más allá de θ(a) + θ(b),
 * contraído hacia 0 con `kPair`.
 */
export function estimateAllyPairResidual(
  model: HierarchicalModel,
  keyA: string,
  keyB: string,
  options: { leaveOneOut?: LeaveOneOutContext } = {}
): number {
  const a = normalizeSlotKey(keyA);
  const b = normalizeSlotKey(keyB);
  if (a === b) return 0;

  const pk = canonicalAllyPairKey(a, b);
  const bucket = model.allyPairStats.get(pk);
  if (!bucket) return 0;

  if (!options.leaveOneOut) {
    return model.allyPairResiduals.get(pk) ?? 0;
  }

  const loo = options.leaveOneOut;
  const w = safeWeight(loo.weight);
  const pSide = loo.isBlue ? model.blueBaseRate : 1 - model.blueBaseRate;
  const ta = model.champStrength.get(a) ?? 0;
  const tb = model.champStrength.get(b) ?? 0;
  const expected = clamp(ta + tb, -model.expectedDeltaClamp, model.expectedDeltaClamp);
  const obsResidual = (loo.won ? 1 : 0) - pSide - expected;

  const adjW = Math.max(0, bucket.sumWeight - w);
  const adjR = adjW === 0 ? 0 : bucket.sumResidual - w * obsResidual;
  return adjR / (adjW + model.kPair);
}

/**
 * Devuelve el residual de enfrentamiento enemigo (a vs b) visto desde `a`
 * más allá de θ(a) - θ(b), contraído hacia 0 con `kPair`.
 * Garantiza antisimetría: f(a, b) = -f(b, a).
 */
export function estimateEnemyPairResidual(
  model: HierarchicalModel,
  keyA: string,
  keyB: string,
  options: { leaveOneOut?: LeaveOneOutContext } = {}
): number {
  const a = normalizeSlotKey(keyA);
  const b = normalizeSlotKey(keyB);
  const pk = directionalEnemyPairKey(a, b);
  const bucket = model.enemyPairStats.get(pk);
  if (!bucket) return 0;

  if (!options.leaveOneOut) {
    return model.enemyPairResiduals.get(pk) ?? 0;
  }

  const loo = options.leaveOneOut;
  const w = safeWeight(loo.weight);
  const pSide = loo.isBlue ? model.blueBaseRate : 1 - model.blueBaseRate;
  const ta = model.champStrength.get(a) ?? 0;
  const tb = model.champStrength.get(b) ?? 0;
  const expected = clamp(ta - tb, -model.expectedDeltaClamp, model.expectedDeltaClamp);
  const obsResidual = (loo.won ? 1 : 0) - pSide - expected;

  const adjW = Math.max(0, bucket.sumWeight - w);
  const adjR = adjW === 0 ? 0 : bucket.sumResidual - w * obsResidual;
  return adjR / (adjW + model.kPair);
}

/**
 * Predice la probabilidad de victoria azul combinando tasa base + fuerzas
 * individuales jerárquicas + residuales aliados y enemigos.
 */
export function scoreDraftHierarchical(
  model: HierarchicalModel,
  blueKeys: readonly string[],
  redKeys: readonly string[],
  options: HierarchicalScoreOptions = {}
): number {
  const champScale = options.champScale ?? 1.0;
  const allyPairScale = options.allyPairScale ?? 0.5;
  const enemyPairScale = options.enemyPairScale ?? 0.5;
  const minProb = options.minProb ?? 0.02;
  const maxProb = options.maxProb ?? 0.98;

  const blueNorm = blueKeys.filter(Boolean).map(normalizeSlotKey);
  const redNorm = redKeys.filter(Boolean).map(normalizeSlotKey);

  let champDiff = 0;
  for (const k of blueNorm) champDiff += estimateChampionStrength(model, k);
  for (const k of redNorm) champDiff -= estimateChampionStrength(model, k);

  let allyDiff = 0;
  for (let i = 0; i < blueNorm.length; i++) {
    for (let j = i + 1; j < blueNorm.length; j++) {
      allyDiff += estimateAllyPairResidual(model, blueNorm[i], blueNorm[j]);
    }
  }
  for (let i = 0; i < redNorm.length; i++) {
    for (let j = i + 1; j < redNorm.length; j++) {
      allyDiff -= estimateAllyPairResidual(model, redNorm[i], redNorm[j]);
    }
  }

  let enemyDiff = 0;
  for (const kb of blueNorm) {
    for (const kr of redNorm) {
      enemyDiff += estimateEnemyPairResidual(model, kb, kr);
    }
  }

  // Conversión en escala de log-odds alrededor de la tasa base azul.
  const baseLogit = logit(model.blueBaseRate, 1e-4);
  const deltaProb =
    champScale * champDiff + allyPairScale * allyDiff + enemyPairScale * enemyDiff;
  // Derivada de sigmoid en 0.5 es 0.25 -> factor 4 mapea Δprob pequeño a Δlogit.
  return clamp(sigmoid(baseLogit + 4 * deltaProb), minProb, maxProb);
}

// -----------------------------------------------------------------------------
// H4 — Decaimiento por parche y recencia temporal
// -----------------------------------------------------------------------------

/**
 * Parsea cadenas de parche ("16.24", "16.24.1") a un entero ordinalcomparable
 * (`major * 100 + minor`). Devuelve `null` si el formato no es reconocible.
 */
export function parsePatchNumber(patch: string | undefined | null): number | null {
  if (!patch || typeof patch !== 'string') return null;
  const match = patch.trim().match(/^(\d+)\.(\d+)/);
  if (!match) return null;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  if (!Number.isFinite(major) || !Number.isFinite(minor)) return null;
  return major * 100 + minor;
}

/**
 * Peso de decaimiento exponencial por distancia entre parches.
 */
export function patchDecayWeight(
  samplePatch: string | undefined | null,
  targetPatch: string | undefined | null,
  decayPerPatch = 0.7
): number {
  const s = parsePatchNumber(samplePatch);
  const t = parsePatchNumber(targetPatch);
  if (s === null || t === null) return 1;
  const factor = clamp(decayPerPatch, 0.01, 1);
  const dist = Math.abs(t - s);
  return Math.pow(factor, dist);
}

/**
 * Peso de recencia exponencial por vida media en días (`halfLifeDays`).
 */
export function recencyWeight(ageDays: number, halfLifeDays = 14): number {
  if (!Number.isFinite(ageDays) || ageDays <= 0) return 1;
  if (!Number.isFinite(halfLifeDays) || halfLifeDays <= 0) return 1;
  return Math.pow(0.5, ageDays / halfLifeDays);
}

/**
 * Combina decaimiento por parche y recencia temporal con cotas finitas.
 */
export function combinedSampleWeight(
  sample: { patch?: string; timestampMs?: number },
  options: CombinedWeightOptions = {}
): number {
  let w = 1;
  if (options.targetPatch && sample.patch) {
    w *= patchDecayWeight(sample.patch, options.targetPatch, options.patchDecayFactor ?? 0.7);
  }
  if (
    typeof options.targetTimestampMs === 'number' &&
    Number.isFinite(options.targetTimestampMs) &&
    typeof sample.timestampMs === 'number' &&
    Number.isFinite(sample.timestampMs)
  ) {
    const ageDays = Math.max(0, (options.targetTimestampMs - sample.timestampMs) / MS_PER_DAY);
    w *= recencyWeight(ageDays, options.halfLifeDays ?? 14);
  }
  const minW = options.minWeight ?? 0;
  const maxW = options.maxWeight ?? 1;
  return clamp(w, minW, maxW);
}

// -----------------------------------------------------------------------------
// H5 — Calibración de probabilidad (Platt / Isotónica)
// -----------------------------------------------------------------------------

/**
 * Ajusta calibración logística Platt: `p = sigmoid(a * x + b)`,
 * donde `x = logit(score)` si `useLogit=true` (por defecto).
 * Usa IRLS / Newton-Raphson con regularización L2 ligera para evitar divergencia.
 */
export function fitPlattCalibration(
  scores: readonly number[],
  outcomes: readonly (boolean | number)[],
  options: PlattFitOptions = {}
): PlattModel {
  const n = Math.min(scores.length, outcomes.length);
  const useLogit = options.useLogit ?? true;
  const eps = options.eps ?? 1e-6;
  const l2 = options.l2 ?? 1e-2;
  const maxIter = options.maxIter ?? 50;
  const tol = options.tol ?? 1e-7;

  if (n < 2) {
    return { a: useLogit ? 1 : 0, b: 0, useLogit, eps };
  }

  let meanY = 0;
  const xs = new Array<number>(n);
  const ys = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    xs[i] = useLogit ? logit(scores[i], eps) : (Number.isFinite(scores[i]) ? scores[i] : 0);
    ys[i] = outcomes[i] === true || outcomes[i] === 1 ? 1 : 0;
    meanY += ys[i];
  }
  meanY = clamp(meanY / n, eps, 1 - eps);

  let a = useLogit ? 1 : 0;
  let b = logit(meanY, eps);
  const aPrior = useLogit ? 0 : 0;

  for (let iter = 0; iter < maxIter; iter++) {
    let gA = l2 * (a - aPrior);
    let gB = l2 * b;
    let hAA = l2;
    let hAB = 0;
    let hBB = l2;

    for (let i = 0; i < n; i++) {
      const p = sigmoid(a * xs[i] + b);
      const diff = p - ys[i];
      const w = Math.max(1e-9, p * (1 - p));
      gA += diff * xs[i];
      gB += diff;
      hAA += w * xs[i] * xs[i];
      hAB += w * xs[i];
      hBB += w;
    }

    const det = hAA * hBB - hAB * hAB;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12) break;

    const stepA = (hBB * gA - hAB * gB) / det;
    const stepB = (-hAB * gA + hAA * gB) / det;

    a -= clamp(stepA, -5, 5);
    b -= clamp(stepB, -5, 5);

    if (Math.abs(stepA) < tol && Math.abs(stepB) < tol) break;
  }

  return {
    a: Number.isFinite(a) ? a : 0,
    b: Number.isFinite(b) ? b : logit(meanY, eps),
    useLogit,
    eps,
  };
}

export function applyPlattCalibration(model: PlattModel, score: number): number {
  const x = model.useLogit ? logit(score, model.eps) : (Number.isFinite(score) ? score : 0);
  return clamp(sigmoid(model.a * x + model.b), model.eps, 1 - model.eps);
}

/**
 * Calibración isotónica exacta mediante Pool Adjacent Violators (PAV).
 * Produce una función no decreciente acotada en `[eps, 1 - eps]`.
 */
export function fitIsotonicCalibration(
  scores: readonly number[],
  outcomes: readonly (boolean | number)[],
  eps = 1e-4
): IsotonicModel {
  const n = Math.min(scores.length, outcomes.length);
  if (n === 0) {
    return { blocks: [{ minScore: -Infinity, maxScore: Infinity, value: 0.5, weight: 1 }], eps };
  }

  const pts: Array<{ s: number; y: number }> = [];
  for (let i = 0; i < n; i++) {
    pts.push({
      s: Number.isFinite(scores[i]) ? scores[i] : 0.5,
      y: outcomes[i] === true || outcomes[i] === 1 ? 1 : 0,
    });
  }
  pts.sort((p, q) => p.s - q.s);

  const stack: IsotonicBlock[] = [];
  for (const pt of pts) {
    const prev = stack[stack.length - 1];
    if (prev && prev.maxScore === pt.s) {
      const w = prev.weight + 1;
      prev.value = (prev.value * prev.weight + pt.y) / w;
      prev.weight = w;
    } else {
      stack.push({ minScore: pt.s, maxScore: pt.s, value: pt.y, weight: 1 });
    }

    while (stack.length >= 2) {
      const last = stack[stack.length - 1];
      const before = stack[stack.length - 2];
      if (before.value > last.value) {
        const w = before.weight + last.weight;
        before.value = (before.value * before.weight + last.value * last.weight) / w;
        before.maxScore = last.maxScore;
        before.weight = w;
        stack.pop();
      } else {
        break;
      }
    }
  }

  for (const blk of stack) {
    blk.value = clamp(blk.value, eps, 1 - eps);
  }
  return { blocks: stack, eps };
}

export function applyIsotonicCalibration(model: IsotonicModel, score: number): number {
  const blocks = model.blocks;
  if (blocks.length === 0) return 0.5;
  const s = Number.isFinite(score) ? score : 0.5;
  if (s <= blocks[0].minScore) return blocks[0].value;
  const last = blocks[blocks.length - 1];
  if (s >= last.maxScore) return last.value;

  for (let i = 0; i < blocks.length; i++) {
    const blk = blocks[i];
    if (s <= blk.maxScore) {
      if (s >= blk.minScore || i === 0) return blk.value;
      const prev = blocks[i - 1];
      const span = blk.minScore - prev.maxScore;
      if (span <= 0) return 0.5 * (prev.value + blk.value);
      const t = (s - prev.maxScore) / span;
      return clamp(prev.value + t * (blk.value - prev.value), model.eps, 1 - model.eps);
    }
  }
  return last.value;
}

// -----------------------------------------------------------------------------
// Métricas de evaluación (Brier, log loss, ECE, IC95% pareado)
// -----------------------------------------------------------------------------

export function brierScore(
  probs: readonly number[],
  outcomes: readonly (boolean | number)[]
): number {
  const n = Math.min(probs.length, outcomes.length);
  if (n === 0) return NaN;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const y = outcomes[i] === true || outcomes[i] === 1 ? 1 : 0;
    const d = clamp(probs[i], 0, 1) - y;
    sum += d * d;
  }
  return sum / n;
}

export function logLoss(
  probs: readonly number[],
  outcomes: readonly (boolean | number)[],
  eps = 1e-15
): number {
  const n = Math.min(probs.length, outcomes.length);
  if (n === 0) return NaN;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const p = clamp(probs[i], eps, 1 - eps);
    const y = outcomes[i] === true || outcomes[i] === 1 ? 1 : 0;
    sum += -(y * Math.log(p) + (1 - y) * Math.log(1 - p));
  }
  return sum / n;
}

export function expectedCalibrationError(
  probs: readonly number[],
  outcomes: readonly (boolean | number)[],
  bins = 10
): number {
  const n = Math.min(probs.length, outcomes.length);
  if (n === 0 || bins <= 0) return NaN;

  const counts = new Array<number>(bins).fill(0);
  const sumP = new Array<number>(bins).fill(0);
  const sumY = new Array<number>(bins).fill(0);

  for (let i = 0; i < n; i++) {
    const p = clamp(probs[i], 0, 1);
    const y = outcomes[i] === true || outcomes[i] === 1 ? 1 : 0;
    const idx = Math.min(bins - 1, Math.floor(p * bins));
    counts[idx] += 1;
    sumP[idx] += p;
    sumY[idx] += y;
  }

  let ece = 0;
  for (let b = 0; b < bins; b++) {
    if (counts[b] === 0) continue;
    ece += (counts[b] / n) * Math.abs(sumP[b] / counts[b] - sumY[b] / counts[b]);
  }
  return ece;
}

/**
 * Intervalo de confianza pareado del 95% para la diferencia media `lossA - lossB`.
 * Para pérdidas (Brier/log loss), `meanDiff < 0` indica que A mejora a B.
 */
export function pairedDiffCI95(
  lossA: readonly number[],
  lossB: readonly number[]
): PairedDiffCI {
  const n = Math.min(lossA.length, lossB.length);
  if (n === 0) return { meanDiff: NaN, se: NaN, ciLow: NaN, ciHigh: NaN, n: 0 };

  let mean = 0;
  for (let i = 0; i < n; i++) {
    mean += lossA[i] - lossB[i];
  }
  mean /= n;

  if (n < 2) {
    return { meanDiff: mean, se: 0, ciLow: mean, ciHigh: mean, n };
  }

  let varSum = 0;
  for (let i = 0; i < n; i++) {
    const d = lossA[i] - lossB[i] - mean;
    varSum += d * d;
  }
  const se = Math.sqrt(varSum / (n - 1) / n);
  const z = 1.959963984540054;
  return {
    meanDiff: mean,
    se,
    ciLow: mean - z * se,
    ciHigh: mean + z * se,
    n,
  };
}
