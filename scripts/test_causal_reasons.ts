/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Etapa 2 — Tests de causalidad, ablación, completitud y reconciliación de razones.
 * Verifica que:
 *   1. Toda razón mostrada corresponde a una contribución real cuantificada al puntaje.
 *   2. Al anular un componente, la razón desaparece y el puntaje cae exactamente en `-points`.
 *   3. Ninguna contribución grande (|points| >= 2.0) queda fuera sin explicación.
 *   4. En recomendaciones reales del motor (`DEMO_SESSION` y 9 picks), el desglose
 *      reconcilia exactamente con `sortScore` y las razones incluyen puntos con signo.
 */

import assert from 'node:assert/strict';
import {
  applyPersonalReason,
  buildRecommendationScoreBreakdown,
  type ScoreDecompositionInput,
} from '../src/engines/causalReasons';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { mapLcuSession } from '../src/companion/lcuMapper';
import { DEMO_SESSION, DEMO_PROFILE_RAW } from '../src/companion/demoSession';
import { buildPlayerProfile, personalizeRecommendations, EMPTY_PROFILE } from '../src/companion/playerProfile';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { extractCanonicalBasis } from '../src/engines/causalBasis';

function baseInput(overrides: Partial<ScoreDecompositionInput> = {}): ScoreDecompositionInput {
  const laneValue = overrides.laneValue ?? 70; // +8.0 pts
  const compValue = overrides.compValue ?? 60; // +6.0 pts
  const overallScore = overrides.overallScore ?? Math.round(laneValue * 0.4 + compValue * 0.6); // 64
  const flexBonus = overrides.flexBonus ?? 0;
  const comfortBonus = overrides.comfortBonus ?? 0;
  const urgentResolutionBonus = overrides.urgentResolutionBonus ?? 3.5;
  const compDeltaBonus = overrides.compDeltaBonus ?? 2.4;
  const contradictionPenalty = overrides.contradictionPenalty ?? 0;
  const sortScore =
    overrides.sortScore ??
    overallScore + flexBonus + comfortBonus + urgentResolutionBonus + compDeltaBonus - contradictionPenalty;
  return {
    championId: 'Lulu',
    laneValue,
    compValue,
    overallScore,
    sortScore,
    directOpponent: 'Thresh',
    laneHighlight: 'peel y poke temprano',
    resolvedNeeds: ['Protección al carry'],
    contradictions: [],
    deltaComp: 6,
    compDeltaBonus,
    flexBonus,
    comfortBonus,
    urgentResolutionBonus,
    contradictionPenalty,
    ...overrides,
  };
}

function run(): void {
  let passed = 0;
  const check = (name: string, fn: () => void) => {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  check('Reconciliación exacta: 50 + Σ(componentes) + roundingDelta === sortScore', () => {
    const inp = baseInput();
    const { scoreBreakdown, causalReasons } = buildRecommendationScoreBreakdown(inp);
    const sum = scoreBreakdown.components.reduce((s, c) => s + c.points, 0);
    assert.ok(
      Math.abs(50 + sum + scoreBreakdown.roundingDelta - inp.sortScore) < 1e-6,
      `Desglose no reconcilia: ${50 + sum + scoreBreakdown.roundingDelta} vs ${inp.sortScore}`
    );
    assert.ok(causalReasons.length >= 2 && causalReasons.length <= 3);
    for (const r of causalReasons) {
      assert.match(r.label, /^[+−]\d+\.\d pts · /, `Razón sin cuantificar: ${r.label}`);
    }
  });

  check('Ablación: al anular cada componente positivo, su razón desaparece y el puntaje cae exactamente en -points', () => {
    const cases: Array<{
      id: string;
      ablate: Partial<ScoreDecompositionInput>;
    }> = [
      { id: 'LANE_VALUE', ablate: { laneValue: 50 } },
      { id: 'COMP_VALUE', ablate: { compValue: 50 } },
      { id: 'URGENT_NEED_RESOLVED', ablate: { resolvedNeeds: [], urgentResolutionBonus: 0 } },
      { id: 'COMP_DELTA', ablate: { deltaComp: 0, compDeltaBonus: 0 } },
      { id: 'FLEX_GOAL', ablate: { flexBonus: 8 } },
    ];

    for (const tc of cases) {
      const withComp = buildRecommendationScoreBreakdown(
        baseInput(tc.id === 'FLEX_GOAL' ? { flexBonus: 8 } : {})
      );
      const removed = withComp.scoreBreakdown.components.find((c) => c.id === tc.id);
      assert.ok(removed && Math.abs(removed.points) > 0, `Componente ${tc.id} debería estar activo`);

      const withoutComp = buildRecommendationScoreBreakdown(
        baseInput(tc.id === 'FLEX_GOAL' ? { flexBonus: 0 } : tc.ablate)
      );
      assert.ok(
        !withoutComp.scoreBreakdown.components.some((c) => c.id === tc.id),
        `Al anular ${tc.id}, su componente debe desaparecer`
      );
      assert.ok(
        !withoutComp.causalReasons.some((r) => r.id === tc.id),
        `Al anular ${tc.id}, su razón causal debe desaparecer`
      );
      const expectedDrop = removed.points;
      const actualDrop =
        (withComp.scoreBreakdown.sortScore - withComp.scoreBreakdown.roundingDelta) -
        (withoutComp.scoreBreakdown.sortScore - withoutComp.scoreBreakdown.roundingDelta);
      assert.ok(
        Math.abs(actualDrop - expectedDrop) < 0.05,
        `Ablación de ${tc.id}: caída esperada ${expectedDrop}, obtenida ${actualDrop}`
      );
    }
  });

  check('Ablación de penalización: quitar contradicción hace desaparecer la razón negativa y sube el puntaje', () => {
    const withPen = buildRecommendationScoreBreakdown(
      baseInput({ contradictions: ['Falta daño mágico'], contradictionPenalty: 4 })
    );
    const penReason = withPen.causalReasons.find((r) => r.id === 'CONTRADICTION_PENALTY');
    assert.ok(penReason && penReason.direction === 'NEGATIVE' && penReason.points === -4);

    const withoutPen = buildRecommendationScoreBreakdown(
      baseInput({ contradictions: [], contradictionPenalty: 0 })
    );
    assert.ok(!withoutPen.causalReasons.some((r) => r.id === 'CONTRADICTION_PENALTY'));
    assert.equal(withoutPen.scoreBreakdown.sortScore - withPen.scoreBreakdown.sortScore, 4);
  });

  check('Completitud: ninguna contribución grande queda oculta fuera del desglose ni del top-3 sin haber 3 mayores', () => {
    const inp = baseInput({
      laneValue: 75, // +10
      compValue: 65, // +9
      flexBonus: 8,
      urgentResolutionBonus: 3.5,
      compDeltaBonus: 2.0,
    });
    const { scoreBreakdown, causalReasons } = buildRecommendationScoreBreakdown(inp);
    const minTop = Math.min(...causalReasons.map((r) => Math.abs(r.points)));
    for (const c of scoreBreakdown.components) {
      if (Math.abs(c.points) >= 2.0) {
        assert.ok(
          causalReasons.some((r) => r.id === c.id) || Math.abs(c.points) <= minTop + 1e-9,
          `Contribución grande ${c.id} (${c.points}) quedó sin explicar teniendo menor impacto que el corte`
        );
      }
    }
    assert.ok(causalReasons.some((r) => r.id === 'LANE_VALUE'));
    assert.ok(causalReasons.some((r) => r.id === 'COMP_VALUE'));
    assert.ok(causalReasons.some((r) => r.id === 'FLEX_GOAL'));
  });

  check('Integración real con getBuilderRecommendationsDeterministic (DEMO_SESSION)', () => {
    const st = mapLcuSession(DEMO_SESSION);
    const recs = getBuilderRecommendationsDeterministic(
      st.draft,
      'ADC',
      OFFICIAL_173_CHAMPIONS,
      undefined,
      'BLUE',
      { maxPickRecs: 10 }
    ).recommendations;
    assert.ok(recs.length >= 5);
    for (const r of recs) {
      assert.ok(r.scoreBreakdown, `${r.championId} debe traer scoreBreakdown`);
      assert.ok(r.causalReasons && r.causalReasons.length >= 1, `${r.championId} debe traer causalReasons`);
      const sum = r.scoreBreakdown!.components.reduce((s, c) => s + c.points, 0);
      assert.ok(
        Math.abs(50 + sum + r.scoreBreakdown!.roundingDelta - r.scoreBreakdown!.sortScore) < 1e-6,
        `Reconciliación falló en ${r.championId}`
      );
      for (const reason of r.causalReasons!) {
        assert.match(reason.label, /^[+−]\d+\.\d pts · /);
      }
    }
    console.log(`    Ejemplo #1 (${recs[0].championId}): ${recs[0].causalReasons!.map((x) => x.label).join(' | ')}`);
  });

  check('Integración con perfil personal: bonus > 0 aparece como razón real; bonus = 0 no inventa razón', () => {
    const st = mapLcuSession(DEMO_SESSION);
    const recs = getBuilderRecommendationsDeterministic(
      st.draft,
      'ADC',
      OFFICIAL_173_CHAMPIONS,
      undefined,
      'BLUE',
      { maxPickRecs: 8 }
    ).recommendations;

    const noProf = personalizeRecommendations(recs, EMPTY_PROFILE, 1);
    assert.ok(noProf.every((r) => !(r.causalReasons ?? []).some((x) => x.id === 'PERSONAL_MASTERY')));

    const prof = buildPlayerProfile(DEMO_PROFILE_RAW);
    const withProf = personalizeRecommendations(recs, prof, 1);
    const tristana = withProf.find((r) => r.championId === 'Tristana');
    if (tristana && tristana.personal.bonus !== 0) {
      assert.ok(
        tristana.scoreBreakdown?.components.some((c) => c.id === 'PERSONAL_MASTERY'),
        'PERSONAL_MASTERY debe figurar en scoreBreakdown cuando hay bonus real'
      );
      const ablated = applyPersonalReason(tristana.scoreBreakdown, 0, '');
      assert.ok(ablated && !ablated.causalReasons.some((c) => c.id === 'PERSONAL_MASTERY'));
    }
  });

  check('T3: etiquetas mecánicas no confunden auto-peel ni muerte propia con peel/rescate de equipo', () => {
    // 8 falsos positivos previos de "Peel/desenganche"
    for (const [id, role] of [
      ['Caitlyn', 'ADC'], ['Draven', 'ADC'], ['Gragas', 'TOP'], ['Jayce', 'TOP'],
      ['LeeSin', 'JUNGLE'], ['Quinn', 'TOP'], ['Tristana', 'ADC'], ['Vayne', 'TOP'],
    ] as const) {
      const basis = extractCanonicalBasis(id, role);
      assert.ok(!basis.includes('Peel/desenganche'), `${id} (${role}) no debe etiquetarse como Peel/desenganche de equipo: ${basis.join(', ')}`);
    }
    // Falso positivo previo de "Rescate aliado" (Tryndamere R es solo propio)
    assert.ok(!extractCanonicalBasis('Tryndamere', 'TOP').includes('Rescate aliado'), 'Tryndamere no debe etiquetarse como Rescate aliado');

    // Casos verdaderos deben conservar su etiqueta
    assert.ok(extractCanonicalBasis('Lulu', 'SUPPORT').includes('Peel/desenganche'), 'Lulu SUPPORT conserva Peel/desenganche');
    assert.ok(extractCanonicalBasis('Janna', 'SUPPORT').includes('Peel/desenganche'), 'Janna SUPPORT conserva Peel/desenganche');
    assert.ok(extractCanonicalBasis('Poppy', 'SUPPORT').includes('Peel/desenganche'), 'Poppy SUPPORT conserva Peel/desenganche');
    assert.ok(extractCanonicalBasis('Zilean', 'SUPPORT').includes('Rescate aliado'), 'Zilean SUPPORT conserva Rescate aliado');
    assert.ok(extractCanonicalBasis('Renata', 'SUPPORT').includes('Rescate aliado'), 'Renata SUPPORT conserva Rescate aliado');
  });

  console.log(`\ntest_causal_reasons: ${passed}/${passed} checks passed.`);
}

run();
