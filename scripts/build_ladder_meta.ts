/**
 * Genera src/data/ladderMeta.json desde la API de Riot (Diamante 4+ SoloQ → Match-V5).
 * Uso:  RIOT_API_KEY=RGAPI-... npx tsx scripts/build_ladder_meta.ts [--region LAS,NA,EUW] [--players 150] [--per-player 20] [--max-matches 2000] [--days 14] [--patch 26.23|latest]
 * La clave SOLO se lee del entorno (nunca se escribe en disco ni se loguea). Caché reanudable en .cache/ladder/ (ignorada por git).
 */
import fs from 'node:fs';
import path from 'node:path';
import { collectLadder } from '../src/ladder/collector';
import { latestPatch, type LadderMatch } from '../src/ladder/aggregate';
import { buildOutputs, processMatches } from '../src/ladder/process';
import { loadMasterUnion, saveMasterList, DEFAULT_MIN_MASTER } from './_masterList';
import { resolveDraftmasterChampionId } from '../src/utils/championNumericKeys';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const apiKey = process.env.RIOT_API_KEY?.trim();
if (!apiKey) { console.error('Falta RIOT_API_KEY en el entorno.'); process.exit(1); }
const patchFilter = arg('patch', '').split(',').map((x) => x.trim()).filter(Boolean); // ej. --patch 16.23 (solo ese parche)
const regions = arg('region', 'LAS').toUpperCase().split(',').map((r) => r.trim()).filter(Boolean);
const file = (dir: string, id: string) => path.join(dir, `${id.replace(/[^A-Za-z0-9_]/g, '')}.json`);

const now = Date.now();
const all: LadderMatch[] = [];
for (const region of regions) {
  const dir = path.join('.cache', 'ladder', region);
  fs.mkdirSync(dir, { recursive: true });
  const cache = {
    has: (id: string) => fs.existsSync(file(dir, id)),
    get: (id: string) => { try { return JSON.parse(fs.readFileSync(file(dir, id), 'utf8')) as LadderMatch; } catch { return undefined; } }, // archivo cortado a medias = se vuelve a bajar
    put: (id: string, m: LadderMatch) => fs.writeFileSync(file(dir, id), JSON.stringify(m)),
  };
  console.log(`=== ${region} ===`);
  all.push(...(await collectLadder({
    apiKey, region, cache, log: (s) => console.log(s),
    maxPlayers: Number(arg('players', '150')), matchesPerPlayer: Number(arg('per-player', '20')),
    maxMatches: Number(arg('max-matches', '2000')), days: Number(arg('days', '14')),
    onMasterList: (p) => { if (p.length) saveMasterList(region, p); },
  })));
}
const resolveP = (p: import('../src/ladder/aggregate').LadderParticipant) => resolveDraftmasterChampionId({ numericKey: p.championId, riotChampionName: p.championName });
if (patchFilter.length === 1 && patchFilter[0] === 'all') patchFilter.splice(0, 1); // 'all' = sin filtro de parche (valor por defecto)
if (patchFilter.length === 1 && patchFilter[0] === 'latest') { const lp = latestPatch(all); patchFilter.splice(0, 1, ...(lp ? [lp] : [])); console.log('Parche más reciente detectado:', lp ?? '(ninguno)'); }
// Mayoría Diamante 4+: se exige que al menos N de los 10 jugadores estén en las ligas Diamante 4+ (--min-master N, por defecto 6; 10 = estricto; 0 = sin verificar).
const minMaster = Number(arg('min-master', String(DEFAULT_MIN_MASTER)));
const ml = loadMasterUnion(regions);
const master = { puuids: ml.puuids, min: minMaster };
console.log(`Verificación Diamante 4+: mínimo ${minMaster}/10 jugadores en liga Diamante 4+ · listas de ${ml.found.join(', ') || '(ninguna)'} (${ml.puuids.size} jugadores)${ml.missing.length ? ' · FALTAN: ' + ml.missing.join(', ') : ''}`);
const r = processMatches(all, resolveP, now, patchFilter, master);
const out = buildOutputs(r, { regions, now, patches: patchFilter, master });
console.log(`${r.valid}/${r.total} partidas válidas · descartes: ${JSON.stringify(r.stats)}`);
console.log('Parches:', JSON.stringify(out.meta.meta.patches), patchFilter.length ? `(filtrado a ${patchFilter.join(', ')})` : '(sin filtro: --patch 26.23 para quedarte con un parche)');
if (out.errors.length) { console.error('No se sobreescribe nada: ' + out.errors.join('; ') + '. La caché quedó guardada: probá `npm run reprocess:ladder -- --inspect`.'); process.exit(2); }
const writeAtomic = (f: string, data: unknown) => { const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data)); fs.renameSync(tmp, f); };
writeAtomic('src/data/ladderMeta.json', out.meta);
writeAtomic('src/data/ladderDrafts.json', out.drafts);
writeAtomic('src/data/ladderBuilds.json', out.builds);
writeAtomic('src/data/ladderRelations.json', out.relations);
writeAtomic('src/data/ladderItemContext.json', out.itemContext);
console.log(`src/data/ladderMeta.json y ladderDrafts.json escritos (${Object.keys(out.meta.champions).length} campeones)`);
