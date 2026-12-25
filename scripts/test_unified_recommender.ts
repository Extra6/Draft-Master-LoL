/** Modelo único «todo en uno»: filas fuera de pliegue, ranking correcto sobre datos sintéticos, determinismo y variante sin historia (sintético). */
import assert from 'node:assert/strict';
import { HISTORY_FEATURE_INDEX, UNIFIED_FEATURE_NAMES, makeUnifiedRanker, trainUnifiedVariants, unifiedProb } from '../src/research/unifiedRecommender';
import { buildMaskedDraft, type EvalDraftEntry } from '../src/research/recommenderEval';
let passed = 0; const check = (n: string, f: () => void) => { f(); passed++; console.log(`  PASS: ${n}`); };
const R = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
const STR: Record<string, number> = { T0: 0.5, T1: 0, T2: -0.5, J0: 0.3, J1: -0.3 };
const sig = (z: number) => 1 / (1 + Math.exp(-z));
let seed = 31; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const team = () => R.map((role) => ({ role, championId: role === 'TOP' ? `T${Math.floor(rnd() * 3)}` : role === 'JUNGLE' ? `J${Math.floor(rnd() * 2)}` : `${role[0]}${role[1]}${Math.floor(rnd() * 2)}` }));
const data: EvalDraftEntry[] = Array.from({ length: 2500 }, (_, i) => {
  const blue = team(), red = team(); const z = blue.reduce((a, c) => a + (STR[c.championId] ?? 0), 0) - red.reduce((a, c) => a + (STR[c.championId] ?? 0), 0);
  const pl = (p: string) => R.map((_, k) => `${p}${Math.floor(rnd() * 20)}_${k}`);
  return { id: `m${i}`, blue, red, blueBans: [], redBans: [], blueWon: rnd() < sig(z), timestampMs: i * 1000, patch: 'p', support: 1, players: { blue: pl('b'), red: pl('r') } } as unknown as EvalDraftEntry;
});
const H = { lamBT: 20, lamBTRec: 20, lamChamp: 20, lamPair: 200, lamPairRec: 200, recencyDays: 14, btIterations: 80, pairIterations: 40 };
const V = [{ name: 'full', zero: [] as number[] }, { name: 'sinHist', zero: [HISTORY_FEATURE_INDEX] }];
const models = trainUnifiedVariants(data, H, V, { folds: 3, revealKs: [0, 9] });
check('entrena: filas = partidas × reveals × 10 picks; pesos finitos; BT fuerza con peso positivo', () => {
  assert.equal(models.full.trainRows, 2500 * 2 * 10);
  assert.ok(models.full.weights.every(Number.isFinite) && models.full.weights.length === UNIFIED_FEATURE_NAMES.length);
  const j = UNIFIED_FEATURE_NAMES.indexOf('BT fuerza'), jr = UNIFIED_FEATURE_NAMES.indexOf('BT fuerza (rec)'), jp = UNIFIED_FEATURE_NAMES.indexOf('rol WR');
  assert.ok(models.full.weights[j] + models.full.weights[jr] + models.full.weights[jp] > 0, 'la fuerza individual aporta positivo en conjunto');
});
check('variante sin historia anula esa característica; el ranker sube al campeón realmente fuerte', () => {
  assert.equal(models.sinHist.weights[HISTORY_FEATURE_INDEX], 0);
  const e = data[10]; const draft = buildMaskedDraft(e, 'BLUE', 'TOP', 0);
  const out = makeUnifiedRanker(models.sinHist)({ draft, role: 'TOP', side: 'BLUE', availableCandidates: ['T2', 'T1', 'T0'], entry: e });
  assert.deepEqual([...out].sort(), ['T0', 'T1', 'T2']); assert.equal(out[0], 'T0'); assert.equal(out[2], 'T2');
});
check('determinista y probabilidad en (0,1)', () => {
  const again = trainUnifiedVariants(data, H, V, { folds: 3, revealKs: [0, 9] });
  assert.deepEqual(again.full.weights, models.full.weights);
  const e = data[20]; const p = unifiedProb(models.full, buildMaskedDraft(e, 'RED', 'MID', 6), 'RED', 'MID', e.red.find((s) => s.role === 'MID')!.championId, e);
  assert.ok(p > 0 && p < 1);
});
console.log(`\ntest_unified_recommender: ${passed}/${passed} checks passed (SOLO verificación sintética).`);
