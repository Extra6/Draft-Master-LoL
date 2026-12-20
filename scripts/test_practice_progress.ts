import assert from 'node:assert/strict';
import { filterQuestions, normalizeProgress, progressSummary, recordAnswer } from '../src/companion/practiceProgress';
import type { PracticeQuestion } from '../src/companion/practiceDraft';

const q = (matchId: string, myRole: PracticeQuestion['myRole']) => ({ matchId, myRole } as PracticeQuestion);
const qs = [q('a', 'ADC'), q('b', 'MID'), q('c', 'ADC'), q('d', 'TOP')];
let p = recordAnswer({}, 'a', 'BEST', 1); p = recordAnswer(p, 'b', 'BELOW', 2); p = recordAnswer(p, 'c', 'TOP3', 3);
const ids = (r: PracticeQuestion[]) => r.map((x) => x.matchId);
assert.deepEqual(ids(filterQuestions(qs, p, { role: 'ALL', mode: 'new' })), ['d']);
assert.deepEqual(ids(filterQuestions(qs, p, { role: 'ALL', mode: 'misses' })), ['b']);
assert.deepEqual(ids(filterQuestions(qs, p, { role: 'ADC', mode: 'all' })), ['a', 'c']);
assert.deepEqual(ids(filterQuestions(qs, p, { role: 'TOP', mode: 'misses' })), []);
assert.deepEqual(progressSummary(p), { answered: 3, best: 1, top3: 2, below: 1 });
// repetir y mejorar reemplaza el resultado anterior
p = recordAnswer(p, 'b', 'BEST', 9); assert.equal(progressSummary(p).below, 0);
// datos dañados
const n = normalizeProgress({ a: { verdict: 'BEST', at: 1 }, b: { verdict: 'GENIAL' }, c: 'x', d: null, e: { verdict: 'TOP3', at: 'x' } });
assert.deepEqual(Object.keys(n).sort(), ['a', 'e']); assert.equal(n.e.at, 0);
assert.deepEqual(normalizeProgress('x'), {});
console.log('PASS  práctica: progreso, filtros por rol y modo (nuevas/falladas/todas)');
