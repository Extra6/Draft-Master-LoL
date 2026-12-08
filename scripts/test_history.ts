import assert from 'node:assert/strict';
import { analyzePostGame } from '../src/companion/postGame';
import { DEMO_POST_GAME } from '../src/companion/demoSession';
import { toHistoryEntry, mergeHistory, aggregateHistory, recordEntries, loadHistory, entryFromRecentGame, historyToRecentGames, type HistoryEntry, type KeyValueStore } from '../src/companion/historyStore';
import { buildCoachReport, makeGoal, goalProgress, MIN_SAMPLE } from '../src/coach/improvementCoach';
import { parseTimestamp, formatTimestamp, reviewPoints, addNote, removeNote, loadNotes, saveNotes, videoTimeFor } from '../src/vod/vodReview';
import { augmentProfileWithHistory, EMPTY_PROFILE } from '../src/companion/playerProfile';
import { analyzeInGame, type LiveClientData } from '../src/companion/inGame';

const mem = (): KeyValueStore & { data: Record<string, string> } => { const data: Record<string, string> = {}; return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } }; };

// --- Historial ---
const analysis = analyzePostGame(DEMO_POST_GAME);
const e1 = toHistoryEntry(DEMO_POST_GAME, analysis);
assert.equal(e1.matchId, DEMO_POST_GAME.matchId);
assert.ok(e1.analysis && e1.analysis.moments.length > 0, 'la partida guarda sus momentos clave');
assert.ok(JSON.stringify(e1).length < 12_000, 'entrada compacta (cabe cientos en localStorage)');
const store = mem();
recordEntries([e1], store);
recordEntries([e1], store);
assert.equal(loadHistory(store).length, 1, 'no duplica la misma partida');
const mk = (i: number, over: Partial<HistoryEntry> = {}): HistoryEntry => ({
  matchId: `M${i}`, source: 'RIOT_MATCH_V5', ts: 1_000_000 + i * 3_600_000, queueId: 420, win: i % 2 === 0, championId: i % 3 === 0 ? 'Ahri' : 'Ekko', role: 'MID', opponentChampionId: 'Zed',
  kills: 5, deaths: 4, assists: 6, cs: 210, durationSec: 1800, gold: 11000, damage: 21000, vision: 20, wardsPlaced: 8, controlWards: 2, hasTimeline: true,
  analysis: { killParticipationPct: 50, damageSharePct: 28, csPerMin: 7, csDropOffPerMin: 2.5, visionPerMin: 0.7, laneDiffAt10: 100, laneDiffAt14: -300, teamDiffAt14: 0, teamDiffEnd: 0, trajectory: 'BACK_AND_FORTH', laneVerdict: 'EVEN', phases: [], totalDeaths: 4, preObjectiveDeaths: 2, earlyLaneDeaths: 2, isolatedMidLateDeaths: 1, eliteParticipationPct: 40, missedObjectiveWindows: 1, objectivesVerdict: 'AVERAGE', mistakes: [], strengths: [], priorities: [], moments: [{ sec: 600, label: 'muerte', kind: 'DEATH' }] },
  ...over,
});
const many = Array.from({ length: 24 }, (_, i) => mk(i));
const st = aggregateHistory(many);
assert.equal(st.games, 24);
assert.equal(st.wins, 12);
assert.ok(st.byChampion.some((c) => c.championId === 'Ekko') && st.byRole[0].role === 'MID');
assert.equal(st.form.length, 10);
assert.ok(st.trend && st.trend.recentGames === 10);
assert.equal(st.kda, 2.8);
// Fusión: una partida del cliente y su análisis completo son la misma partida
const lcu = entryFromRecentGame({ championId: 'Ekko', role: 'MID', win: true, kills: 1, deaths: 1, assists: 1, cs: 1, durationMin: 20, gold: 1, damage: 1, vision: 1, createdAt: mk(5).ts + 30_000, queueId: 420 })!;
const merged = mergeHistory([lcu], [mk(5, { championId: 'Ekko' })]);
assert.equal(merged.length, 1);
assert.ok(merged[0].analysis, 'prevalece la versión con análisis');
const eog = mk(5, { source: 'LCU_EOG', ts: mk(5).ts + 1800 * 1000, durationSec: 1800 });
assert.equal(mergeHistory([lcu], [eog]).length, 1, 'EOG (ts de fin) y partida del cliente (ts de inicio) son la misma');
assert.equal(mergeHistory(many, [], 10).length, 10);
assert.equal(historyToRecentGames(many).length, 24);

// --- El historial propio suma al perfil del jugador ---
const prof = augmentProfileWithHistory(EMPTY_PROFILE, historyToRecentGames(many));
assert.equal(prof.hasData, true);
assert.equal(prof.champions.Ekko.recentGames, many.filter((e) => e.championId === 'Ekko').length);
assert.ok(prof.preferredRoles.includes('MID'));
assert.equal(augmentProfileWithHistory(prof, historyToRecentGames(many)).recent.length, prof.recent.length, 'no duplica partidas ya incluidas');

// --- Coach ---
const rep = buildCoachReport(many);
assert.equal(rep.insufficient, false);
assert.ok(rep.priorities.length === 3);
assert.ok(rep.priorities.every((p, i, a) => i === 0 || a[i - 1].gap >= p.gap), 'ordenadas por brecha');
assert.ok(rep.priorities.some((p) => p.id === 'PRE_OBJECTIVE_DEATHS'), 'muertes previas a objetivo (2 vs meta 0.5) es prioridad');
assert.match(rep.priorities[0].goal, /próximas 5 partidas/);
assert.ok(buildCoachReport(many.slice(0, MIN_SAMPLE - 1)).insufficient);
assert.equal(buildCoachReport([mk(0, { role: 'SUPPORT' }), mk(1, { role: 'SUPPORT' }), mk(2, { role: 'SUPPORT' })]).priorities.some((p) => p.id === 'CS'), false, 'support no se mide por CS');
const p0 = rep.priorities.find((p) => p.id === 'PRE_OBJECTIVE_DEATHS')!;
const goal = makeGoal(p0, many[0].ts + 3_600_000 * 100);
assert.equal(goalProgress(goal, many).status, 'NOT_STARTED');
const better = [0, 1, 2].map((i) => mk(100 + i, { ts: goal.setAt + (i + 1) * 3_600_000, analysis: { ...mk(0).analysis!, preObjectiveDeaths: 0 } }));
const gp = goalProgress(goal, [...many, ...better]);
assert.equal(gp.status, 'ACHIEVED');
assert.equal(gp.pct, 100);
const worse = goalProgress(goal, [mk(200, { ts: goal.setAt + 1, analysis: { ...mk(0).analysis!, preObjectiveDeaths: 3 } })]);
assert.equal(worse.status, 'IN_PROGRESS'); assert.equal(worse.pct, 0);
// tendencia
const imp = buildCoachReport([...Array.from({ length: 10 }, (_, i) => mk(50 + i, { analysis: { ...mk(0).analysis!, preObjectiveDeaths: 0 } })), ...Array.from({ length: 10 }, (_, i) => mk(i, { analysis: { ...mk(0).analysis!, preObjectiveDeaths: 3 } }))]);
assert.equal(imp.priorities.find((p) => p.id === 'PRE_OBJECTIVE_DEATHS'), undefined, 'si ya cumples la meta no es prioridad');
assert.ok(imp.strengths.some((p) => p.id === 'PRE_OBJECTIVE_DEATHS' && p.trend === 'IMPROVING'));

// --- VOD ---
assert.equal(parseTimestamp('12:30'), 750);
assert.equal(parseTimestamp('1:02:03'), 3723);
assert.equal(parseTimestamp('75'), 75);
assert.equal(parseTimestamp('12:75'), null);
assert.equal(parseTimestamp('abc'), null);
assert.equal(formatTimestamp(750), '12:30');
assert.equal(formatTimestamp(3723), '1:02:03');
assert.equal(videoTimeFor(100, -20), 80);
assert.equal(videoTimeFor(10, -20), 0);
let notes = addNote([], 900, 'MACRO', '  Debí rotar al dragón  ', 'a');
notes = addNote(notes, 300, 'WAVE', 'Oleada empujada', 'b');
notes = addNote(notes, 400, 'WAVE', '   ', 'c');
assert.deepEqual(notes.map((n) => n.id), ['b', 'a']);
const pts = reviewPoints(e1, notes);
assert.ok(pts.some((p) => p.auto && (p.kind === 'DEATH' || p.kind === 'COSTLY_DEATH')) && pts.some((p) => p.noteId === 'a'));
assert.ok(pts.every((p, i, a) => i === 0 || a[i - 1].sec <= p.sec), 'orden cronológico');
const ns = mem(); saveNotes('M1', notes, ns);
assert.equal(loadNotes('M1', ns).length, 2); assert.equal(loadNotes('M2', ns).length, 0);
assert.equal(removeNote(notes, 'a').length, 1);

// --- En partida ---
const live: LiveClientData = {
  activePlayer: { riotIdGameName: 'Yo', currentGold: 1500, level: 9 },
  gameData: { gameTime: 900, gameMode: 'CLASSIC' },
  allPlayers: [
    { riotIdGameName: 'Yo', championName: 'Ahri', team: 'ORDER', position: 'MIDDLE', level: 9, scores: { kills: 1, deaths: 5, assists: 1, creepScore: 80 }, items: [{ displayName: 'Doran', count: 1 }] },
    { riotIdGameName: 'A2', championName: 'Ekko', team: 'ORDER', scores: { kills: 2, deaths: 1, assists: 0, creepScore: 100 } },
    { riotIdGameName: 'E1', championName: 'Zed', team: 'CHAOS', scores: { kills: 9, deaths: 2, assists: 3, creepScore: 150 } },
  ],
  events: { Events: [{ EventName: 'DragonKill', EventTime: 700, KillerName: 'E1' }, { EventName: 'DragonKill', EventTime: 400, KillerName: 'E1' }] },
};
const rp = analyzeInGame(live, { nextItem: { name: 'Anti-heal Blade', goldTotal: 3000 } })!;
assert.equal(rp.me?.role, 'MID');
assert.equal(rp.me?.csPerMin, 5.3);
assert.equal(rp.killDiff, 3 - 9);
const dragon = rp.objectives.find((o) => o.kind === 'DRAGON')!;
assert.equal(dragon.enemyTaken, 2); assert.equal(dragon.allyTaken, 0);
assert.equal(dragon.status, 'SPAWNS_IN'); assert.equal(dragon.etaSec, 100);
assert.ok(rp.tips.some((t) => t.id === 'cs') && rp.tips.some((t) => t.id === 'deaths') && rp.tips.some((t) => t.id === 'behind') && rp.tips.some((t) => t.id === 'item'));
assert.ok(rp.tips.every((t) => t.provenance === 'DATA' || t.provenance === 'READING'));
assert.equal(analyzeInGame(null), null);
assert.equal(analyzeInGame({ allPlayers: [] }), null);
console.log('history/coach/vod/ingame tests passed');

// --- Historial automático del roster ---
import { createBlankTeamProfile, createInitialWorkspaceState } from '../src/teamPrep/storage';
import { rosterTargets, seedFromMatchLog, runRosterSync } from '../src/companion/rosterHistorySync';
import { entryKey, filterHistory, NO_FILTER, LOCAL_PLAYER, queueGroupOf } from '../src/companion/historyStore';
{
  const team = createBlankTeamProfile({ name: 'Mi Equipo', tag: 'MIO', sideType: 'OWN', region: 'LA1' });
  const mkPlayer = (id: string, name: string, puuid: string | null, log: any[] = []) => ({
    id, displayName: name, position: 'MID' as const, isStarter: true, pool: [],
    riotAccount: puuid ? { gameName: name, tagLine: 'LAN', region: 'LA1' as const, status: 'LINKED' as const, puuid, matchLog: log } : null,
  });
  team.roster = [
    mkPlayer('p1', 'Uno', 'puuid-1', [{ matchId: 'LA1_100', endMs: 2_000_000, queueGroup: 'SOLO', championId: 'Ahri', role: 'MID', win: true, kills: 5, deaths: 1, assists: 4, durationSec: 1700 }]),
    mkPlayer('p2', 'Dos', 'puuid-2'),
    mkPlayer('p3', 'SinCuenta', null),
  ] as any;
  const ws = { ...createInitialWorkspaceState(), teams: [team], activeOwnTeamId: team.id };
  const targets = rosterTargets(ws);
  assert.deepEqual(targets.map((t) => t.name), ['Uno', 'Dos'], 'solo jugadores con cuenta vinculada');
  const seeded = seedFromMatchLog(ws);
  assert.equal(seeded.length, 1);
  assert.equal(seeded[0].partial, true);
  assert.equal(seeded[0].puuid, 'puuid-1');
  assert.equal(seeded[0].ts, 2_000_000 - 1700 * 1000);
  // partidas parciales no distorsionan CS/min
  const partialStats = aggregateHistory([seeded[0], mk(1)]);
  assert.equal(partialStats.games, 2);
  assert.equal(partialStats.csPerMin, 7, 'el CS/min solo sale de partidas con detalle');
  // cada jugador tiene su propia entrada para la misma partida
  assert.notEqual(entryKey({ matchId: 'LA1_9', puuid: 'a' }), entryKey({ matchId: 'LA1_9', puuid: 'b' }));
  assert.equal(mergeHistory([], [mk(1, { puuid: 'a', matchId: 'LA1_9' }), mk(1, { puuid: 'b', matchId: 'LA1_9', championId: 'Ekko' })]).length, 2);

  const calls: string[] = [];
  const base = { ...DEMO_POST_GAME };
  const deps = {
    targets, history: seeded,
    fetchIds: async (_r: any, puuid: string) => (puuid === 'puuid-1' ? ['LA1_100', 'LA1_101'] : ['LA1_200']),
    fetchMatch: async (id: string, puuid: string) => { calls.push(`${id}:${puuid}`); if (id === 'LA1_200') throw new Error('404'); return { ...base, matchId: id, myPuuid: puuid }; },
    failed: {}, now: 5_000_000, maxAnalyses: 5,
  };
  const r1 = await runRosterSync(deps);
  assert.deepEqual(calls, ['LA1_100:puuid-1', 'LA1_200:puuid-2', 'LA1_101:puuid-1'], 'reparto equitativo entre jugadores; la partida resumida también se completa');
  assert.equal(r1.entries.length, 2);
  assert.ok(r1.entries.every((e) => e.puuid === 'puuid-1' && e.analysis));
  assert.ok(r1.failed['LA1_200#puuid-2'] === 5_000_000);
  // segundo ciclo: lo analizado no se repite y lo fallado espera
  const hist2 = mergeHistory(seeded, r1.entries);
  calls.length = 0;
  const r2 = await runRosterSync({ ...deps, history: hist2, failed: r1.failed, now: 5_000_000 + 60_000 });
  assert.equal(calls.length, 0);
  assert.equal(r2.entries.length, 0);
  // presupuesto por ciclo
  calls.length = 0;
  await runRosterSync({ ...deps, history: [], maxAnalyses: 1 });
  assert.equal(calls.length, 1);
  // la API caída no rompe el ciclo
  const r3 = await runRosterSync({ ...deps, history: [], fetchIds: async () => { throw new Error('boom'); } });
  assert.equal(r3.entries.length, 0); assert.ok(r3.errors.length === 2);
  // resúmenes viejos (fuera de las últimas 10 de Riot) también se completan
  calls.length = 0;
  const old = { ...seeded[0], matchId: 'LA1_050', ts: 1 };
  const r4 = await runRosterSync({ ...deps, history: [old], fetchIds: async () => [], maxAnalyses: 5 });
  assert.deepEqual(calls, ['LA1_050:puuid-1']);
  assert.equal(r4.pending, 0);
  // pendientes restantes se informan
  const r5 = await runRosterSync({ ...deps, history: [], fetchIds: async () => ['LA1_1', 'LA1_2', 'LA1_3'], maxAnalyses: 1 });
  assert.equal(r5.pending, 5, 'quedan pendientes tras agotar el presupuesto');
  // filtros del historial
  const mixed = [mk(1, { puuid: 'a', queueId: 420, win: true, championId: 'Ahri' }), mk(2, { puuid: 'b', queueId: 440, win: false, championId: 'Ekko' }), mk(3, { queueId: 400, win: true, championId: 'Ahri' })];
  assert.equal(filterHistory(mixed, NO_FILTER).length, 3);
  assert.deepEqual(filterHistory(mixed, { ...NO_FILTER, player: 'a' }).map((e) => e.matchId), ['M1']);
  assert.deepEqual(filterHistory(mixed, { ...NO_FILTER, player: LOCAL_PLAYER }).map((e) => e.matchId), ['M3'], 'sin dueño = cliente local');
  assert.deepEqual(filterHistory(mixed, { ...NO_FILTER, queue: 'FLEX' }).map((e) => e.matchId), ['M2']);
  assert.equal(filterHistory(mixed, { ...NO_FILTER, result: 'WIN' }).length, 2);
  assert.equal(filterHistory(mixed, { ...NO_FILTER, champion: 'Ahri', result: 'WIN', queue: 'NORMAL' }).length, 1);
  assert.equal(queueGroupOf(null), 'OTHER');
  console.log('roster sync tests passed');
}
