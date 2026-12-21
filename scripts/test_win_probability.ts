/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * T2 — Pruebas de `winProbShrink` (off por defecto) y `estimateWinProbabilityWithConfidence`.
 */
import assert from 'node:assert/strict';
import {
  estimateWinProbability,
  estimateWinProbabilityWithConfidence,
  winProbabilityFromScores,
  type ProbSlot,
} from '../src/engines/winProbability';

let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
};

const blue: ProbSlot[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'Jinx', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' },
];
const red: ProbSlot[] = [
  { championId: 'Darius', role: 'TOP' },
  { championId: 'LeeSin', role: 'JUNGLE' },
  { championId: 'Zed', role: 'MID' },
  { championId: 'Draven', role: 'ADC' },
  { championId: 'Pyke', role: 'SUPPORT' },
];

check('shrink=0 (u omitido) produce salida idéntica bit a bit', () => {
  for (const lane of [20, 40, 50, 62, 80]) {
    for (const comp of [25, 50, 75]) {
      assert.equal(winProbabilityFromScores(lane, comp, { shrink: 0 }), winProbabilityFromScores(lane, comp));
    }
  }
  assert.equal(estimateWinProbability(blue, red, { shrink: 0 }), estimateWinProbability(blue, red));
});

check('shrink>0 es acotado en [0,1], monótono en puntajes y contrae monótonamente hacia 0.5', () => {
  for (const s of [0.1, 0.25, 0.5, 0.8, 1]) {
    const p1 = winProbabilityFromScores(40, 40, { shrink: s });
    const p2 = winProbabilityFromScores(50, 50, { shrink: s });
    const p3 = winProbabilityFromScores(65, 65, { shrink: s });
    assert.ok(p1 >= 0 && p1 <= 1 && p2 >= 0 && p2 <= 1 && p3 >= 0 && p3 <= 1);
    assert.equal(p2, 0.5);
    assert.ok(p1 <= p2 && p2 <= p3);
  }
  // Al crecer shrink, |p' - 0.5| nunca crece
  let prevDist = Math.abs(winProbabilityFromScores(70, 70, { shrink: 0 }) - 0.5);
  for (const s of [0.1, 0.2, 0.5, 0.75, 1]) {
    const d = Math.abs(winProbabilityFromScores(70, 70, { shrink: s }) - 0.5);
    assert.ok(d <= prevDist + 1e-12);
    prevDist = d;
  }
  assert.equal(winProbabilityFromScores(90, 90, { shrink: 1 }), 0.5);
});

check('simetría exacta: p(A,B) + p(B,A) === 1 con y sin shrink', () => {
  for (const s of [0, 0.25, 0.5, 0.8, 1]) {
    const ab = estimateWinProbability(blue, red, { shrink: s });
    const ba = estimateWinProbability(red, blue, { shrink: s });
    assert.ok(ab !== null && ba !== null);
    assert.ok(Math.abs(ab + ba - 1) < 1e-6, `shrink=${s}: ${ab} + ${ba} !== 1`);
  }
  // Mirror exacto === 0.5
  assert.equal(estimateWinProbability(blue, blue, { shrink: 0.3 }), 0.5);
});

check('estimateWinProbabilityWithConfidence: rango honesto, confianza LOW ante poca muestra/borde chico y nunca HIGH', () => {
  const lowSample = estimateWinProbabilityWithConfidence(blue, red, { patchGames: 120 });
  assert.ok(lowSample !== null);
  assert.equal(lowSample.confidence, 'LOW');
  assert.ok(lowSample.reasons.includes('low_patch_data'));
  assert.ok(lowSample.range[0] <= lowSample.probability && lowSample.probability <= lowSample.range[1]);

  const mirror = estimateWinProbabilityWithConfidence(blue, blue, { patchGames: 10_000 });
  assert.ok(mirror !== null);
  assert.equal(mirror.confidence, 'LOW');
  assert.ok(mirror.reasons.includes('small_edge'));

  const extreme = estimateWinProbabilityWithConfidence(blue, red, { patchGames: 10_000, shrink: 0 });
  assert.ok(extreme !== null);
  assert.notEqual(extreme.confidence, 'HIGH', 'nunca devuelve HIGH sin Brier superior a la constante');
});

console.log(`\ntest_win_probability: ${passed}/${passed} checks passed.`);
