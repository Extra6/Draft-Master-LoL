import assert from 'node:assert/strict';
import { checkSealedPrereqs, type MatchStub } from './sealed_prereq_check';
const C = Date.parse('2026-12-21T23:59:59Z'), H = 3600_000, o = { cutoffMs: C, embargoMs: 24 * H, minPatch: '26.25', minSealed: 3 };
const m = (id: string, dh: number, patch = '26.25', queue: number | null = 420): MatchStub => ({ id, ts: C + dh * H, patch, queue });
// caso válido: 3 de entrenamiento, 1 en embargo (descartada de ambos), 3 selladas
const ok = checkSealedPrereqs([m('a', -50, '26.24'), m('b', -10, '26.24'), m('c', -1, '26.24'), m('e', 5), m('s1', 30), m('s2', 40), m('s3', 70)], o);
assert.equal(ok.verdict, 'PASS'); assert.equal(ok.counts.train, 3); assert.equal(ok.counts.embargo, 1); assert.equal(ok.counts.sealed, 3);
assert.ok(ok.sealedMinTs! > ok.trainMaxTs!);
// duplicado entre shards → BLOQUEO
assert.equal(checkSealedPrereqs([m('a', -5, '26.24'), m('a', -5, '26.24'), m('s1', 30), m('s2', 31), m('s3', 32)], o).verdict, 'BLOCKED');
// muestra insuficiente → BLOQUEO (no se ejecuta una evaluación sin potencia)
const small = checkSealedPrereqs([m('a', -5, '26.24'), m('s1', 30)], o); assert.equal(small.verdict, 'BLOCKED'); assert.ok(small.blockers.some((b) => /insuficiente/.test(b)));
// parche viejo o cola no soloQ no entran al sellado
const filt = checkSealedPrereqs([m('a', -5, '26.24'), m('s1', 30, '26.24'), m('s2', 31, '26.25', 450), m('s3', 32), m('s4', 33), m('s5', 34)], o); assert.equal(filt.counts.sealed, 3); assert.equal(filt.counts.sealedAfterCutoffButOldPatch, 1);
// campos faltantes → BLOQUEO
assert.equal(checkSealedPrereqs([{ id: '', ts: 0, patch: '', queue: null }, m('a', -5, '26.24'), m('s1', 30), m('s2', 31), m('s3', 32)], o).verdict, 'BLOCKED');
// el hash del sellado no depende del orden de entrada
assert.equal(checkSealedPrereqs([m('s3', 70), m('s1', 30), m('a', -5, '26.24'), m('s2', 40)], o).sealedIdsSha256, checkSealedPrereqs([m('a', -5, '26.24'), m('s1', 30), m('s2', 40), m('s3', 70)], o).sealedIdsSha256);
console.log('test_sealed_prereq OK');
