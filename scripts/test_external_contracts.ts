/**
 * Corpus adversarial determinista (tabla campo × valor inválido) para los normalizadores de Riot Match-V5 + timeline, gameflow y detalle.
 * Comprueba SEMÁNTICA, no solo "no lanza": (1) el valor numérico en texto inequívoco ("12") se acepta; (2) un valor incompatible
 * ("12abc", true, {}, [], null, "") equivale a campo AUSENTE (nunca se convierte en un dato válido distinto); (3) el fallo de un campo
 * de un participante NO altera a los demás participantes ni a los datos de nivel partida (degradación localizada); (4) campos
 * obligatorios inválidos (win, teamId) rechazan la partida en vez de inventar un valor; (5) ninguna salida contiene números no finitos
 * ni tipos erróneos y el análisis posterior (analyzePostGame) no lanza.
 */
import assert from 'node:assert/strict';
import { normalizeRiotMatchToPostGame, normalizeLcuMatchToPostGame, normalizeLcuEogToPostGame } from '../src/companion/postGameNormalize';
import { normalizeGameflow } from '../src/companion/liveGame';
import { analyzePostGame } from '../src/companion/postGame';
import { buildMatchDetail } from '../src/companion/matchDetail';

const CH = ['Ahri', 'Garen', 'LeeSin', 'Jinx', 'Thresh', 'Darius', 'Viego', 'Syndra', 'Kaisa', 'Leona'];
const POS = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
const mkP = (i: number) => ({ participantId: i + 1, teamId: i < 5 ? 100 : 200, puuid: `p${i}`, riotIdGameName: `Jugador${i}`, summonerName: `S${i}`, championId: 100 + i, championName: CH[i], teamPosition: POS[i % 5], individualPosition: POS[i % 5], win: i < 5, kills: 3 + i, deaths: 2 + (i % 4), assists: 5, totalMinionsKilled: 150 + i * 5, neutralMinionsKilled: 10, goldEarned: 9000 + i * 300, totalDamageDealtToChampions: 15000 + i * 900, damageDealtToObjectives: 3000, visionScore: 20 + i, wardsPlaced: 8, wardsKilled: 3, visionWardsBoughtInGame: 2, turretKills: 1, challenges: { soloKills: 1 }, timeCCingOthers: 12 });
const mkMatch = () => ({ metadata: { matchId: 'EUW1_1' }, info: { gameDuration: 1800, gameCreation: 1_790_000_000_000, gameEndTimestamp: 1_790_001_800_000, queueId: 420, gameVersion: '16.25.1', participants: Array.from({ length: 10 }, (_, i) => mkP(i)),
  teams: [{ teamId: 100, win: true, objectives: { baron: { kills: 1 }, dragon: { kills: 2 }, tower: { kills: 6 } } }, { teamId: 200, win: false, objectives: { baron: { kills: 0 }, dragon: { kills: 1 }, tower: { kills: 2 } } }] } });
const frame = (m: number) => ({ timestamp: m * 60_000, participantFrames: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [String(i + 1), { totalGold: 500 * m + i * 10, xp: 400 * m, level: Math.min(18, 1 + m), minionsKilled: 8 * m, jungleMinionsKilled: 2 * m }])),
  events: [{ type: 'CHAMPION_KILL', timestamp: m * 60_000 + 5, killerId: 1, victimId: 6, assistingParticipantIds: [2, 3] }, { type: 'ELITE_MONSTER_KILL', timestamp: m * 60_000 + 9, killerId: 2, monsterType: 'DRAGON', killerTeamId: 100 }] });
const mkTimeline = () => ({ info: { frames: Array.from({ length: 6 }, (_, i) => frame(i * 3)) } });
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const run = (m: unknown, t: unknown = mkTimeline()) => normalizeRiotMatchToPostGame(m as never, t as never, 'p0');

const control = run(mkMatch())!; assert.ok(control, 'control válido debe normalizar');
const finiteDeep = (v: unknown, path = ''): void => { if (typeof v === 'number') assert.ok(Number.isFinite(v), `no finito en ${path}`); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) finiteDeep(x, `${path}.${k}`); };

// ── 1) participantes: campo × valor ──
const NUM_FIELDS: Array<[string, string]> = [['kills', 'kills'], ['deaths', 'deaths'], ['assists', 'assists'], ['goldEarned', 'goldEarned'], ['totalDamageDealtToChampions', 'damageToChampions'], ['damageDealtToObjectives', 'damageToObjectives'], ['visionScore', 'visionScore'], ['wardsPlaced', 'wardsPlaced'], ['wardsKilled', 'wardsKilled'], ['visionWardsBoughtInGame', 'controlWardsBought'], ['turretKills', 'turretKills'], ['totalMinionsKilled', 'cs'], ['neutralMinionsKilled', 'cs']];
const BAD = ['12abc', '', ' ', true, false, {}, [], null, 'NaN', '1e999', -5];
const rows: string[] = []; let fails = 0;
const T = 3; // participante mutado
for (const [raw, out] of NUM_FIELDS) {
  const absent = clone(mkMatch()); delete (absent.info.participants[T] as Record<string, unknown>)[raw]; const ab = run(absent)!.participants[T] as unknown as Record<string, number>;
  for (const bad of BAD) {
    const m = clone(mkMatch()); (m.info.participants[T] as Record<string, unknown>)[raw] = bad;
    let res; try { res = run(m); } catch (e) { rows.push(`LANZA     ${raw}=${JSON.stringify(bad)}: ${(e as Error).message.slice(0, 60)}`); fails++; continue; }
    // Política: presente pero inválido ⇒ se rechaza la partida (no se muestra un 0 que no vino de la fuente); null = ausente ⇒ 0 por contrato.
    if (bad !== null) { if (res) { rows.push(`ACEPTA    ${raw}=${JSON.stringify(bad)} (debe rechazarse: stat inválido no puede ser 0)`); fails++; } continue; }
    if (!res) { rows.push(`RECHAZA   ${raw}=null (null equivale a ausente)`); fails++; continue; }
    const got = res.participants[T] as unknown as Record<string, unknown>;
    if (typeof got[out] !== 'number' || got[out] !== ab[out]) { rows.push(`CORRUPTO  ${raw}=${JSON.stringify(bad)} → ${out}=${JSON.stringify(got[out])} (ausente daría ${ab[out]})`); fails++; }
    res.participants.forEach((p, i) => { if (i !== T && JSON.stringify(p) !== JSON.stringify(control.participants[i])) { rows.push(`CONTAMINA  ${raw}=${JSON.stringify(bad)} altera al participante ${i}`); fails++; } });
    try { finiteDeep(res); analyzePostGame(res); } catch (e) { rows.push(`ANALISIS   ${raw}=${JSON.stringify(bad)}: ${(e as Error).message.slice(0, 60)}`); fails++; }
  }
  // cero explícito legítimo: se acepta y se conserva (no se confunde con inválido)
  { const z = clone(mkMatch()); (z.info.participants[T] as Record<string, unknown>)[raw] = 0; const zr = run(z)?.participants[T] as unknown as Record<string, number> | undefined;
    const exp = raw === 'neutralMinionsKilled' ? 150 + T * 5 : raw === 'totalMinionsKilled' ? 10 : 0;
    if (!zr || zr[out] !== exp) { rows.push(`RECHAZA_VALIDO ${raw}=0 → ${zr?.[out]} (esperado ${exp})`); fails++; } }
  // texto numérico inequívoco SÍ se acepta
  const m = clone(mkMatch()); (m.info.participants[T] as Record<string, unknown>)[raw] = '12'; const ok = run(m)?.participants[T] as unknown as Record<string, number> | undefined;
  const expected = raw === 'totalMinionsKilled' ? 12 + 10 : raw === 'neutralMinionsKilled' ? 150 + T * 5 + 12 : 12;
  if (!ok || ok[out] !== expected) { rows.push(`RECHAZA_VALIDO ${raw}="12" → ${out}=${ok?.[out]} (esperado ${expected})`); fails++; }
}
// ── 2) campos de texto / enumerados ──
for (const raw of ['teamPosition', 'individualPosition', 'championName', 'puuid', 'riotIdGameName', 'summonerName']) for (const bad of [5, true, {}, [], null]) {
  const m = clone(mkMatch()); (m.info.participants[T] as Record<string, unknown>)[raw] = bad;
  try { const r = run(m); if (!r) { rows.push(`RECHAZA   ${raw}=${JSON.stringify(bad)}`); fails++; continue; }
    r.participants.forEach((p, i) => { if (i !== T && JSON.stringify(p) !== JSON.stringify(control.participants[i])) { rows.push(`CONTAMINA ${raw}=${JSON.stringify(bad)} → part ${i}`); fails++; } });
    const p = r.participants[T]; if (p.role != null && !['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].includes(p.role)) { rows.push(`ROL_INVALIDO ${raw}`); fails++; }
    if (typeof p.championId !== 'string' && p.championId != null) { rows.push(`TIPO championId ${raw}=${JSON.stringify(bad)}`); fails++; }
    analyzePostGame(r);
  } catch (e) { rows.push(`LANZA     ${raw}=${JSON.stringify(bad)}: ${(e as Error).message.slice(0, 60)}`); fails++; }
}
// ── 3) obligatorios: win y teamId inválidos NO se convierten en un valor inventado ──
for (const [raw, bads] of [['win', ['false', 'true', 0, 1, null, {}, 'yes']], ['teamId', ['100', 150, null, {}, true]]] as const) for (const bad of bads) {
  const m = clone(mkMatch()); (m.info.participants[T] as Record<string, unknown>)[raw] = bad;
  const r = run(m);
  if (raw === 'teamId' && bad === '100') { if (!r || r.participants[T].teamId !== 100) { rows.push(`RECHAZA_VALIDO teamId="100"`); fails++; } continue; }
  // win inválido: solo se acepta si se puede DERIVAR del resultado del equipo (dato real); nunca de la coerción del valor recibido.
  if (raw === 'win') { if (!r || r.participants[T].win !== true) { rows.push(`INVENTA    win=${JSON.stringify(bad)} → ${r ? r.participants[T].win : 'rechazada'} (el equipo 100 ganó)`); fails++; }
    const m2 = clone(m); (m2.info as Record<string, unknown>).teams = []; if (run(m2)) { rows.push(`INVENTA    win=${JSON.stringify(bad)} sin resultado de equipo aceptado`); fails++; } continue; }
  if (r) { rows.push(`INVENTA    ${raw}=${JSON.stringify(bad)} aceptado → ${raw}=${JSON.stringify((r.participants[T] as unknown as Record<string, unknown>)[raw])}`); fails++; }
}
// ── 4) estructura: participantes / teams / info / duración ──
for (const [label, mut] of [
  ['participants=objeto', (m: any) => { m.info.participants = {}; }], ['participants=texto', (m: any) => { m.info.participants = 'x'; }], ['participants con null', (m: any) => { m.info.participants[2] = null; }],
  ['participants con número', (m: any) => { m.info.participants[2] = 7; }], ['teams=objeto', (m: any) => { m.info.teams = {}; }], ['teams con null', (m: any) => { m.info.teams[0] = null; }],
  ['team.objectives=texto', (m: any) => { m.info.teams[0].objectives = 'x'; }], ['dragon.kills="2"', (m: any) => { m.info.teams[0].objectives.dragon.kills = '2'; }], ['dragon.kills="2x"', (m: any) => { m.info.teams[0].objectives.dragon.kills = '2x'; }],
  ['gameDuration="1800"', (m: any) => { m.info.gameDuration = '1800'; }], ['gameDuration=null', (m: any) => { m.info.gameDuration = null; }], ['queueId="420"', (m: any) => { m.info.queueId = '420'; }], ['metadata=texto', (m: any) => { m.metadata = 'x'; }], ['campo desconocido', (m: any) => { m.info.nuevoCampo = { a: 1 }; m.info.participants[0].otroCampo = [1, 2]; }],
] as Array<[string, (m: any) => void]>) {
  const m = clone(mkMatch()); mut(m);
  try { const r = run(m); if (r) { finiteDeep(r); analyzePostGame(r); } rows.push(`  ok       ${label} → ${r ? `aceptada (${r.participants.length} part., dragones ${r.teams.map((t) => t.dragons).join('/')}, dur ${r.durationSec}, queue ${r.queueId})` : 'rechazada'}`); }
  catch (e) { rows.push(`LANZA     ${label}: ${(e as Error).message.slice(0, 70)}`); fails++; }
}
// ── 5) timeline: degradación localizada (un frame/evento inválido no tira los demás) ──
for (const [label, mut] of [
  ['frames=objeto', (t: any) => { t.info.frames = {}; }], ['frame null', (t: any) => { t.info.frames[1] = null; }], ['frame.timestamp="60000"', (t: any) => { t.info.frames[1].timestamp = '60000'; }],
  ['participantFrames=texto', (t: any) => { t.info.frames[1].participantFrames = 'x'; }], ['totalGold="abc"', (t: any) => { t.info.frames[1].participantFrames['2'].totalGold = 'abc'; }],
  ['events=objeto', (t: any) => { t.info.frames[1].events = {}; }], ['evento null', (t: any) => { t.info.frames[1].events[0] = null; }], ['victimId="6"', (t: any) => { t.info.frames[1].events[0].victimId = '6'; }], ['monsterType=7', (t: any) => { t.info.frames[1].events[1].monsterType = 7; }],
] as Array<[string, (t: any) => void]>) {
  const t = mkTimeline(); mut(t);
  try { const r = run(mkMatch(), t); if (!r) { rows.push(`RECHAZA   timeline ${label} (partida completa)`); fails++; continue; } finiteDeep(r); analyzePostGame(r);
    const nf = r.timeline?.frames.length ?? 0; const full = control.timeline!.frames.length;
    const lost = label === 'frames=objeto' ? 0 : full - 1;
    if (nf < lost) { rows.push(`PIERDE    timeline ${label}: ${nf}/${full} frames`); fails++; } else rows.push(`  ok       timeline ${label} → ${nf}/${full} frames, ${r.timeline?.events.length ?? 0} eventos`); }
  catch (e) { rows.push(`LANZA     timeline ${label}: ${(e as Error).message.slice(0, 70)}`); fails++; }
}
// ── 6) gameflow ──
const GF = { phase: 'InProgress', gameData: { queue: { id: 420 }, teamOne: Array.from({ length: 5 }, (_, i) => ({ puuid: `p${i}`, summonerName: `J${i}`, championId: 100 + i, selectedPosition: POS[i] })), teamTwo: Array.from({ length: 5 }, (_, i) => ({ puuid: `p${i + 5}`, summonerName: `J${i + 5}`, championId: 105 + i, selectedPosition: POS[i] })) } };
const gctl = normalizeGameflow(GF as never, 'p0', 'la2')!; assert.ok(gctl);
for (const bad of [5, true, {}, [], null]) {
  const g = clone(GF); (g.gameData.teamOne[1] as Record<string, unknown>).selectedPosition = bad; (g.gameData.teamOne[2] as Record<string, unknown>).summonerName = bad;
  try { const r = normalizeGameflow(g as never, 'p0', 'la2'); if (!r) { rows.push(`RECHAZA   gameflow selectedPosition/summonerName=${JSON.stringify(bad)}`); fails++; continue; }
    if (r.allies.length !== 5 || r.enemies.length !== 5) { rows.push(`PIERDE    gameflow ${JSON.stringify(bad)}: ${r.allies.length}/${r.enemies.length}`); fails++; }
    if (r.allies[1].role !== null) { rows.push(`ROL_INVENTADO gameflow ${JSON.stringify(bad)} → ${r.allies[1].role}`); fails++; }
    if (typeof r.allies[2].name !== 'string') { rows.push(`TIPO name gameflow ${JSON.stringify(bad)}`); fails++; }
  } catch (e) { rows.push(`LANZA     gameflow ${JSON.stringify(bad)}: ${(e as Error).message.slice(0, 60)}`); fails++; }
}
for (const bad of ['120', '1e999', 'abc', true, null]) { const g = clone(GF); (g.gameData.teamTwo[0] as Record<string, unknown>).championId = bad; try { const r = normalizeGameflow(g as never, 'p0', 'la2'); if (!r) { rows.push(`RECHAZA gameflow championId=${JSON.stringify(bad)}`); fails++; } else if (r.enemies[0].championId != null && bad !== '120') { rows.push(`CORRUPTO gameflow championId=${JSON.stringify(bad)} → ${r.enemies[0].championId}`); fails++; } } catch (e) { rows.push(`LANZA gameflow championId ${JSON.stringify(bad)}: ${(e as Error).message.slice(0, 60)}`); fails++; } }
// ── 7) detalle de partida ──
for (const bad of ['12abc', true, {}, null]) { const m = clone(mkMatch()); (m.info.participants[T] as Record<string, unknown>).kills = bad; try { const d = buildMatchDetail(m, mkTimeline(), 1800); if (d) finiteDeep(d); } catch (e) { rows.push(`LANZA     buildMatchDetail kills=${JSON.stringify(bad)}: ${(e as Error).message.slice(0, 60)}`); fails++; } }

// ── 8) LCU History y End-of-Game ──
const lcuP = (i: number) => ({ participantId: i + 1, teamId: i < 5 ? 100 : 200, championId: 1 + i, timeline: { lane: ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'BOTTOM'][i % 5], role: i % 5 === 4 ? 'SUPPORT' : 'SOLO' }, stats: { win: i < 5, kills: 2 + i, deaths: 3, assists: 4, totalMinionsKilled: 100 + i, neutralMinionsKilled: 5, goldEarned: 8000, totalDamageDealtToChampions: 12000, damageDealtToObjectives: 2000, visionScore: 15, wardsPlaced: 6, wardsKilled: 2, visionWardsBoughtInGame: 1, turretKills: 1, timeCCingOthers: 9 } });
const mkLcu = () => ({ gameId: 77, platformId: 'LA2', gameCreation: 1_790_000_000_000, gameDuration: 1700, queueId: 420, participantIdentities: Array.from({ length: 10 }, (_, i) => ({ participantId: i + 1, player: { puuid: `p${i}`, gameName: `J${i}` } })), participants: Array.from({ length: 10 }, (_, i) => lcuP(i)), teams: [{ teamId: 100, win: 'Win', dragonKills: 2 }, { teamId: 200, win: 'Fail', dragonKills: 1 }] });
const lcuCtl = normalizeLcuMatchToPostGame(mkLcu() as never, null, 'p0')!; assert.ok(lcuCtl);
for (const [raw, out] of [['kills', 'kills'], ['goldEarned', 'goldEarned'], ['totalMinionsKilled', 'cs']] as const) for (const bad of ['12abc', '', true, {}, null, -1]) {
  const g = clone(mkLcu()); (g.participants[T].stats as Record<string, unknown>)[raw] = bad; const a = clone(mkLcu()); delete (a.participants[T].stats as Record<string, unknown>)[raw];
  try { const r = normalizeLcuMatchToPostGame(g as never, null, 'p0'); const ab = normalizeLcuMatchToPostGame(a as never, null, 'p0');
    if (bad !== null) { if (r) { rows.push(`ACEPTA    LCU ${raw}=${JSON.stringify(bad)} (debe rechazarse)`); fails++; } continue; }
    if (!r || !ab) { rows.push(`RECHAZA   LCU ${raw}=null (equivale a ausente)`); fails++; continue; }
    const got = (r.participants[T] as unknown as Record<string, unknown>)[out]; if (got !== (ab.participants[T] as unknown as Record<string, unknown>)[out]) { rows.push(`CORRUPTO  LCU ${raw}=${JSON.stringify(bad)} → ${JSON.stringify(got)}`); fails++; }
  } catch (e) { rows.push(`LANZA     LCU ${raw}=${JSON.stringify(bad)}: ${(e as Error).message.slice(0, 60)}`); fails++; }
}
{ const g = clone(mkLcu()); (g.participants[T].stats as Record<string, unknown>).kills = '9'; assert.equal(normalizeLcuMatchToPostGame(g as never, null, 'p0')!.participants[T].kills, 9); }
for (const [label, mut] of [['participante null', (g: any) => { g.participants[2] = null; }], ['participants=objeto', (g: any) => { g.participants = {}; }], ['teams=texto', (g: any) => { g.teams = 'x'; }], ['identities con null', (g: any) => { g.participantIdentities[1] = null; }], ['stats=texto', (g: any) => { g.participants[3].stats = 'x'; }], ['teamId inválido', (g: any) => { g.participants[3].teamId = 'x'; }], ['win string', (g: any) => { g.participants[3].stats.win = 'false'; }]] as Array<[string, (g: any) => void]>) {
  const g = clone(mkLcu()); mut(g); try { const r = normalizeLcuMatchToPostGame(g as never, null, 'p0'); if (r) { finiteDeep(r); analyzePostGame(r); }
    if (label === 'win string' && r && r.participants[3].win !== true) { rows.push('INVENTA    LCU win="false" → ' + r.participants[3].win); fails++; } else rows.push(`  ok       LCU ${label} → ${r ? 'aceptada' : 'rechazada'}`); }
  catch (e) { rows.push(`LANZA     LCU ${label}: ${(e as Error).message.slice(0, 60)}`); fails++; }
}
const eogP = (i: number) => ({ puuid: `p${i}`, summonerName: `J${i}`, championId: 1 + i, selectedPosition: POS[i % 5], stats: { CHAMPIONS_KILLED: 2, NUM_DEATHS: 1, ASSISTS: 3, MINIONS_KILLED: 100, NEUTRAL_MINIONS_KILLED: 5, GOLD_EARNED: 9000, TOTAL_DAMAGE_DEALT_TO_CHAMPIONS: 10000, VISION_SCORE: 12, WIN: i < 5 ? 1 : 0 } });
const mkEog = () => ({ gameId: 5, gameLength: 1650, localPlayer: eogP(0), teams: [{ teamId: 100, isWinningTeam: true, players: Array.from({ length: 5 }, (_, i) => eogP(i)), stats: { DRAGON_KILLS: 2 } }, { teamId: 200, isWinningTeam: false, players: Array.from({ length: 5 }, (_, i) => eogP(i + 5)), stats: {} }] });
assert.ok(normalizeLcuEogToPostGame(mkEog() as never, 'p0'));
for (const bad of ['12abc', true, {}, null, -3]) { const e = clone(mkEog()); (e.teams[0].players[1].stats as Record<string, unknown>).CHAMPIONS_KILLED = bad; try { const r = normalizeLcuEogToPostGame(e as never, 'p0');
  if (bad === null) { if (!r || r.participants[1].kills !== 0) { rows.push('RECHAZA   EOG kills=null (equivale a ausente)'); fails++; } }
  else if (r) { rows.push(`ACEPTA    EOG kills=${JSON.stringify(bad)} (debe rechazarse)`); fails++; } } catch (er) { rows.push(`LANZA     EOG: ${(er as Error).message.slice(0, 60)}`); fails++; } }
for (const [label, mut] of [['team null', (e: any) => { e.teams[1] = null; }], ['players=texto', (e: any) => { e.teams[0].players = 'x'; }], ['player null', (e: any) => { e.teams[0].players[2] = null; }], ['isWinningTeam="true"', (e: any) => { e.teams[0].isWinningTeam = 'true'; }], ['stats=texto', (e: any) => { e.teams[0].stats = 'x'; }]] as Array<[string, (e: any) => void]>) {
  const e = clone(mkEog()); mut(e); try { const r = normalizeLcuEogToPostGame(e as never, 'p0'); if (r) { finiteDeep(r); analyzePostGame(r); } if (['team null', 'player null', 'isWinningTeam="true"'].includes(label) && r) { rows.push(`ACEPTA    EOG ${label} (debe rechazarse)`); fails++; }
    rows.push(`  ok       EOG ${label} → ${r ? r.participants.length + ' part.' : 'rechazada'}`); } catch (er) { rows.push(`LANZA     EOG ${label}: ${(er as Error).message.slice(0, 60)}`); fails++; }
}

{ const e = clone(mkEog()); for (const t of e.teams as any[]) delete t.isWinningTeam; const r = normalizeLcuEogToPostGame(e as never, 'p0');
  if (!r) { rows.push('RECHAZA   EOG sin isWinningTeam derivable de localPlayer'); fails++; } else if (r.participants.some((p) => p.win !== (p.teamId === r.participants.find((q) => q.puuid === 'p0')?.teamId))) { rows.push('CORRUPTO  EOG win derivado incoherente'); fails++; } }

// ── 9) Fallbacks auditados: ausente ≠ inválido ≠ legítimo ──
{
  // 9.1 win individual vs equipo: contradicción ⇒ se rechaza (no se elige un lado); coherente o derivable ⇒ se acepta
  const m = clone(mkMatch()); (m.info.participants[T] as Record<string, unknown>).win = !(m.info.participants[T] as Record<string, unknown>).win;
  if (run(m)) { rows.push('ACEPTA    Riot: win del participante contradice el de su equipo'); fails++; }
  const g = clone(mkLcu()); (g.participants[T].stats as Record<string, unknown>).win = !(g.participants[T].stats as Record<string, unknown>).win;
  if (normalizeLcuMatchToPostGame(g as never, null, 'p0')) { rows.push('ACEPTA    LCU: win del participante contradice el de su equipo'); fails++; }
  const e = clone(mkEog()); (e.localPlayer.stats as Record<string, unknown>).WIN = 0;     // el local está en el equipo ganador (isWinningTeam=true)
  if (normalizeLcuEogToPostGame(e as never, 'p0')) { rows.push('ACEPTA    EOG: stats.WIN del jugador local contradice isWinningTeam'); fails++; }
  // team.win ausente ⇒ derivado de sus participantes (todos coinciden), NO "false"
  const t = clone(mkMatch()); for (const tm of t.info.teams as Array<Record<string, unknown>>) delete tm.win;
  const tr = run(t); if (!tr || tr.teams.find((x) => x.teamId === 100)?.win !== true || tr.teams.find((x) => x.teamId === 200)?.win !== false) { rows.push('INVENTA    team.win ausente no se derivó de los participantes'); fails++; }
  // sin win en ningún lado ⇒ se rechaza
  const t2 = clone(t); for (const pp of t2.info.participants as Array<Record<string, unknown>>) delete pp.win; if (run(t2)) { rows.push('INVENTA    win sin ninguna fuente aceptado'); fails++; }
  // 9.2 ids sintéticos: sin identidad no hay partida (MATCH_0 / LCU_0 colisionarían en la deduplicación)
  const noId = clone(mkMatch()); delete (noId.metadata as Record<string, unknown>).matchId; delete (noId.info as Record<string, unknown>).gameCreation;
  if (run(noId)) { rows.push('ACEPTA    Riot sin matchId ni gameCreation (id sintético común)'); fails++; }
  const withCreate = clone(noId); (withCreate.info as Record<string, unknown>).gameCreation = 1_790_000_000_000; const wc = run(withCreate);
  if (!wc || wc.matchId !== 'MATCH_1790000000000') { rows.push('RECHAZA_VALIDO Riot sin matchId pero con gameCreation'); fails++; }
  const lNo = clone(mkLcu()); delete (lNo as Record<string, unknown>).gameId; delete (lNo as Record<string, unknown>).gameCreation;
  if (normalizeLcuMatchToPostGame(lNo as never, null, 'p0')) { rows.push('ACEPTA    LCU sin gameId ni gameCreation'); fails++; }
  const a = run(withCreate)!.matchId; const b2 = clone(withCreate); (b2.info as Record<string, unknown>).gameCreation = 1_790_000_999_999; if (run(b2)!.matchId === a) { rows.push('COLISION  ids distintos dieron la misma firma'); fails++; }
  // 9.3 timeline: xp/nivel ausentes o inválidos NO se inventan; un frame con CS/oro inválido o participante ausente se DESCARTA entero
  // (jamás queda a medias: los análisis de equipo/fase sumarían un 0 inventado).
  const frameOf = (mut: (pf: Record<string, unknown>) => void) => { const tl = mkTimeline(); mut((tl.info.frames[2] as any).participantFrames['1']); return run(mkMatch(), tl)!.timeline!.frames; };
  const baseFrames = run(mkMatch(), mkTimeline())!.timeline!.frames;
  for (const bad of ['x', {}, -4, true]) {
    const lv = frameOf((pf) => { pf.level = bad; })[2]?.participants[1]; if (!lv || lv.level !== undefined) { rows.push(`INVENTA    level=${JSON.stringify(bad)} → ${lv?.level}`); fails++; }
    const xp = frameOf((pf) => { pf.xp = bad; })[2]?.participants[1]; if (!xp || xp.xp !== undefined) { rows.push(`INVENTA    xp=${JSON.stringify(bad)} → ${xp?.xp}`); fails++; }
    for (const f of ['minionsKilled', 'totalGold']) {
      const fr = frameOf((pf) => { pf[f] = bad; });
      if (fr.length !== baseFrames.length - 1 || fr.some((x) => Object.keys(x.participants).length !== Object.keys(baseFrames[0].participants).length)) { rows.push(`INCOMPLETO ${f}=${JSON.stringify(bad)}: el frame no se descartó entero (${fr.length}/${baseFrames.length})`); fails++; }
    }
  }
  if (frameOf((pf) => { pf.level = 0; })[2]?.participants[1]?.level !== undefined) { rows.push('INVENTA    level=0 (no existe nivel 0) se conservó'); fails++; }
  const okLv = frameOf((pf) => { pf.level = 7; pf.xp = '1200'; })[2]?.participants[1]; if (okLv?.level !== 7 || okLv?.xp !== 1200) { rows.push('RECHAZA_VALIDO level/xp válidos'); fails++; }
  { const fr = frameOf((pf) => { delete pf.minionsKilled; delete pf.jungleMinionsKilled; }); if (fr.length !== baseFrames.length || fr[2].participants[1].minionsKilled !== 0) { rows.push('RECHAZA_VALIDO CS ausente (=0 por contrato)'); fails++; } }
  // consumidor: si TODOS los frames quedan incompletos no hay series que sumar: el análisis degrada a "sin datos" (null), nunca a números con ceros
  { const tl = mkTimeline(); for (const f of tl.info.frames as any[]) delete f.participantFrames['6'];
    const rr = run(mkMatch(), tl)!; if (rr.timeline && rr.timeline.frames.length >= 2) { rows.push('INCOMPLETO frames sin el rival se conservaron'); fails++; }
    const an = analyzePostGame(rr); const phases = (an as any).phases ?? (an as any).gamePhases ?? [];
    for (const ph of phases) if (ph.available) { rows.push('INVENTA    fase disponible sin timeline completo'); fails++; }
    const j = JSON.stringify(an, (_k, v) => (v === undefined ? '__undef__' : typeof v === 'number' && !Number.isFinite(v) ? '__nan__' : v));
    if (/__nan__/.test(j)) { rows.push('ANALISIS  valores no finitos con timeline incompleto'); fails++; }
    if (an.laning && (an.laning as any).csDiffAt10 != null) { rows.push('INVENTA    csDiffAt10 sin frames completos'); fails++; } }
  // EOG sin gameId: el id es estable entre lecturas del mismo bloque (no depende del reloj) y distinto entre partidas distintas
  { const e1 = clone(mkEog()); delete (e1 as Record<string, unknown>).gameId; const a1 = normalizeLcuEogToPostGame(e1 as never, 'p0'); await new Promise((r) => setTimeout(r, 5)); const a2 = normalizeLcuEogToPostGame(clone(e1) as never, 'p0');
    if (!a1 || !a2 || a1.matchId !== a2.matchId) { rows.push(`INESTABLE EOG sin gameId: ${a1?.matchId} vs ${a2?.matchId}`); fails++; }
    const e3 = clone(e1); (e3 as Record<string, unknown>).gameLength = 999; const a3 = normalizeLcuEogToPostGame(e3 as never, 'p0'); if (a3 && a1 && a3.matchId === a1.matchId) { rows.push('COLISION  EOG distintos con el mismo id'); fails++; } }
  // 9.4 killerId: 0 legítimo (ejecución/torre), ausente e inválido ⇒ el mismo centinela "sin participante": nunca se atribuye a nadie
  for (const kid of [0, undefined, null, 'x', {}]) {
    const tk = mkTimeline(); const ev = (tk.info.frames[1] as any).events[0]; if (kid === undefined) delete ev.killerId; else ev.killerId = kid;
    const r = run(mkMatch(), tk)!; const kill = r.timeline!.events.find((x) => x.type === 'CHAMPION_KILL' && x.timestampMs === ev.timestamp) as { killerId: number } | undefined;
    if (!kill || kill.killerId !== 0) { rows.push(`KILLER    killerId=${JSON.stringify(kid)} → ${kill?.killerId}`); fails++; }
  }
}
console.log(rows.join('\n'));
if (fails) { console.log(`\nFAIL ${fails} hallazgos`); process.exit(1); }
console.log('test_external_contracts OK');
