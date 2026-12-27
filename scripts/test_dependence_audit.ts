import assert from 'node:assert/strict';
import { playerOverlap, lag1Autocorr, dependenceReport, clusterBootstrapSE, matchBootstrapSE } from '../src/research/dependenceAudit';
function prng(seed: number) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const R = prng(3);
// jugadores: m1 y m2 comparten p1; m3 aislada
const po = playerOverlap([{ id: 'm1', players: ['p1', 'p2'] }, { id: 'm2', players: ['p1', 'p3'] }, { id: 'm3', players: ['p9'] }]);
assert.deepEqual([po.matchesSharingPlayer, po.maxAppearances, po.components, po.largestComponent, po.players], [2, 2, 2, 2, 4]);
assert.equal(playerOverlap([]).matches, 0);
// iid ⇒ razón ≈ 1 y autocorrelación ≈ 0
const iid = Array.from({ length: 3000 }, () => R() - 0.5), ts = iid.map((_, i) => i * 600_000);
const ri = dependenceReport(iid, ts); assert.ok(Math.abs(ri.lag1) < 0.06); assert.ok(ri.ratioDay > 0.7 && ri.ratioDay < 1.4, String(ri.ratioDay));
// dependencia por día (efecto de bloque) ⇒ el bootstrap por partida SUBESTIMA (razón claramente > 1)
const dayEff = Array.from({ length: 30 }, () => (R() - 0.5) * 2); const dep = iid.map((v, i) => v * 0.3 + dayEff[Math.floor(i / 100)]);
const rd = dependenceReport(dep, ts); assert.ok(rd.ratioDay > 2, String(rd.ratioDay)); assert.ok(rd.lag1 > 0.5);
// determinismo
assert.equal(clusterBootstrapSE(dep, ts.map((t) => Math.floor(t / 86400000))), clusterBootstrapSE(dep, ts.map((t) => Math.floor(t / 86400000))));
assert.equal(matchBootstrapSE(iid), matchBootstrapSE(iid)); assert.ok(Math.abs(lag1Autocorr([1, 1, 1])) === 0);
console.log('test_dependence_audit OK');
