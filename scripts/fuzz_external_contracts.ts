/**
 * Fuzz de contratos externos (Riot Match-V5 + timeline, gameflow del LCU, detalle de partida): mutaciones realistas de una API JSON
 * (campos ausentes/nulos/vacíos y números fuera de rango). Invariantes: nunca lanza, nunca devuelve números no finitos,
 * y los puntajes derivados quedan acotados. Semilla fija (reproducible).
 */
import { normalizeRiotMatchToPostGame } from '../src/companion/postGameNormalize';
import { buildMatchDetail } from '../src/companion/matchDetail';
import { normalizeGameflow } from '../src/companion/liveGame';
import { analyzePostGame } from '../src/companion/postGame';

const N = Number(process.env.FUZZ_N ?? 1500);
let seed = 987654321;
const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
function junkFor(v: unknown): unknown[] {
  if (typeof v === 'number') return [null, undefined, -1, 0, 1e12, '12', '12abc', true, {}, []];
  if (typeof v === 'string') return [null, undefined, '', 5, true, {}, []];
  if (typeof v === 'boolean') return [null, 'true', 'false', 0, 1, {}];
  return [null, undefined, 'x', 7, true];
}
function mutate(v: unknown, rate: number, isElement = false): unknown {
  if (!isElement && rnd() < rate) return pick(junkFor(v));
  if (Array.isArray(v)) { const out = v.map((x) => mutate(x, rate, true)); if (rnd() < rate && out.length) out.splice(Math.floor(rnd() * out.length), 1); return out; }
  if (v && typeof v === 'object') { const o: Record<string, unknown> = {}; for (const [k, x] of Object.entries(v)) { if (rnd() < rate / 2) continue; o[k] = mutate(x, rate); } return o; }
  return v;
}
function nonFinite(v: unknown, path = '', seen = new Set<unknown>()): string | null {
  if (typeof v === 'number') return Number.isFinite(v) ? null : `${path}=${v}`;
  if (v && typeof v === 'object') {
    if (seen.has(v)) return null; seen.add(v);
    if (v instanceof Map) { for (const [k, x] of v) { const r = nonFinite(x, `${path}[${String(k)}]`, seen); if (r) return r; } return null; }
    for (const [k, x] of Object.entries(v)) { const r = nonFinite(x, `${path}.${k}`, seen); if (r) return r; }
  }
  return null;
}

const CH = ['Ahri', 'Garen', 'LeeSin', 'Jinx', 'Thresh', 'Darius', 'Viego', 'Syndra', 'Kaisa', 'Leona'];
const POS = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
const participants = Array.from({ length: 10 }, (_, i) => ({
  participantId: i + 1, teamId: i < 5 ? 100 : 200, puuid: `p${i}`, riotIdGameName: `Jugador${i}`, championId: 100 + i, championName: CH[i],
  teamPosition: POS[i % 5], individualPosition: POS[i % 5], win: i < 5, kills: 3 + i, deaths: 2 + (i % 4), assists: 5, totalMinionsKilled: 150 + i * 5,
  neutralMinionsKilled: 10, goldEarned: 9000 + i * 300, totalDamageDealtToChampions: 15000 + i * 900, damageDealtToObjectives: 3000, visionScore: 20 + i,
  wardsPlaced: 8, wardsKilled: 3, visionWardsBoughtInGame: 2, turretKills: 1, challenges: { soloKills: 1 }, timeCCingOthers: 12,
}));
const MATCH = { metadata: { matchId: 'EUW1_1' }, info: { gameDuration: 1800, gameCreation: 1_790_000_000_000, gameEndTimestamp: 1_790_001_800_000, queueId: 420, gameVersion: '16.25.1', participants,
  teams: [{ teamId: 100, objectives: { baron: { kills: 1 }, dragon: { kills: 2 }, tower: { kills: 6 } } }, { teamId: 200, objectives: { baron: { kills: 0 }, dragon: { kills: 1 }, tower: { kills: 2 } } }] } };
const frame = (m: number) => ({ timestamp: m * 60_000, participantFrames: Object.fromEntries(participants.map((p) => [String(p.participantId), { totalGold: 500 * m + p.participantId * 10, xp: 400 * m, level: Math.min(18, 1 + m), minionsKilled: 8 * m, jungleMinionsKilled: 2 * m }])),
  events: [{ type: 'CHAMPION_KILL', timestamp: m * 60_000 + 5, killerId: 1, victimId: 6, assistingParticipantIds: [2, 3] }, { type: 'ELITE_MONSTER_KILL', timestamp: m * 60_000 + 9, killerId: 2, monsterType: 'DRAGON', killerTeamId: 100 }, { type: 'BUILDING_KILL', timestamp: m * 60_000 + 11, killerId: 1, teamId: 200, buildingType: 'TOWER_BUILDING' }] });
const TIMELINE = { info: { frames: Array.from({ length: 12 }, (_, i) => frame(i * 3)) } };
const GAMEFLOW = { phase: 'InProgress', gameData: { queue: { id: 420, type: 'RANKED_SOLO_5x5' }, teamOne: participants.slice(0, 5).map((p, i) => ({ puuid: p.puuid, summonerName: p.riotIdGameName, championId: 100 + i, selectedPosition: ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'][i] })), teamTwo: participants.slice(5).map((p, i) => ({ puuid: p.puuid, summonerName: p.riotIdGameName, championId: 105 + i, selectedPosition: ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'][i] })) } };

type Case = [string, () => unknown];
const cases: Case[] = [
  ['normalizeRiotMatchToPostGame(+análisis)', () => { const m = mutate(JSON.parse(JSON.stringify(MATCH)), 0.04 + rnd() * 0.1), t = mutate(JSON.parse(JSON.stringify(TIMELINE)), 0.04 + rnd() * 0.1); const pg = normalizeRiotMatchToPostGame(m as never, t as never, 'p0'); return pg ? { pg, an: analyzePostGame(pg) } : null; }],
  ['buildMatchDetail', () => buildMatchDetail(mutate(JSON.parse(JSON.stringify(MATCH)), 0.04 + rnd() * 0.1), mutate(JSON.parse(JSON.stringify(TIMELINE)), 0.04 + rnd() * 0.1), 1800)],
  ['normalizeGameflow', () => normalizeGameflow(mutate(JSON.parse(JSON.stringify(GAMEFLOW)), 0.04 + rnd() * 0.1) as never, 'p0', 'la2')],
];
// Invariantes de TIPO sobre la salida del post-game: los campos numéricos son números finitos, win booleano, teamId ∈ {100,200}.
function typeViolation(out: unknown): string | null {
  const pg = (out as { pg?: { participants?: Array<Record<string, unknown>> } } | null)?.pg; if (!pg) return null;
  for (const p of pg.participants ?? []) {
    for (const k of ['kills', 'deaths', 'assists', 'cs', 'goldEarned', 'damageToChampions', 'visionScore']) if (typeof p[k] !== 'number' || !Number.isFinite(p[k] as number) || (p[k] as number) < 0) return `participante.${k}=${JSON.stringify(p[k])}`;
    if (typeof p.win !== 'boolean') return `win=${JSON.stringify(p.win)}`;
    if (p.teamId !== 100 && p.teamId !== 200) return `teamId=${JSON.stringify(p.teamId)}`;
  }
  return null;
}
const failures = new Map<string, number>();
const note = (k: string) => failures.set(k, (failures.get(k) ?? 0) + 1);
// sanidad: las entradas SIN mutar producen salida (el fuzz no es vacuo)
const base = normalizeRiotMatchToPostGame(MATCH as never, TIMELINE as never, 'p0');
if (!base || !normalizeGameflow(GAMEFLOW as never, 'p0', 'la2') || !buildMatchDetail(MATCH, TIMELINE, 1800)) { console.error('FAIL  fixtures base no producen salida (fuzz vacuo)'); process.exit(1); }
seed = 987654321;
for (const [name, fn] of cases) for (let i = 0; i < N; i++) {
  try { const out = fn(); const tv = typeViolation(out); if (tv) note(`${name}: tipo inválido ${tv.slice(0, 60)}`); const bad = nonFinite(out); if (bad) note(`${name}: salida no finita ${bad.replace(/\[\d+\]/g, '[]').slice(0, 90)}`); }
  catch (e) { note(`${name}: lanza ${(e as Error).message.slice(0, 110)}`); }
}
if (!failures.size) { console.log(`PASS  fuzz de contratos externos (${cases.length} funciones × ${N} variantes)`); process.exit(0); }
for (const [k, v] of [...failures.entries()].sort((a, b) => b[1] - a[1])) console.log(`FAIL x${v}  ${k}`);
process.exit(1);
