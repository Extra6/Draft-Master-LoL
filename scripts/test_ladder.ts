import assert from 'node:assert/strict';
import { collectLadder } from '../src/ladder/collector';
import { addMatch, compactLadder, newLadderAcc, type LadderMatch, type LadderParticipant } from '../src/ladder/aggregate';

const POS = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
const mk = (id: string, names: string[], win0 = true): LadderMatch => ({
  metadata: { matchId: id },
  info: { queueId: 420, gameDuration: 1800, gameEndTimestamp: Date.now(), participants: names.map((n, i) => ({ championName: n, teamPosition: POS[i % 5], teamId: i < 5 ? 100 : 200, win: i < 5 ? win0 : !win0 })) },
});
const names = ['Aatrox', 'Vi', 'Ahri', 'Jinx', 'Lulu', 'Gwen', 'Sejuani', 'Syndra', 'Ezreal', 'Nami'];
const res = (p: LadderParticipant) => p.championName ?? null;

// agregación
const acc = newLadderAcc();
assert.equal(addMatch(acc, mk('A_1', names), res, Date.now()), true);
assert.equal(addMatch(acc, mk('A_1', names), res, Date.now()), false, 'dedupe');
const remake = mk('A_2', names); remake.info!.gameDuration = 300;
assert.equal(addMatch(acc, remake, res, Date.now()), false, 'remake');
const bad = mk('A_3', names); bad.info!.participants![0].teamPosition = '';
assert.equal(addMatch(acc, bad, res, Date.now()), false, 'sin posición');
const withBans = mk('A_9', names); withBans.info!.gameVersion = '16.23.100.1'; withBans.info!.teams = [{ teamId: 100, bans: [{ championId: 266 }] }, { teamId: 200, bans: [{ championId: -1 }] }];
assert.equal(addMatch(acc, withBans, (p: LadderParticipant) => (p.championName ?? (p.championId === 266 ? 'Aatrox' : null)), Date.now()), true);
assert.equal(acc.patches.get('26.23'), 1);
assert.ok(acc.presence.get('Aatrox')![1] > 0, 'ban contado');
assert.ok((acc.pairs.get('ADC+SUPPORT|Jinx|Lulu') ?? [0])[0] > 0, 'par ADC+SUPPORT');
assert.equal(addMatch(newLadderAcc(), mk('A_10', names), res, Date.now(), { patches: ['16.23'] }), false, 'filtro de parche');
const out = compactLadder(acc, { region: 'LAS', tier: 'Diamante 4+', refDate: '2026-11-29' });
assert.equal(out.meta.games, 2);
assert.equal(out.champions.Aatrox.roles.TOP, 2);
assert.equal(out.champions.Gwen.roleWins.TOP, 0);

// recolector con fetch simulado (nunca red real)
const seenHeaders: string[] = []; let tries429 = 0;
const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input);
  const hdrs = (init?.headers ?? {}) as Record<string, string>;
  seenHeaders.push(hdrs['X-Riot-Token']);
  assert.ok(!String(url).includes('RGAPI'), 'la clave no va en la URL');
  const j = (b: unknown, s = 200, h: Record<string, string> = {}) => new Response(JSON.stringify(b), { status: s, headers: h });
  if (url.includes('challengerleagues')) return j({ entries: [{ puuid: 'p1', leaguePoints: 900 }, { summonerId: 's2', leaguePoints: 800 }] });
  if (url.includes('grandmasterleagues') || url.includes('masterleagues')) return j({ entries: [] });
  if (url.includes('/summoners/s2')) return j({ puuid: 'p2' });
  if (url.includes('by-puuid/p1')) { if (tries429++ === 0) return j({}, 429, { 'retry-after': '1' }); return j(['LA2_1', 'LA2_2']); }
  if (url.includes('by-puuid/p2')) return j(['LA2_2', 'LA2_3']);
  const id = /matches\/(\w+)$/.exec(url)?.[1]; if (id) return j(mk(id, names));
  return j({}, 404);
}) as unknown as typeof fetch;
const store = new Map<string, LadderMatch>(); let slept = 0;
const got = await collectLadder({ apiKey: 'RGAPI-test', region: 'LAS', maxPlayers: 10, matchesPerPlayer: 5, maxMatches: 10, days: 7, fetchImpl, sleep: async () => { slept++; },
  cache: { has: (i) => store.has(i), get: (i) => store.get(i), put: (i, m) => void store.set(i, m) } });
assert.equal(got.length, 3, 'ids únicos');
assert.ok(slept >= 1, 'respeta 429');
{ // Corte de red (ECONNRESET) en cada 3ª llamada: debe reintentar y llegar al mismo resultado.
  let n = 0; const flaky = (async (u: string | URL | Request, i?: RequestInit) => { if (++n % 3 === 0) throw new TypeError('terminated'); return fetchImpl(u, i); }) as typeof fetch;
  const store2 = new Map<string, never>();
  const got2 = await collectLadder({ apiKey: 'RGAPI-test', region: 'LAS', maxPlayers: 10, matchesPerPlayer: 5, maxMatches: 10, days: 7, fetchImpl: flaky, sleep: async () => {}, cache: { has: (i) => store2.has(i), get: (i) => store2.get(i), put: (i, m) => void store2.set(i, m as never) } });
  assert.equal(got2.length, 3, 'reintenta tras cortes de red');
}
assert.ok(seenHeaders.every((h) => h === 'RGAPI-test'));
await assert.rejects(collectLadder({ apiKey: 'x', region: 'LAS', maxPlayers: 1, matchesPerPlayer: 1, maxMatches: 1, days: 1, fetchImpl: (async () => new Response('{}', { status: 403 })) as typeof fetch, sleep: async () => {}, cache: { has: () => false, get: () => undefined, put: () => {} } }), /rechaz/);
console.log('✓ ladder: agregación, dedupe, remakes, 429, caché y clave en header');

// ajuste de cruce: antisimétrico y acotado, con datos reales del repo
const { ladderMatchupAdjustment } = await import('../src/utils/ladderMeta');
const raw = (await import('../src/data/ladderMeta.json', { with: { type: 'json' } })).default;
let checked = 0;
for (const k of Object.keys(raw.lane)) {
  const [role, a, b] = k.split('|');
  const x = ladderMatchupAdjustment(role, a, b), y = ladderMatchupAdjustment(role, b, a);
  if (x) { assert.ok(Math.abs(x.delta) <= 4); if (y) { assert.ok(Math.abs(x.delta + y.delta) < 0.01, `antisimetría ${k}`); checked++; } }
}
console.log(`✓ ladder: ajuste de cruce antisimétrico y acotado (${checked} pares)`);

// Regresión: el filtro de parche con nombre de temporada (26.23) debe aceptar gameVersion interno 16.23.x
const { patchForms, patchMatches, displayPatch } = await import('../src/ladder/aggregate');
const { processMatches, buildOutputs } = await import('../src/ladder/process');
assert.deepEqual(patchForms('16.23.700.1234'), ['16.23', '26.23']);
assert.ok(patchMatches(['26.23'], '16.23.700.1234') && patchMatches(['16.23'], '16.23.1.1') && !patchMatches(['26.23'], '16.24.1.1'));
assert.ok(!patchMatches(['26.23'], undefined) && patchMatches([], undefined), 'sin filtro todo pasa; con filtro y sin versión no');
assert.equal(displayPatch('16.23.7.1'), '26.23');
const mixed: LadderMatch[] = [];
for (let i = 0; i < 400; i++) { const m = mk(`P_${i}`, names); m.info!.gameVersion = i % 4 === 0 ? '16.24.1.1' : '16.23.700.1234'; mixed.push(m); }
const pr = processMatches(mixed, res, Date.now(), ['26.23']);
assert.equal(pr.valid, 300); assert.equal(pr.stats.otro_parche, 100);
const o = buildOutputs(pr, { regions: ['LAS'], now: Date.now(), patches: ['26.23'] });
assert.deepEqual(o.errors, []); assert.deepEqual(Object.keys(o.meta.meta.patches), ['26.23']);
assert.ok(buildOutputs(processMatches(mixed.slice(0, 50), res, Date.now(), ['26.23']), { regions: ['LAS'], now: Date.now(), patches: ['26.23'] }).errors.length, 'pocas partidas = no escribir');
console.log('✓ ladder: filtro de parche 26.23 ↔ 16.23.x, motivos de descarte y validación previa a escribir');

const { latestPatch } = await import('../src/ladder/aggregate');
assert.equal(latestPatch(mixed), '26.24', 'parche más reciente');
console.log('✓ ladder: --patch latest elige el parche más nuevo');

// Resumen de evidencia para la UI
import { ladderSummary } from '../src/utils/ladderMeta';
{
  const sm = ladderSummary(Date.parse('2026-12-02T00:00:00Z'));
  if (sm) { assert.ok(sm.games > 0 && sm.mainPatch, 'resumen con partidas y parche'); assert.equal(sm.stale, false); assert.equal(ladderSummary(Date.parse('2027-03-01T00:00:00Z'))!.stale, true, 'datos viejos se marcan'); }
  console.log('✓ ladderSummary');
}

// ---- Solo Diamante 4+: los 10 jugadores deben estar en las ligas Diamante 4+
{
  const mkP = (id: string, puuids: string[]) => { const m = mk(id, names); m.info!.participants!.forEach((p, i) => (p.puuid = puuids[i])); m.metadata = { matchId: id, participants: puuids }; return m; };
  const ids = names.map((_, i) => `pp${i}`);
  const all = new Set(ids), nine = new Set(ids.slice(0, 9));
  const stats: Record<string, number> = {};
  assert.equal(addMatch(newLadderAcc(), mkP('M_1', ids), res, Date.now(), { master: { puuids: all, min: 10 }, stats }), true, '10/10 Diamante 4+ entra');
  assert.equal(addMatch(newLadderAcc(), mkP('M_2', ids), res, Date.now(), { master: { puuids: nine, min: 10 }, stats }), false, '9/10 no entra con min=10');
  assert.equal(stats.no_master_plus, 1);
  // mayoría Diamante 4+ (valor por defecto de los scripts): 6/10 entra, 5/10 no
  const { DEFAULT_MIN_MASTER } = await import('./_masterList');
  assert.equal(DEFAULT_MIN_MASTER, 6);
  assert.equal(addMatch(newLadderAcc(), mkP('M_6', ids), res, Date.now(), { master: { puuids: new Set(ids.slice(0, 6)), min: DEFAULT_MIN_MASTER }, stats }), true, '6/10 entra con la mayoría por defecto');
  assert.equal(addMatch(newLadderAcc(), mkP('M_7', ids), res, Date.now(), { master: { puuids: new Set(ids.slice(0, 5)), min: DEFAULT_MIN_MASTER }, stats }), false, '5/10 no entra');
  assert.equal(addMatch(newLadderAcc(), mkP('M_3', ids), res, Date.now(), { master: { puuids: nine, min: 9 }, stats }), true, 'min configurable');
  assert.equal(addMatch(newLadderAcc(), mkP('M_4', ids), res, Date.now(), { master: { puuids: new Set(), min: 10 }, stats }), false, 'sin lista no se puede verificar → se descarta');
  assert.equal(stats.sin_lista_master, 1);
  // sin puuid en participants: usa metadata.participants
  const m5 = mkP('M_5', ids); m5.info!.participants!.forEach((p) => delete p.puuid);
  assert.equal(addMatch(newLadderAcc(), m5, res, Date.now(), { master: { puuids: all, min: 10 } }), true, 'usa metadata.participants');
  // el recolector entrega la lista completa Diamante 4+ (incluye entradas no muestreadas)
  let listed: string[] = [];
  await collectLadder({ apiKey: 'k', region: 'LAS', maxPlayers: 0, matchesPerPlayer: 0, maxMatches: 0, days: 1, onMasterList: (p) => { listed = p; }, sleep: async () => {},
    fetchImpl: (async (url: string | URL | Request) => new Response(JSON.stringify(String(url).includes('/DIAMOND/I?page=1') ? [{ puuid: 'd' }] : String(url).includes('/DIAMOND/') ? [] : String(url).includes('challengerleagues') ? { entries: [{ puuid: 'a' }, { puuid: 'b' }] } : String(url).includes('masterleagues') && !String(url).includes('grand') ? { entries: [{ puuid: 'c' }] } : { entries: [] }), { status: 200 })) as typeof fetch,
    cache: { has: () => false, get: () => undefined, put: () => {} } });
  assert.deepEqual(listed.sort(), ['a', 'b', 'c', 'd'], 'lista Diamante 4+ completa (Master+ y Diamante I–IV)');
  // la salida declara si el rango fue verificado
  const { processMatches: pm, buildOutputs: bo } = await import('../src/ladder/process');
  const ok = Array.from({ length: 250 }, (_, i) => mkP(`Z_${i}`, ids));
  const o1 = bo(pm(ok, res, Date.now(), [], { puuids: all, min: 10 }), { regions: ['LAS'], now: Date.now(), patches: [], master: { puuids: all, min: 10 } });
  assert.equal(o1.meta.meta.masterPlus.verified, true);
  const o2 = bo(pm(ok, res, Date.now(), []), { regions: ['LAS'], now: Date.now(), patches: [] });
  assert.equal(o2.meta.meta.masterPlus.verified, false);
  console.log('✓ ladder: solo Diamante 4+ (mayoría verificada, lista completa, meta declara verificación)');
}

{
  const { nextLadderRefresh, splitDuration } = await import('../src/ladder/schedule');
  // Lunes 06:00 UTC: martes 2026-12-08 12:00Z → próximo lunes 2026-12-14 06:00Z
  assert.equal(new Date(nextLadderRefresh(Date.parse('2026-12-08T12:00:00Z'))).toISOString(), '2026-12-14T06:00:00.000Z');
  assert.equal(new Date(nextLadderRefresh(Date.parse('2026-12-14T05:59:00Z'))).toISOString(), '2026-12-14T06:00:00.000Z');
  assert.equal(new Date(nextLadderRefresh(Date.parse('2026-12-14T06:00:00Z'))).toISOString(), '2026-12-21T06:00:00.000Z');
  assert.deepEqual(splitDuration(90 * 3600_000 + 5 * 60_000), { d: 3, h: 18, m: 5 });
  // Todas las partidas cuentan sin importar el parche, hasta 1 año de antigüedad.
  const { LADDER_MAX_AGE_DAYS } = await import('../src/ladder/aggregate');
  const mkAt = (id: string, ver: string, ageDays: number): LadderMatch => { const m = mk(id, ['Ahri', 'Ashe', 'Garen', 'Lux', 'Jinx', 'Zed', 'Thresh', 'Leona', 'Yasuo', 'Ekko']); m.info!.gameVersion = ver; m.info!.gameEndTimestamp = Date.now() - ageDays * 86_400_000; return m; };
  const accAll = newLadderAcc(); const st: Record<string, number> = {};
  const okA = addMatch(accAll, mkAt('a', '16.23.1.1', 2), (p) => p.championName ?? null, Date.now(), { stats: st });
  const okB = addMatch(accAll, mkAt('b', '16.20.1.1', 40), (p) => p.championName ?? null, Date.now(), { stats: st });
  const okC = addMatch(accAll, mkAt('c', '16.10.1.1', LADDER_MAX_AGE_DAYS + 5), (p) => p.championName ?? null, Date.now(), { stats: st });
  assert.ok(okA && okB && !okC && st.demasiado_antigua === 1, 'parches distintos entran; más de 1 año se descarta');
  assert.equal([...accAll.patches.keys()].sort().join(','), '26.20,26.23');
  {
    // Ventana de 6 parches + dos horizontes de peso + invalidación por cambios de parche.
    const { patchRanking: pr2, LADDER_MAX_PATCHES, LADDER_META_HALF_LIFE_PATCHES, LADDER_HALF_LIFE_PATCHES: HL } = await import('../src/ladder/aggregate');
    const vers = ['16.24.1.1', '16.23.1.1', '16.22.1.1', '16.21.1.1', '16.20.1.1', '16.19.1.1', '16.18.1.1'];
    const rank = pr2(vers); const st2: Record<string, number> = {};
    const accW = newLadderAcc();
    const mine = vers.map((v, i) => addMatch(accW, mkAt('w' + i, v, 3), (p) => p.championName ?? null, Date.now(), { stats: st2, patchRank: rank }));
    assert.deepEqual(mine, [true, true, true, true, true, true, false], 'entran 6 parches; el 7.º queda fuera de la ventana');
    assert.equal(st2.fuera_de_ventana_de_parches, 1);
    assert.equal(LADDER_MAX_PATCHES, 6);
    const expEff = [0, 1, 2, 3, 4, 5].reduce((a, b) => a + Math.pow(0.5, b / LADDER_META_HALF_LIFE_PATCHES), 0);
    assert.ok(Math.abs(accW.gamesEff - expEff) < 1e-9 && LADDER_META_HALF_LIFE_PATCHES < HL, 'meta decae más rápido que el esqueleto');
    // Cambio de Ahri (key 103) en 26.23: partidas del 26.22 pesan 0.4 para Ahri y las del 26.23 pesan 1.
    const changes = { patches: ['26.22', '26.23'], champions: { '1': { changed: ['26.23'] } }, items: { '3089': ['26.23'] } };
    const mk3 = (id: string, ver: string) => { const m = mkAt(id, ver, 3); m.info!.participants!.forEach((p: any, j: number) => { p.championId = j + 1; }); return m; };
    const rk3 = pr2(['16.23.1.1', '16.22.1.1']);
    const a1 = newLadderAcc(), a0 = newLadderAcc();
    for (const [acc, ch] of [[a1, changes], [a0, undefined]] as const) {
      addMatch(acc, mk3('x1', '16.22.1.1'), (p) => p.championName ?? null, Date.now(), { patchRank: rk3, changes: ch });
      addMatch(acc, mk3('x2', '16.23.1.1'), (p) => p.championName ?? null, Date.now(), { patchRank: rk3, changes: ch });
    }
    const ahri1 = a1.champRole.get('Ahri|TOP')![0], ahri0 = a0.champRole.get('Ahri|TOP')![0], ashe1 = a1.champRole.get('Ashe|JUNGLE')![0], ashe0 = a0.champRole.get('Ashe|JUNGLE')![0];
    assert.ok(Math.abs(ashe1 - ashe0) < 1e-9, 'campeón sin cambios: peso intacto');
    assert.ok(ahri1 < ahri0 && Math.abs(ahri1 - (1 + Math.pow(0.5, 1 / LADDER_META_HALF_LIFE_PATCHES) * 0.4)) < 1e-9, 'campeón cambiado: la partida anterior al cambio pesa 40 %');
    const { champFactor, changeFactor } = await import('../src/ladder/patchChanges');
    assert.equal(champFactor(changes, 1, '26.22'), 0.4); assert.equal(champFactor(changes, 1, '26.23'), 1); assert.equal(champFactor(changes, 2, '26.20'), 1);
    assert.equal(changeFactor(['26.21', '26.22', '26.23'], undefined, '26.20'), Math.max(0.05, 0.4 ** 3));
    assert.equal(changeFactor(['26.23'], ['26.23'], '26.22'), 0.1, 'rework: 10 %');
  }
  // Builds: más datos extraídos de la misma muestra (lado, duración, parche, runas, stats).
  const { newBuildAcc, compactBuilds } = await import('../src/ladder/builds');
  const bacc = newBuildAcc();
  for (let i = 0; i < 20; i++) {
    const m = mkAt('b' + i, i % 2 ? '16.23.1.1' : '16.22.1.1', 3);
    m.info!.participants!.forEach((p: any) => { p.item0 = 3157; p.item1 = 3089; p.perks = { styles: [{ selection: [{ perk: 8112 }] }, { selection: [{ perk: 8139 }] }], statPerks: { offense: 5008, flex: 5008, defense: 5001 } }; p.kills = 5; p.deaths = 2; p.assists = 7; p.totalMinionsKilled = 180; });
    addMatch(accAll, m, (p) => p.championName ?? null, Date.now(), { builds: bacc });
  }
  const cb = compactBuilds(bacc, 5);
  const ahri = Object.entries(cb.builds).find(([k]) => k.startsWith('Ahri'))?.[1];
  assert.ok(ahri && ahri.raw === 20, 'n real de partidas');
  assert.ok(ahri!.side && ahri!.side.blue[0] > 18 && ahri!.side.blue[0] <= 20, 'lado azul');
  assert.ok(ahri!.patches && Object.keys(ahri!.patches).length === 2, 'por parche');
  assert.ok(ahri!.avg && ahri!.avg.k === 5, 'rendimiento medio');
  // Relaciones entre campeones (cualquier rol) + itemización por contexto + peso por parches.
  const { newRelAcc, compactRelations, compactItemContext } = await import('../src/ladder/relations');
  const { patchRanking, LADDER_HALF_LIFE_PATCHES } = await import('../src/ladder/aggregate');
  const rk = patchRanking(['16.23.1.1', '16.22.9.9', '16.20.1.1', undefined]);
  assert.deepEqual([...rk.entries()], [['26.23', 0], ['26.22', 1], ['26.20', 2]], 'ranking de parches: 0 = el más reciente');
  const racc = newRelAcc(); const lacc = newLadderAcc();
  const T = ['Ahri', 'Ashe', 'Garen', 'Lux', 'Jinx', 'Zed', 'Thresh', 'Leona', 'Yasuo', 'Ekko']; // Ahri MID?: posiciones por índice%5
  for (let i = 0; i < 30; i++) {
    const m = mkAt('r' + i, i < 10 ? '16.23.1.1' : '16.21.1.1', 1); const win = i % 3 !== 0; // Ahri (azul) gana 2/3
    m.info!.participants!.forEach((p: any, j: number) => {
      p.win = j < 5 ? win : !win; p.kills = j === 0 ? 8 : 2; p.deaths = 3; p.assists = 4; p.goldEarned = j === 0 ? 15000 : j === 5 ? 12000 : 10000; p.champExperience = j === 0 ? 18000 : 15000; p.totalMinionsKilled = 200; p.visionScore = 20;
      p.totalDamageDealtToChampions = 20000; p.magicDamageDealtToChampions = j >= 5 ? 18000 : 2000; p.physicalDamageDealtToChampions = j >= 5 ? 2000 : 18000; p.trueDamageDealtToChampions = 0;
      p.item0 = j === 0 && j < 5 && i % 2 ? 3157 : 3089; p.item1 = 3020;
    });
    addMatch(lacc, m, (p) => p.championName ?? null, Date.now(), { relations: racc, patchRank: patchRanking([m.info!.gameVersion, '16.23.1.1', '16.21.1.1']) });
  }
  const rel = compactRelations(racc, { minRaw: 5 }).relations;
  const ahriRel = rel['Ahri|TOP'];
  assert.ok(ahriRel, 'Ahri en TOP (posición 0)');
  const vsLane = ahriRel.E.TOP.find((e) => e[0] === 'Yasuo' || e[0] === 'Zed');
  assert.ok(vsLane && vsLane[3] === 30 && Math.abs(vsLane[2] / vsLane[1] - 20 / 30) < 0.06, 'win rate contra el rival de línea');
  const vsOtherRole = ahriRel.E.JUNGLE?.[0]; assert.ok(vsOtherRole && vsOtherRole[3] === 30, 'contra un enemigo de OTRO rol también');
  assert.ok(ahriRel.A.JUNGLE?.[0] && ahriRel.A.SUPPORT?.[0] && ahriRel.A.MID?.[0], 'con aliados de todos los roles');
  assert.ok(vsLane![12] > 0 && vsLane![13] > 0, 'diferencia de oro y exp contra el rival de línea');
  assert.ok(vsLane![7] > 0 && vsLane![8] > 0 && vsLane![4] > 0, 'oro/min, exp/min y kills medias');
  const ic = compactItemContext(racc, { minRaw: 5, minFocal: 5 }).itemContext['Ahri|TOP'];
  assert.ok(ic && ic.ctx['ed:AP'] && ic.ctx['ec:Zed'] && ic.ctx['ac:Ashe'] && ic.ctx['el:Yasuo'] === undefined ? true : ic.ctx['el:Zed'] !== undefined || ic.ctx['el:Yasuo'] !== undefined, 'contextos de ítems');
  assert.ok(ic.base.some(([id]) => id === 3089), 'base de ítems del campeón');
  // peso por parches: parche más nuevo pesa 1, el de 2 atrás 0.5^(2/vida media)
  const wA = lacc.gamesEff; assert.ok(wA < 30 && wA > 30 * Math.pow(0.5, 2 / LADDER_HALF_LIFE_PATCHES) - 1e-6, 'muestra efectiva por parches');
  const { setLadderRelationsForTest, ladderVs, ladderWith, ladderItemAdjustments, ladderRelationRank } = await import('../src/utils/ladderRelations');
  const outP = (await import('../src/ladder/process')).buildOutputs;
  setLadderRelationsForTest({ meta: { entries: 1 }, relations: rel } as any, { meta: { entries: 1 }, itemContext: compactItemContext(racc, { minRaw: 5, minFocal: 5 }).itemContext } as any);
  void outP;
  const v = ladderVs('Ahri', 'TOP', 'Zed'); assert.ok(v && v.role === 'MID' || v?.role === 'TOP', 'ladderVs sin indicar rol');
  const lane = ladderVs('Ahri', 'TOP', 'Yasuo', 'TOP') ?? ladderVs('Ahri', 'TOP', 'Zed', 'TOP'); assert.ok(lane && lane.goldDiff !== null && lane.goldDiff > 0, 'ladderVs rival de línea trae diferencias');
  const ally = ladderWith('Ahri', 'TOP', 'Lux'); assert.ok(ally && ally.winRate > 0.6 && ally.role === 'ADC', 'ladderWith');
  assert.ok(ladderRelationRank('Ahri', 'TOP', 'E', 'MID', 'best', 5).length >= 1, 'ranking de relaciones');
  assert.ok(Array.isArray(ladderItemAdjustments('Ahri', 'TOP', { enemyMix: 'AP', enemies: ['Zed'] })), 'ajustes de ítems');
  const { ladderMatchupView, ladderLaneMatchups, ladderFocalRoles } = await import('../src/utils/ladderRelations');
  const mv = ladderMatchupView('Ahri', 'TOP', 'Zed');
  assert.ok(mv.lane && mv.lane.role === 'TOP' && mv.lane.raw === 30, 'matchup: misma línea primero');
  assert.ok(mv.general && mv.general.raw === 30, 'matchup: general = suma de todos los roles del rival (Zed solo juega TOP)');
  assert.ok(ladderMatchupView('Ahri', 'TOP', 'Leona').others.length >= 1 && ladderMatchupView('Ahri', 'TOP', 'Leona').lane === null, 'matchup: rival de otro rol aparece en "otros roles" y sin línea');
  assert.ok(ladderLaneMatchups('Ahri', 'TOP').some((s) => s.champ === 'Zed') && ladderFocalRoles('Ahri').includes('TOP'), 'lista de la misma línea y roles con datos');
  // processMatches con fábrica: recorre dos veces sin materializar la lista (la caché real no entra en memoria).
  const { processMatches } = await import('../src/ladder/process');
  let loads = 0; const mkF = (i: number) => mkAt('f' + i, i % 2 ? '16.23.1.1' : '16.21.1.1', 2);
  const viaFactory = processMatches(function* () { loads++; for (let i = 0; i < 6; i++) yield mkF(i); }, (p: any) => p.championName ?? null, Date.now());
  assert.equal(loads, 2, 'dos pasadas (parches y agregación)');
  assert.equal(viaFactory.valid, 6, 'fábrica: partidas válidas');
  const { ladderSynergyView } = await import('../src/utils/ladderRelations');
  const sv = ladderSynergyView('Ahri', 'TOP', 'Lux');
  assert.ok(sv.general && sv.general.raw === 30 && sv.mine[0].role === 'ADC', 'sinergia: Ahri TOP + Lux ADC');
  console.log('✓ ladder: calendario de actualización; todas las partidas (cualquier parche) hasta 1 año');
}

{
  const { extractSnapshot, addTimeline, compactTimeline, newTimelineAcc } = await import('../src/ladder/timeline');
  const { setLadderTimelineForTest, ladderLaneTimeline } = await import('../src/utils/ladderTimeline');
  const frames = Array.from({ length: 27 }, (_, m) => ({ participantFrames: Object.fromEntries(Array.from({ length: 10 }, (_, p) => [String(p + 1), { totalGold: 500 + m * (p === 0 ? 400 : 300), xp: m * 300, minionsKilled: m * 7, jungleMinionsKilled: 0 }])) }));
  const snap = extractSnapshot('X_1', { info: { frames, frameInterval: 60000 } })!;
  assert.equal(snap.s.length, 10); assert.equal(snap.s[0]![3], 500 + 10 * 400, 'oro del participante 1 en el minuto 10');
  assert.equal(extractSnapshot('X_2', { info: { frames: frames.slice(0, 12), frameInterval: 60000 } })!.s[0], null, 'partida corta: sin marcas tardías');
  const mkP = (i: number, champ: string, pos: string, team: number, win: boolean) => ({ participantId: i, championName: champ, teamPosition: pos, teamId: team, win }) as never;
  const m = { metadata: { matchId: 'X_1' }, info: { participants: [mkP(1, 'Ahri', 'MIDDLE', 100, true), mkP(2, 'Zed', 'MIDDLE', 200, false), ...[3, 4, 5, 6, 7, 8, 9, 10].map((i) => mkP(i, 'C' + i, ['TOP', 'TOP', 'JUNGLE', 'JUNGLE', 'BOTTOM', 'BOTTOM', 'UTILITY', 'UTILITY'][i - 3], i % 2 ? 100 : 200, i % 2 === 1))] } } as never;
  const acc = newTimelineAcc();
  assert.equal(addTimeline(acc, m, snap, (p) => (p.championName as string)), true);
  const c = compactTimeline(acc, { minAll: 1, minVs: 1 });
  const ahri = c.lane['Ahri|MID']; assert.ok(ahri, 'Ahri MID con datos');
  assert.equal(ahri.all[0], 1); assert.equal(ahri.vs.Zed[4 + 3], 1000, 'Δ oro a los 10: 4500 − 3500');
  assert.equal(ahri.all[2], 1, 'va arriba a los 10');
  assert.equal(c.lane['Zed|MID'].all[2], 0, 'el rival no va arriba a los 10');
  setLadderTimelineForTest({ meta: { games: 1, marks: [5, 10, 15, 20, 25] }, lane: c.lane });
  const cur = ladderLaneTimeline('Ahri', 'MID', 'Zed');
  assert.equal(cur.matchup!.points[1].gold, 1000); assert.equal(cur.matchup!.points[1].minute, 10);
  assert.equal(cur.matchup!.points.length, 5);
  console.log('✓ ladder: timeline (oro/exp/CS por minuto de línea)');
}

// ── attachRankSnapshot: rango individual por partida (al recolectar) ──
{
  const { attachRankSnapshot } = await import('../src/ladder/collector');
  const m = { info: { participants: [{ puuid: 'a' }, { puuid: 'b' }, { puuid: 'c' }, {}] } } as never;
  const n = attachRankSnapshot(m, new Map([['a', 'D2'], ['c', 'MASTER'], ['zz', 'D1']]));
  if (n !== 2 || JSON.stringify((m as { dmRanks?: unknown }).dmRanks) !== JSON.stringify({ a: 'D2', c: 'MASTER' })) throw new Error('attachRankSnapshot: rangos incorrectos');
  const m2 = { info: { participants: [{ puuid: 'q' }] } } as never;
  if (attachRankSnapshot(m2, new Map()) !== 0 || 'dmRanks' in (m2 as object)) throw new Error('attachRankSnapshot: sin rangos no debe escribir nada');
  console.log('attachRankSnapshot OK');
}
