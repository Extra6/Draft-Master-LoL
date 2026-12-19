import assert from 'node:assert/strict';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { buildQuestion, draftFromEntry, gradeAnswer, practiceCandidates } from '../src/companion/practiceDraft';
import type { HistoryEntry } from '../src/companion/historyStore';

const pl = (champ: string | null, role: string | null, ally: boolean) => ({ champ, name: champ ?? '?', ally, role, win: true });
const entry = (over: Partial<HistoryEntry> = {}): HistoryEntry => ({
  matchId: 'EUW1_1', source: 'lcu', ts: 1000, queueId: 420, win: true, championId: 'Jinx', role: 'ADC', opponentChampionId: 'Caitlyn',
  kills: 5, deaths: 2, assists: 7, cs: 200, durationSec: 1800, gold: 12000, damage: 25000, vision: 20, wardsPlaced: 8, controlWards: 2, hasTimeline: false,
  card: { level: 16, items: [], spells: [4, 7], keystone: null, subStyle: null, kp: 0.6, soloKills: 0, multi: 0, turretTakedowns: 1, damageToObjectives: 0,
    players: [pl('Garen', 'TOP', true), pl('LeeSin', 'JUNGLE', true), pl('Ahri', 'MID', true), pl('Jinx', 'ADC', true), pl('Lulu', 'SUPPORT', true),
      pl('Renekton', 'TOP', false), pl('Viego', 'JUNGLE', false), pl('Zed', 'MID', false), pl('Caitlyn', 'ADC', false), pl('Nami', 'SUPPORT', false)] },
  ...over,
});

const d = draftFromEntry(entry());
assert.ok(d && d.myRole === 'ADC');
assert.equal(d!.draft.bluePicks[3].championId, null, 'tu slot queda libre');
assert.equal(d!.draft.bluePicks[0].championId, 'Garen'); assert.equal(d!.draft.redPicks[3].championId, 'Caitlyn');
// partidas inservibles
assert.equal(draftFromEntry(entry({ card: undefined })), null);
assert.equal(draftFromEntry(entry({ championId: 'Ezreal' })), null, 'tu campeón no está en tu rol');
assert.equal(draftFromEntry(entry({ role: null })), null);
const bad = entry(); bad.card!.players[2] = pl(null, 'MID', true); assert.equal(draftFromEntry(bad), null);
// pregunta y corrección
const q = buildQuestion(entry(), OFFICIAL_173_CHAMPIONS)!;
assert.ok(q, 'se arma la pregunta');
assert.equal(q.options.length, 4); assert.equal(new Set(q.options.map((o) => o.championId)).size, 4);
assert.ok(q.options.some((o) => o.championId === 'Jinx'), 'incluye tu pick real');
const taken = new Set(['Garen', 'LeeSin', 'Ahri', 'Lulu', 'Renekton', 'Viego', 'Zed', 'Caitlyn', 'Nami']);
assert.ok(q.options.every((o) => o.championId === 'Jinx' || !taken.has(o.championId)), 'no ofrece campeones ya elegidos');
assert.deepEqual(buildQuestion(entry(), OFFICIAL_173_CHAMPIONS)!.options.map((o) => o.championId), q.options.map((o) => o.championId), 'orden estable');
const top = q.ranking[0].championId;
const best = gradeAnswer(q, top); assert.equal(best.verdict, 'BEST'); assert.equal(best.matchedEngine, true);
const other = q.options.find((o) => o.championId !== top)!;
const g = gradeAnswer(q, other.championId); assert.equal(g.matchedEngine, false); assert.ok(['TOP3', 'BELOW'].includes(g.verdict));
assert.equal(gradeAnswer(q, 'NoExiste').chosen.championId, q.options[0].championId, 'respuesta inválida no rompe');
assert.deepEqual(practiceCandidates([entry({ matchId: 'a', ts: 1 }), entry({ matchId: 'b', ts: 9 }), entry({ matchId: 'c', card: undefined })]).map((e) => e.matchId), ['b', 'a']);
console.log('PASS  modo práctica: reconstrucción del draft, opciones y corrección');
