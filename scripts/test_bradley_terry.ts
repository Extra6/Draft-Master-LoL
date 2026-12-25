/** Bradley–Terry ridge y rankers de pesos unitarios: corrección del sesgo del winrate crudo y propiedades básicas (datos sintéticos). */
import assert from 'node:assert/strict';
import { btStrength, trainBradleyTerry, trainBradleyTerrySelectLambda } from '../src/research/bradleyTerry';
import { FEATURE_SUM_FAMILY, makeFeatureSumRanker, makeBordaEnsemble } from '../src/research/featureSumRankers';
import { buildLogisticStats } from '../src/research/logisticRecommender';
import { buildMaskedDraft, type EvalDraftEntry } from '../src/research/recommenderEval';

let passed = 0; const check = (n: string, f: () => void) => { f(); passed++; console.log(`  PASS: ${n}`); };
const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
const TRUE: Record<string, number> = { T0: -0.2, J0: 0.6 };
const sig = (z: number) => 1 / (1 + Math.exp(-z));

/** T0 es MALO pero casi siempre se juega con J0 (jungla fuerte): su winrate crudo sale inflado. */
function confounded(N: number, seed: number): EvalDraftEntry[] {
  let s = seed; const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const team = () => {
    const jung = rnd() < 0.35 ? 'J0' : `J${1 + Math.floor(rnd() * 3)}`;
    const top = jung === 'J0' && rnd() < 0.85 ? 'T0' : `T${1 + Math.floor(rnd() * 3)}`;
    return ROLES.map((role) => ({ role, championId: role === 'TOP' ? top : role === 'JUNGLE' ? jung : `${role[0]}${role[1]}${Math.floor(rnd() * 3)}` }));
  };
  return Array.from({ length: N }, (_, i) => {
    const blue = team(), red = team();
    const z = blue.reduce((a, c) => a + (TRUE[c.championId] ?? 0), 0) - red.reduce((a, c) => a + (TRUE[c.championId] ?? 0), 0);
    return { id: `m${i}`, blue, red, blueBans: [], redBans: [], blueWon: rnd() < sig(z), timestampMs: i, patch: 'p', support: 1 } as unknown as EvalDraftEntry;
  });
}
const data = confounded(20000, 4242);

check('el winrate crudo de T0 está inflado por la jungla; Bradley–Terry lo corrige', () => {
  let g = 0, w = 0;
  for (const e of data) for (const [slots, won] of [[e.blue, e.blueWon], [e.red, !e.blueWon]] as const) { const t = slots.find((x) => x.role === 'TOP')!; if (t.championId === 'T0') { g++; w += won ? 1 : 0; } }
  const raw = w / g; assert.ok(raw > 0.5, `winrate crudo de T0 = ${raw.toFixed(3)} debería estar inflado (>0,5)`);
  const m = trainBradleyTerry(data, { lambda: 20 });
  const bT0 = btStrength(m, 'T0', 'TOP'), bT1 = btStrength(m, 'T1', 'TOP');
  assert.ok(bT0 < bT1, `β(T0)=${bT0.toFixed(3)} debería ser menor que β(T1)=${bT1.toFixed(3)} aunque su winrate crudo sea alto`);
  assert.ok(btStrength(m, 'J0', 'JUNGLE') > btStrength(m, 'J1', 'JUNGLE'), 'J0 (fuerte) por encima de J1');
});

check('determinista y λ elegido solo con el entrenamiento', () => {
  const a = trainBradleyTerrySelectLambda(data.slice(0, 4000)), b = trainBradleyTerrySelectLambda(data.slice(0, 4000));
  assert.equal(a.model.lambda, b.model.lambda); assert.equal(btStrength(a.model, 'T0', 'TOP'), btStrength(b.model, 'T0', 'TOP'));
  assert.equal(a.table.length, 4); assert.ok(a.table.every((t) => Number.isFinite(t.valLogLoss)));
  assert.equal(btStrength(a.model, 'NoExiste', 'TOP'), 0, 'campeón no visto = neutral');
});

check('rankers de pesos unitarios: permutación estable; «solo aliados» sin aliados visibles no inventa orden', () => {
  const stats = buildLogisticStats(data.slice(0, 15000));
  const entry = data[16000];
  const cands = ['T0', 'T1', 'T2', 'T3'];
  for (const f of FEATURE_SUM_FAMILY) {
    const r = makeFeatureSumRanker(stats, f.spec);
    const draft = buildMaskedDraft(entry, 'BLUE', 'TOP', 9);
    const out = r({ draft, role: 'TOP', side: 'BLUE', availableCandidates: cands, entry } as never);
    assert.deepEqual([...out].sort(), [...cands].sort(), f.name);
    assert.deepEqual(out, r({ draft, role: 'TOP', side: 'BLUE', availableCandidates: cands, entry } as never), `${f.name}: determinista`);
  }
  const onlyAllies = makeFeatureSumRanker(stats, FEATURE_SUM_FAMILY.find((x) => x.name.startsWith('fs: solo aliados'))!.spec);
  const empty = buildMaskedDraft(entry, 'BLUE', 'TOP', 0);
  assert.deepEqual(onlyAllies({ draft: empty, role: 'TOP', side: 'BLUE', availableCandidates: ['T3', 'T1', 'T2'], entry } as never), ['T1', 'T2', 'T3'], 'sin información: orden alfabético (empate), no azar');
});

check('conjunto Borda: un solo miembro conserva su orden; es determinista y devuelve una permutación', () => {
  const r1 = ({ availableCandidates }: any) => [...availableCandidates].sort().reverse();
  const r2 = ({ availableCandidates }: any) => [...availableCandidates].sort();
  const inp = { availableCandidates: ['b', 'a', 'c'] } as never;
  assert.deepEqual(makeBordaEnsemble([r1])(inp), ['c', 'b', 'a']);
  assert.deepEqual(makeBordaEnsemble([r1, r2])(inp), ['a', 'b', 'c'], 'empate total → desempate alfabético');
  assert.deepEqual(makeBordaEnsemble([r1, r2, r1])(inp), ['c', 'b', 'a'], 'mayoría gana');
});

console.log(`\ntest_bradley_terry: ${passed}/${passed} checks passed (SOLO verificación sintética).`);
