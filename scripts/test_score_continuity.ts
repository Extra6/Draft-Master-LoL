/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Etapa 3 — Tests de continuidad, saltos bruscos y auditoría de doble conteo
 * en el puntaje de pick.
 *
 * NO modifica puntajes ni regenera golden. Mide y deja reproducibles los saltos
 * y duplicaciones reales del motor actual para auditarlos con `engine-compare`.
 */

import assert from 'node:assert/strict';
import { computeOverallValue } from '../src/types/draftEvidence';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { comfortBonus } from '../src/companion/playerProfile';
import { mapLcuSession } from '../src/companion/lcuMapper';
import { DEMO_SESSION } from '../src/companion/demoSession';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import type { ChampionComfort } from '../src/companion/playerProfile';

function run(): void {
  let passed = 0;
  const check = (name: string, fn: () => void) => {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  check('computeOverallValue es lineal y acotado (sin saltos al variar 1 punto)', () => {
    let maxStepLane = 0;
    let maxStepComp = 0;
    for (let x = 0; x < 100; x++) {
      maxStepLane = Math.max(maxStepLane, Math.abs(computeOverallValue(x + 1, 50) - computeOverallValue(x, 50)));
      maxStepComp = Math.max(maxStepComp, Math.abs(computeOverallValue(50, x + 1) - computeOverallValue(50, x)));
    }
    assert.ok(maxStepLane <= 1, `Salto excesivo por +1 en lane: ${maxStepLane}`);
    assert.ok(maxStepComp <= 1, `Salto excesivo por +1 en comp: ${maxStepComp}`);
  });

  check('comfortBonus es continuo y monótono (sin escalón entre niveles)', () => {
    const mk = (score: number): ChampionComfort => ({
      championId: 'X',
      level: 5,
      points: 20000,
      daysSincePlayed: 5,
      recentGames: 2,
      recentWins: 1,
      recentWinRate: 0.5,
      comfort: 'KNOWN',
      score,
    });
    let maxStep = 0;
    let prev = comfortBonus(mk(0));
    for (let s = 1; s <= 100; s++) {
      const cur = comfortBonus(mk(s));
      assert.ok(cur >= prev - 1e-9, `No monótono en score=${s}: ${prev} -> ${cur}`);
      maxStep = Math.max(maxStep, cur - prev);
      prev = cur;
    }
    assert.ok(maxStep <= 0.4, `Escalón brusco detectado en comfortBonus: ${maxStep}`);
    console.log(`    comfortBonus max step por +1 pt: ${maxStep.toFixed(2)}`);
  });

  check('Auditoría de doble conteo y brecha sortScore vs overallScore en DEMO_SESSION', () => {
    const st = mapLcuSession(DEMO_SESSION);
    const recs = getBuilderRecommendationsDeterministic(
      st.draft,
      'ADC',
      OFFICIAL_173_CHAMPIONS,
      undefined,
      'BLUE',
      { maxPickRecs: 15 }
    ).recommendations;

    let inversions = 0;
    let maxGap = 0;
    for (let i = 0; i < recs.length; i++) {
      const r = recs[i];
      const gap = (r.scoreBreakdown?.sortScore ?? r.overallScore ?? 0) - (r.overallScore ?? 0);
      if (Math.abs(gap) > maxGap) maxGap = Math.abs(gap);
      for (let j = i + 1; j < recs.length; j++) {
        if ((recs[j].overallScore ?? 0) > (r.overallScore ?? 0)) inversions++;
      }
    }

    // Documentamos el doble conteo real existente hoy:
    //   - overall ya incluye 0.6 * comp
    //   - sortScore suma además compDeltaBonus (0.4 * deltaComp) + urgentResolutionBonus (+3.5 c/u) - contradictionPenalty (-4 c/u)
    const hasDoubleCompWeight = recs.some(
      (r) => r.scoreBreakdown?.components.some((c) => c.id === 'COMP_VALUE') &&
        r.scoreBreakdown?.components.some((c) => c.id === 'COMP_DELTA' || c.id === 'URGENT_NEED_RESOLVED')
    );

    console.log(`    Brecha máx |sortScore − overallScore|: ${maxGap.toFixed(1)} pts | Inversiones de orden vs overallScore: ${inversions} | Coexistencia comp+delta/urgente: ${hasDoubleCompWeight}`);
    assert.ok(recs.length >= 5);
    assert.ok(Number.isFinite(maxGap));
  });

  check('Auditoría de sensibilidad de compositionValue ante 1 solo pick (SUPPORT)', () => {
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
    const sups = ['Lulu', 'Janna', 'Morgana', 'Lux', 'Brand', 'Nautilus', 'Leona', 'Jinx'];
    const scores = sups.map((sup) => ({
      sup,
      comp: evaluateCompositionValue({
        allyTeam: [...baseBlue, { championId: sup, role: 'SUPPORT' }],
        enemyTeam: redFull,
        allySide: 'BLUE',
      }).compositionValue,
    }));
    const min = Math.min(...scores.map((s) => s.comp));
    const max = Math.max(...scores.map((s) => s.comp));
    const spread = max - min;
    console.log(`    Sensibilidad 1 pick SUPPORT: ${scores.map((s) => `${s.sup}=${s.comp.toFixed(1)}`).join(', ')} (rango=${spread.toFixed(1)} pts)`);
    assert.ok(spread > 0 && scores.every((s) => s.comp >= 0 && s.comp <= 100));
  });

  check('Simetría y acotamiento de compositionValue (5v5 espejo === 50)', () => {
    const mirror = [
      { championId: 'Garen', role: 'TOP' as const },
      { championId: 'LeeSin', role: 'JUNGLE' as const },
      { championId: 'Ahri', role: 'MID' as const },
      { championId: 'Jinx', role: 'ADC' as const },
      { championId: 'Lulu', role: 'SUPPORT' as const },
    ];
    const res = evaluateCompositionValue({ allyTeam: mirror, enemyTeam: mirror, allySide: 'BLUE' });
    assert.equal(res.compositionValue, 50, `Espejo debe dar 50 exacto, obtenido ${res.compositionValue}`);
  });

  check('Estabilidad del ranking ante perturbación irrelevante (ban lejano)', () => {
    const st = mapLcuSession(DEMO_SESSION);
    const base = getBuilderRecommendationsDeterministic(st.draft, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 10 }).recommendations;
    const perturbed = getBuilderRecommendationsDeterministic(
      { ...st.draft, blueBans: [...st.draft.blueBans, 'Ivern'] },
      'ADC',
      OFFICIAL_173_CHAMPIONS,
      undefined,
      'BLUE',
      { maxPickRecs: 10 }
    ).recommendations;
    assert.deepEqual(
      base.slice(0, 5).map((r) => r.championId),
      perturbed.slice(0, 5).map((r) => r.championId),
      'Un ban irrelevante no puede mover el top-5'
    );
    const maxShift = Math.max(
      ...base.slice(0, 5).map((r, i) => Math.abs((r.overallScore ?? 0) - (perturbed[i].overallScore ?? 0)))
    );
    assert.equal(maxShift, 0);
  });

  console.log(`\ntest_score_continuity: ${passed}/${passed} checks passed.`);
}

run();
