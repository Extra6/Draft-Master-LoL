import assert from 'node:assert/strict';
import { computeFocusInsight, evaluateComfortCounterWarning, teamStats } from '../src/companion/overlayInsights';

const ins = computeFocusInsight('Jinx', 'ADC', [{ id: 'Lulu', role: 'SUPPORT' }, { id: 'Jinx', role: 'ADC' }], ['Zed', 'Ekko']);
assert.equal(ins.synergy.length, 1, 'no se cuenta a sí mismo');
assert.equal(ins.counter.length, 2);
for (const v of [...ins.synergy, ...ins.counter]) assert.ok(v.value === null || Math.abs(v.value) <= 50);
const t = teamStats(['Jinx', 'Lulu', 'Malphite', 'Zed', 'Ahri']);
assert.ok(t.physical! > 0 && t.physical! < 1);
for (const k of ['early', 'mid', 'late'] as const) assert.ok(t[k] === null || (t[k]! >= 0 && t[k]! <= 4));
assert.equal(teamStats([]).physical, null);

// Comfort counter warnings: never spam NONE/KNOWN or safe picks
const riskyBlind = { tier: 'RISKY' as const, score: 38, worstCounter: { enemyId: 'Zed', winRate: 0.432 } };
const safeBlind = { tier: 'SAFE' as const, score: 62, worstCounter: { enemyId: 'Zed', winRate: 0.49 } };
assert.equal(evaluateComfortCounterWarning({ comfort: 'NONE', evidenceLanePts: -3.2, blindSafety: riskyBlind }), null);
assert.equal(evaluateComfortCounterWarning({ comfort: 'KNOWN', laneScore: 30, blindSafety: riskyBlind }), null);
assert.equal(evaluateComfortCounterWarning({ comfort: 'MAIN', evidenceLanePts: -1.4, blindSafety: safeBlind }), null);
assert.equal(evaluateComfortCounterWarning({ comfort: 'COMFORT', laneScore: 45, deltaLane: -5, blindSafety: safeBlind }), null);

// Tough lane via evidenceLanePts, laneScore, and deltaLane
const wLaneEv = evaluateComfortCounterWarning({ comfort: 'MAIN', evidenceLanePts: -1.8, laneScore: 55, blindSafety: safeBlind });
assert.equal(wLaneEv?.reason, 'lane');
assert.equal(wLaneEv?.lanePts, -1.8);
// Evidence lanePts takes precedence over engine laneScore when present
assert.equal(evaluateComfortCounterWarning({ comfort: 'MAIN', evidenceLanePts: 0.5, laneScore: 35 }), null);
assert.equal(evaluateComfortCounterWarning({ comfort: 'COMFORT', laneScore: 40 })?.reason, 'lane');
assert.equal(evaluateComfortCounterWarning({ comfort: 'COMFORT', deltaLane: -9 })?.reason, 'lane');

// Risky blind only
const wBlind = evaluateComfortCounterWarning({ comfort: 'MAIN', evidenceLanePts: 0.2, blindSafety: riskyBlind });
assert.equal(wBlind?.reason, 'blind');
assert.equal(wBlind?.worstCounterId, 'Zed');

// Combined tough lane + risky blind
const wBoth = evaluateComfortCounterWarning({ comfort: 'COMFORT', evidenceLanePts: -2.1, blindSafety: riskyBlind });
assert.equal(wBoth?.reason, 'both');
assert.equal(wBoth?.blindScore, 38);

console.log('PASS  overlay insights (sinergia/counter/fases/daño/comfort-warnings)');

