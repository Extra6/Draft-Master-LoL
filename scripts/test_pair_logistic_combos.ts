/** BT-pairs (pares desconfundidos), combinaciones completas y memoización (sintético). */
import assert from 'node:assert/strict';
import { makePairLogisticRanker, trainPairLogistic, pairBlueProb } from '../src/research/pairLogistic';
import { allBordaCombos, allSubsets, memoizeRanker } from '../src/research/rankerCombos';
import { evaluateDirectWinPrediction } from '../src/research/winPrediction';
import { trainBradleyTerry, btBlueProb } from '../src/research/bradleyTerry';
import type { EvalDraftEntry, NamedRanker } from '../src/research/recommenderEval';
let passed = 0; const check = (n: string, f: () => void) => { f(); passed++; console.log(`  PASS: ${n}`); };
const R = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
const sig = (z: number) => 1 / (1 + Math.exp(-z));
let seed = 99; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
// Sinergia verdadera: MID "m0" + JUNGLE "j0" suman +0,9 al azul; nada más importa. Se juega todo al azar.
const mkTeam = () => R.map((role) => ({ role, championId: `${role[0]}${role[1]}${Math.floor(rnd() * 3)}` }));
const data: EvalDraftEntry[] = Array.from({ length: 12000 }, (_, i) => {
  const blue = mkTeam(), red = mkTeam();
  const syn = (t: typeof blue) => (t.find((x) => x.role === 'MID')!.championId === 'MI0' && t.find((x) => x.role === 'JUNGLE')!.championId === 'JU0' ? 0.9 : 0);
  return { id: `m${i}`, blue, red, blueBans: [], redBans: [], blueWon: rnd() < sig(syn(blue) - syn(red)), timestampMs: i, patch: 'p', support: 1 } as unknown as EvalDraftEntry;
});
check('BT-pairs recupera una sinergia real; el ranker la usa al elegir MID con JUNGLE aliada visible', () => {
  const model = trainPairLogistic(data, { lamChamp: 50, lamPair: 50, iterations: 150 });
  const draft = { bluePicks: [{ role: 'JUNGLE', championId: 'JU0' }], redPicks: [] } as never;
  const out = makePairLogisticRanker(model, { champ: false, ally: true, cross: false })({ draft, role: 'MID', side: 'BLUE', availableCandidates: ['MI1', 'MI0', 'MI2'], entry: data[0] });
  assert.equal(out[0], 'MI0');
  const outRed = makePairLogisticRanker(model, { champ: false, ally: true, cross: false })({ draft: { redPicks: [{ role: 'JUNGLE', championId: 'JU0' }], bluePicks: [] } as never, role: 'MID', side: 'RED', availableCandidates: ['MI1', 'MI0', 'MI2'], entry: data[0] });
  assert.equal(outRed[0], 'MI0', 'simétrico para el lado rojo');
});
check('subconjuntos: 2^n − 1 − n y nombres únicos', () => {
  assert.equal(allSubsets([1, 2, 3, 4, 5, 6, 7, 8], 2).length, 247);
  const pool: NamedRanker[] = ['A', 'B', 'C'].map((n) => ({ name: n, ranker: ({ availableCandidates }: any) => [...availableCandidates].sort() }));
  const c = allBordaCombos(pool, 2); assert.equal(c.length, 4); assert.equal(new Set(c.map((x) => x.name)).size, 4);
  assert.ok(c.some((x) => x.name === 'Σ{A+B+C}'));
});
check('memoización: calcula una vez por observación y devuelve lo mismo', () => {
  let calls = 0; const r = memoizeRanker(({ availableCandidates }: any) => { calls++; return [...availableCandidates].sort(); });
  const draft = {} as never; const inp = { draft, role: 'TOP', side: 'BLUE', availableCandidates: ['b', 'a'], entry: {} } as never;
  assert.deepEqual(r(inp), ['a', 'b']); assert.deepEqual(r(inp), ['a', 'b']); assert.equal(calls, 1);
  r({ ...(inp as object), draft: {} } as never); assert.equal(calls, 2);
});
check('P(azul) directa: simétrica al intercambiar lados (BT y BT-pairs) y la evaluación usa solo la probabilidad', () => {
  const pm = trainPairLogistic(data.slice(0, 4000), { lamChamp: 50, lamPair: 50, iterations: 60 });
  const bm = trainBradleyTerry(data.slice(0, 4000), { lambda: 20, iterations: 60 });
  const e = data[5000]; const sw = { ...e, blue: e.red, red: e.blue, blueWon: !e.blueWon } as EvalDraftEntry;
  const g0 = pm.gamma; pm.gamma = 0; bm.gamma = 0; // el término de ventaja de lado no es simétrico por construcción
  assert.ok(Math.abs(pairBlueProb(pm, e)! + pairBlueProb(pm, sw)! - 1) < 1e-9);
  assert.ok(Math.abs(btBlueProb(bm, e)! + btBlueProb(bm, sw)! - 1) < 1e-9);
  pm.gamma = g0;
  const c = evaluateDirectWinPrediction(data.slice(8000, 9000), (x) => pairBlueProb(pm, x));
  assert.equal(c.n, 1000); assert.ok(c.brierSum / c.n < 0.26);
  assert.equal(evaluateDirectWinPrediction(data.slice(0, 5), () => null).n, 0);
});
check('recencia: sin opción = idéntico; con opción cambia y es determinista', () => {
  const sub = data.slice(0, 3000);
  const a = trainPairLogistic(sub, { lamChamp: 50, lamPair: 50, iterations: 40 }), b = trainPairLogistic(sub, { lamChamp: 50, lamPair: 50, iterations: 40, recencyHalfLifeDays: 0 });
  assert.equal(a.gamma, b.gamma);
  const c = trainPairLogistic(sub, { lamChamp: 50, lamPair: 50, iterations: 40, recencyHalfLifeDays: 14 }), d = trainPairLogistic(sub, { lamChamp: 50, lamPair: 50, iterations: 40, recencyHalfLifeDays: 14 });
  assert.equal(c.gamma, d.gamma); assert.notEqual(c.gamma, a.gamma);
});
console.log(`\ntest_pair_logistic_combos: ${passed}/${passed} checks passed (SOLO verificación sintética).`);
