import assert from 'node:assert/strict';
import { winProbabilityFromScores, estimateWinProbability, WIN_PROB_MAX, WIN_PROB_MIN } from '../src/engines/winProbability';

assert.equal(winProbabilityFromScores(50, 50), 0.5);
// Antisimétrica: P(tú) + P(rival) = 1
for (const [l, c] of [[60, 55], [43, 71], [50, 62], [20, 10]]) {
  const a = winProbabilityFromScores(l, c), b = winProbabilityFromScores(100 - l, 100 - c);
  assert.ok(Math.abs(a + b - 1) < 1e-9, `antisimetría ${l},${c}`);
}
// Monótona y acotada (la señal del draft es débil: nunca promete más de 60 %)
assert.ok(winProbabilityFromScores(60, 60) > winProbabilityFromScores(55, 55));
assert.ok(winProbabilityFromScores(60, 60) > 0.5 && winProbabilityFromScores(60, 60) < 0.56);
assert.equal(winProbabilityFromScores(100, 100), WIN_PROB_MAX);
assert.equal(winProbabilityFromScores(0, 0), WIN_PROB_MIN);
// Sin los 10 campeones con línea no hay estimación
const R = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
const team = (ids: (string | null)[]) => ids.map((championId, i) => ({ championId, role: R[i] }));
assert.equal(estimateWinProbability(team(['Garen', 'LeeSin', 'Ahri', null, 'Lulu']), team(['Darius', 'Vi', 'Zed', 'Jinx', 'Thresh'])), null);
const p = estimateWinProbability(team(['Garen', 'LeeSin', 'Ahri', 'Jinx', 'Lulu']), team(['Darius', 'Vi', 'Zed', 'Caitlyn', 'Thresh']));
assert.ok(p !== null && p >= WIN_PROB_MIN && p <= WIN_PROB_MAX);
const q = estimateWinProbability(team(['Darius', 'Vi', 'Zed', 'Caitlyn', 'Thresh']), team(['Garen', 'LeeSin', 'Ahri', 'Jinx', 'Lulu']));
assert.ok(q !== null && Math.abs(p! + q! - 1) < 0.02, `simetría de perspectiva ${p} + ${q}`);
console.log('PASS  probabilidad de victoria calibrada (antisimetría, límites, sin datos incompletos)');
