/**
 * Viabilidad campeón-rol y contracción empírica Bayes por rol (v2).
 * Prueba PROPIEDADES, no posiciones arbitrarias de campeones concretos en el ranking.
 */
import assert from 'node:assert/strict';
import type { Role } from '../src/types';
import type { RoleEvidence } from '../src/recommend/types';
import { assessViability, conventionOf, usageDelta, KIT_NOTES } from '../src/recommend/viability';
import { estimateRoleShrinkage, DEFAULT_SHRINKAGE_CONFIG } from '../src/recommend/shrinkage';
import { createViabilityShrinkageEstimator } from '../src/recommend/viabilityEstimator';
import { rankRecommendations } from '../src/recommend/orchestrator';
import { ladderEvidenceRows, ladderEvidenceSource } from '../src/recommend/ladderEvidence';
import type { EvidenceSource } from '../src/recommend/types';

let n = 0;
const check = (name: string, fn: () => void) => { fn(); n++; console.log(`  PASS: ${name}`); };
const ev = (championId: string, role: Role, games: number, wins: number, championGames?: number): RoleEvidence => ({ championId, role, games, wins, ...(championGames !== undefined ? { championGames } : {}) });

// Generador determinista de filas con heterogeneidad verdadera conocida.
function synth(tauPp: number, rows: number, seed = 7): RoleEvidence[] {
  let s = seed >>> 0; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const out: RoleEvidence[] = [];
  for (let i = 0; i < rows; i++) {
    const games = 200 + Math.floor(rnd() * 6000);
    const p = Math.min(0.95, Math.max(0.05, 0.5 + (tauPp / 100) * gauss()));
    let w = 0; for (let g = 0; g < games; g++) if (rnd() < p) w++;
    out.push(ev(`C${i}`, 'ADC', games, w));
  }
  return out;
}

check('shrinkage: recupera la heterogeneidad verdadera (τ≈1,5 pp → K del orden de 1000) y respeta piso/techo', () => {
  const r = estimateRoleShrinkage(synth(1.5, 120), 'ADC');
  assert.ok(r.tau > 0.01 && r.tau < 0.022, `tau=${r.tau}`);
  assert.ok(r.kappa > 500 && r.kappa < 2500, `kappa=${r.kappa}`);
  const none = estimateRoleShrinkage(synth(0, 120), 'ADC');
  assert.ok(none.kappa >= DEFAULT_SHRINKAGE_CONFIG.floor && none.kappa <= DEFAULT_SHRINKAGE_CONFIG.ceiling);
  const few = estimateRoleShrinkage(synth(1.5, 3), 'ADC');
  assert.equal(few.kappa, DEFAULT_SHRINKAGE_CONFIG.floor); assert.equal(few.usedFloor, true);
  assert.equal(estimateRoleShrinkage([], 'TOP').kappa, DEFAULT_SHRINKAGE_CONFIG.floor);
});

check('shrinkage: invariante a la permutación y robusto a filas malformadas', () => {
  const rows = synth(1.5, 60);
  const a = estimateRoleShrinkage(rows, 'ADC');
  const b = estimateRoleShrinkage([...rows].reverse(), 'ADC');
  assert.equal(a.kappa, b.kappa);
  const dirty = [...rows, ev('X', 'ADC', NaN, 3), ev('Y', 'ADC', 100, 400), ev('Z', 'ADC', -5, 0)];
  assert.equal(estimateRoleShrinkage(dirty, 'ADC').kappa, a.kappa);
});

const rows = synth(1.5, 80);
const est = createViabilityShrinkageEstimator({ rows });

check('muestra chica con winrate alto NO supera a una muestra grande con evidencia comparable', () => {
  const small = est.estimate('A', 'ADC', ev('A', 'ADC', 200, 120, 4000));
  const big = est.estimate('B', 'ADC', ev('B', 'ADC', 8000, 4400, 8000));
  assert.ok(small.mean! < big.mean!, `${small.mean} vs ${big.mean}`);
});

check('monotonía: más partidas con el mismo winrate (>50 %) nunca bajan la estimación; mejora con más victorias', () => {
  let prev = 0.5;
  for (const g of [20, 100, 400, 1500, 6000]) { const m = est.estimate('A', 'ADC', ev('A', 'ADC', g, g * 0.56, g)).mean!; assert.ok(m >= prev - 1e-12); prev = m; }
  assert.ok(est.estimate('A', 'ADC', ev('A', 'ADC', 500, 300, 500)).mean! > est.estimate('A', 'ADC', ev('A', 'ADC', 500, 250, 500)).mean!);
});

check('Kindred ADC: misma evidencia que un campeón sin duda estructural ⇒ estimación menor; en JUNGLE no se penaliza', () => {
  const k = est.estimate('Kindred', 'ADC', ev('Kindred', 'ADC', 209, 120, 3700));
  const same = est.estimate('Nobody', 'ADC', ev('Nobody', 'ADC', 209, 120, 3700));
  assert.ok(k.mean! < same.mean!);
  assert.equal(k.viability!.kitDependency, 'JUNGLE_RESOURCES');
  const kj = est.estimate('Kindred', 'JUNGLE', ev('Kindred', 'JUNGLE', 209, 120, 3700));
  const samej = est.estimate('Nobody', 'JUNGLE', ev('Nobody', 'JUNGLE', 209, 120, 3700));
  assert.equal(kj.viability!.kitDependency, null);
  assert.ok(Math.abs(kj.mean! - samej.mean!) < 1e-12);
});

check('la duda se diluye sola con evidencia (peso de los datos), sin contrapeso ad hoc: con muchísimas partidas la estimación converge al winrate observado', () => {
  let prev = -1;
  for (const g of [0, 100, 500, 2000, 10000, 100000]) {
    const e = est.estimate('Kindred', 'ADC', ev('Kindred', 'ADC', Math.max(g, 20), Math.max(g, 20) * 0.56, 400000));
    const w = e.viability!.dataWeight!; assert.ok(w >= prev); prev = w;
  }
  assert.ok(prev > 0.9);
  const strong = est.estimate('Kindred', 'ADC', ev('Kindred', 'ADC', 30000, 17400, 60000));
  assert.ok(Math.abs(strong.mean! - 0.58) < 0.01, `${strong.mean}`);
  const plain = est.estimate('Plain', 'ADC', ev('Plain', 'ADC', 600, 330, 600));
  assert.ok(strong.mean! > plain.mean!);
});

check('uso fuera de rol: δ(own) monótona decreciente, 0 si se desconoce (desconocido ≠ penalizado) y explicada en penalties', () => {
  let prev = Infinity;
  for (const o of [0, 0.005, 0.02, 0.05, 0.1, 0.3, 1]) { const d = usageDelta(o); assert.ok(d <= prev + 1e-15); prev = d; }
  assert.equal(usageDelta(null), 0);
  assert.ok(usageDelta(0.6) < 0.0005);
  const low = est.estimate('A', 'ADC', ev('A', 'ADC', 200, 110, 20000));
  assert.ok(low.viability!.penalties.some((p) => p.code === 'OFF_ROLE_USAGE' && p.pp > 0 && p.reason.length > 10));
  const unknown = est.estimate('A', 'ADC', ev('A', 'ADC', 200, 110));
  assert.equal(unknown.viability!.penalties.length, 0);
  const k = est.estimate('Kindred', 'ADC', ev('Kindred', 'ADC', 209, 120, 3700));
  assert.deepEqual(k.viability!.penalties.map((p) => p.code).sort(), ['KIT_DEPENDENCY', 'OFF_ROLE_USAGE']);
  assert.ok(Math.abs(k.viability!.priorShiftPp - k.viability!.penalties.reduce((t, p) => t + p.pp, 0)) < 1e-12);
});

check('off-meta no se excluye: magos/AP en ADC con evidencia fuerte compiten y pueden ganar; sin evidencia quedan marcados, no inventados', () => {
  const src: EvidenceSource = { id: 't', roleEvidence: (id, role) => ({ MageStrong: ev('MageStrong', role, 3000, 1680, 5600), Conventional: ev('Conventional', role, 9000, 4725, 9000), MageTiny: ev('MageTiny', role, 40, 30, 5000) } as Record<string, RoleEvidence>)[id] ?? null };
  const r = rankRecommendations({ view: 'competitive', role: 'ADC', candidateIds: ['MageStrong', 'Conventional', 'MageTiny', 'Ghost'], evidence: src, estimator: est });
  assert.equal(r.length, 4);
  assert.equal(r[0].championId, 'MageStrong');
  assert.ok(r.findIndex((x) => x.championId === 'Conventional') < r.findIndex((x) => x.championId === 'MageTiny'));
  assert.equal(r.find((x) => x.championId === 'Ghost')!.estimate.state, 'NO_DATA');
  assert.equal(r.find((x) => x.championId === 'Ghost')!.estimate.viability, null);
});

check('separación de dimensiones: la etiqueta de convencionalidad no entra en la fuerza (solo la fracción medida, explicada); la maestría no existe aquí', () => {
  const base = ev('A', 'ADC', 800, 440, 800); const odd = ev('A', 'ADC', 800, 440, 80000);
  assert.ok(est.estimate('A', 'ADC', base).mean! > est.estimate('A', 'ADC', odd).mean!, 'solo por la penalización OFF_ROLE_USAGE, visible en penalties');
  assert.equal(est.estimate('A', 'ADC', base).viability!.penalties.length, 0);
  assert.equal(conventionOf(base).convention, 'HABITUAL');
  assert.equal(conventionOf(odd).convention, 'EXPERIMENTAL');
  assert.equal(conventionOf(ev('A', 'ADC', 800, 440)).convention, 'UNKNOWN');
  assert.equal(conventionOf(null).convention, 'UNKNOWN');
});

check('datos malformados y estados: NO_DATA / INVALID / INSUFFICIENT sin estimación ni penalización fabricada', () => {
  assert.equal(est.estimate('A', 'ADC', null).state, 'NO_DATA');
  assert.equal(est.estimate('A', 'ADC', ev('A', 'ADC', NaN, 1)).state, 'INVALID');
  assert.equal(est.estimate('A', 'ADC', ev('A', 'ADC', 10, 20)).state, 'INVALID');
  const ins = est.estimate('A', 'ADC', ev('A', 'ADC', 5, 4, 100));
  assert.equal(ins.state, 'INSUFFICIENT'); assert.equal(ins.mean, null);
});

check('datos reales: κ por rol en rango plausible, método declarado con limitaciones y orden determinista e idéntico con permutación de candidatos', () => {
  const real = createViabilityShrinkageEstimator({ rows: ladderEvidenceRows() });
  assert.equal(real.method.id, 'eb-viability-shrinkage/v2');
  assert.ok(real.method.limitations.includes('kappa-estimated-by-moments-not-validated-oos'));
  for (const r of ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT']) { const k = real.method.details![`kappa.${r}`] as number; assert.ok(k >= 140 && k <= 2500, `${r} ${k}`); }
  const ids = ladderEvidenceRows().filter((x) => x.role === 'ADC').map((x) => x.championId);
  const a = rankRecommendations({ view: 'competitive', role: 'ADC', candidateIds: ids, evidence: ladderEvidenceSource, estimator: real }).map((x) => x.championId);
  const b = rankRecommendations({ view: 'competitive', role: 'ADC', candidateIds: [...ids].reverse(), evidence: ladderEvidenceSource, estimator: real }).map((x) => x.championId);
  assert.deepEqual(a, b);
  // Todos los campeones con registro siguen en la lista (nada se excluye)
  assert.equal(a.length, new Set(ids).size);
  // Toda penalización aplicada en datos reales tiene motivo y suma coherente (el ranking es explicable, no un número opaco)
  for (const x of rankRecommendations({ view: 'competitive', role: 'ADC', candidateIds: ids, evidence: ladderEvidenceSource, estimator: real })) {
    const v = x.estimate.viability; if (!v) continue;
    assert.ok(v.penalties.every((p) => p.pp > 0 && p.reason.length > 0));
    assert.ok(Math.abs(v.priorShiftPp - v.penalties.reduce((t, p) => t + p.pp, 0)) < 1e-9);
  }
});

console.log(`\ntest_recommend_viability: ${n}/${n} checks passed.`);
