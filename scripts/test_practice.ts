import assert from 'node:assert/strict';
import { buildChallenge, scoreChoices, gradeChoice, withPick } from '../src/utils/practiceChallenge';
import { resolveRoster } from '../src/engines/decision/draftModel';

const cd = { b: ['Aatrox', 'Vi', 'Ahri', 'Jinx', 'Lulu'], r: ['Gwen', 'Sejuani', 'Syndra', 'Ezreal', 'Nami'], w: 'B' as const, t: 1 };
const roster = resolveRoster();
let s = 7; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
for (let i = 0; i < 6; i++) {
  const c = buildChallenge(cd, rnd);
  const all = [...c.draft.bluePicks, ...c.draft.redPicks];
  assert.equal(all.filter((p) => !p.championId).length, 1, 'exactamente un hueco');
  assert.equal((c.side === 'BLUE' ? c.draft.bluePicks : c.draft.redPicks).find((p) => !p.championId)!.role, c.role);
  const scored = scoreChoices(c, roster);
  assert.ok(scored.length > 100 && scored.every((x) => Number.isFinite(x.value)), 'valores finitos');
  assert.ok(scored.every((x, k) => k === 0 || scored[k - 1].value >= x.value), 'orden descendente');
  assert.ok(!scored.some((x) => all.some((p) => p.championId?.toLowerCase() === x.id.toLowerCase())), 'sin repetir campeones');
  const g = gradeChoice(c, c.hiddenId, scored);
  assert.ok(g.matchedReal && g.yourRank >= 1 && g.yourRank <= g.total);
  assert.equal(withPick(c, c.hiddenId).bluePicks.concat(withPick(c, c.hiddenId).redPicks).filter((p) => !p.championId).length, 0);
}
console.log('✓ práctica: un hueco, orden, sin repetidos, valores finitos y calificación');

// Progreso del modo práctica (almacenamiento simulado)
import { loadAttempts, recordAttempt, summarize, clearAttempts } from '../src/utils/practiceProgress';
const mem = new Map<string, string>();
const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
assert.equal(summarize([]).attempts, 0);
for (let i = 0; i < 25; i++) recordAttempt({ t: i, rank: i < 12 ? 60 : 3, total: 100, matchedReal: i % 5 === 0, realRank: 10 }, st);
const att = loadAttempts(st);
assert.equal(att.length, 25);
const sm = summarize(att);
assert.equal(sm.attempts, 25);
assert.ok(sm.top10Rate! > 0.5 && sm.trend! > 0.3, 'la mejora reciente se refleja como tendencia positiva');
assert.equal(sm.bestStreakTop10, 13);
mem.set('dm.practice.v1', '{roto'); assert.deepEqual(loadAttempts(st), [], 'datos corruptos no rompen');
for (let i = 0; i < 230; i++) recordAttempt({ t: i, rank: 1, total: 10, matchedReal: false, realRank: null }, st);
assert.equal(loadAttempts(st).length, 200, 'tope de 200 intentos');
clearAttempts(st); assert.equal(loadAttempts(st).length, 0);
console.log('✓ progreso de práctica: registro, resumen, tendencia, corrupción y tope');
