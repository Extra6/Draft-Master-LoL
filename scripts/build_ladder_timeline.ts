/**
 * Ventaja de oro/exp/CS por minuto en la línea (5/10/15/20/25) → src/data/ladderTimeline.json.
 * Match-V5 solo da esto en /timeline (1 llamada por partida), así que se descarga un cupo por corrida (--max-fetch, por región),
 * empezando por las partidas más recientes, y se guarda en .cache/timeline/<REGION>/<id>.json. Se acumula corrida tras corrida.
 *   RIOT_API_KEY=... npm run timeline:ladder -- --max-fetch 1200
 * La clave solo se lee del entorno; nunca se escribe ni se loguea.
 */
import fs from 'node:fs';
import path from 'node:path';
import { getRiotRoutingForRegion } from '../src/teamPrep/riotRegions';
import { resolveDraftmasterChampionId } from '../src/utils/championNumericKeys';
import { masterCount, LADDER_MAX_AGE_DAYS, type LadderMatch } from '../src/ladder/aggregate';
import { addTimeline, compactTimeline, extractSnapshot, newTimelineAcc, TIMELINE_MARKS, type TimelineSnap } from '../src/ladder/timeline';
import { addOrders, compactOrders, newOrdersAcc, ORDERS_MIN_N } from '../src/ladder/orders';
import { loadMasterUnion, DEFAULT_MIN_MASTER } from './_masterList';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const maxFetch = Number(arg('max-fetch', '1200'));
const maxMinutes = Number(arg('max-minutes', '40')); // presupuesto total de descarga, repartido entre regiones
const minMaster = Number(arg('min-master', String(DEFAULT_MIN_MASTER)));
const apiKey = process.env.RIOT_API_KEY?.trim();
const LADDER = '.cache/ladder', TL = '.cache/timeline';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const regions = fs.existsSync(LADDER) ? fs.readdirSync(LADDER).filter((r) => fs.statSync(path.join(LADDER, r)).isDirectory()) : [];
if (!regions.length) { console.error('No hay caché de partidas (.cache/ladder).'); process.exit(1); }
const ml = loadMasterUnion(regions);
const cutoff = Date.now() - LADDER_MAX_AGE_DAYS * 86_400_000;

export type TimelineFetchResult =
  | { status: 'ok'; data: unknown }
  | { status: 'not_found' }
  | { status: 'transient_error' };

async function fetchTimeline(host: string, id: string): Promise<TimelineFetchResult> {
  for (let a = 0; a < 6; a++) {
    let res: Response;
    try { res = await fetch(`${host}/lol/match/v5/matches/${encodeURIComponent(id)}/timeline`, { headers: { 'X-Riot-Token': apiKey! } }); } catch { await sleep(2000 * (a + 1)); continue; } // corte de red: reintenta
    if (res.status === 200) return { status: 'ok', data: await res.json() };
    if (res.status === 429) { await sleep(Math.min(125, Number(res.headers.get('retry-after')) || 10) * 1000 + 250); continue; }
    if (res.status === 404) return { status: 'not_found' };
    if (res.status === 401 || res.status === 403) throw new Error(`Riot rechazó la clave (${res.status})`);
    if (res.status >= 500) { await sleep(1500 * (a + 1)); continue; }
    return { status: 'not_found' };
  }
  return { status: 'transient_error' };
}

const resolve = (p: import('../src/ladder/aggregate').LadderParticipant) => resolveDraftmasterChampionId({ numericKey: p.championId, riotChampionName: p.championName });
const acc = newTimelineAcc();
const ordAcc = newOrdersAcc(); let ordGames = 0;
const t0 = Date.now(); let regionIdx = 0;
for (const region of regions) {
  const deadline = t0 + (maxMinutes * 60_000 * ++regionIdx) / regions.length; // lo que una región no usa pasa a la siguiente
  const routing = getRiotRoutingForRegion(region as never);
  const dir = path.join(LADDER, region), tdir = path.join(TL, region); fs.mkdirSync(tdir, { recursive: true });
  const cands: { m: LadderMatch; t: number }[] = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    try {
      const m = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as LadderMatch; const i = m.info; const id = m.metadata?.matchId;
      const t = i?.gameEndTimestamp ?? i?.gameCreation ?? 0;
      if (!i || !id || i.queueId !== 420 || (i.gameDuration ?? 0) < 900 || i.gameEndedInEarlySurrender || i.participants?.length !== 10 || t < cutoff) continue;
      if (minMaster > 0 && masterCount(m, ml.puuids) < minMaster) continue;
      cands.push({ m, t });
    } catch { /* ilegible */ }
  }
  cands.sort((a, b) => b.t - a.t);
  let fetched = 0, have = 0, used = 0, transientErrs = 0;
  for (const { m } of cands) {
    const id = m.metadata!.matchId!; const f = path.join(tdir, `${id}.json`);
    let snap: TimelineSnap | null = null;
    if (fs.existsSync(f)) { try { snap = JSON.parse(fs.readFileSync(f, 'utf8')); have++; } catch { /* se vuelve a bajar */ } }
    // Sin archivo, o formato viejo (sin compras/habilidades, v<2): se baja de nuevo mientras haya cupo; si no hay, se sigue usando el viejo para la ventaja por línea.
    if ((!snap || (snap.v ?? 1) < 2) && apiKey && routing && fetched < maxFetch && Date.now() < deadline) {
      const res = await fetchTimeline(routing.matchHost, id); fetched++;
      if (res.status === 'transient_error') {
        transientErrs++; // no marcamos v2 para reintentar en la próxima corrida
      } else {
        const fresh = res.status === 'ok' ? extractSnapshot(id, res.data as never) : null;
        if (fresh) snap = fresh; else if (snap) snap = { ...snap, v: 2 }; // sin timeline nuevo: se marca v2 para no reintentar en cada corrida
        fs.writeFileSync(f, JSON.stringify(snap ?? { id, s: [], v: 2 }));
      }
      if (fetched % 200 === 0) console.log(`[${region}] ${fetched}/${maxFetch} timelines nuevos`);
    }
    if (snap?.b && snap.k) { const used2 = addOrders(ordAcc, m, snap.b.map((b, i) => ({ b, k: snap!.k![i] ?? '' })), resolve); if (used2) ordGames++; }
    const gVer = (m.info as { gameVersion?: string } | undefined)?.gameVersion;
    const gMatch = /^(\d{1,2})\.(\d{1,2})/.exec(String(gVer ?? ''));
    const seasonPatch = gMatch ? `${Number(gMatch[1]) + 10}.${Number(gMatch[2])}` : null;
    const endTs = m.info?.gameEndTimestamp ?? m.info?.gameCreation ?? 0;
    const ageDays = endTs > 0 ? Math.max(0, (Date.now() - endTs) / 86_400_000) : 0;
    const weight = endTs > 0 ? Math.pow(0.5, ageDays / 21) : 1;
    if (snap?.s?.length && addTimeline(acc, m, snap, resolve, { weight, patch: seasonPatch })) used++;
  }
  console.log(`[${region}] ${cands.length} partidas válidas · ${have} timelines en caché · ${fetched} nuevos · ${used} usados${transientErrs ? ` · ${transientErrs} errores transitorios` : ''}`);
}
{
  const od = compactOrders(ordAcc); const of = 'src/data/ladderOrders.json', ot = of + '.tmp';
  if (od.entries) {
    fs.writeFileSync(ot, JSON.stringify({ meta: { games: ordGames, minN: ORDERS_MIN_N, generatedAt: new Date().toISOString(), note: 'Orden de compra y de habilidades observado en partidas reales de Diamante 4+ (Match-V5 timeline); sin ponderar por parche' }, orders: od.orders })); fs.renameSync(ot, of);
    console.log(`ladderOrders.json: ${ordGames} partidas · ${od.entries} campeón+rol`);
  } else console.log(`ladderOrders: ${ordGames} partidas con orden; ningún campeón+rol llega a ${ORDERS_MIN_N} (no se escribe).`);
}
if (!apiKey) console.log('(sin RIOT_API_KEY: solo se usaron los timelines ya guardados)');
const out = compactTimeline(acc);
if (acc.games < 20) { console.error(`Solo ${acc.games} partidas con timeline: no se escribe (mínimo 20).`); process.exit(0); }
const data = { meta: { games: acc.games, marks: [...TIMELINE_MARKS], patches: acc.patches, halfLifeDays: 21, generatedAt: new Date().toISOString(), note: 'Ventaja de línea ponderada por recencia (vida media 21 días); metadato de parches incluido' }, lane: out.lane };
const f = 'src/data/ladderTimeline.json', tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data)); fs.renameSync(tmp, f);
console.log(`ladderTimeline.json: ${acc.games} partidas · ${out.entries} entradas · ${(fs.statSync(f).size / 1e6).toFixed(2)} MB`);
