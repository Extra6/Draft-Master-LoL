/** Candidatos disponibles según el estado del draft (picks, bans y bloqueos Fearless). Sin filtros por meta, popularidad ni rol. */
import type { DraftState } from '../types';

export function availableCandidateIds(draft: DraftState, allIds: readonly string[]): string[] {
  const taken = new Set<string>();
  for (const s of [...draft.bluePicks, ...draft.redPicks]) if (s?.championId) taken.add(s.championId);
  for (const b of [...draft.blueBans, ...draft.redBans]) if (b) taken.add(b);
  for (const f of draft.fearlessLockedIds ?? []) if (f) taken.add(f);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of allIds) if (typeof id === 'string' && id && !taken.has(id) && !seen.has(id)) { seen.add(id); out.push(id); }
  return out;
}
