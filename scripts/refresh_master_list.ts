/**
 * Descarga SOLO las listas Diamante 4+ (Challenger/Grandmaster/Master) de cada región: 3 llamadas por región, sin bajar partidas.
 * Sirve para verificar el rango de los 10 jugadores de las partidas ya cacheadas con `npm run reprocess:ladder`.
 *   RIOT_API_KEY=RGAPI-... npm run master:ladder -- --region LAS,LAN,BR,NA,EUW,KR
 */
import { collectLadder } from '../src/ladder/collector';
import { saveMasterList } from './_masterList';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const apiKey = process.env.RIOT_API_KEY?.trim();
if (!apiKey) { console.error('Falta RIOT_API_KEY en el entorno.'); process.exit(1); }
for (const region of arg('region', 'LAS').toUpperCase().split(',').map((r) => r.trim()).filter(Boolean)) {
  let n = 0;
  await collectLadder({
    apiKey, region, maxPlayers: 0, matchesPerPlayer: 0, maxMatches: 0, days: 1, log: (s) => console.log(`[${region}] ${s}`),
    onMasterList: (p) => { n = p.length; if (p.length) saveMasterList(region, p); },
    cache: { has: () => false, get: () => undefined, put: () => {} },
  });
  console.log(n ? `${region}: ${n} jugadores Diamante 4+ guardados en .cache/master/${region}.json` : `${region}: Riot no devolvió puuids (no se guardó nada)`);
}
