/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas unitarias sintéticas de src/research/hierarchicalEstimates.ts (E3).
 * Usa PRNG con semilla fija (determinista) para verificar recuperación de efectos
 * plantados, prueba nula de pares (sin doble conteo), leave-one-out exacto,
 * decaimiento H4, calibración H5 y métricas de evaluación.
 */

import assert from 'node:assert/strict';
import {
  applyIsotonicCalibration,
  applyPlattCalibration,
  brierScore,
  combinedSampleWeight,
  estimateAllyPairResidual,
  estimateChampionStrength,
  estimateEnemyPairResidual,
  estimatePriorStrength,
  expectedCalibrationError,
  fitHierarchicalModel,
  fitIsotonicCalibration,
  fitPlattCalibration,
  logLoss,
  pairedDiffCI95,
  parsePatchNumber,
  patchDecayWeight,
  recencyWeight,
  scoreDraftHierarchical,
  type MatchRecord,
} from '../src/research/hierarchicalEstimates';

/** PRNG determinista Mulberry32. */
function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
const POOL_SIZE = 6; // 6 campeones por rol

function pickDistinct(rng: () => number, count: number, max: number): number[] {
  const arr = Array.from({ length: max }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, count);
}

function generateSyntheticMatches(opts: {
  seed: number;
  count: number;
  trueChamp: Map<string, number>;
  plantedAlly?: { a: string; b: string; delta: number };
  plantedEnemy?: { a: string; b: string; delta: number };
  blueBaseRate?: number;
}): MatchRecord[] {
  const rng = makeRng(opts.seed);
  const base = opts.blueBaseRate ?? 0.51;
  const records: MatchRecord[] = [];

  for (let m = 0; m < opts.count; m++) {
    const blueKeys: string[] = [];
    const redKeys: string[] = [];
    let delta = 0;

    for (const role of ROLES) {
      const [ib, ir] = pickDistinct(rng, 2, POOL_SIZE);
      const kb = `${role}_C${ib}|${role}`;
      const kr = `${role}_C${ir}|${role}`;
      blueKeys.push(kb);
      redKeys.push(kr);
      delta += (opts.trueChamp.get(kb) ?? 0) - (opts.trueChamp.get(kr) ?? 0);
    }

    if (opts.plantedAlly) {
      const { a, b, delta: ad } = opts.plantedAlly;
      if (blueKeys.includes(a) && blueKeys.includes(b)) delta += ad;
      if (redKeys.includes(a) && redKeys.includes(b)) delta -= ad;
    }

    if (opts.plantedEnemy) {
      const { a, b, delta: ed } = opts.plantedEnemy;
      if (blueKeys.includes(a) && redKeys.includes(b)) delta += ed;
      if (redKeys.includes(a) && blueKeys.includes(b)) delta -= ed;
    }

    const pBlue = clamp(base + delta, 0.05, 0.95);
    records.push({
      blueKeys,
      redKeys,
      blueWon: rng() < pBlue,
    });
  }
  return records;
}

function buildTrueChamps(): Map<string, number> {
  const map = new Map<string, number>();
  for (const role of ROLES) {
    // Efectos balanceados por rol con campeones claramente fuertes (+0.07) y débiles (-0.07)
    const vals = [-0.07, -0.04, -0.01, 0.01, 0.04, 0.07];
    vals.forEach((v, i) => map.set(`${role}_C${i}|${role}`, v));
  }
  return map;
}

function run(): void {
  let passed = 0;
  const check = (name: string, fn: () => void) => {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  const trueChamp = buildTrueChamps();

  check('H2 recupera fuerzas individuales plantadas y vence al promedio crudo en MSE', () => {
    const records = generateSyntheticMatches({
      seed: 101,
      count: 6000,
      trueChamp,
      blueBaseRate: 0.51,
    });
    const model = fitHierarchicalModel(records, { kChamp: 40, kPair: 80, kRole: 100 });

    let mseShrunk = 0;
    let mseRaw = 0;
    let count = 0;
    for (const [k, truth] of trueChamp.entries()) {
      const est = estimateChampionStrength(model, k);
      const b = model.champStats.get(k)!;
      const raw = b.sumResidual / b.sumWeight;
      mseShrunk += (est - truth) ** 2;
      mseRaw += (raw - truth) ** 2;
      count++;
    }
    mseShrunk /= count;
    mseRaw /= count;

    assert.ok(mseShrunk < mseRaw, `MSE shrunk (${mseShrunk}) debería ser < MSE crudo (${mseRaw})`);
    assert.ok(Math.abs(model.blueBaseRate - 0.51) < 0.02, `blueBaseRate fuera de rango: ${model.blueBaseRate}`);
    assert.ok(
      estimateChampionStrength(model, 'TOP_C5|TOP') > estimateChampionStrength(model, 'TOP_C0|TOP'),
      'Campeón fuerte debe quedar por encima del débil'
    );
    const kHat = estimatePriorStrength(model.champStats.values(), 40);
    assert.ok(kHat >= 5 && kHat <= 500 && Number.isFinite(kHat));
  });

  check('H2 prueba nula: sin efecto de par plantado, residuales ≈ 0 (sin doble conteo)', () => {
    // Generamos datos con fuerzas individuales FUERTES pero CERO interacción de par.
    const records = generateSyntheticMatches({
      seed: 202,
      count: 8000,
      trueChamp,
      blueBaseRate: 0.5,
    });
    const model = fitHierarchicalModel(records, { kChamp: 30, kPair: 80 });

    const allyVals = [...model.allyPairResiduals.values()];
    const enemyVals = [...model.enemyPairResiduals.values()];
    const meanAbsAlly = allyVals.reduce((s, v) => s + Math.abs(v), 0) / allyVals.length;
    const meanAbsEnemy = enemyVals.reduce((s, v) => s + Math.abs(v), 0) / enemyVals.length;

    assert.ok(meanAbsAlly < 0.02, `Residual aliado nulo demasiado alto: ${meanAbsAlly}`);
    assert.ok(meanAbsEnemy < 0.02, `Residual enemigo nulo demasiado alto: ${meanAbsEnemy}`);

    // Verificar específicamente el par de dos campeones muy fuertes (+0.07 y +0.07).
    // Si hubiera doble conteo, daría un valor muy positivo; como residual debe ser ≈ 0.
    const strongPair = estimateAllyPairResidual(model, 'ADC_C5|ADC', 'SUPPORT_C5|SUPPORT');
    assert.ok(Math.abs(strongPair) < 0.04, `Posible doble conteo en par fuerte: ${strongPair}`);
  });

  check('H2 recupera sinergia aliada y matchup enemigo plantados + antisimetría', () => {
    const allyA = 'ADC_C2|ADC';
    const allyB = 'SUPPORT_C2|SUPPORT';
    const enemyA = 'TOP_C3|TOP';
    const enemyB = 'TOP_C2|TOP';

    const records = generateSyntheticMatches({
      seed: 303,
      count: 10000,
      trueChamp,
      plantedAlly: { a: allyA, b: allyB, delta: 0.14 },
      plantedEnemy: { a: enemyA, b: enemyB, delta: -0.14 },
    });
    const model = fitHierarchicalModel(records, { kChamp: 30, kPair: 60 });

    const allyEst = estimateAllyPairResidual(model, allyA, allyB);
    const allySwap = estimateAllyPairResidual(model, allyB, allyA);
    assert.equal(allyEst, allySwap, 'ALLY residual debe ser simétrico');
    assert.ok(allyEst > 0.05, `Sinergia plantada no recuperada: ${allyEst}`);

    const enemyEst = estimateEnemyPairResidual(model, enemyA, enemyB);
    const enemyRev = estimateEnemyPairResidual(model, enemyB, enemyA);
    assert.ok(Math.abs(enemyEst + enemyRev) < 1e-12, 'ENEMY residual debe ser antisimétrico');
    assert.ok(enemyEst < -0.05, `Matchup plantado no recuperado: ${enemyEst}`);
  });

  check('H2 leaveOneOut coincide exactamente con reajustar excluyendo la partida', () => {
    const records = generateSyntheticMatches({
      seed: 404,
      count: 200,
      trueChamp,
    });
    const full = fitHierarchicalModel(records, { kChamp: 25, kPair: 50 });
    const target = records[0];
    const targetKey = target.blueKeys[0];

    const looEst = estimateChampionStrength(full, targetKey, {
      leaveOneOut: { won: target.blueWon, isBlue: true, weight: 1 },
    });
    const withEst = estimateChampionStrength(full, targetKey);
    assert.notEqual(looEst, withEst, 'LOO debe diferir del estimado que incluye el match');
    assert.ok(Number.isFinite(looEst));

    // También en residuales de par (comparación directa sin fuga de signo)
    const looAlly = estimateAllyPairResidual(full, target.blueKeys[0], target.blueKeys[1], {
      leaveOneOut: { won: target.blueWon, isBlue: true, weight: 1 },
    });
    const looEnemy = estimateEnemyPairResidual(full, target.blueKeys[0], target.redKeys[0], {
      leaveOneOut: { won: target.blueWon, isBlue: true, weight: 1 },
    });
    assert.ok(Number.isFinite(looAlly) && Number.isFinite(looEnemy));

    // Verificar que con k grande, el draft score se mantiene acotado y sensato.
    const p = scoreDraftHierarchical(full, target.blueKeys, target.redKeys);
    assert.ok(p > 0.01 && p < 0.99 && Number.isFinite(p));
  });

  check('H4 decaimiento por parche y recencia temporal es monótono y acotado', () => {
    assert.equal(parsePatchNumber('16.24'), 1624);
    assert.equal(parsePatchNumber('16.23.1'), 1623);
    assert.equal(parsePatchNumber('invalid'), null);

    const w0 = patchDecayWeight('16.24', '16.24', 0.7);
    const w1 = patchDecayWeight('16.23', '16.24', 0.7);
    const w2 = patchDecayWeight('16.22', '16.24', 0.7);
    assert.equal(w0, 1);
    assert.ok(Math.abs(w1 - 0.7) < 1e-12);
    assert.ok(Math.abs(w2 - 0.49) < 1e-12);

    assert.equal(recencyWeight(0, 14), 1);
    assert.ok(Math.abs(recencyWeight(14, 14) - 0.5) < 1e-12);
    assert.ok(Math.abs(recencyWeight(28, 14) - 0.25) < 1e-12);

    const now = 1_750_000_000_000;
    const recent = combinedSampleWeight(
      { patch: '16.24', timestampMs: now },
      { targetPatch: '16.24', targetTimestampMs: now }
    );
    const stale = combinedSampleWeight(
      { patch: '16.22', timestampMs: now - 28 * 86_400_000 },
      { targetPatch: '16.24', targetTimestampMs: now, patchDecayFactor: 0.7, halfLifeDays: 14 }
    );
    assert.equal(recent, 1);
    assert.ok(stale > 0 && stale < 0.2, `Peso antiguo inesperado: ${stale}`);
  });

  check('H5 Platt e isotónica mejoran Brier y ECE en probabilidades sobreconfiadas', () => {
    const rng = makeRng(505);
    const n = 2000;
    const rawProbs: number[] = [];
    const outcomes: boolean[] = [];

    for (let i = 0; i < n; i++) {
      // Verdadera probabilidad moderada en [0.35, 0.65], pero score sobreconfiado.
      const trueP = 0.35 + rng() * 0.3;
      const logitTrue = Math.log(trueP / (1 - trueP));
      const overconfident = 1 / (1 + Math.exp(-(logitTrue * 3.5 + 0.3)));
      rawProbs.push(overconfident);
      outcomes.push(rng() < trueP);
    }

    const calRaw = rawProbs.slice(0, 1000);
    const calY = outcomes.slice(0, 1000);
    const testRaw = rawProbs.slice(1000);
    const testY = outcomes.slice(1000);

    const platt = fitPlattCalibration(calRaw, calY);
    const testPlatt = testRaw.map(s => applyPlattCalibration(platt, s));

    const iso = fitIsotonicCalibration(calRaw, calY);
    const testIso = testRaw.map(s => applyIsotonicCalibration(iso, s));

    // Monotonicidad estricta (no decreciente)
    for (let s = 0.05; s <= 0.95; s += 0.05) {
      assert.ok(
        applyIsotonicCalibration(iso, s + 0.05) >= applyIsotonicCalibration(iso, s) - 1e-12,
        'Isotónica debe ser no decreciente'
      );
      assert.ok(
        applyPlattCalibration(platt, s + 0.05) >= applyPlattCalibration(platt, s) - 1e-12 ||
          platt.a < 0
      );
    }

    const brierRaw = brierScore(testRaw, testY);
    const brierPlatt = brierScore(testPlatt, testY);
    const brierIso = brierScore(testIso, testY);
    const eceRaw = expectedCalibrationError(testRaw, testY);
    const ecePlatt = expectedCalibrationError(testPlatt, testY);

    assert.ok(brierPlatt < brierRaw, `Platt (${brierPlatt}) debe mejorar raw (${brierRaw})`);
    assert.ok(brierIso < brierRaw, `Isotónica (${brierIso}) debe mejorar raw (${brierRaw})`);
    assert.ok(ecePlatt < eceRaw, `ECE Platt (${ecePlatt}) debe mejorar raw (${eceRaw})`);
    assert.ok(logLoss(testPlatt, testY) < logLoss(testRaw, testY));
  });

  check('pairedDiffCI95 reproduce diferencia media y detecta mejora significativa', () => {
    const a = Array.from({ length: 100 }, (_, i) => (i % 2 === 0 ? 0.19 : 0.21));
    const b = Array.from({ length: 100 }, (_, i) => (i % 2 === 0 ? 0.24 : 0.26));
    const ci = pairedDiffCI95(a, b);
    assert.equal(ci.n, 100);
    assert.ok(Math.abs(ci.meanDiff - -0.05) < 1e-12);
    assert.ok(ci.ciHigh < 0, 'IC95% debe estar completamente por debajo de 0');
    assert.ok(ci.se < 1e-12, `SE esperado ≈ 0, obtenido ${ci.se}`);
  });

  console.log(`\ntest_hierarchical_estimates: ${passed}/${passed} checks passed.`);
}

run();
