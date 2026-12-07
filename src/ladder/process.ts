/**
 * Procesa partidas de ladder ya descargadas (sin red): agrega, arma la muestra de drafts y valida.
 * Lo usan scripts/build_ladder_meta.ts (descarga) y scripts/reprocess_ladder_cache.ts (solo caché).
 */
import { compactBuilds, newBuildAcc } from './builds';
import { addMatch, type MasterFilter, compactLadder, newLadderAcc, toCompactDraft, type ChampResolver, type CompactDraft, type LadderMatch } from './aggregate';

export interface ProcessResult {
  acc: ReturnType<typeof newLadderAcc>;
  builds: ReturnType<typeof newBuildAcc>;
  drafts: CompactDraft[];
  stats: Record<string, number>;
  total: number;
  valid: number;
}
export function processMatches(matches: Iterable<LadderMatch>, resolve: ChampResolver, now: number, patches: string[] = [], master?: MasterFilter): ProcessResult {
  const acc = newLadderAcc(); const builds = newBuildAcc(); const stats: Record<string, number> = {}; const drafts: CompactDraft[] = [];
  let total = 0, valid = 0;
  for (const m of matches) {
    total++;
    if (addMatch(acc, m, resolve, now, { patches, stats, master, builds })) { valid++; const d = toCompactDraft(m, resolve); if (d) drafts.push(d); }
  }
  return { acc, builds, drafts, stats, total, valid };
}

export const MIN_VALID_MATCHES = 200;

/** Construye los dos JSON a escribir y las comprobaciones previas; `errors` no vacío = NO escribir. */
export function buildOutputs(r: ProcessResult, o: { regions: string[]; now: number; patches: string[]; draftSample?: number; master?: MasterFilter }) {
  const errors: string[] = [];
  if (r.valid < MIN_VALID_MATCHES) errors.push(`solo ${r.valid} partidas válidas (mínimo ${MIN_VALID_MATCHES})`);
  const baseMeta = compactLadder(r.acc, { region: o.regions.join('+'), tier: 'Master+', refDate: new Date(o.now).toISOString().slice(0, 10) });
  const masterPlus = o.master && o.master.min > 0
    ? { verified: true, minPlayers: o.master.min, listPlayers: o.master.puuids.size }
    : { verified: false };
  const meta = { ...baseMeta, meta: { ...baseMeta.meta, masterPlus } };
  if (o.patches.length) {
    const norm = (p: string) => { const [m, n] = p.split('.').map(Number); return m < 20 ? `${m + 10}.${n}` : p; }; // 16.23 → 26.23
    const wanted = new Set(o.patches.map(norm));
    const foreign = Object.keys(meta.meta.patches ?? {}).filter((p) => !wanted.has(p));
    if (foreign.length) errors.push(`aparecen parches fuera del filtro: ${foreign.join(', ')}`);
  }
  const sorted = [...r.drafts].sort((a, b) => b.t - a.t).slice(0, o.draftSample ?? 400);
  const drafts = { meta: { count: sorted.length, source: 'Riot API Match-V5 · Master+', masterPlus, patches: meta.meta.patches }, drafts: sorted };
  const buildsOut = { meta: { ...compactBuilds(r.builds).meta, patches: meta.meta.patches, refDate: meta.meta.refDate, tier: 'Master+' }, builds: compactBuilds(r.builds).builds };
  return { meta, drafts, builds: buildsOut, errors };
}
