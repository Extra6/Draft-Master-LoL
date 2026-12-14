/**
 * Procesa partidas de ladder ya descargadas (sin red): agrega, arma la muestra de drafts y valida.
 * Lo usan scripts/build_ladder_meta.ts (descarga) y scripts/reprocess_ladder_cache.ts (solo caché).
 */
import type { PatchChanges } from './patchChanges';
import { compactBuilds, newBuildAcc } from './builds';
import { compactItemContext, compactRelations, newRelAcc, REL_FIELDS } from './relations';
import { addMatch, patchRanking, type MasterFilter, compactLadder, newLadderAcc, toCompactDraft, type ChampResolver, type CompactDraft, type LadderMatch } from './aggregate';

export interface ProcessResult {
  acc: ReturnType<typeof newLadderAcc>;
  builds: ReturnType<typeof newBuildAcc>;
  relations: ReturnType<typeof newRelAcc>;
  drafts: CompactDraft[];
  stats: Record<string, number>;
  total: number;
  valid: number;
}
export function processMatches(matches: Iterable<LadderMatch> | (() => Iterable<LadderMatch>), resolve: ChampResolver, now: number, patches: string[] = [], master?: MasterFilter, changes?: PatchChanges): ProcessResult {
  const acc = newLadderAcc(); const builds = newBuildAcc(); const relations = newRelAcc(); const stats: Record<string, number> = {}; const drafts: CompactDraft[] = [];
  // El peso por antigüedad se mide en parches: se ordenan los parches presentes (0 = el más reciente).
  // Con una fábrica (función) se recorre dos veces SIN cargar todo en memoria; con un generador de una sola pasada se estima por días.
  const source = (): Iterable<LadderMatch> => (typeof matches === 'function' ? matches() : matches);
  const rankable = typeof matches === 'function' || Array.isArray(matches);
  const versions = function* () { for (const m of source()) yield m.info?.gameVersion; };
  const patchRank = rankable ? patchRanking(versions()) : undefined;
  const list = source();
  let total = 0, valid = 0;
  for (const m of list) {
    total++;
    if (addMatch(acc, m, resolve, now, { patches, stats, master, builds, relations, patchRank, changes })) { valid++; const d = toCompactDraft(m, resolve); if (d) drafts.push(d); }
  }
  return { acc, builds, relations, drafts, stats, total, valid };
}

export const MIN_VALID_MATCHES = 200;

/** Construye los dos JSON a escribir y las comprobaciones previas; `errors` no vacío = NO escribir. */
export function buildOutputs(r: ProcessResult, o: { regions: string[]; now: number; patches: string[]; draftSample?: number; master?: MasterFilter }) {
  const errors: string[] = [];
  if (r.valid < MIN_VALID_MATCHES) errors.push(`solo ${r.valid} partidas válidas (mínimo ${MIN_VALID_MATCHES})`);
  const baseMeta = compactLadder(r.acc, { region: o.regions.join('+'), tier: 'Diamante 4+', refDate: new Date(o.now).toISOString().slice(0, 10) });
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
  const drafts = { meta: { count: sorted.length, source: 'Riot API Match-V5 · Diamante 4+', masterPlus, patches: meta.meta.patches }, drafts: sorted };
  const buildsOut = { meta: { ...compactBuilds(r.builds).meta, patches: meta.meta.patches, refDate: meta.meta.refDate, tier: 'Diamante 4+' }, builds: compactBuilds(r.builds).builds };
  // Relaciones entre campeones e itemización por contexto: si el archivo se pasa del presupuesto se sube el mínimo de partidas.
  const BUDGET = 4_000_000;
  let relations = compactRelations(r.relations), minRaw = 5;
  while (JSON.stringify(relations.relations).length > BUDGET && minRaw < 200) { minRaw = Math.ceil(minRaw * 1.5); relations = compactRelations(r.relations, { minRaw }); }
  let ic = compactItemContext(r.relations), icMin = 12;
  while (JSON.stringify(ic.itemContext).length > BUDGET && icMin < 200) { icMin = Math.ceil(icMin * 1.5); ic = compactItemContext(r.relations, { minRaw: icMin }); }
  const common = { patches: meta.meta.patches, refDate: meta.meta.refDate, tier: 'Diamante 4+', games: meta.meta.games, weightedGames: meta.meta.weightedGames, halfLifePatches: meta.meta.halfLifePatches, masterPlus };
  const relationsOut = { meta: { ...common, entries: relations.count, minRaw, fields: REL_FIELDS, note: 'Por campeón+rol: win rate y métricas contra cada campeón enemigo (E) y con cada aliado (A) de cualquier rol, agrupado por el rol del otro. Δ solo contra el rival de línea. Ponderado por parches (vida media 3).' }, relations: relations.relations };
  const itemContextOut = { meta: { ...common, entries: ic.count, minRaw: icMin, note: 'Ítems finales por contexto: ed/ad = mix de daño enemigo/aliado (AP/AD/MIX), el = rival de línea, ec = cada enemigo, ac = cada aliado. base = promedio del campeón.' }, itemContext: ic.itemContext };
  return { meta, drafts, builds: buildsOut, relations: relationsOut, itemContext: itemContextOut, errors };
}
