/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas de opciones opt-in del motor (B): `noDoubleCount` y `smoothComposition`.
 * Verifica:
 * 1) Con opciones apagadas (omitidas o `false`), la salida es bit a bit idéntica.
 * 2) Con opciones encendidas, se preservan disponibilidad, determinismo y simetría azul/rojo,
 *    se elimina el doble conteo en `noDoubleCount` y se reduce la amplitud de saltos en `smoothComposition`.
 */

import assert from 'node:assert/strict';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { evaluateCompositionValue, mapShiftToCompositionValueSmooth } from '../src/utils/compositionValueEngine';
import { mapLcuSession } from '../src/companion/lcuMapper';
import { DEMO_SESSION } from '../src/companion/demoSession';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import type { DraftState } from '../src/types';

function swapDraft(draft: DraftState): DraftState {
  return {
    ...draft,
    bluePicks: draft.redPicks,
    redPicks: draft.bluePicks,
    blueBans: draft.redBans,
    redBans: draft.blueBans,
    playerSide: draft.playerSide === 'BLUE' ? 'RED' : 'BLUE',
  };
}

function run(): void {
  let passed = 0;
  const check = (name: string, fn: () => void) => {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  const st = mapLcuSession(DEMO_SESSION);
  const draft: DraftState = {
    ...st.draft,
    fearlessLockedIds: ['Tristana', 'Kaisa'],
  };
  const forbidden = new Set(['Garen', 'LeeSin', 'Ahri', 'Zed', 'Ekko', 'Jinx', 'Caitlyn', 'Tristana', 'Kaisa']);

  const baseBlue = [
    { championId: 'Garen', role: 'TOP' as const },
    { championId: 'LeeSin', role: 'JUNGLE' as const },
    { championId: 'Ahri', role: 'MID' as const },
    { championId: 'Jinx', role: 'ADC' as const },
  ];
  const redFull = [
    { championId: 'Malphite', role: 'TOP' as const },
    { championId: 'Zed', role: 'JUNGLE' as const },
    { championId: 'Syndra', role: 'MID' as const },
    { championId: 'Caitlyn', role: 'ADC' as const },
    { championId: 'Nautilus', role: 'SUPPORT' as const },
  ];

  check('Opciones OFF (omitidas vs false): salida bit a bit idéntica en recomendador', () => {
    const def = getBuilderRecommendationsDeterministic(draft, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 20 });
    const explicitOff = getBuilderRecommendationsDeterministic(draft, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', {
      maxPickRecs: 20,
      noDoubleCount: false,
      smoothComposition: false,
    });
    assert.equal(JSON.stringify(explicitOff), JSON.stringify(def));
  });

  check('smoothComposition OFF (omitido vs false): salida bit a bit idéntica en compositionValue', () => {
    const ally = [...baseBlue, { championId: 'Lulu', role: 'SUPPORT' as const }];
    const def = evaluateCompositionValue({ allyTeam: ally, enemyTeam: redFull, allySide: 'BLUE' });
    const explicitOff = evaluateCompositionValue({ allyTeam: ally, enemyTeam: redFull, allySide: 'BLUE', smoothComposition: false });
    assert.equal(JSON.stringify(explicitOff), JSON.stringify(def));
  });

  check('noDoubleCount ON: elimina términos duplicados y preserva disponibilidad, determinismo y simetría', () => {
    const r1 = getBuilderRecommendationsDeterministic(draft, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', {
      maxPickRecs: 20,
      noDoubleCount: true,
    }).recommendations;
    const r2 = getBuilderRecommendationsDeterministic(draft, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', {
      maxPickRecs: 20,
      noDoubleCount: true,
    }).recommendations;

    assert.equal(JSON.stringify(r1), JSON.stringify(r2), 'debe ser determinista');
    assert.ok(r1.length >= 5);
    for (const r of r1) {
      assert.ok(!forbidden.has(r.championId), `no debe recomendar campeón no disponible: ${r.championId}`);
      const ids = new Set((r.scoreBreakdown?.components ?? []).map((c) => c.id));
      assert.ok(!ids.has('COMP_DELTA'), `COMP_DELTA no debe existir con noDoubleCount: ${r.championId}`);
      assert.ok(!ids.has('URGENT_NEED_RESOLVED'), `URGENT_NEED_RESOLVED no debe existir con noDoubleCount: ${r.championId}`);
      assert.ok(!ids.has('CONTRADICTION_PENALTY'), `CONTRADICTION_PENALTY no debe existir con noDoubleCount: ${r.championId}`);
      assert.equal(r.scoreBreakdown?.sortScore, r.overallScore, `sortScore debe coincidir con overallScore sin flex/comfort: ${r.championId}`);
    }

    const rSwap = getBuilderRecommendationsDeterministic(swapDraft(draft), 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'RED', {
      maxPickRecs: 20,
      noDoubleCount: true,
    }).recommendations;
    assert.deepEqual(
      r1.map((x) => [x.championId, x.overallScore, x.scoreBreakdown?.sortScore]),
      rSwap.map((x) => [x.championId, x.overallScore, x.scoreBreakdown?.sortScore]),
      'debe ser simétrico al intercambiar BLUE <-> RED'
    );
  });

  check('mapShiftToCompositionValueSmooth: impar, continuo y acotado en [0, 100]', () => {
    assert.equal(mapShiftToCompositionValueSmooth(0), 50);
    for (const x of [1, 5, 10, 20, 40, 80, 150]) {
      const pos = mapShiftToCompositionValueSmooth(x);
      const neg = mapShiftToCompositionValueSmooth(-x);
      assert.ok(pos >= 0 && pos <= 100 && neg >= 0 && neg <= 100);
      assert.equal(pos + neg, 100, `debe ser impar exacto en x=${x}`);
    }
  });

  check('smoothComposition ON: suaviza saltos ante cambio de 1 SUPPORT y preserva espejo/simetría/determinismo', () => {
    const sups = ['Lulu', 'Janna', 'Morgana', 'Lux', 'Brand', 'Nautilus', 'Leona', 'Jinx'];
    const offScores = sups.map((sup) =>
      evaluateCompositionValue({ allyTeam: [...baseBlue, { championId: sup, role: 'SUPPORT' }], enemyTeam: redFull, allySide: 'BLUE' }).compositionValue
    );
    const onScores = sups.map((sup) =>
      evaluateCompositionValue({
        allyTeam: [...baseBlue, { championId: sup, role: 'SUPPORT' }],
        enemyTeam: redFull,
        allySide: 'BLUE',
        smoothComposition: true,
      }).compositionValue
    );
    const offSpread = Math.max(...offScores) - Math.min(...offScores);
    const onSpread = Math.max(...onScores) - Math.min(...onScores);
    console.log(`    Rango 1 pick SUPPORT: off=${offSpread.toFixed(1)} pts → smooth=${onSpread.toFixed(1)} pts`);
    assert.ok(onSpread < offSpread, `smoothComposition debe reducir el rango de saltos (${onSpread} < ${offSpread})`);

    const mirror = [...baseBlue, { championId: 'Lulu', role: 'SUPPORT' as const }];
    assert.equal(
      evaluateCompositionValue({ allyTeam: mirror, enemyTeam: mirror, allySide: 'BLUE', smoothComposition: true }).compositionValue,
      50,
      'espejo 5v5 debe ser 50 exacto'
    );

    const r1 = getBuilderRecommendationsDeterministic(draft, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', {
      maxPickRecs: 20,
      smoothComposition: true,
    }).recommendations;
    const r2 = getBuilderRecommendationsDeterministic(draft, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', {
      maxPickRecs: 20,
      smoothComposition: true,
    }).recommendations;
    const rSwap = getBuilderRecommendationsDeterministic(swapDraft(draft), 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'RED', {
      maxPickRecs: 20,
      smoothComposition: true,
    }).recommendations;

    assert.equal(JSON.stringify(r1), JSON.stringify(r2), 'debe ser determinista');
    assert.ok(r1.every((r) => !forbidden.has(r.championId)), 'nunca recomienda campeones no disponibles');
    assert.deepEqual(
      r1.map((x) => [x.championId, x.overallScore]),
      rSwap.map((x) => [x.championId, x.overallScore]),
      'debe ser simétrico al intercambiar BLUE <-> RED'
    );
  });

  check('smoothRescueProvider OFF (omitido vs false): bit-idéntico; ON: determinista, acotado y simétrico', () => {
    const teamA = [
      { championId: 'Naafiri', role: 'TOP' as const },
      { championId: 'Katarina', role: 'JUNGLE' as const },
      { championId: 'Kalista', role: 'MID' as const },
      { championId: 'Riven', role: 'ADC' as const },
      { championId: 'Morgana', role: 'SUPPORT' as const },
    ];
    const teamB = [
      { championId: 'Qiyana', role: 'TOP' as const },
      { championId: 'Kaisa', role: 'JUNGLE' as const },
      { championId: 'Vex', role: 'MID' as const },
      { championId: 'Mel', role: 'ADC' as const },
      { championId: 'Leona', role: 'SUPPORT' as const },
    ];
    const offA = evaluateCompositionValue({ allyTeam: teamA, enemyTeam: teamB, allySide: 'BLUE' });
    const offB = evaluateCompositionValue({ allyTeam: teamA, enemyTeam: teamB, allySide: 'BLUE', smoothRescueProvider: false });
    assert.equal(JSON.stringify(offA), JSON.stringify(offB), 'compositionValue bit-idéntico con smoothRescueProvider false');

    const recOff = getBuilderRecommendationsDeterministic(draft, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 20 });
    const recExplicitOff = getBuilderRecommendationsDeterministic(draft, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', {
      maxPickRecs: 20,
      smoothRescueProvider: false,
    });
    assert.equal(JSON.stringify(recOff), JSON.stringify(recExplicitOff), 'recomendador bit-idéntico con smoothRescueProvider false');

    const onFwd = evaluateCompositionValue({ allyTeam: teamA, enemyTeam: teamB, allySide: 'BLUE', smoothRescueProvider: true });
    const onFwd2 = evaluateCompositionValue({ allyTeam: teamA, enemyTeam: teamB, allySide: 'BLUE', smoothRescueProvider: true });
    const onRev = evaluateCompositionValue({ allyTeam: teamB, enemyTeam: teamA, allySide: 'RED', smoothRescueProvider: true });
    assert.equal(JSON.stringify(onFwd), JSON.stringify(onFwd2), 'smoothRescueProvider ON determinista');
    assert.ok(onFwd.compositionValue >= 0 && onFwd.compositionValue <= 100, 'acotado en [0, 100]');
    assert.equal(onFwd.compositionValue + onRev.compositionValue, 100, 'antisimetría exacta BLUE <-> RED');

    const onMirror = evaluateCompositionValue({ allyTeam: teamA, enemyTeam: teamA, allySide: 'BLUE', smoothRescueProvider: true });
    assert.equal(onMirror.compositionValue, 50, 'espejo 5v5 = 50 exacto');
  });

  check('U7 strictSupportViability OFF bit-idéntico; ON saca a Brand del top-5 en SUP-09 y es determinista', () => {
    const roles = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
    const sup9Draft: DraftState = {
      bluePicks: roles.map((r) => ({ role: r, championId: ({ TOP: 'KSante', JUNGLE: 'Viego', MID: 'Azir', ADC: 'KogMaw' } as Record<string, string>)[r] ?? null, isAssigned: r !== 'SUPPORT' })),
      redPicks: roles.map((r) => ({ role: r, championId: ({ TOP: 'Camille', JUNGLE: 'Khazix', MID: 'Akali', ADC: 'Samira', SUPPORT: 'Rell' } as Record<string, string>)[r] ?? null, isAssigned: true })),
      blueBans: [],
      redBans: [],
      turnIndex: 9,
      playerSide: 'BLUE',
    };
    const offDef = getBuilderRecommendationsDeterministic(sup9Draft, 'SUPPORT', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { goal: 'peel protect disengage', maxPickRecs: 5 });
    const offExp = getBuilderRecommendationsDeterministic(sup9Draft, 'SUPPORT', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { goal: 'peel protect disengage', maxPickRecs: 5, strictSupportViability: false });
    assert.equal(JSON.stringify(offDef), JSON.stringify(offExp), 'strictSupportViability false debe ser bit-idéntico');

    const on1 = getBuilderRecommendationsDeterministic(sup9Draft, 'SUPPORT', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { goal: 'peel protect disengage', maxPickRecs: 5, strictSupportViability: true });
    const on2 = getBuilderRecommendationsDeterministic(sup9Draft, 'SUPPORT', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { goal: 'peel protect disengage', maxPickRecs: 5, strictSupportViability: true });
    assert.equal(JSON.stringify(on1), JSON.stringify(on2), 'strictSupportViability ON debe ser determinista');
    assert.ok(!on1.recommendations.some((r) => r.championId === 'Brand'), 'SUP-09 ON no debe incluir Brand en top-5');
    assert.ok(on1.recommendations.length === 5);
  });

  console.log(`\ntest_engine_optin_flags: ${passed}/${passed} checks passed.`);
}

run();
