/**
 * Genera src/data/ladderMeta.json desde la API de Riot (Master+ SoloQ → Match-V5).
 * Uso:  RIOT_API_KEY=RGAPI-... npx tsx scripts/build_ladder_meta.ts [--region LAS] [--players 150] [--per-player 20] [--max-matches 2000] [--days 14]
 * La clave SOLO se lee del entorno (nunca se escribe en disco ni se loguea). Caché reanudable en .cache/ladder/ (ignorada por git).
 */
import fs from 'node:fs';
import path from 'node:path';
import { collectLadder } from '../src/ladder/collector';
import { addMatch, compactLadder, newLadderAcc, type LadderMatch } from '../src/ladder/aggregate';
import { resolveDraftmasterChampionId } from '../src/utils/championNumericKeys';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const apiKey = process.env.RIOT_API_KEY?.trim();
if (!apiKey) { console.error('Falta RIOT_API_KEY en el entorno.'); process.exit(1); }
const region = arg('region', 'LAS').toUpperCase();
const dir = path.join('.cache', 'ladder', region);
fs.mkdirSync(dir, { recursive: true });
const file = (id: string) => path.join(dir, `${id.replace(/[^A-Za-z0-9_]/g, '')}.json`);

const cache = {
  has: (id: string) => fs.existsSync(file(id)),
  get: (id: string) => (fs.existsSync(file(id)) ? (JSON.parse(fs.readFileSync(file(id), 'utf8')) as LadderMatch) : undefined),
  put: (id: string, m: LadderMatch) => fs.writeFileSync(file(id), JSON.stringify(m)),
};

const matches = await collectLadder({
  apiKey, region, cache, log: (s) => console.log(s),
  maxPlayers: Number(arg('players', '150')), matchesPerPlayer: Number(arg('per-player', '20')),
  maxMatches: Number(arg('max-matches', '2000')), days: Number(arg('days', '14')),
});
const acc = newLadderAcc();
const now = Date.now();
let kept = 0;
for (const m of matches) {
  const ok = addMatch(acc, m, (p) => resolveDraftmasterChampionId({ numericKey: p.championId, riotChampionName: p.championName }), now);
  if (ok) kept++;
}
console.log(`${kept}/${matches.length} partidas válidas`);
if (kept < 200) { console.error('Muy pocas partidas válidas: no se sobreescribe ladderMeta.json.'); process.exit(2); }
const out = compactLadder(acc, { region, tier: 'Master+', refDate: new Date(now).toISOString().slice(0, 10) });
fs.writeFileSync('src/data/ladderMeta.json', JSON.stringify(out));
console.log(`src/data/ladderMeta.json escrito (${Object.keys(out.champions).length} campeones)`);
