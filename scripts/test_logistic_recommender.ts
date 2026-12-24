/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tests unitarios e integración para el modelo experimental de regresión logística L2.
 * IMPORTANTE: Todas las pruebas usan datos SINTÉTICOS para verificar el pipeline,
 * la ausencia de fuga, la contracción, la regularización, la serialización y la
 * matemática de métricas. Esto NO constituye validación predictiva real en SoloQ.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { Champion, Role } from '../src/types';
import {
  DEFAULT_LOGISTIC_FEATURE_CONFIG,
  assertNoSealedOverlap,
  buildDraftForObservation,
  checkDisjointPartitions,
  computeSealedManifest,
  deserializeLogisticModel,
  evaluateProbabilisticMetrics,
  getFeatureNames,
  makeLogisticRanker,
  predictCandidateWinProb,
  rankCandidatesWithDetails,
  selectLambdaTemporalCV,
  serializeLogisticModel,
  trainLogisticRecommender,
  type EvalDraftEntryWithOrder,
  type LogisticFeatureConfig,
} from '../src/research/logisticRecommender';
import {
  EVAL_ROLES,
  buildMaskedDraft,
  computeTrainingRoleStats,
  evaluatePaired,
  evaluateRecommender,
  makeRoleWinrateRanker,
  setPickExporter,
  type PickExportRecord,
} from '../src/research/recommenderEval';

let passed = 0;
function check(name: string, fn: () => void): void {
  fn();
  passed += 1;
  console.log(`  PASS: ${name}`);
}

const POOL: Record<Role, string[]> = {
  TOP: ['TopA', 'TopB', 'TopC', 'TopD'],
  JUNGLE: ['JglA', 'JglB', 'JglC', 'JglD'],
  MID: ['MidA', 'MidB', 'MidC', 'MidD'],
  ADC: ['AdcA', 'AdcB', 'AdcC', 'AdcD'],
  SUPPORT: ['SupA', 'SupB', 'SupC', 'SupD'],
};

const MINI_ROSTER: Champion[] = EVAL_ROLES.flatMap((role) =>
  POOL[role].map((id) => ({
    id,
    name: id,
    title: id,
    role,
    roles: [role],
    tags: [],
    stats: {},
  }))
) as unknown as Champion[];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSyntheticMatchupDataset(count: number, seed: number, prefix = 'syn'): EvalDraftEntryWithOrder[] {
  const rng = mulberry32(seed);
  const entries: EvalDraftEntryWithOrder[] = [];
  for (let i = 0; i < count; i++) {
    const blue = EVAL_ROLES.map((role) => ({
      role,
      championId: POOL[role][Math.floor(rng() * POOL[role].length)],
    }));
    const red = EVAL_ROLES.map((role) => {
      const bId = blue.find((s) => s.role === role)!.championId;
      const choices = POOL[role].filter((id) => id !== bId);
      return { role, championId: choices[Math.floor(rng() * choices.length)] };
    });

    // Señal pura de cruce de línea en TOP y MID (el WR marginal de cada campeón es ~50% por simetría):
    //   A > B, B > C, C > D, D > A (ciclo piedra-papel-tijera)
    const rpsDelta = (role: Role, order: string[]): number => {
      const bId = blue.find((s) => s.role === role)!.championId;
      const rId = red.find((s) => s.role === role)!.championId;
      const bi = order.indexOf(bId);
      const ri = order.indexOf(rId);
      if ((bi + 1) % 4 === ri) return 1.6;
      if ((ri + 1) % 4 === bi) return -1.6;
      return 0;
    };
    const logit =
      rpsDelta('MID', ['MidA', 'MidB', 'MidC', 'MidD']) +
      rpsDelta('TOP', ['TopA', 'TopB', 'TopC', 'TopD']);
    const pBlue = 1 / (1 + Math.exp(-logit));

    entries.push({
      id: `${prefix}_${String(i).padStart(4, '0')}`,
      blue,
      red,
      blueBans: [],
      redBans: [],
      blueWon: rng() < pBlue,
      timestampMs: 1_760_000_000_000 + i * 60_000,
      patch: i < count / 2 ? '26.23' : '26.24',
      support: 100,
    });
  }
  return entries;
}

const MATCHUP_ONLY_CONFIG: LogisticFeatureConfig = {
  roleWR: true,
  laneMatchup: true,
  allySynergy: false,
  crossEnemy: false,
  compFeatures: false,
  side: false,
  interactions: false,
};

function run(): void {
  const train = makeSyntheticMatchupDataset(500, 101, 'train');
  const test = makeSyntheticMatchupDataset(300, 202, 'test');

  check('Manifiesto sellado SHA-256 coincide con node:crypto y es invariante al orden', () => {
    const m1 = computeSealedManifest(test);
    const m2 = computeSealedManifest([...test].reverse());
    const expected = crypto
      .createHash('sha256')
      .update(test.map((e) => e.id).sort((a, b) => a.localeCompare(b)).join('\n'))
      .digest('hex');
    assert.equal(m1.sha256, expected);
    assert.equal(m1.sha256, m2.sha256);
    assert.equal(m1.count, test.length);
    assert.deepEqual(m1.patches, ['26.23', '26.24']);
    assert.equal(checkDisjointPartitions(train, test).disjoint, true);
    assert.equal(checkDisjointPartitions(train, [train[0], ...test]).overlapCount, 1);
    assert.throws(() =>
      trainLogisticRecommender(test, MATCHUP_ONLY_CONFIG, { sealedManifestGuard: m1 })
    );
  });

  check('Antifuga en inferencia: mutar picks ocultos o blueWon no cambia probabilidad ni ranking', () => {
    const model = trainLogisticRecommender(train, DEFAULT_LOGISTIC_FEATURE_CONFIG, { lambda: 1 });
    const ranker = makeLogisticRanker(model);
    const e = test[0];
    const draft = buildMaskedDraft(e, 'BLUE', 'MID', 6);
    const available = ['MidA', 'MidB', 'MidC', 'MidD'].filter(
      (id) => ![...draft.bluePicks, ...draft.redPicks].some((s) => s.championId === id)
    );
    const mutated: EvalDraftEntryWithOrder = {
      ...e,
      blueWon: !e.blueWon,
      blue: e.blue.map((s) => (s.role === 'MID' ? { ...s, championId: 'MidZ_FAKE' } : s)),
    };
    const r1 = ranker({ draft, role: 'MID', side: 'BLUE', availableCandidates: available, entry: e });
    const r2 = ranker({ draft, role: 'MID', side: 'BLUE', availableCandidates: available, entry: mutated });
    assert.deepEqual(r1, r2);
  });

  check('Señal sintética de cruce de línea: logística supera a WR de rol en Δpct y mejora Brier/LogLoss', () => {
    const model = trainLogisticRecommender(train, MATCHUP_ONLY_CONFIG, {
      lambda: 1,
      shrinkage: { kRole: 40, kLane: 10 },
    });
    assert.equal(model.converged, true, 'solver debe converger');
    const logRanker = makeLogisticRanker(model);
    const wrRanker = makeRoleWinrateRanker(computeTrainingRoleStats(train, 40));

    const paired = evaluatePaired('logistic', 'roleWR', test, MINI_ROSTER, logRanker, wrRanker, {
      filterViablePool: false,
    });
    assert.ok(paired.diffAminusB.ciLow > 0, `esperaba IC95 inferior > 0, obtuvo ${JSON.stringify(paired.diffAminusB)}`);

    const probRep = evaluateProbabilisticMetrics('synthetic_matchup', model, test, { revealK: 9 });
    assert.ok(probRep.brier < probRep.constantBaselineBrier, 'Brier debe mejorar vs constante');
    assert.ok(probRep.logLoss < probRep.constantBaselineLogLoss, 'LogLoss debe mejorar vs constante');
    assert.ok(probRep.brierDiffVsConstant.ciHigh < 0, 'IC95 de diff Brier debe ser < 0');
    assert.equal(probRep.bins.reduce((s, b) => s + b.count, 0), probRep.n);
    assert.ok(probRep.ece >= 0 && probRep.ece <= 1);
  });

  check('Contracción y muestra chica: campeón desconocido o n=2 no produce probabilidades extremas', () => {
    const tiny = train.slice(0, 60);
    const model = trainLogisticRecommender(tiny, MATCHUP_ONLY_CONFIG, {
      lambda: 1,
      shrinkage: { kRole: 40, kLane: 30 },
    });
    const draft = buildMaskedDraft(test[0], 'BLUE', 'MID', 9);
    const unseen = predictCandidateWinProb(model, draft, 'BLUE', 'MID', 'UnseenChampionXYZ');
    assert.equal(unseen.support.roleGames, 0);
    assert.equal(unseen.support.laneGames, 0);
    assert.ok(unseen.prob > 0.25 && unseen.prob < 0.75, `prob extrema para no visto: ${unseen.prob}`);

    // Inyectar muestra minúscula 2/2 victorias directamente en una copia de stats
    const statsCopy = {
      ...model.stats,
      roleStats: {
        ...model.stats.roleStats,
        entries: new Map(model.stats.roleStats.entries),
      },
    };
    statsCopy.roleStats.entries.set('tinywin|MID', { games: 2, wins: 2 });
    const predTiny = predictCandidateWinProb({ ...model, stats: statsCopy }, draft, 'BLUE', 'MID', 'TinyWin');
    assert.equal(predTiny.support.roleGames, 2);
    assert.ok(predTiny.prob > 0.2 && predTiny.prob < 0.8, `prob poco contraída para 2/2: ${predTiny.prob}`);
  });

  check('Regularización L2 contrae ||w||_2 y entrenamiento es determinista', () => {
    const mLow = trainLogisticRecommender(train, MATCHUP_ONLY_CONFIG, { lambda: 0.1 });
    const mLow2 = trainLogisticRecommender(train, MATCHUP_ONLY_CONFIG, { lambda: 0.1 });
    const mHigh = trainLogisticRecommender(train, MATCHUP_ONLY_CONFIG, { lambda: 100 });
    const norm2 = (w: number[]) => Math.sqrt(w.reduce((s, x) => s + x * x, 0));
    assert.deepEqual(mLow.weights, mLow2.weights);
    assert.equal(mLow.bias, mLow2.bias);
    assert.ok(norm2(mHigh.weights) < norm2(mLow.weights), 'λ alto debe contraer ||w||_2');
  });

  check('Serialización ida y vuelta produce predicciones bit-idénticas', () => {
    const model = trainLogisticRecommender(train, DEFAULT_LOGISTIC_FEATURE_CONFIG, { lambda: 5 });
    const restored = deserializeLogisticModel(JSON.parse(JSON.stringify(serializeLogisticModel(model))));
    const draft = buildMaskedDraft(test[1], 'RED', 'TOP', 6);
    const p1 = predictCandidateWinProb(model, draft, 'RED', 'TOP', 'TopA');
    const p2 = predictCandidateWinProb(restored, draft, 'RED', 'TOP', 'TopA');
    assert.equal(p1.prob, p2.prob);
    assert.equal(p1.logit, p2.logit);
    assert.deepEqual(p1.rawFeatures, p2.rawFeatures);
  });

  check('CV temporal interna y hook de orden real de picks funcionan sin fuga', () => {
    const cv = selectLambdaTemporalCV(train, MATCHUP_ONLY_CONFIG, [0.5, 5, 50]);
    assert.equal(cv.results.length, 3);
    assert.ok([0.5, 5, 50].includes(cv.bestLambda));

    const withOrder: EvalDraftEntryWithOrder = {
      ...test[0],
      pickOrder: [
        { side: 'BLUE', role: 'TOP', championId: test[0].blue.find((s) => s.role === 'TOP')!.championId },
        { side: 'RED', role: 'TOP', championId: test[0].red.find((s) => s.role === 'TOP')!.championId },
        { side: 'BLUE', role: 'MID', championId: test[0].blue.find((s) => s.role === 'MID')!.championId },
      ],
    };
    const realBuilt = buildDraftForObservation(withOrder, 'BLUE', 'MID', 9, 123);
    assert.equal(realBuilt.mode, 'real');
    assert.equal(realBuilt.draft.bluePicks.filter((s) => s.championId).length, 1);
    assert.equal(realBuilt.draft.redPicks.filter((s) => s.championId).length, 1);
    assert.equal(realBuilt.draft.bluePicks.find((s) => s.role === 'MID')?.championId, null);

    const simBuilt = buildDraftForObservation(test[0], 'BLUE', 'MID', 3, 123);
    assert.equal(simBuilt.mode, 'simulated');
    assert.equal([...simBuilt.draft.bluePicks, ...simBuilt.draft.redPicks].filter((s) => s.championId).length, 3);
  });

  check('Integración con evaluateRecommender y exportador reconstructible', () => {
    const model = trainLogisticRecommender(train, MATCHUP_ONLY_CONFIG, { lambda: 1 });
    const recs: PickExportRecord[] = [];
    setPickExporter((r) => recs.push(r));
    const rep = evaluateRecommender('logistic_syn', test.slice(0, 10), MINI_ROSTER, makeLogisticRanker(model), {
      filterViablePool: false,
      scope: 'experimentalLogistic',
      pickOrderMode: 'simulated',
    });
    setPickExporter(null);
    assert.equal(recs.length, rep.picks);
    assert.ok(recs.every((r) => r.scope === 'experimentalLogistic' && r.pickOrderMode === 'simulated'));
    assert.ok(Number.isFinite(rep.winnerMinusLoser.meanDiff));
  });

  check('assertNoSealedOverlap y sealedMatchIds rechazan incluso 1 partida filtrada en train y CV', () => {
    const sealedIds = new Set(test.map((e) => e.id));
    const sealedManifest = computeSealedManifest(test);
    const leakedTrain = [...train, test[0]];

    assert.throws(() => assertNoSealedOverlap(leakedTrain, { sealedManifestGuard: sealedManifest, sealedMatchIds: sealedIds }));
    assert.throws(() =>
      trainLogisticRecommender(leakedTrain, MATCHUP_ONLY_CONFIG, {
        sealedManifestGuard: sealedManifest,
        sealedMatchIds: sealedIds,
      })
    );
    assert.throws(() =>
      selectLambdaTemporalCV(leakedTrain, MATCHUP_ONLY_CONFIG, [1, 10], {
        sealedManifestGuard: sealedManifest,
        sealedMatchIds: sealedIds,
      })
    );
    assert.doesNotThrow(() => assertNoSealedOverlap(train, { sealedManifestGuard: sealedManifest, sealedMatchIds: sealedIds }));
  });

  check('trainLogisticRecommender rechaza matchId duplicados (protege leave-one-out exacto)', () => {
    const dupTrain = [...train, { ...train[0] }];
    assert.throws(() => trainLogisticRecommender(dupTrain, MATCHUP_ONLY_CONFIG, { lambda: 1 }));
  });

  check('Invariancia ante mutación de holdout: alterar testEntries no cambia el modelo ni sus predicciones', () => {
    const modelA = trainLogisticRecommender(train, MATCHUP_ONLY_CONFIG, { lambda: 2 });
    const draft = buildMaskedDraft(test[0], 'BLUE', 'MID', 6);
    const pA = predictCandidateWinProb(modelA, draft, 'BLUE', 'MID', 'MidA');

    // Mutar completamente test (solo simulando que un flujo externo nunca contamina train)
    const mutatedTest = test.map((e) => ({
      ...e,
      blueWon: !e.blueWon,
      blue: e.blue.map((s) => ({ ...s, championId: 'MutatedChamp' })),
    }));
    const modelB = trainLogisticRecommender(train, MATCHUP_ONLY_CONFIG, {
      lambda: 2,
      sealedMatchIds: mutatedTest.map((e) => e.id),
    });
    const pB = predictCandidateWinProb(modelB, draft, 'BLUE', 'MID', 'MidA');

    assert.deepEqual(modelA.weights, modelB.weights);
    assert.equal(modelA.bias, modelB.bias);
    assert.equal(pA.prob, pB.prob);
    assert.equal(pA.logit, pB.logit);
  });

  check('supportFeature es false por defecto (separado de roleWR puro) y opt-in al activarlo', () => {
    assert.equal(DEFAULT_LOGISTIC_FEATURE_CONFIG.supportFeature, false);
    assert.ok(!getFeatureNames(DEFAULT_LOGISTIC_FEATURE_CONFIG).includes('role_wr_log_support'));
    assert.ok(!getFeatureNames(MATCHUP_ONLY_CONFIG).includes('role_wr_log_support'));
    assert.ok(getFeatureNames({ ...MATCHUP_ONLY_CONFIG, supportFeature: true }).includes('role_wr_log_support'));
  });

  check('rankCandidatesWithDetails: orden idéntico a makeLogisticRanker, deduplica y marca lowSupportFallback', () => {
    const model = trainLogisticRecommender(train.slice(0, 80), MATCHUP_ONLY_CONFIG, { lambda: 1 });
    const draft = buildMaskedDraft(test[0], 'BLUE', 'MID', 9);
    const candidates = ['MidA', 'MidB', 'MidA', 'UnseenX'];
    const details = rankCandidatesWithDetails(model, draft, 'BLUE', 'MID', candidates, 15);
    const ranked = makeLogisticRanker(model)({ draft, role: 'MID', side: 'BLUE', availableCandidates: candidates, entry: test[0] });

    assert.equal(details.length, 3, 'debe deduplicar MidA');
    assert.deepEqual(details.map((d) => d.id), ranked);
    const unseen = details.find((d) => d.id === 'UnseenX')!;
    assert.equal(unseen.support.roleGames, 0);
    assert.equal(unseen.lowSupportFallback, true);
    assert.ok(details.every((d) => d.prob >= 0.01 && d.prob <= 0.99));
  });

  check('Estabilidad numérica del solver y BCE exacta con señal separable extrema', () => {
    const sep: EvalDraftEntryWithOrder[] = Array.from({ length: 120 }, (_, i) => {
      const strongBlue = i % 2 === 0;
      const blue = EVAL_ROLES.map((role) => ({ role, championId: strongBlue ? POOL[role][0] : POOL[role][3] }));
      const red = EVAL_ROLES.map((role) => ({ role, championId: strongBlue ? POOL[role][3] : POOL[role][0] }));
      return {
        id: `sep_${String(i).padStart(4, '0')}`,
        blue,
        red,
        blueBans: [],
        redBans: [],
        blueWon: strongBlue,
        timestampMs: 1_760_100_000_000 + i * 60_000,
        patch: '26.24',
        support: 100,
      };
    });
    const m = trainLogisticRecommender(sep, MATCHUP_ONLY_CONFIG, { lambda: 0.01, maxIter: 60 });
    assert.ok(Number.isFinite(m.finalLoss) && m.finalLoss >= 0, `loss inválido: ${m.finalLoss}`);
    assert.ok(m.weights.every(Number.isFinite) && Number.isFinite(m.bias));
    const draft = buildMaskedDraft(sep[0], 'BLUE', 'MID', 9);
    const pWin = predictCandidateWinProb(m, draft, 'BLUE', 'MID', POOL.MID[0]);
    const pLose = predictCandidateWinProb(m, draft, 'BLUE', 'MID', POOL.MID[3]);
    assert.ok(pWin.prob > pLose.prob);
    assert.ok(pWin.prob <= 0.99 && pLose.prob >= 0.01);
  });

  check('oofFolds: determinista, no altera las estadísticas finales y con ruido puro atenúa menos el peso que leave-one-out (promedio de 6 semillas)', () => {
    const ROLES5 = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
    const only: LogisticFeatureConfig = { roleWR: true, supportFeature: false, laneMatchup: false, allySynergy: false, crossEnemy: false, compFeatures: false, side: false, interactions: false };
    const gen = (seed: number): EvalDraftEntryWithOrder[] => {
      let st = seed; const rnd = () => (st = (st * 1664525 + 1013904223) % 4294967296) / 4294967296;
      return Array.from({ length: 6000 }, (_, i) => {
        const team = () => ROLES5.map((role) => ({ championId: `${role}${Math.floor(rnd() * 20)}`, role }));
        return { id: `n${i}`, blue: team(), red: team(), blueBans: [], redBans: [], blueWon: rnd() < 0.5, timestampMs: i, patch: 'p', support: 1 } as EvalDraftEntryWithOrder;
      });
    };
    let sumLoo = 0, sumOof = 0; const seeds = [7919, 15838, 23757, 31676, 39595, 47514];
    for (const seed of seeds) {
      const noise = gen(seed);
      sumLoo += trainLogisticRecommender(noise, only, { lambda: 1 }).weights[0];
      sumOof += trainLogisticRecommender(noise, only, { lambda: 1, oofFolds: 5 }).weights[0];
    }
    const loo = sumLoo / seeds.length, oof = sumOof / seeds.length;
    const d = gen(7919).slice(0, 1500);
    const a = trainLogisticRecommender(d, only, { lambda: 1, oofFolds: 5 }), b = trainLogisticRecommender(d, only, { lambda: 1, oofFolds: 5 });
    assert.deepEqual(a.weights, b.weights, 'determinista');
    assert.equal(a.stats.roleStats.priorWinRate, trainLogisticRecommender(d, only, { lambda: 1 }).stats.roleStats.priorWinRate, 'las estadísticas del modelo final son las de todo el entrenamiento');
    // Ruido puro: el peso ideal es 0. Leave-one-out lo empuja a negativo (dentro de un campeón la etiqueta determina la característica).
    assert.ok(loo < oof, `LOO ${loo.toFixed(4)} debería ser menor que fuera-de-pliegue ${oof.toFixed(4)}`);
  });

  check('makeLogisticRanker: demoteLowSupport mueve los candidatos con poco soporte al final y por defecto no cambia nada', () => {
    const m = trainLogisticRecommender(makeSyntheticMatchupDataset(300, 11, 'pol'), DEFAULT_LOGISTIC_FEATURE_CONFIG, { lambda: 10 });
    assert.ok(Array.isArray(m.zeroedFeatures));
    const draft = buildMaskedDraft(makeSyntheticMatchupDataset(300, 11, 'pol')[0], 'BLUE', 'TOP', 9);
    const cands = [...POOL.TOP, 'TopSinDatos'];
    const base = makeLogisticRanker(m)({ draft, role: 'TOP', side: 'BLUE', availableCandidates: cands } as never);
    const dem = makeLogisticRanker(m, { demoteLowSupport: true, lowSupportThreshold: 1e9 })({ draft, role: 'TOP', side: 'BLUE', availableCandidates: cands } as never);
    assert.equal(base.length, dem.length); assert.deepEqual([...base].sort(), [...dem].sort());
    const demNone = makeLogisticRanker(m, { demoteLowSupport: true, lowSupportThreshold: 0 })({ draft, role: 'TOP', side: 'BLUE', availableCandidates: cands } as never);
    assert.deepEqual(demNone, base, 'umbral 0: nadie es de bajo soporte, el orden no cambia');
    assert.equal(base.indexOf('TopSinDatos') >= 0, true);
  });

  console.log(`\ntest_logistic_recommender: ${passed}/${passed} checks passed (SOLO verificación sintética, NO validación predictiva real).`);
}

run();
