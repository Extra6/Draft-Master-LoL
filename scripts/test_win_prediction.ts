/** Predicción del ganador con draft completo: métricas, fusión de shards y ausencia de fuga. */
import assert from 'node:assert/strict';
import { blueWinProbability, evaluateWinPrediction, mergeWinPrediction, summarizeWinPrediction } from '../src/research/winPrediction';
import type { EvalDraftEntry } from '../src/research/recommenderEval';

let passed = 0; const check = (n: string, f: () => void) => { f(); passed++; console.log(`  PASS: ${n}`); };
const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
const mk = (i: number, blueWon: boolean): EvalDraftEntry => ({
  id: `m${i}`, blue: ROLES.map((role) => ({ role, championId: `B${role}` })), red: ROLES.map((role) => ({ role, championId: `R${role}` })),
  blueBans: [], redBans: [], blueWon, timestampMs: i, patch: 'p', support: 1,
}) as never;
const entries = Array.from({ length: 100 }, (_, i) => mk(i, i % 4 !== 0)); // azul gana 75 %

check('constante 0,5: accuracy no supera al azar, Brier = 0,25', () => {
  const c = evaluateWinPrediction(entries, () => 0.5);
  const s = summarizeWinPrediction(c, 0.5);
  assert.equal(c.n, 100); assert.ok(Math.abs(s.brier - 0.25) < 1e-6); assert.ok(Math.abs(s.logLoss - Math.log(2)) < 1e-6);
  assert.equal(s.majorityAccuracy, 0.75);
});
check('un predictor que mira solo el lado azul/rojo (sin resultados) da q simétrico y se anula con p igual', () => {
  const q = blueWinProbability(entries[0], () => 0.6); assert.ok(Math.abs(q! - 0.5) < 1e-9, 'mismo p para ambos equipos → 50 %');
  const q2 = blueWinProbability(entries[0], (_e, side) => (side === 'BLUE' ? 0.6 : 0.4)); assert.ok(q2! > 0.5);
});
check('si un pick no se puede evaluar la partida se omite (no se inventa probabilidad)', () => {
  assert.equal(blueWinProbability(entries[0], (_e, _s, role) => (role === 'MID' ? null : 0.5)), null);
  const c = evaluateWinPrediction(entries, () => null); assert.equal(c.n, 0);
});
check('predictor perfecto (solo para probar la métrica): accuracy 100 % y IC acotado', () => {
  const byId = new Map(entries.map((e) => [e.id, e.blueWon]));
  const c = evaluateWinPrediction(entries, (e, side) => (byId.get(e.id) ? (side === 'BLUE' ? 0.9 : 0.1) : (side === 'BLUE' ? 0.1 : 0.9)));
  const s = summarizeWinPrediction(c); assert.equal(s.accuracy, 1); assert.ok(s.accCiLow > 0.9 && s.accCiHigh <= 1.0000001);
});
check('fusión de shards = evaluación sobre la unión', () => {
  const f = (xs: EvalDraftEntry[]) => evaluateWinPrediction(xs, (e, side) => (e.timestampMs % 3 === 0 ? (side === 'BLUE' ? 0.6 : 0.45) : 0.5));
  const a = f(entries.slice(0, 40)), b = f(entries.slice(40)), all = f(entries); const m = mergeWinPrediction([a, b]);
  assert.equal(m.n, all.n); assert.equal(m.correct, all.correct); assert.ok(Math.abs(m.brierSum - all.brierSum) < 1e-9); assert.deepEqual(m.bins.map((x) => x[0]), all.bins.map((x) => x[0]));
});
console.log(`\ntest_win_prediction: ${passed}/${passed} checks passed.`);
