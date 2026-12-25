/**
 * Compact pre-trained Bradley-Terry / PairLogistic artifact loader and O(1)/O(C) inference helpers.
 * Zero hardcoded champions or weights: when no artifact is loaded (or empty), every helper returns null
 * so callers fall back cleanly to shrunk ladder statistics.
 */
import type { Role } from '../types';
import { safeLogit, sigmoid } from './empiricalResiduals';

export interface BtArtifactMeta {
  trainedAt: string;
  trainMatches: number;
  recencyHalfLifeDays: number;
  lamChamp: number;
  lamPair: number | null;
  gamma: number;
  patches?: Record<string, number>;
}

export interface BtArtifact {
  meta: BtArtifactMeta;
  /** Deconfounded per-champion-role strength: key = `${champLower}|${ROLE}` -> logit weight. */
  beta: Record<string, number>;
  /** Optional ally synergy residual weights: key = `a:${k1}~${k2}` (sorted) -> logit weight. */
  ally?: Record<string, number>;
  /** Optional cross/lane matchup weights: key = `x:${k1}>${k2}` (sorted, blue=k1 vs red=k2) -> logit weight. */
  cross?: Record<string, number>;
}

const ck = (champ: string, role: Role) => `${champ.toLowerCase()}|${role}`;
const allyKey = (a: string, b: string) => (a < b ? `a:${a}~${b}` : `a:${b}~${a}`);
const crossKey = (ka: string, kb: string): { key: string; sign: number } =>
  ka < kb ? { key: `x:${ka}>${kb}`, sign: 1 } : { key: `x:${kb}>${ka}`, sign: -1 };

const MAX_ARTIFACT_PAIRS = 4000;
const round4 = (n: number) => Math.round(n * 10000) / 10000;

let activeArtifact: BtArtifact | null = null;

export function setBtArtifact(artifact: BtArtifact | null): void {
  activeArtifact = artifact && artifact.meta?.trainMatches > 0 && Object.keys(artifact.beta).length > 0
    ? artifact
    : null;
}

export function getBtArtifact(): BtArtifact | null {
  return activeArtifact;
}

export function btArtifactAvailable(artifact: BtArtifact | null = activeArtifact): boolean {
  return Boolean(artifact && artifact.meta?.trainMatches > 0 && Object.keys(artifact.beta).length > 0);
}

/** Deconfounded champion strength in logit units (centered near 0), or null if unavailable. */
export function btBetaOf(champId: string, role: Role, artifact: BtArtifact | null = activeArtifact): number | null {
  if (!artifact) return null;
  const v = artifact.beta[ck(champId, role)];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** Deconfounded ally synergy logit contribution, or null if absent. */
export function btAllyResidual(
  champId: string,
  role: Role,
  allyId: string,
  allyRole: Role,
  artifact: BtArtifact | null = activeArtifact,
): number | null {
  if (!artifact?.ally) return null;
  const k = allyKey(ck(champId, role), ck(allyId, allyRole));
  const v = artifact.ally[k];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** Deconfounded matchup logit contribution (positive favors `champId`), or null if absent. */
export function btCrossResidual(
  champId: string,
  role: Role,
  enemyId: string,
  enemyRole: Role,
  artifact: BtArtifact | null = activeArtifact,
): number | null {
  if (!artifact?.cross) return null;
  const ka = ck(champId, role);
  const kb = ck(enemyId, enemyRole);
  if (ka === kb) return 0;
  const c = crossKey(ka, kb);
  const v = artifact.cross[c.key];
  return typeof v === 'number' && Number.isFinite(v) ? c.sign * v : null;
}

export interface BtWinProbSlot {
  championId: string | null;
  role: Role | null;
}

export interface BtTeamProbResult {
  probability: number;
  logitEdge: number;
  champsUsed: number;
  pairsUsed: number;
  model: 'bt_pairs' | 'bt';
}

/**
 * Estimates team win probability from a BT or BT-pairs artifact.
 * Antisymmetric when `includeSideGamma` is false (default true uses learned side intercept).
 */
export function btTeamWinProbability(
  mine: readonly BtWinProbSlot[],
  theirs: readonly BtWinProbSlot[],
  artifact: BtArtifact | null = activeArtifact,
  opts: { includeSideGamma?: boolean; clampMin?: number; clampMax?: number } = {},
): BtTeamProbResult | null {
  if (!btArtifactAvailable(artifact) || !artifact) return null;
  const includeGamma = opts.includeSideGamma ?? false;
  const lo = opts.clampMin ?? 0.35;
  const hi = opts.clampMax ?? 0.65;

  const myKeys: string[] = [];
  const enemyKeys: string[] = [];
  let z = includeGamma ? (Number.isFinite(artifact.meta.gamma) ? artifact.meta.gamma : 0) : 0;
  let champsUsed = 0;
  let pairsUsed = 0;

  for (const s of mine) {
    if (!s.championId || !s.role) continue;
    const k = ck(s.championId, s.role);
    myKeys.push(k);
    const b = artifact.beta[k];
    if (typeof b === 'number' && Number.isFinite(b)) { z += b; champsUsed++; }
  }
  for (const s of theirs) {
    if (!s.championId || !s.role) continue;
    const k = ck(s.championId, s.role);
    enemyKeys.push(k);
    const b = artifact.beta[k];
    if (typeof b === 'number' && Number.isFinite(b)) { z -= b; champsUsed++; }
  }
  if (champsUsed < 4) return null;

  let hasPairLayer = false;
  if (artifact.ally) {
    hasPairLayer = true;
    for (let i = 0; i < myKeys.length; i++) {
      for (let j = i + 1; j < myKeys.length; j++) {
        const v = artifact.ally[allyKey(myKeys[i], myKeys[j])];
        if (typeof v === 'number' && Number.isFinite(v)) { z += v; pairsUsed++; }
      }
    }
    for (let i = 0; i < enemyKeys.length; i++) {
      for (let j = i + 1; j < enemyKeys.length; j++) {
        const v = artifact.ally[allyKey(enemyKeys[i], enemyKeys[j])];
        if (typeof v === 'number' && Number.isFinite(v)) { z -= v; pairsUsed++; }
      }
    }
  }
  if (artifact.cross) {
    hasPairLayer = true;
    for (const a of myKeys) {
      for (const b of enemyKeys) {
        if (a === b) continue;
        const c = crossKey(a, b);
        const v = artifact.cross[c.key];
        if (typeof v === 'number' && Number.isFinite(v)) { z += c.sign * v; pairsUsed++; }
      }
    }
  }

  const probability = Math.min(hi, Math.max(lo, sigmoid(z)));
  return {
    probability: round4(probability),
    logitEdge: round4(z),
    champsUsed,
    pairsUsed,
    model: hasPairLayer && pairsUsed > 0 ? 'bt_pairs' : 'bt',
  };
}

/**
 * Estimates marginal win-probability shift (in percentage points) caused by adding a candidate pick
 * relative to the current draft state without that pick (baseline logit from already-revealed champs/pairs).
 * Works cleanly from either a BT artifact or an evidence breakdown (`totalEvidencePts`).
 */
export function computePickWinProbDelta(input: {
  baseTeamWinProb?: number | null;
  candidateEvidencePts?: number | null;
}): { beforePct: number; afterPct: number; deltaPp: number } | null {
  const evPts = input.candidateEvidencePts;
  if (typeof evPts !== 'number' || !Number.isFinite(evPts)) return null;
  const baseP =
    typeof input.baseTeamWinProb === 'number' && Number.isFinite(input.baseTeamWinProb)
      ? Math.min(0.85, Math.max(0.15, input.baseTeamWinProb))
      : 0.5;
  const baseZ = safeLogit(baseP);
  const deltaZ = safeLogit(Math.min(0.75, Math.max(0.25, 0.5 + evPts / 100)));
  const afterP = sigmoid(baseZ + deltaZ);
  const beforePct = Math.round(baseP * 1000) / 10;
  const afterPct = Math.round(afterP * 1000) / 10;
  return {
    beforePct,
    afterPct,
    deltaPp: Math.round((afterPct - beforePct) * 10) / 10,
  };
}

/** Compacts raw trained parameter maps into a bundle-safe `BtArtifact` keeping the strongest pair terms. */
export function packBtArtifact(input: {
  meta: BtArtifactMeta;
  beta: ReadonlyMap<string, number>;
  ally?: ReadonlyMap<string, number>;
  cross?: ReadonlyMap<string, number>;
  maxPairs?: number;
}): BtArtifact {
  const maxPairs = input.maxPairs ?? MAX_ARTIFACT_PAIRS;
  const beta: Record<string, number> = {};
  for (const [k, v] of [...input.beta.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (Number.isFinite(v) && Math.abs(v) >= 1e-4) beta[k] = round4(v);
  }
  const pickTop = (m?: ReadonlyMap<string, number>, cap = maxPairs): Record<string, number> | undefined => {
    if (!m || m.size === 0) return undefined;
    const kept = [...m.entries()]
      .filter(([, v]) => Number.isFinite(v) && Math.abs(v) >= 1e-3)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]) || a[0].localeCompare(b[0]))
      .slice(0, cap)
      .sort((a, b) => a[0].localeCompare(b[0]));
    if (kept.length === 0) return undefined;
    const out: Record<string, number> = {};
    for (const [k, v] of kept) out[k] = round4(v);
    return out;
  };
  return {
    meta: { ...input.meta, gamma: round4(input.meta.gamma) },
    beta,
    ally: pickTop(input.ally, Math.floor(maxPairs * 0.4)),
    cross: pickTop(input.cross, Math.floor(maxPairs * 0.6)),
  };
}
