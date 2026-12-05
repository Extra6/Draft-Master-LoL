/**
 * Historial incremental de Riot por cola (simulado: valida la lógica, NO prueba contra Riot real):
 *  - Más de 15 partidas / más de 15 campeones: el historial se completa en sincronizaciones sucesivas.
 *  - SoloQ, Flex y Normales se contabilizan por separado; el récord oficial (League-V4) no se mezcla con el registro.
 *  - IDs ya conocidos no se vuelven a descargar; un PUUID distinto invalida los IDs conocidos.
 *  - El presupuesto por sincronización se respeta y lo pendiente se informa.
 */
import { createRiotService } from '../server/riotService';
import { getKnownRiotMatchIds, summarizeLogByQueue, buildSyncKnowledge, aggregateRiotLogByChampion } from '../src/teamPrep/riotLog';
import { createBlankTeamProfile, mergeRiotSyncIntoPlayer } from '../src/teamPrep/storage';

let failed = 0;
const assert = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) failed++; };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const puuid = 'c'.repeat(78);
const NOW = 1_800_000_000_000;
// IDs más recientes primero (como Match-V5). SOLO 120, FLEX 40, NORMAL 10.
const mk = (prefix: number, n: number) => Array.from({ length: n }, (_, i) => `LA2_${prefix * 1000 + (n - i)}`);
const SOLO = mk(1, 120), FLEX = mk(2, 40), NORMAL = mk(3, 10);
const groupOf = (id: string) => (id.startsWith('LA2_1') && Number(id.slice(4)) < 2000 ? 'SOLO' : Number(id.slice(4)) < 3000 ? 'FLEX' : 'NORMAL');
const queueOf: Record<string, number> = { SOLO: 420, FLEX: 440, NORMAL: 400 };
let detailCalls = 0;

const fetchFn = async (url: string): Promise<Response> => {
  if (url.includes('ddragon')) return json(404, {});
  if (url.includes('/accounts/by-riot-id/') || url.includes('/accounts/by-puuid/')) return json(200, { puuid, gameName: 'Yo', tagLine: 'LAS' });
  if (url.includes('/summoners/by-puuid/')) return json(200, { puuid, summonerLevel: 300, profileIconId: 12 });
  if (url.includes('/entries/by-puuid/')) {
    return json(200, [
      { queueType: 'RANKED_SOLO_5x5', tier: 'GOLD', rank: 'II', leaguePoints: 40, wins: 192, losses: 173 },
      { queueType: 'RANKED_FLEX_SR', tier: 'SILVER', rank: 'I', leaguePoints: 10, wins: 30, losses: 20 },
    ]);
  }
  if (url.includes('/champion-masteries/by-puuid/')) {
    return json(200, Array.from({ length: 30 }, (_, i) => ({ championId: i + 1, championLevel: 7, championPoints: 100000 - i * 1000, lastPlayTime: NOW - i * 86400000 })));
  }
  if (url.includes('/matches/by-puuid/') && url.includes('/ids')) {
    const u = new URL(url);
    const start = Number(u.searchParams.get('start') || 0), count = Number(u.searchParams.get('count') || 20);
    const list = u.searchParams.get('queue') === '420' ? SOLO : u.searchParams.get('queue') === '440' ? FLEX : u.searchParams.get('type') === 'normal' ? NORMAL : [];
    return json(200, list.slice(start, start + count));
  }
  const m = url.match(/\/matches\/(LA2_\d+)$/);
  if (m) {
    detailCalls++;
    const id = m[1], g = groupOf(id), idx = Number(id.slice(4));
    return json(200, { info: { queueId: queueOf[g], gameDuration: 1700, gameEndTimestamp: NOW - (5000 - (idx % 1000)) * 60000 - (g === 'SOLO' ? 0 : 1), participants: [
      { puuid, championId: (idx % 25) + 1, championName: '', teamPosition: 'MIDDLE', win: idx % 3 !== 0, kills: 5, deaths: 4, assists: 6 } ] } });
  }
  return json(404, {});
};

async function main() {
  const svc = createRiotService({ apiKey: 'RGAPI-hist', nowFn: () => NOW, sleepFn: async () => {}, fetchFn });
  const team = createBlankTeamProfile({ name: 'X', tag: 'X', sideType: 'OWN', region: 'LA2' });
  let player = team.roster[2];

  const s1 = await svc.syncPlayer({ gameName: 'Yo', tagLine: 'LAS', region: 'LA2', ...buildSyncKnowledge(player.riotAccount) });
  assert(s1.newMatches.length === 40 && detailCalls === 40, 'La primera sincronización respeta el presupuesto de 40 descargas de detalle');
  assert(s1.backlogRemaining === 110 && s1.moreHistoryPossible, 'Informa partidas pendientes (110) y que hay más historial posible');
  assert(s1.account.rankedSolo?.wins === 192 && s1.account.rankedSolo?.losses === 173, 'El récord oficial de SoloQ (League-V4) se conserva tal cual (192W-173L)');

  player = mergeRiotSyncIntoPlayer(player, s1);
  let guard = 0;
  while (guard++ < 10) {
    const r = await svc.syncPlayer({ puuid, region: 'LA2', ...buildSyncKnowledge(player.riotAccount) });
    player = mergeRiotSyncIntoPlayer(player, r);
    if (r.backlogRemaining === 0 && !r.moreHistoryPossible) break;
  }
  const log = player.riotAccount!.matchLog!;
  const ids = new Set(log.map((m) => m.matchId));
  assert(log.length === 170 && ids.size === 170, 'Tras sincronizaciones sucesivas el registro tiene las 170 partidas, sin duplicados');
  assert(detailCalls === 170, 'Nunca se descarga dos veces la misma partida (170 detalles en total)');
  const q = summarizeLogByQueue(log);
  assert(q.SOLO.games === 120 && q.FLEX.games === 40 && q.NORMAL.games === 10 && q.CLASH.games === 0, 'SoloQ, Flex y Normales se contabilizan por separado');
  const solo = log.filter((m) => m.queueGroup === 'SOLO');
  assert(q.SOLO.wins === solo.filter((m) => m.win).length && q.SOLO.wins + q.SOLO.losses === 120, 'Victorias/derrotas por cola coinciden con las partidas reales');
  const distinct = aggregateRiotLogByChampion(log, player.riotAccount!.masteries, 'x');
  const withGames = [...distinct.values()].filter((v) => v.stats.games > 0).length;
  assert(withGames === 25, `Se reconocen los 25 campeones jugados (no solo los de una muestra de 15): ${withGames}`);
  assert(player.pool.length >= 25 && player.pool.every((e) => (e.riotStats?.games || 0) > 0), 'El pool incorpora todos los campeones con partidas reales');
  const mastery30 = player.riotAccount!.masteries!.length;
  assert(mastery30 === 30, 'La maestría de por vida de los 30 campeones queda guardada (fuente independiente del historial)');
  assert(player.riotAccount!.rankedSolo?.wins === 192, 'El récord oficial persiste en la cuenta, separado del registro de partidas');
  const entry = player.pool.find((e) => e.riotStats?.byQueue?.FLEX);
  assert(Boolean(entry && entry.riotStats!.byQueue!.SOLO), 'Cada campeón guarda su desglose por cola');

  // IDs conocidos solo valen para la misma cuenta
  const other = await svc.syncPlayer({ puuid, region: 'LA2', knownMatchIds: getKnownRiotMatchIds(player.riotAccount), expectedPuuid: 'z'.repeat(78), forceRefresh: true });
  assert(other.newMatches.length === 40, 'Con otro PUUID esperado se ignoran los IDs conocidos (no se asume historial ajeno)');

  // Cambiar de cuenta no mezcla registros
  const otherPuuid = 'd'.repeat(78);
  const swapped = mergeRiotSyncIntoPlayer(player, { ...s1, account: { ...s1.account, puuid: otherPuuid } });
  assert(swapped.riotAccount!.matchLog!.length === s1.newMatches.length, 'Al cambiar de cuenta (otro PUUID) se descarta el registro de la cuenta anterior');

  console.log(failed ? `\n${failed} prueba(s) de historial fallaron` : '\nTodas las pruebas de historial pasaron');
  
// --- Sincronización completa por rondas ---
{
  const { syncRiotUntilComplete } = await import('../src/teamPrep/riotSyncLoop');
  const svc = createRiotService({ apiKey: 'RGAPI-loop', nowFn: () => NOW, sleepFn: async () => {}, fetchFn });
  const team = createBlankTeamProfile({ name: 'L', tag: 'L', sideType: 'OWN' });
  const base = team.roster[2];
  const progress: number[] = [];
  const res = await syncRiotUntilComplete(base, {
    gameName: 'Yo', tagLine: 'LAS', region: 'LA2' as any,
    interRoundDelayMs: 0, sleep: async () => {},
    sync: (p) => svc.syncPlayer(p as any) as any,
    onProgress: (i) => progress.push(i.backlogRemaining),
  });
  const log = res.player.riotAccount?.matchLog || [];
  assert(res.rounds > 1 && log.length > 60, `El loop descarga más de una tanda (${res.rounds} rondas, ${log.length} partidas)`);
  assert(new Set(log.map((m) => m.matchId)).size === log.length, 'El loop no duplica partidas entre rondas');
  assert(res.rounds <= 12, 'El loop está acotado por maxRounds');
}

// --- Registro lleno: lo que no entra se archiva como conocido (antes se redescargaba en cada ronda y el historial no se agotaba) ---
{
  const { mergeMatchLogWithOverflow, MATCH_LOG_CAP, getKnownRiotMatchIds } = await import('../src/teamPrep/riotLog');
  const mk = (i: number) => ({ matchId: `LA2_${i}`, endMs: 2_000_000_000_000 - i * 1000, queueGroup: 'SOLO' as const, championId: 'Ahri', role: 'MID' as const, win: true, kills: 1, deaths: 1, assists: 1, durationSec: 1800 });
  const prev = Array.from({ length: MATCH_LOG_CAP }, (_, i) => mk(i));
  const older = Array.from({ length: 30 }, (_, i) => mk(MATCH_LOG_CAP + 100 + i));
  const { log, overflowIds } = mergeMatchLogWithOverflow(prev, older);
  assert(log.length === MATCH_LOG_CAP && log[0].matchId === 'LA2_0', 'Con el registro lleno se conservan las partidas más recientes');
  assert(overflowIds.length === 30 && overflowIds.every((id) => older.some((m) => m.matchId === id)), 'Las partidas viejas que no entran se devuelven para archivarlas');
  const team = createBlankTeamProfile({ name: 'O', tag: 'O', sideType: 'OWN' });
  const p0 = { ...team.roster[0], riotAccount: { gameName: 'Yo', tagLine: 'LAS', region: 'LA2' as any, status: 'LINKED' as any, puuid: 'P', matchLog: prev, ignoredMatchIds: [] } as any };
  const merged = mergeRiotSyncIntoPlayer(p0 as any, { account: { puuid: 'P', gameName: 'Yo', tagLine: 'LAS', region: 'LA2' }, newMatches: older, ignoredMatchIds: [], masteries: [], masteryHighlights: [], totalMasteryCount: 0, backlogRemaining: 0, moreHistoryPossible: false, syncedAt: new Date().toISOString() } as any);
  const known = new Set(getKnownRiotMatchIds(merged.riotAccount));
  assert(older.every((m) => known.has(m.matchId)), 'Tras fusionar, las partidas archivadas figuran como conocidas y no se vuelven a pedir al servidor');
}

// --- La sincronización no pisa lo que el usuario editó mientras corría (roles flex, tiers) ---
{
  const { carrySyncOnto } = await import('../src/teamPrep/storage');
  const team = createBlankTeamProfile({ name: 'K', tag: 'K', sideType: 'OWN' });
  const old = { ...team.roster[4], displayName: 'Nacho', pool: [{ id: 'a', championId: 'Nautilus', primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], tier: 'COMFORT', isFlex: false, updatedAt: 'x', riotStats: null }] } as any;
  const synced = { ...old, riotAccount: { gameName: 'Z', tagLine: 'LAS', region: 'LA2', status: 'LINKED', puuid: 'P', matchLog: [], syncState: 'UPDATED' }, pool: [{ ...old.pool[0], riotStats: { games: 9, wins: 5, losses: 4 } }, { id: 'b', championId: 'Lux', primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], tier: 'SITUATIONAL', isFlex: false, updatedAt: 'y', riotStats: { games: 3, wins: 1, losses: 2 } }] } as any;
  const edited = { ...old, flexPositions: ['JUNGLE', 'MID'], pool: [{ ...old.pool[0], tier: 'SIGNATURE', plausibleRoles: ['SUPPORT', 'JUNGLE'] }] } as any;
  const out = carrySyncOnto(edited, synced);
  assert(out.flexPositions?.join() === 'JUNGLE,MID', 'Los roles flex editados durante la sync se conservan');
  const naut = out.pool.find((e: any) => e.championId === 'Nautilus');
  assert(naut.tier === 'SIGNATURE' && naut.plausibleRoles.includes('JUNGLE') && naut.riotStats.games === 9, 'Tier y roles editados se conservan y se actualizan las stats de Riot');
  assert(out.pool.some((e: any) => e.championId === 'Lux') && out.riotAccount?.puuid === 'P', 'Se agregan campeones nuevos y la cuenta sincronizada');
}

// --- Cancelación de una sincronización que espera la ventana de Riot (no hay que esperar 65 s) ---
{
  const { syncRiotUntilComplete, requestCancelRiotSync, activeRiotSyncs, waitRiotSyncIdle, riotWaitRemainingMs } = await import('../src/teamPrep/riotSyncLoop');
  const team = createBlankTeamProfile({ name: 'C', tag: 'C', sideType: 'OWN' });
  const base = team.roster[1];
  let calls = 0;
  const t0 = Date.now();
  const p = syncRiotUntilComplete(base, {
    gameName: 'Yo', tagLine: 'LAS', region: 'LA2' as any, rateLimitWaitMs: 60_000,
    sync: async () => { calls++; throw new Error('429 Límite de Riot alcanzado. Reintentá en 60s'); },
  }).catch((e) => ({ error: e }));
  await new Promise((r) => setTimeout(r, 300));
  assert(activeRiotSyncs.has(base.id), 'Mientras espera la ventana de Riot, la sincronización figura como activa');
  assert(riotWaitRemainingMs(base.id) > 50_000, `La espera por el límite de Riot expone cuenta regresiva (${Math.round(riotWaitRemainingMs(base.id) / 1000)}s)`);
  requestCancelRiotSync(base.id);
  await waitRiotSyncIdle(base.id, 5000);
  assert(riotWaitRemainingMs(base.id) === 0, 'Al cancelar se limpia la cuenta regresiva');
  await p;
  assert(!activeRiotSyncs.has(base.id) && Date.now() - t0 < 5000 && calls === 1, `Cancelar corta la espera de 60 s al instante (${Date.now() - t0} ms, ${calls} llamada)`);
}

// --- Auto-sync: cuándo hace falta y espera ante 429 ---
{
  const { playerNeedsRiotSync } = await import('../src/teamPrep/useAutoRiotSync');
  const { syncRiotUntilComplete } = await import('../src/teamPrep/riotSyncLoop');
  const t = createBlankTeamProfile({ name: 'A', tag: 'A', sideType: 'OWN' });
  const pl: any = { ...t.roster[0], riotAccount: { gameName: 'Yo', tagLine: 'LAS', region: 'LA2', puuid, status: 'LINKED', lastSyncedAt: new Date(NOW).toISOString(), backlogRemaining: 0, moreHistoryPossible: false } };
  assert(!playerNeedsRiotSync(pl, NOW + 3600_000), 'Auto-sync: cuenta completa y reciente no se vuelve a sincronizar');
  assert(playerNeedsRiotSync(pl, NOW + 13 * 3600_000), 'Auto-sync: cuenta vieja (>12 h) se actualiza sola');
  assert(playerNeedsRiotSync({ ...pl, riotAccount: { ...pl.riotAccount, backlogRemaining: 30 } }, NOW), 'Auto-sync: backlog pendiente se completa solo');
  assert(playerNeedsRiotSync({ ...pl, riotAccount: { ...pl.riotAccount, lastSyncedAt: null } }, NOW), 'Auto-sync: cuenta nunca sincronizada se sincroniza');
  assert(playerNeedsRiotSync({ ...pl, riotAccount: { ...pl.riotAccount, syncState: 'SYNCING', backlogRemaining: 30 } }, NOW), 'Auto-sync: un SYNCING persistido de una sesión anterior no bloquea la reanudación');
  const { regionLabel } = await import('../src/teamPrep/riotRegions');
  assert(regionLabel('LA2') === 'LAS' && regionLabel('LA1') === 'LAN' && regionLabel('EUW1') === 'EUW' && regionLabel('KR') === 'KR', 'Regiones: se muestran LAS/LAN/EUW en vez de LA2/LA1/EUW1');
  assert(!playerNeedsRiotSync({ ...pl, riotAccount: { gameName: 'Yo', tagLine: 'LAS', region: 'LA2', status: 'REGISTERED' } }, NOW), 'Auto-sync: sin PUUID no intenta');

  const waits: number[] = [];
  let n = 0;
  const flaky = async (p: any) => {
    n++;
    if (n === 1) throw Object.assign(new Error('Límite de solicitudes de Riot API alcanzado (HTTP 429). Reintentá en 7s.'), { status: 429 });
    return svc.syncPlayer(p);
  };
  const svc2 = createRiotService({ apiKey: 'RGAPI-rl', nowFn: () => NOW, sleepFn: async () => {}, fetchFn });
  const base2 = createBlankTeamProfile({ name: 'B', tag: 'B', sideType: 'OWN' }).roster[2];
  const r2 = await syncRiotUntilComplete(base2, {
    gameName: 'Yo', tagLine: 'LAS', region: 'LA2' as any, interRoundDelayMs: 0,
    sleep: async (ms) => { waits.push(ms); },
    sync: (p) => (n++ === 0 ? Promise.reject(new Error('Límite de solicitudes de Riot API alcanzado (HTTP 429). Reintentá en 7s.')) : (svc2.syncPlayer(p as any) as any)),
  });
  assert(waits[0] === 9000, 'Loop espera lo que indica Riot (7s + margen) ante 429 y continúa');
  assert((r2.player.riotAccount?.matchLog?.length || 0) > 60, 'Tras el 429 el loop sigue y completa el historial');
  void flaky;

  // Ronda sin partidas por fallos de descarga (límite de Riot/timeouts): el loop espera y sigue, no se rinde.
  const waits3: number[] = [];
  let k = 0;
  const svc3 = createRiotService({ apiKey: 'RGAPI-rl3', nowFn: () => NOW, sleepFn: async () => {}, fetchFn });
  const base3 = createBlankTeamProfile({ name: 'C', tag: 'C', sideType: 'OWN' }).roster[3];
  const r3 = await syncRiotUntilComplete(base3, {
    gameName: 'Yo', tagLine: 'LAS', region: 'LA2' as any, interRoundDelayMs: 0,
    sleep: async (ms) => { waits3.push(ms); },
    sync: async (p) => {
      const real: any = await svc3.syncPlayer(p as any);
      // 2.ª y 3.ª llamada: Riot rechazó todas las descargas de partidas (nada nuevo, matchesFailed>0)
      if (k++ === 1 || k === 3) return { ...real, newMatches: [], ignoredMatchIds: [], matchesFailed: 5, backlogRemaining: Math.max(real.backlogRemaining, 5), moreHistoryPossible: true };
      return real;
    },
  });
  assert(waits3.filter((w) => w >= 1000).length >= 2, 'Rondas vacías por fallos de descarga: el loop espera y reintenta');
  assert((r3.player.riotAccount?.matchLog?.length || 0) > 60 && r3.completed, 'Tras rondas fallidas el loop agota el historial completo');

  // Error transitorio (timeout de la función serverless / 504): se reintenta en vez de cortar.
  const waits4: number[] = [];
  let q = 0;
  const svc4 = createRiotService({ apiKey: 'RGAPI-rl4', nowFn: () => NOW, sleepFn: async () => {}, fetchFn });
  const base4 = createBlankTeamProfile({ name: 'D', tag: 'D', sideType: 'OWN' }).roster[4];
  const r4 = await syncRiotUntilComplete(base4, {
    gameName: 'Yo', tagLine: 'LAS', region: 'LA2' as any, interRoundDelayMs: 0,
    sleep: async (ms) => { waits4.push(ms); },
    sync: (p) => (q++ === 1 ? Promise.reject(new Error('HTTP 504 FUNCTION_INVOCATION_TIMEOUT')) : (svc4.syncPlayer(p as any) as any)),
  });
  assert(waits4.length >= 1 && (r4.player.riotAccount?.matchLog?.length || 0) > 60 && r4.completed, 'Un 504/timeout puntual se reintenta y el historial se completa');

  // Regresión: un campeón cuyas partidas ya no están en el registro (ni tiene maestría) no conserva estadísticas Riot obsoletas.
  {
    const base = createBlankTeamProfile({ name: 'E', tag: 'E', sideType: 'OWN' }).roster[0];
    const withStale = { ...base, pool: [{ id: 'p1', championId: 'Ahri', primaryRole: base.position, plausibleRoles: [base.position], tier: 'COMFORT', isFlex: false, notes: '', updatedAt: '2026-01-01', riotStats: { source: 'RIOT_API', syncedAt: '2026-01-01', lastPlayedAt: null, games: 9, wins: 5, losses: 4, kda: '2.00', masteryLevel: null, masteryPoints: null, recentTrend: null, byRole: {}, byQueue: {}, matchIds: [] } }] } as any;
    const merged = mergeRiotSyncIntoPlayer(withStale, {
      account: { puuid: 'e'.repeat(78), gameName: 'X', tagLine: 'LAS', region: 'LA2' }, newMatches: [], ignoredMatchIds: [], masteries: [], masteryHighlights: [],
      totalMasteryCount: 0, masteryProfile: null, backlogRemaining: 0, moreHistoryPossible: false, syncedAt: '2026-12-05T00:00:00Z',
    } as any);
    assert(merged.pool[0].riotStats === undefined, 'Estadísticas Riot sin respaldo en el registro se descartan al sincronizar');
  }
}
process.exit(failed ? 1 : 0);
}
main();
