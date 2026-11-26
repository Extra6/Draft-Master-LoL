import { createOpggService, buildOpggProfileUrl, parseOpggMetaDescription, opggRegionSlug, OpggError } from '../server/opggService';
import { applyOpggProfileToPlayer } from '../src/teamPrep/opggImport';
import { createBlankTeamProfile } from '../src/teamPrep/storage';

let failed = 0;
const assert = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) failed++; };

// Formato observado en la meta description real de op.gg para Zeet66#LAS (recortado a lo verificado).
const DESC = 'Zeet66#LAS / Bronce 2 0 LP / 12Victoria 14Derrota Tasa de victoria 46% / Seraphine - 10Victoria 5Derrota Tasa de victoria 67% / Briar - 10Victoria 3Derrota Tasa de victoria 77% / Nami - 8Victoria 2Derrota Tasa de victoria 80% / Heimerdinger - 4Victoria 5Derrota Tasa de victoria 44% / Thresh - 1Victoria 8Derrota Tasa de victoria 11%';
const html = (d: string) => `<html><head><title>x</title><meta name="description" content="${d.replace(/"/g, '&quot;')}"/><meta property="og:description" content="${d}"/></head><body></body></html>`;

const p = parseOpggMetaDescription(DESC);
assert(p.displayName === 'Zeet66#LAS' && p.rank?.label === 'Bronce 2' && p.rank.lp === 0 && p.rank.wins === 12 && p.rank.losses === 14, 'Parsea rango, LP y récord');
assert(p.champions.length === 5 && p.champions[0].championName === 'Seraphine' && p.champions[0].games === 15 && p.champions[4].losses === 8, 'Parsea campeones con victorias/derrotas');

assert(buildOpggProfileUrl('LA2', 'Zeet66', 'LAS') === 'https://op.gg/es/lol/summoners/las/Zeet66-LAS', 'Construye la URL sola desde región + nombre + tag');
assert(buildOpggProfileUrl('LA2', 'Äware', 'LAS').endsWith('/las/%C3%84ware-LAS'), 'Codifica caracteres especiales');
assert(opggRegionSlug('LA1') === 'lan' && opggRegionSlug('EUW1') === 'euw' && opggRegionSlug('xx') === null, 'Mapea regiones');
let threw = '';
try { buildOpggProfileUrl('LA2', 'a/b', 'LAS'); } catch (e) { threw = (e as OpggError).code; }
assert(threw === 'BAD_RIOT_ID', 'Rechaza Riot IDs con caracteres de ruta (sin SSRF/traversal)');

let calls = 0;
const mk = (status: number, body: string) => createOpggService({ fetchFn: async (url) => { calls++; assert(url.startsWith('https://op.gg/'), 'Solo consulta op.gg'); return { status, text: async () => body }; }, nowFn: () => 1_800_000_000_000 });
const ok = mk(200, html(DESC));
const prof = await ok.getProfile({ region: 'LA2', gameName: 'Zeet66', tagLine: 'LAS' });
await ok.getProfile({ region: 'LA2', gameName: 'Zeet66', tagLine: 'LAS' });
assert(prof.champions.length === 5 && calls === 1, 'Cachea consultas repetidas');
const code = async (svc: ReturnType<typeof mk>) => { try { await svc.getProfile({ region: 'LA2', gameName: 'X', tagLine: 'Y' }); return 'ok'; } catch (e) { return (e as OpggError).code; } };
assert((await code(mk(404, ''))) === 'NOT_FOUND', '404 → NOT_FOUND');
assert((await code(mk(403, ''))) === 'BLOCKED', '403 → BLOCKED (mensaje explícito, no datos inventados)');
assert((await code(mk(200, '<html></html>'))) === 'PARSE', 'HTML sin descripción → PARSE');
assert((await code(createOpggService({ fetchFn: async () => { throw new Error('net'); } }))) === 'UNREACHABLE', 'Red caída → UNREACHABLE');

const team = createBlankTeamProfile({ name: 'T', tag: 'T', sideType: 'OWN' });
const refs = [{ id: 'Seraphine', name: 'Seraphine' }, { id: 'Briar', name: 'Briar' }, { id: 'Nami', name: 'Nami' }, { id: 'Heimerdinger', name: 'Heimerdinger' }];
const out = applyOpggProfileToPlayer(team.roster[4], prof, refs, '2026-11-26T00:00:00.000Z');
assert(out.imported === 4 && out.unknown.join() === 'Thresh', 'Aplica al pool los campeones reconocidos y reporta los desconocidos');
assert(out.player.pool.every((e) => e.externalStats?.label === 'op.gg' && !e.riotStats), 'Quedan marcados como op.gg (no verificados), sin tocar riotStats');
console.log(failed ? `\n${failed} fallaron` : '\nTodas las pruebas de op.gg pasaron');
process.exit(failed ? 1 : 0);
