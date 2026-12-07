import assert from 'node:assert/strict';
import https from 'node:https';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { mapLcuSession, lcuPositionToRole, type LcuSession } from '../src/companion/lcuMapper';
import { parseCommandLine, parseLockfile, lcuGet, watchChampSelect } from '../src/companion/lcuClient';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';

// ---- Parseo de credenciales
assert.deepEqual(parseLockfile('LeagueClient:1234:54321:abcDEF-123_x:https'), { port: 54321, token: 'abcDEF-123_x' });
assert.equal(parseLockfile('basura'), null);
const cmd = '"C:/Riot Games/League of Legends/LeagueClientUx.exe" "--riotclient-auth-token=zzz" "--app-port=61234" "--remote-auth-token=tok_en-9" "--install-directory=C:\\Riot Games\\League of Legends"';
const c = parseCommandLine(cmd.replace(/"/g, ''));
assert.equal(c?.port, 61234); assert.equal(c?.token, 'tok_en-9');
assert.equal(parseCommandLine('sin credenciales'), null);
assert.equal(lcuPositionToRole('bottom'), 'ADC'); assert.equal(lcuPositionToRole('utility'), 'SUPPORT'); assert.equal(lcuPositionToRole(''), null);

// ---- Sesión de ejemplo: somos azul, ADC (celda 3); fase de picks, nos toca elegir.
// IDs numéricos reales: Ahri 103, Zed 238, Jinx 222, Thresh 412, Lee Sin 64, Garen 86, Ekko 245, Caitlyn 51, Nautilus 111
const session: LcuSession = {
  localPlayerCellId: 3,
  timer: { phase: 'BAN_PICK', adjustedTimeLeftInPhase: 23000, totalTimeInPhase: 30000 },
  myTeam: [
    { cellId: 0, championId: 86, assignedPosition: 'top', team: 1 },
    { cellId: 1, championId: 64, assignedPosition: 'jungle', team: 1 },
    { cellId: 2, championId: 103, assignedPosition: 'middle', team: 1 },
    { cellId: 3, championId: 0, assignedPosition: 'bottom', team: 1 },
    { cellId: 4, championId: 0, assignedPosition: 'utility', team: 1 },
  ],
  theirTeam: [
    { cellId: 5, championId: 238, assignedPosition: '', team: 2 },
    { cellId: 6, championId: 245, assignedPosition: '', team: 2 },
    { cellId: 7, championId: 0, assignedPosition: '', team: 2 },
    { cellId: 8, championId: 0, assignedPosition: '', team: 2 },
    { cellId: 9, championId: 0, assignedPosition: '', team: 2 },
  ],
  bans: { myTeamBans: [222, 0], theirTeamBans: [51, -1] },
  actions: [
    [{ actorCellId: 0, championId: 222, completed: true, isAllyAction: true, type: 'ban' }, { actorCellId: 5, championId: 51, completed: true, isAllyAction: false, type: 'ban' }],
    [{ actorCellId: 0, championId: 86, completed: true, isAllyAction: true, type: 'pick' }],
    [{ actorCellId: 3, championId: 0, completed: false, isAllyAction: true, isInProgress: true, type: 'pick' }],
  ],
};
const st = mapLcuSession(session);
assert.equal(st.mySide, 'BLUE');
assert.equal(st.myRole, 'ADC');
assert.equal(st.myTurn, 'PICK');
assert.equal(st.phase, 'PICK');
assert.equal(st.timeLeftMs, 23000);
assert.equal(st.draft.bluePicks[0].championId, 'Garen');
assert.equal(st.draft.bluePicks[2].championId, 'Ahri');
assert.equal(st.draft.bluePicks[3].championId, null);
assert.deepEqual(st.draft.redPicks.map((s) => s.championId), ['Zed', 'Ekko', null, null, null]);
assert.ok(st.draft.redPicks.slice(0, 2).every((s) => s.isAssigned === false), 'el rol rival nunca se da por asignado');
assert.deepEqual(st.draft.blueBans, ['Jinx']);
assert.deepEqual(st.draft.redBans, ['Caitlyn']);
assert.equal(st.enemyPickCount, 2);

// Lado rojo: los equipos se invierten
const red = mapLcuSession({ ...session, myTeam: session.myTeam!.map((p) => ({ ...p, team: 2 })), theirTeam: session.theirTeam!.map((p) => ({ ...p, team: 1 })) });
assert.equal(red.mySide, 'RED');
assert.equal(red.draft.redPicks[0].championId, 'Garen');
assert.equal(red.draft.bluePicks[0].championId, 'Zed');
assert.deepEqual(red.draft.redBans, ['Jinx']);

// Turno de ban
const banTurn = mapLcuSession({ ...session, actions: [[{ actorCellId: 3, championId: 0, completed: false, isInProgress: true, isAllyAction: true, type: 'ban' }]], timer: { phase: 'BAN_PICK' } });
assert.equal(banTurn.myTurn, 'BAN'); assert.equal(banTurn.phase, 'BAN');
// Sin turno propio
assert.equal(mapLcuSession({ ...session, actions: [[{ actorCellId: 6, championId: 0, completed: false, isInProgress: true, isAllyAction: false, type: 'pick' }]] }).myTurn, null);

// ---- El motor recomienda con el estado cargado: nada tomado/baneado, y solo campeones jugables de ADC
const rec = getBuilderRecommendationsDeterministic(st.draft, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, st.mySide).recommendations;
assert.ok(rec.length >= 3, 'hay recomendaciones');
const taken = new Set(['Garen', 'LeeSin', 'Ahri', 'Zed', 'Ekko', 'Jinx', 'Caitlyn']);
assert.ok(rec.every((r) => !taken.has(r.championId)), 'no recomienda campeones ya elegidos o baneados');
const banRec = getBuilderRecommendationsDeterministic(st.draft, 'BAN', OFFICIAL_173_CHAMPIONS, undefined, st.mySide).recommendations;
assert.ok(banRec.length >= 3 && banRec.every((r) => !taken.has(r.championId)));

// ---- Cliente contra un "cliente de LoL" falso (HTTPS autofirmado en 127.0.0.1, auth Basic)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcu-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem'), '-days', '1', '-subj', '/CN=127.0.0.1'], { stdio: 'ignore' });
let inChampSelect = false;
const TOKEN = 'secret-token';
const server = https.createServer({ key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) }, (req, res) => {
  const auth = req.headers.authorization === 'Basic ' + Buffer.from(`riot:${TOKEN}`).toString('base64');
  if (!auth) { res.statusCode = 401; return res.end(); }
  if (req.url === '/lol-champ-select/v1/session') {
    if (!inChampSelect) { res.statusCode = 404; return res.end('{}'); }
    res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(session));
  }
  res.statusCode = 404; res.end();
});
await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
const port = (server.address() as { port: number }).port;
const good = await lcuGet<LcuSession>({ port, token: TOKEN }, '/lol-champ-select/v1/session');
assert.equal(good.ok, false); assert.equal((good as { status: number }).status, 404, 'fuera de champ select → 404');
assert.equal((await lcuGet({ port, token: 'mal' }, '/lol-champ-select/v1/session') as { status: number }).status, 401, 'token incorrecto → 401');
inChampSelect = true;
const ok = await lcuGet<LcuSession>({ port, token: TOKEN }, '/lol-champ-select/v1/session');
assert.ok(ok.ok && ok.data.localPlayerCellId === 3);
server.close();
fs.rmSync(dir, { recursive: true, force: true });
void watchChampSelect; // el sondeo se ejercita en la app; aquí se valida cada pieza
console.log('companion OK');

// ---- Perfil del jugador y personalización (P2)
{
  const { buildPlayerProfile, personalizeRecommendations, comfortFrom, laneToRole, settingsFromProfile } = await import('../src/companion/playerProfile');
  const { DEMO_PROFILE_RAW } = await import('../src/companion/demoSession');
  assert.equal(laneToRole('BOTTOM', 'DUO_SUPPORT'), 'SUPPORT'); assert.equal(laneToRole('BOTTOM', 'DUO_CARRY'), 'ADC'); assert.equal(laneToRole('MIDDLE', 'SOLO'), 'MID');
  const prof = buildPlayerProfile(DEMO_PROFILE_RAW);
  assert.equal(prof.hasData, true);
  assert.equal(prof.champions.Tristana.comfort, 'MAIN');
  assert.deepEqual(prof.preferredRoles, ['ADC']);
  // Sin datos no se castiga a nadie
  const empty = buildPlayerProfile(null);
  const base = [{ championId: 'Tristana', reasoning: '', overallScore: 60 }, { championId: 'Varus', reasoning: '', overallScore: 62 }];
  assert.deepEqual(personalizeRecommendations(base, empty).map((r) => r.overallScore), [62, 60]);
  // Con perfil: el main sube por encima de un campeón sin práctica con score base algo mayor
  const pr = personalizeRecommendations(base, prof);
  assert.equal(pr[0].championId, 'Tristana'); assert.equal(pr[0].baseScore, 60); assert.equal(pr[0].overallScore, 68);
  assert.equal(pr[1].personal.comfort, 'NONE'); assert.equal(pr[1].overallScore, 56);
  // Un campeón muy superior no lo tapa un main mediocre: el bono es acotado
  const big = personalizeRecommendations([{ championId: 'Varus', reasoning: '', overallScore: 80 }, { championId: 'Tristana', reasoning: '', overallScore: 60 }], prof);
  assert.equal(big[0].championId, 'Varus');
  assert.ok(comfortFrom(7, 200_000, 3, 0.7).score > comfortFrom(1, 0, 0, null).score);
  assert.ok(settingsFromProfile(prof).comfortChampions.includes('Tristana'));
}
console.log('companion profile OK');

// ---- Evidencia: dato / hipótesis / predicción (P1)
{
  const { buildEvidence, certaintyFor } = await import('../src/companion/evidence');
  assert.equal(certaintyFor(0), 'TENTATIVE'); assert.equal(certaintyFor(3), 'PROVISIONAL'); assert.equal(certaintyFor(5), 'FIRM');
  const ev = buildEvidence(rec[0], 'ADC', st);
  assert.ok(ev.predictions.some((p) => /Faltan 3 picks/.test(p)), 'avisa de picks rivales ocultos');
  assert.ok(ev.hypotheses.length > 0);
  assert.equal(ev.certainty, 'TENTATIVE');
  const complete = { ...st, enemyPickCount: 5, enemyPickedIds: ['Zed', 'Ekko', 'Ahri', 'Jinx', 'Thresh'] };
  const ev2 = buildEvidence(rec[0], 'ADC', complete);
  assert.equal(ev2.certainty, 'FIRM'); assert.ok(!ev2.predictions.some((p) => /Faltan/.test(p)));
}
console.log('companion evidence OK');

// ---- Scouting (P3)
{
  const { buildScoutReport } = await import('../src/companion/scouting');
  const mk = (championId: string, win: boolean, i: number, role: 'MID' | 'SUPPORT' = 'MID', deaths = 4) => ({ championId, role, win, kills: 5, deaths, assists: 6, durationSec: 1800, endMs: 1_000_000 - i * 1000 });
  // OTP de Yasuo, 12 partidas, 4 victorias seguidas → OTP + racha
  const otp = buildScoutReport({ role: 'MID', championId: 'Yasuo', masteries: [{ championId: 'Yasuo', masteryLevel: 7, masteryPoints: 400_000 }],
    matches: Array.from({ length: 12 }, (_, i) => mk(i < 8 ? 'Yasuo' : 'Ahri', i < 5 ? true : i % 2 === 0, i)) });
  assert.ok(otp.tags.includes('OTP')); assert.ok(otp.tags.includes('ON_FIRE')); assert.ok(otp.tags.includes('COMFORT_PICK'));
  assert.ok(otp.advice.every((a) => a.text.length > 20), 'cada etiqueta trae un consejo concreto');
  // Autofill: su rol habitual es MID y hoy juega SUPPORT
  const auto = buildScoutReport({ role: 'SUPPORT', championId: 'Lulu', masteries: [], matches: Array.from({ length: 10 }, (_, i) => mk('Ahri', i % 2 === 0, i)) });
  assert.ok(auto.tags.includes('AUTOFILL')); assert.ok(auto.tags.includes('NEW_PICK')); assert.equal(auto.mainRole, 'MID');
  // Muestra chica: solo se avisa de la poca muestra, sin inventar etiquetas de estilo
  const small = buildScoutReport({ role: 'MID', championId: null, masteries: [], matches: [mk('Ahri', true, 0), mk('Ahri', true, 1)] });
  assert.deepEqual(small.tags, ['LOW_SAMPLE']);
  // Muertes altas
  const feeder = buildScoutReport({ role: 'MID', championId: null, masteries: [], matches: Array.from({ length: 10 }, (_, i) => mk('Zed', i % 2 === 0, i, 'MID', 9)) });
  assert.ok(feeder.tags.includes('DEATHPRONE'));
  // Sin datos no rompe
  assert.equal(buildScoutReport({ role: null, championId: null, masteries: [], matches: [] }).winRate, null);
}
console.log('companion scouting OK');

// ---- Partida en curso (gameflow) para el scouting
{
  const { normalizeGameflow } = await import('../src/companion/liveGame');
  const gf = { phase: 'GameStart', gameData: { queue: { id: 420 }, teamOne: [{ puuid: 'me', summonerName: 'Yo', championId: 222, selectedPosition: 'BOTTOM' }, { puuid: 'a1', championId: 412, selectedPosition: 'UTILITY' }], teamTwo: [{ puuid: 'e1', championId: 238, selectedPosition: 'MIDDLE' }, { puuid: 'e2', championId: 0 }] } };
  const g = normalizeGameflow(gf, 'me', 'la2');
  assert.ok(g); assert.equal(g!.region, 'LA2');
  assert.deepEqual(g!.enemies.map((p) => [p.puuid, p.championId, p.role]), [['e1', 'Zed', 'MID'], ['e2', null, null]]);
  const swapped = normalizeGameflow(gf, 'e1', 'LA2');
  assert.deepEqual(swapped!.enemies.map((p) => p.puuid), ['me', 'a1']);
  assert.equal(normalizeGameflow(gf, 'nadie', 'LA2'), null, 'sin mi PUUID no se adivina el equipo rival');
  assert.equal(normalizeGameflow({ ...gf, phase: 'Lobby' }, 'me', 'LA2'), null);
}
console.log('companion livegame OK');

// ---- Matchup Coach (P4)
{
  const { buildMatchupCoach } = await import('../src/matchup/matchupCoach');
  const r = buildMatchupCoach('MID', 'Ekko', 'Ahri');
  assert.equal(r.windows.length, 3);
  for (const l of [r.trades, r.allIn, r.waves, r.tempo]) assert.ok(l.text.length > 30 && l.provenance === 'READING');
  assert.ok(r.intervention.length >= 1);
  assert.ok(!r.mechanics.some((m) => /\b(possess|reliably|against)\b/i.test(m.text)), 'sin textos en inglés');
  if (r.ladder) assert.ok(r.mechanics.some((m) => m.provenance === 'DATA' && /Master\+/.test(m.text)), 'el dato medido se etiqueta como Dato');
  // Cada par produce ventanas coherentes: el borde sale de comparar calificaciones, nunca vacío
  for (const [role, a, b] of [['TOP', 'Garen', 'Darius'], ['JUNGLE', 'LeeSin', 'Elise'], ['ADC', 'Jinx', 'Caitlyn'], ['SUPPORT', 'Thresh', 'Lulu']] as const) {
    const x = buildMatchupCoach(role, a, b);
    assert.ok(x.windows.every((w) => ['YOU', 'ENEMY', 'EVEN'].includes(w.edge)));
    assert.ok(x.tempo.text.length > 20);
  }
}
console.log('companion matchup coach OK');
