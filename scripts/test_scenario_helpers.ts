import assert from 'node:assert/strict';
import { buildUnavailableEvaluation, buildUserDecisionLog } from '../src/utils/scenarioHelpers';

const ev = buildUnavailableEvaluation('timeout');
assert.equal(ev.isUnavailable, true);
assert.equal(ev.score, 0);
assert.match(ev.explanation, /timeout/);
assert.equal(ev.alternativeSuggestions.length, 0);

const log = buildUserDecisionLog({ turnIndex: 3, type: 'PICK', side: 'BLUE', championId: 'Ahri', role: 'MID', evaluation: { score: 70, compositionValue: 61 } });
assert.deepEqual([log.actor, log.score, log.compositionValue, log.laneValue, log.role], ['USER', 70, 61, undefined, 'MID']);
// la evaluación principal manda; la de reserva solo rellena los huecos
const log2 = buildUserDecisionLog({ turnIndex: 4, type: 'BAN', side: 'RED', championId: 'Zed', evaluation: { score: 10 }, fallbackEvaluation: { score: 99, laneValue: 55 } });
assert.deepEqual([log2.score, log2.laneValue], [10, 55]);
console.log('scenario helpers OK');
