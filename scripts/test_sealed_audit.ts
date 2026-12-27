import assert from 'node:assert/strict';
import { splitByInclusiveCut, selectExactSealed } from '../src/research/sealedCut';
import { adaptPickRecords, ROLES, type PickRecord } from '../src/research/sealedAdapter';
import { analyzeSealed } from './sealed_analyze';
import { checkSealedPrereqs, patchKey } from './sealed_prereq_check';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { splitTrainTest } from '../src/research/recommenderEval';
import { validatePrereqOptions } from './sealed_prereq_check';
import { patchForms } from '../src/ladder/aggregate';

// ── corte inclusivo: frontera, antes/después, sin timestamp, duplicados, desordenado ──
const C = 1797897599000;
const items = [{ id: 'z', t: C + 1 }, { id: 'a', t: C }, { id: 'b', t: C - 1 }, { id: 'n', t: 0 }, { id: 'nan', t: NaN }, { id: 'a', t: C - 5 }, { id: 'c', t: C + 86_400_000 }];
const r = splitByInclusiveCut(items, C);
assert.deepEqual(r.trainIdx.map((i) => items[i].id), ['b']);           // ts<=C, ordenado por tiempo
assert.equal(r.exclusiveBoundaryMs, C + 1);
assert.deepEqual(r.counts, { input: 7, train: 1, after: 2, missingTs: 2, duplicate: 2, atBoundary: 0 });
assert.deepEqual(splitByInclusiveCut([...items].reverse(), C).trainIdx.map((i) => [...items].reverse()[i].t), [C - 1]); // orden de entrada irrelevante
assert.throws(() => splitByInclusiveCut(items, 0)); assert.throws(() => splitByInclusiveCut(items, NaN));
assert.equal(splitByInclusiveCut([{ id: 'x', t: C }, { id: 'y', t: C + 1 }], C).counts.atBoundary, 1);
// consistente con el evaluador: train < (C+1) ⇔ ts <= C
assert.ok(items.filter((x) => x.t > 0 && x.t < r.exclusiveBoundaryMs).every((x) => x.t <= C));

// ── cohorte sellada exacta ──
const E = (id: string, t: number) => ({ id, timestampMs: t });
const ids = ['s2', 's1'], sha = crypto.createHash('sha256').update([...ids].sort().join('\n')).digest('hex');
const ent = [E('t1', C - 10), E('s1', C + 90_000_000), E('s2', C + 95_000_000), E('emb', C + 3600_000), E('old', C + 99_000_000)];
const sel = selectExactSealed(ent, ids, sha, C + 1, 100);
assert.deepEqual(sel.testEntries.map((e) => e.id), ['s1', 's2']);            // sin embargo ni extras posteriores
assert.deepEqual(sel.trainEntries.map((e) => e.id), ['t1']);
assert.throws(() => selectExactSealed(ent, ids, 'x'.repeat(64), C + 1, 100), /hash/);
assert.throws(() => selectExactSealed(ent, [...ids, 'ghost'], crypto.createHash('sha256').update(['ghost', 's1', 's2'].join('\n')).digest('hex'), C + 1, 100), /no están/);
assert.throws(() => selectExactSealed(ent, ids, sha, C + 1, 1), /truncaría/);
assert.throws(() => selectExactSealed([...ent, E('s1', C + 1)], ids, sha, C + 1, 100), /duplicado/);

// ── prereq: nombre de parche 16.x vs 26.x, queue faltante ──
assert.equal(patchKey('16.25'), patchKey('26.25')); assert.ok(patchKey('16.26') > patchKey('26.25')); assert.ok(Number.isNaN(patchKey('abc')));
// equivalencias INVÁLIDAS: otra temporada/década, parche distinto, formato basura
for (const bad of ['36.25', '6.25', '9.25', '30.25', '26', '26.', '26.x', '1e1.25', '', ' 26.25']) assert.ok(Number.isNaN(patchKey(bad)), bad);
assert.notEqual(patchKey('16.25'), patchKey('26.24')); assert.notEqual(patchKey('16.25'), patchKey('26.26')); assert.notEqual(patchKey('16.25'), patchKey('36.25'));
// misma convención que el resto del proyecto (patchForms)
for (const gv of ['16.25.123.456', '16.1.1', '26.19.1']) { const f = patchForms(gv); assert.equal(patchKey(f[0]), patchKey(f[1])); }
const H = 3600_000, o = { cutoffMs: C, embargoMs: 24 * H, minPatch: '26.25', minSealed: 2 };
const st = (id: string, dh: number, patch: string, queue: number | null = 420) => ({ id, ts: C + dh * H, patch, queue });
assert.equal(checkSealedPrereqs([st('a', -5, '16.24'), st('s1', 30, '16.25'), st('s2', 31, '16.26')], o).verdict, 'PASS');
assert.equal(checkSealedPrereqs([st('a', -5, '16.24'), st('s1', 30, '16.25'), st('s2', 31, '16.26'), st('q', 40, '16.26', null)], o).verdict, 'BLOCKED');
assert.equal(checkSealedPrereqs([st('a', -5, '16.24'), st('s1', 30, '16.25'), st('s2', 31, '16.26'), st('p', 40, 'xx')], o).verdict, 'BLOCKED');
assert.equal(checkSealedPrereqs([st('a', 0, '16.24'), st('s1', 24, '16.25'), st('s2', 25, '16.26'), st('x', 23.99, '16.26')], o).counts.embargo, 1); // frontera inclusiva/embargo
assert.equal(checkSealedPrereqs([st('a', 0, '16.24'), st('s1', 24, '16.25'), st('s2', 25, '16.26')], o).counts.train, 1);                       // ts == cutoff entra en train

// ── adaptador ──
const rk = { a: 'A', b: 'B', c: 'C' };
function match(id: string, ts: number, blueWon: boolean, pct: (sys: string, side: string, role: string) => number): PickRecord[] {
  const out: PickRecord[] = [];
  const champ = (side: string, role: string) => `${id}_${side}_${role}`;
  for (const ranker of ['A', 'B', 'C']) for (const side of ['BLUE', 'RED']) for (const role of ROLES) {
    const board = (sd: string) => ROLES.map((rl) => ({ role: rl, championId: sd === side && rl === role ? null : champ(sd, rl) }));
    out.push({ ranker, matchId: id, side, role, percentile: pct(ranker, side, role), won: (side === 'BLUE') === blueWon, actualChampionId: champ(side, role), timestampMs: ts, visibleBlue: board('BLUE'), visibleRed: board('RED'), blueBans: [], redBans: [], revealK: 9, visiblePicks: 9, scope: 'full', pickOrderMode: 'simulated', patch: 'p' });
  }
  return out;
}
const base = (A: number, B: number, Cc: number) => (sys: string, side: string, _r: string) => { const w = side === 'BLUE'; const v = sys === 'A' ? A : sys === 'B' ? B : Cc; return w ? 0.5 + v : 0.5 - v; };
const recs = [...match('m2', 2000, true, base(0.1, 0.1, 0.2)), ...match('m1', 1000, false, base(0.1, 0.1, 0.2))];
const ad = adaptPickRecords(recs, { rankers: rk });
assert.deepEqual(ad.matchIds, ['m1', 'm2']);                                  // orden temporal
assert.equal(ad.report.matchesKept, 2);
// m2: azul gana, azul=0.5+v, rojo=0.5−v ⇒ Δ=100·2v ; m1: azul pierde ⇒ ganador es rojo (0.5−v) y perdedor azul (0.5+v) ⇒ Δ=−100·2v
assert.ok(Math.abs(ad.a[1] - 20) < 1e-9 && Math.abs(ad.a[0] + 20) < 1e-9 && Math.abs(ad.c[1] - 40) < 1e-9);
assert.deepEqual(adaptPickRecords([...recs].reverse(), { rankers: rk }).report.outputSha256, ad.report.outputSha256); // independiente del orden de entrada
// exclusión: sin imputar y SIN descarte diferencial (se va de A, B y C a la vez)
const dropC = recs.filter((r) => !(r.ranker === 'C' && r.matchId === 'm1' && r.role === 'TOP' && r.side === 'RED'));
const d1 = adaptPickRecords(dropC, { rankers: rk });
assert.deepEqual(d1.matchIds, ['m2']); assert.equal(d1.a.length, d1.c.length); assert.equal(d1.report.excluded.incomplete_in_some_system, 1);
assert.equal(adaptPickRecords([...recs, recs[0]], { rankers: rk }).report.excluded.duplicate_pick, 1);
assert.equal(adaptPickRecords(recs.map((r, i) => (i === 3 ? { ...r, percentile: NaN } : r)), { rankers: rk }).report.excluded.invalid_value, 1);
assert.equal(adaptPickRecords(recs.map((r, i) => (i === 3 ? { ...r, percentile: 1.2 } : r)), { rankers: rk }).report.excluded.invalid_value, 1);
assert.equal(adaptPickRecords(recs.map((r) => (r.ranker === 'B' && r.matchId === 'm1' ? { ...r, won: !r.won } : r)), { rankers: rk }).report.excluded.inconsistent_outcome, 1);
assert.equal(adaptPickRecords(recs.map((r) => (r.ranker === 'B' && r.matchId === 'm1' && r.role === 'MID' ? { ...r, actualChampionId: 'otro' } : r)), { rankers: rk }).report.excluded.inconsistent_identity, 1);
assert.equal(adaptPickRecords(recs.filter((r) => !(r.matchId === 'm1' && r.role === 'TOP')), { rankers: rk }).report.excluded.incomplete_in_some_system, 1);
// ── adversariales de identidad: mismos campeones y resultado, distinta asignación de rol/equipo ──
const swapRole = (rows: PickRecord[], sys: string, id: string, r1: string, r2: string, side = 'BLUE') => rows.map((r) => {
  if (r.ranker !== sys || r.matchId !== id || r.side !== side) return r;
  const other = (x: string) => (x === r1 ? r2 : x === r2 ? r1 : x);
  const flip = (b?: { role: string; championId: string | null }[]) => b?.map((sl) => ({ ...sl, role: other(sl.role) }));
  return { ...r, role: other(r.role), visibleBlue: side === 'BLUE' ? flip(r.visibleBlue) : r.visibleBlue, visibleRed: side === 'RED' ? flip(r.visibleRed) : r.visibleRed };
});
// intercambio de roles TOP↔MID de un lado en UN sistema: los 10 campeones y el ganador no cambian, pero la observación sí
const sw = adaptPickRecords(swapRole(recs, 'C', 'm1', 'TOP', 'MID'), { rankers: rk });
assert.deepEqual(sw.matchIds, ['m2']); assert.ok(sw.report.excluded.inconsistent_identity + sw.report.excluded.inconsistent_board >= 1);
// mismo caso pero campeón cruzado de equipo (un campeón de azul aparece en rojo): tablero inconsistente
const xt = adaptPickRecords(recs.map((r) => (r.ranker === 'B' && r.matchId === 'm1' && r.side === 'RED' && r.role === 'ADC' ? { ...r, actualChampionId: 'm1_BLUE_TOP' } : r)), { rankers: rk });
assert.deepEqual(xt.matchIds, ['m2']);
// campeón repetido en el mismo equipo en TODOS los sistemas (consistente entre sistemas pero imposible)
const dupC = recs.map((r) => (r.matchId === 'm1' && r.side === 'BLUE' && r.role === 'MID' ? { ...r, actualChampionId: 'm1_BLUE_TOP' } : r));
assert.equal(adaptPickRecords(dupC, { rankers: rk }).report.excluded.inconsistent_board, 1);
// tablero visible de un solo sistema distinto (otro contexto de predicción) ⇒ identidad inconsistente
assert.equal(adaptPickRecords(recs.map((r) => (r.ranker === 'B' && r.matchId === 'm2' && r.role === 'TOP' && r.side === 'BLUE' ? { ...r, revealK: 5 } : r)), { rankers: rk }).report.excluded.inconsistent_identity, 1);
// formato ajeno (minúsculas / roles de otra convención) ⇒ invalid_value, nunca aceptado
assert.equal(adaptPickRecords(recs.map((r, i) => (i === 0 ? { ...r, side: 'blue' } : r)), { rankers: rk }).report.excluded.invalid_value, 1);
assert.equal(adaptPickRecords(recs.map((r, i) => (i === 0 ? { ...r, role: 'MIDDLE' } : r)), { rankers: rk }).report.excluded.invalid_value, 1);
// cohorte esperada: ids ausentes cuentan como descarte; ids ajenos se excluyen y se reportan
const ex = adaptPickRecords(recs, { rankers: rk, expectedMatchIds: ['m1', 'm2', 'm3'] }); assert.equal(ex.report.missingExpected, 1); assert.ok(Math.abs(ex.report.dropFraction - 1 / 3) < 1e-9);
assert.throws(() => adaptPickRecords(recs, { rankers: rk, expectedMatchIds: ['m1', 'm2', 'm3'], maxDropFraction: 0.02 }), /descarte/);
assert.equal(adaptPickRecords(recs, { rankers: rk, expectedMatchIds: ['m1'] }).report.excluded.not_in_expected_cohort, 1);
// guardas anti-sellado: lanzan, no filtran en silencio
assert.throws(() => adaptPickRecords(recs, { rankers: rk, forbidIds: new Set(['m2']) }), /SELLADA/);
assert.throws(() => adaptPickRecords(recs, { rankers: rk, maxTimestampMs: 1500 }), /posterior al corte/);
assert.throws(() => adaptPickRecords(recs, { rankers: { a: 'A', b: 'A', c: 'C' } }), /distintos/);

// ── propiedad (PRNG sembrado): permutar entrada no cambia la salida; el valor por rol promedia al Δ; un descarte nunca es diferencial ──
function prng(seed: number) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
for (let seed = 1; seed <= 40; seed++) {
  const R = prng(seed); const all: PickRecord[] = [];
  const nM = 5 + Math.floor(R() * 10);
  for (let i = 0; i < nM; i++) { const tbl = new Map<string, number>(); all.push(...match(`g${i}`, 1000 + Math.floor(R() * 5000), R() < 0.5, (s, sd, rl) => { const k = `${s}${sd}${rl}`; if (!tbl.has(k)) tbl.set(k, R()); return tbl.get(k)!; })); }
  const keepAll = adaptPickRecords(all, { rankers: rk });
  // permutación
  const perm = [...all].sort(() => R() - 0.5); assert.equal(adaptPickRecords(perm, { rankers: rk }).report.outputSha256, keepAll.report.outputSha256);
  // media por rol de los 5 roles == Δ de la partida
  for (let j = 0; j < keepAll.a.length; j++) for (const s of ['a', 'b', 'c'] as const) assert.ok(Math.abs(ROLES.reduce((p, rl) => p + keepAll.byRole[rl][s][j], 0) / 5 - keepAll[s][j]) < 1e-9);
  // quitar un registro al azar: A, B y C quedan con la misma longitud y ids; nunca se pierden más de 1 partida
  const victim = all[Math.floor(R() * all.length)]; const cut = adaptPickRecords(all.filter((x) => x !== victim), { rankers: rk });
  assert.equal(cut.a.length, cut.b.length); assert.equal(cut.b.length, cut.c.length); assert.equal(cut.matchIds.length, keepAll.matchIds.length - 1);
  assert.ok(cut.matchIds.every((id) => keepAll.matchIds.includes(id)));
  assert.ok(cut.a.every((v) => Number.isFinite(v)));
}

// ── integración adaptador → analyzeSealed (datos sintéticos históricos) ──
{
  const R = prng(7); const all: PickRecord[] = [];
  for (let i = 0; i < 300; i++) { const bw = R() < 0.5; all.push(...match(`h${i}`, 1000 + i, bw, (s, sd) => { const w = (sd === 'BLUE') === bw; const sig = (s === 'C' ? 0.08 : s === 'B' ? 0.03 : 0) * (w ? 1 : -1); return Math.min(1, Math.max(0, 0.5 + sig + (R() - 0.5) * 0.2)); })); }
  const out = adaptPickRecords(all, { rankers: rk });
  const res = analyzeSealed({ a: out.a, b: out.b, c: out.c, byRole: out.byRole, calib: { eceA: 0.02, eceC: 0.02, logLossC: 0.69, logLossConst: 0.693 } }, { prereqPass: true, dropped: 0, total: 300, codeHashesMatch: true });
  assert.equal(res.n, 300); assert.ok(res.dCA.est > 0);
}
console.log('test_sealed_audit OK');

// ── equivalencia corte inclusivo ↔ cut.json (C+1 exclusivo) ↔ evaluador (splitTrainTest: train < cutMs) en la frontera ──
{
  const e = [{ id: 'b', timestampMs: C - 1 }, { id: 'c', timestampMs: C }, { id: 'd', timestampMs: C + 1 }];
  const cutMs = splitByInclusiveCut(e.map((x) => ({ id: x.id, t: x.timestampMs })), C).exclusiveBoundaryMs;
  const sp = splitTrainTest(e, { cutMs, trainFrac: 0.7, maxTest: 100 });
  assert.deepEqual(sp.trainEntries.map((x) => x.id), ['b', 'c']); assert.deepEqual(sp.testEntries.map((x) => x.id), ['d']);
  // unidades: milisegundos epoch (Riot gameEndTimestamp); un cutoff en segundos sería ~1.8e9 y se detecta como "todo posterior"
  assert.ok(C > 1e12);
}
// ── opciones del prereq: fail-closed ──
for (const bad of [{ cutoffMs: NaN }, { cutoffMs: 0 }, { embargoMs: NaN }, { embargoMs: -1 }, { minPatch: 'zz' }, { minSealed: 0 }, { minSealed: 1.5 }]) assert.throws(() => validatePrereqOptions({ cutoffMs: C, embargoMs: 24 * H, minPatch: '26.25', minSealed: 16000, ...bad }), undefined, JSON.stringify(bad));

// ── formato REAL del evaluador (muestra extraída de un export real de eval_recommender --export-picks, 3 partidas históricas) ──
{
  const real: PickRecord[] = fs.readFileSync(new URL('./fixtures/real_picks_sample.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const A = 'Baseline (a): Winrate de rol (contraído, sin fuga)', B = 'Candidato: winrate de rol + cruce directo de línea (contraído, sin fuga)', Cc = 'Candidato: winrate de rol + cruce + sinergia (contraído, sin fuga)';
  const out = adaptPickRecords(real, { rankers: { a: A, b: B, c: Cc }, maxTimestampMs: C });
  assert.equal(out.report.matchesKept, 3); assert.equal(out.report.recordsIn, 90); assert.equal(Object.values(out.report.excluded).reduce((p, c) => p + c, 0), 0);
  // recálculo independiente directo desde el JSON crudo
  for (const [sys, vec] of [[A, out.a], [B, out.b], [Cc, out.c]] as const) out.matchIds.forEach((id, j) => {
    const rows = real.filter((r) => r.ranker === sys && r.matchId === id); const w = rows.filter((r) => r.won).map((r) => r.percentile), l = rows.filter((r) => !r.won).map((r) => r.percentile);
    assert.equal(w.length, 5); assert.equal(l.length, 5);
    assert.ok(Math.abs(100 * (w.reduce((p, c) => p + c, 0) / 5 - l.reduce((p, c) => p + c, 0) / 5) - vec[j]) < 1e-9);
  });
  assert.equal(adaptPickRecords(real, { rankers: { a: A, b: B, c: Cc } }).report.outputSha256, out.report.outputSha256);
}
console.log('test_sealed_audit (real format) OK');
