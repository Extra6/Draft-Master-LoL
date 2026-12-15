import assert from 'node:assert/strict';
import { computeFocusInsight, teamStats } from '../src/companion/overlayInsights';

const ins = computeFocusInsight('Jinx', 'ADC', [{ id: 'Lulu', role: 'SUPPORT' }, { id: 'Jinx', role: 'ADC' }], ['Zed', 'Ekko']);
assert.equal(ins.synergy.length, 1, 'no se cuenta a sí mismo');
assert.equal(ins.counter.length, 2);
for (const v of [...ins.synergy, ...ins.counter]) assert.ok(v.value === null || Math.abs(v.value) <= 50);
const t = teamStats(['Jinx', 'Lulu', 'Malphite', 'Zed', 'Ahri']);
assert.ok(t.physical! > 0 && t.physical! < 1);
for (const k of ['early', 'mid', 'late'] as const) assert.ok(t[k] === null || (t[k]! >= 0 && t[k]! <= 4));
assert.equal(teamStats([]).physical, null);
console.log('PASS  overlay insights (sinergia/counter/fases/daño)');
