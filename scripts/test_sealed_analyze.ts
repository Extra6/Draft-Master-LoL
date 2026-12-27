import assert from 'node:assert/strict';
import { analyzeSealed, signFlipP, pairedBootstrapCI, type SealedInput } from './sealed_analyze';
let s = 1; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
const noise = () => (r() + r() + r() - 1.5) * 20;
function make(n: number, eA: number, eB: number, eC: number): SealedInput {
  const a: number[] = [], b: number[] = [], c: number[] = []; const byRole: SealedInput['byRole'] = {};
  for (const k of ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT']) byRole[k] = { a: [], b: [], c: [] };
  for (let i = 0; i < n; i++) { const z = noise(); a.push(eA + z); b.push(eB + z + noise() * 0.1); c.push(eC + z + noise() * 0.1); for (const k of Object.keys(byRole)) { const w = noise(); byRole[k].a.push(eA + w); byRole[k].c.push(eC + w + noise() * 0.1); byRole[k].b.push(eB + w); } }
  return { a, b, c, byRole, calib: { eceA: 0.02, eceC: 0.02, logLossC: 0.69, logLossConst: 0.693 } };
}
const ctx = { prereqPass: true, dropped: 0, total: 20000, codeHashesMatch: true };
assert.equal(analyzeSealed(make(20000, 1.3, 1.5, 2.3), ctx).verdict, 'MEJORA_PRACTICAMENTE_RELEVANTE');
assert.equal(analyzeSealed(make(20000, 1.3, 1.3, 1.3), ctx).verdict, 'NO_CONCLUYENTE'); // sin efecto
assert.equal(analyzeSealed(make(20000, 1.3, 1.5, 0.5), ctx).verdict, 'REGRESION');
assert.equal(analyzeSealed(make(20000, 1.3, 1.5, 1.7), ctx).verdict, 'MEJORA_RESPALDADA_NO_RELEVANTE'); // +0,4 / +0,2: respaldada pero por debajo de los umbrales
// invalidez: prerrequisitos, hashes, descartes > 2 %
assert.equal(analyzeSealed(make(100, 1, 1, 2), { ...ctx, prereqPass: false }).verdict, 'INVALIDA');
assert.equal(analyzeSealed(make(100, 1, 1, 2), { ...ctx, codeHashesMatch: false }).verdict, 'INVALIDA');
assert.equal(analyzeSealed(make(100, 1, 1, 2), { ...ctx, dropped: 500 }).verdict, 'INVALIDA');
// p bajo con efecto, alto sin efecto; IC contiene la media
const eff = Array.from({ length: 2000 }, () => 0.5 + noise() * 0.2), nul = Array.from({ length: 2000 }, () => noise());
assert.ok(signFlipP(eff) < 0.01); assert.ok(signFlipP(nul) > 0.01);
const ci = pairedBootstrapCI(eff, 0.95); assert.ok(ci[0] < 0.5 && ci[1] > 0.5 - 0.1);
console.log('test_sealed_analyze OK');
