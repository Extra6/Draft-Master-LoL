/**
 * Shared memoized evidence context factory used by OverlayApp, CounterpickLabModal, and DecisionCenter.
 * Ensures a single blind-pick cache and consistent @10 lane prior / BT artifact wiring across the app.
 */
import type { Role } from '../types';
import { computeBlindPickSafety, type BlindPickSafety } from './blindPickSafety';
import { ladderEvidenceLookup, type EvidenceLookup } from './recommendMode';
import { getBtArtifact, type BtArtifact } from '../utils/btArtifact';

export interface SharedEvidenceContext {
  lookup: EvidenceLookup;
  blindMap: Map<string, BlindPickSafety | null>;
  getBlind: (championId: string, role: Role) => BlindPickSafety | null;
}

export function createSharedEvidenceContext(opts: {
  relReady: boolean;
  useLanePrior?: boolean;
  btArtifact?: BtArtifact | null;
  pairShrinkK?: number;
  minPairRaw?: number;
}): SharedEvidenceContext {
  const blindMap = new Map<string, BlindPickSafety | null>();
  const getBlind = (championId: string, role: Role): BlindPickSafety | null => {
    if (!opts.relReady) return null;
    const key = `${championId}@${role}`;
    if (blindMap.has(key)) return blindMap.get(key) ?? null;
    const res = computeBlindPickSafety(championId, role);
    blindMap.set(key, res);
    return res;
  };
  const btArtifact = opts.btArtifact !== undefined ? opts.btArtifact : getBtArtifact();
  const lookup = ladderEvidenceLookup({
    pairShrinkK: opts.pairShrinkK,
    minPairRaw: opts.minPairRaw,
    useLanePrior: opts.useLanePrior,
    btArtifact,
    blindScoreOf: (id, role) => getBlind(id, role)?.score ?? null,
  });
  return { lookup, blindMap, getBlind };
}
