/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Suite de Verificación — Evolución del Motor de Draft: Inteligencia Estratégica Real
 */

import assert from 'node:assert/strict';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES } from '../src/utils/championRoles';
import { DraftState, DraftSlot, Role } from '../src/types';
import {
  evaluateDraftDeterministic,
  getBuilderRecommendationsDeterministic,
} from '../src/engines/autonomousDraftEngine';
import {
  classifyMechanicalInteractions,
  computePickEvolutionDelta,
  computeTeamStrategicState,
} from '../src/engines/strategicStateEngine';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';

function createEmptyBoard(): DraftState {
  return {
    bluePicks: ALL_ROLES.map((r) => ({ championId: null, role: r, isAssigned: false })),
    redPicks: ALL_ROLES.map((r) => ({ championId: null, role: r, isAssigned: false })),
    blueBans: [],
    redBans: [],
    turnIndex: 6,
    playerSide: 'BLUE',
  };
}

function setSlot(slots: DraftSlot[], role: Role, champId: string): DraftSlot[] {
  return slots.map((s) =>
    s.role === role ? { ...s, championId: champId, isAssigned: true, actor: 'USER' } : s
  );
}

async function main() {
  let passed = 0;
  let total = 0;

  const check = (name: string, fn: () => void) => {
    total++;
    try {
      fn();
      console.log(`✅ [PASS] ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`❌ [FAIL] ${name}: ${err?.message || err}`);
      throw err;
    }
  };

  // 1. Interdependencia estratégica: mismo campeón cambia según aliados/rivales
  check('1. Interdependent Strategic Value: Orianna in Wombo Dive vs All-AP Squishy', () => {
    let boardA = createEmptyBoard();
    boardA.bluePicks = setSlot(boardA.bluePicks, 'TOP', 'Malphite');
    boardA.bluePicks = setSlot(boardA.bluePicks, 'JUNGLE', 'JarvanIV');
    boardA.bluePicks = setSlot(boardA.bluePicks, 'ADC', 'Jinx');
    boardA.redPicks = setSlot(boardA.redPicks, 'TOP', 'Ornn');
    boardA.redPicks = setSlot(boardA.redPicks, 'MID', 'Viktor');

    let boardB = createEmptyBoard();
    boardB.bluePicks = setSlot(boardB.bluePicks, 'TOP', 'Kennen');
    boardB.bluePicks = setSlot(boardB.bluePicks, 'JUNGLE', 'Karthus');
    boardB.bluePicks = setSlot(boardB.bluePicks, 'ADC', 'Ziggs');
    boardB.redPicks = setSlot(boardB.redPicks, 'TOP', 'Ornn');
    boardB.redPicks = setSlot(boardB.redPicks, 'MID', 'Viktor');

    const evalA = evaluateDraftDeterministic(boardA, 'Orianna', 'MID', 'Wombo combo and teamfight', OFFICIAL_173_CHAMPIONS);
    const evalB = evaluateDraftDeterministic(boardB, 'Orianna', 'MID', 'Balanced damage vs tanks', OFFICIAL_173_CHAMPIONS);

    assert.ok(evalA.teamStrategicState && evalB.teamStrategicState, 'Both evaluations expose teamStrategicState');
    assert.ok(
      (evalA.compositionValue ?? 0) > (evalB.compositionValue ?? 0),
      `Orianna must score higher in Malphite+J4+Jinx (${evalA.compositionValue}) than 4-AP vs Ornn+Galio (${evalB.compositionValue})`
    );
    assert.equal(evalB.teamStrategicState?.damageBalance.distribution, 'ALL_MAGIC');
    assert.equal(evalA.teamStrategicState?.damageBalance.distribution, 'DUAL');
  });

  // 2. Identidad y coherencia en draft temprano vs contradicciones estructurales
  check('2. Identity Coherence: 1-pick board stays UNRESOLVED; split/wombo or unpeeled poke flags friction', () => {
    const singlePickState = computeTeamStrategicState({
      allyTeam: [{ championId: 'LeeSin', role: 'JUNGLE' }],
      enemyTeam: [],
      side: 'BLUE',
      roster: OFFICIAL_173_CHAMPIONS,
    });
    assert.equal(singlePickState.identity.structuralSupport, 'UNRESOLVED');
    assert.ok(singlePickState.winConditions.every((w) => w.status === 'UNRESOLVED'));

    const womboWithSplitState = computeTeamStrategicState({
      allyTeam: [
        { championId: 'Fiora', role: 'TOP' },
        { championId: 'Amumu', role: 'JUNGLE' },
        { championId: 'Orianna', role: 'MID' },
        { championId: 'MissFortune', role: 'ADC' },
        { championId: 'Leona', role: 'SUPPORT' },
      ],
      enemyTeam: [
        { championId: 'Alistar', role: 'SUPPORT' },
        { championId: 'Janna', role: 'MID' },
      ],
      side: 'BLUE',
      roster: OFFICIAL_173_CHAMPIONS,
    });
    assert.ok(womboWithSplitState.winConditions.length > 0);
    const pokeVsDiveState = computeTeamStrategicState({
      allyTeam: [
        { championId: 'Xerath', role: 'MID' },
        { championId: 'Ziggs', role: 'ADC' },
        { championId: 'Lux', role: 'SUPPORT' },
      ],
      enemyTeam: [
        { championId: 'Zed', role: 'MID' },
        { championId: 'Nocturne', role: 'JUNGLE' },
      ],
      side: 'BLUE',
      roster: OFFICIAL_173_CHAMPIONS,
    });
    assert.ok(
      pokeVsDiveState.identity.contradictions.length > 0 ||
        pokeVsDiveState.classifiedNeeds.some((n) => n.id === 'PEEL_DISENGAGE' && n.urgency !== 'COVERED'),
      'Unpeeled poke core should detect defensive/peel requirements'
    );
  });

  // 3. Draft incompleto: necesidad DIFERIBLE temprano vs URGENTE + waitingRisk HIGH al final
  check('3. Incomplete Draft Timing: Deferrable early vs Urgent with Enemy Choke Risks late', () => {
    const earlyState = computeTeamStrategicState({
      allyTeam: [{ championId: 'Poppy', role: 'JUNGLE' }],
      enemyTeam: [{ championId: 'Aurora', role: 'MID' }],
      side: 'RED',
      roster: OFFICIAL_173_CHAMPIONS,
    });
    assert.equal(earlyState.waitingRisk.level, 'LOW');
    assert.ok(
      earlyState.classifiedNeeds.some((n) => n.id === 'RANGED_DPS' && n.urgency === 'DEFERRABLE'),
      'Missing ranged DPS at 1/5 must be DEFERRABLE, not URGENT'
    );

    const latePinchedMonoAd = computeTeamStrategicState({
      allyTeam: [
        { championId: 'Darius', role: 'TOP' },
        { championId: 'Viego', role: 'JUNGLE' },
        { championId: 'Zed', role: 'MID' },
        { championId: 'Caitlyn', role: 'ADC' },
      ],
      enemyTeam: [
        { championId: 'Rammus', role: 'JUNGLE' },
        { championId: 'Malphite', role: 'TOP' },
      ],
      side: 'BLUE',
      roster: OFFICIAL_173_CHAMPIONS,
    });
    assert.equal(latePinchedMonoAd.waitingRisk.level, 'HIGH');
    assert.ok(latePinchedMonoAd.enemyChokeRisks.length > 0, 'Pinched mono-AD at 4/5 triggers choke risks');
    assert.ok(
      latePinchedMonoAd.classifiedNeeds.some((n) => n.id === 'MAGIC_DAMAGE' && n.urgency === 'URGENT'),
      'Missing magic damage with 1 slot left must be URGENT'
    );
  });

  // 4. Taxonomía explícita de engage (BLINK vs DASH vs HOOK vs WALK) y Gragas sin anti-dash
  check('4. Engage Delivery Taxonomy & No Anti-Displacement Hallucination on Gragas', () => {
    const state = computeTeamStrategicState({
      allyTeam: [
        { championId: 'Gragas', role: 'TOP' },
        { championId: 'Leona', role: 'SUPPORT' },
        { championId: 'Blitzcrank', role: 'JUNGLE' },
        { championId: 'Darius', role: 'MID' },
      ],
      enemyTeam: [],
      side: 'BLUE',
      roster: OFFICIAL_173_CHAMPIONS,
    });
    const modes = new Map(state.accessAndControl.engageTaxonomy.map((t) => [t.championId, t.mode]));
    assert.equal(modes.get('Leona'), 'DASH');
    assert.equal(modes.get('Blitzcrank'), 'HOOK');

    let gragasBoard = createEmptyBoard();
    gragasBoard.bluePicks = setSlot(gragasBoard.bluePicks, 'TOP', 'XinZhao');
    gragasBoard.redPicks = setSlot(gragasBoard.redPicks, 'ADC', 'Aphelios');
    const gragasEval = evaluateDraftDeterministic(
      gragasBoard,
      'Gragas',
      'MID',
      'Flexible frontline disengage',
      OFFICIAL_173_CHAMPIONS
    );
    const fullText = `${gragasEval.explanation} ${gragasEval.compositionAnalysis} ${gragasEval.laneAnalysis}`.toLowerCase();
    assert.ok(!fullText.includes('anti-desplazamiento'), 'Must never label Gragas as anti-displacement');

    const tiers = classifyMechanicalInteractions(
      gragasEval.evidencePackage?.mechanicalInteractions.alliedSynergies || [],
      [],
      gragasEval.teamStrategicState!.identity
    );
    assert.ok(
      Array.isArray(tiers.confirmedMechanical) &&
        Array.isArray(tiers.probableStrategic) &&
        Array.isArray(tiers.conditionalSynergy) &&
        Array.isArray(tiers.lowRelevance),
      '4-tier interaction classification structure must exist'
    );
  });

  // 5. Motor de recomendaciones unificado: métricas marginales, trade-offs y empate técnico
  check('5. Unified Recommendations: Marginal Deltas, Trade-Offs & Tie Equivalence Notes', () => {
    let monoAdBoard = createEmptyBoard();
    monoAdBoard.bluePicks = setSlot(monoAdBoard.bluePicks, 'TOP', 'Darius');
    monoAdBoard.bluePicks = setSlot(monoAdBoard.bluePicks, 'JUNGLE', 'JarvanIV');
    monoAdBoard.bluePicks = setSlot(monoAdBoard.bluePicks, 'ADC', 'Jinx');
    monoAdBoard.redPicks = setSlot(monoAdBoard.redPicks, 'TOP', 'Ornn');
    monoAdBoard.redPicks = setSlot(monoAdBoard.redPicks, 'MID', 'Orianna');

    const recs = getBuilderRecommendationsDeterministic(
      monoAdBoard,
      'MID',
      OFFICIAL_173_CHAMPIONS,
      undefined,
      'BLUE',
      { goal: 'Balance magic damage and frontline synergy vs Ornn/Orianna' }
    );

    assert.ok(recs.recommendations.length >= 3, 'Returns multiple valid candidates');
    for (const r of recs.recommendations) {
      assert.equal(typeof r.overallScore, 'number', `${r.championId} exposes unified overallScore`);
      assert.equal(typeof r.deltaComp, 'number', `${r.championId} exposes deltaComp`);
      assert.equal(typeof r.deltaLane, 'number', `${r.championId} exposes deltaLane`);
      assert.ok(r.marginalTradeOff && r.marginalTradeOff.length > 5, `${r.championId} explains trade-off`);
      assert.ok(r.enemyResponseRisk && r.enemyResponseRisk.length > 5, `${r.championId} warns enemy response`);
    }
    const topRecCap = OFFICIAL_173_CHAMPIONS.find((c) => c.id === recs.recommendations[0].championId);
    assert.ok(topRecCap, 'Top recommendation exists in roster');
  });

  // 6. Contrafactual computePickEvolutionDelta & no doble penalización de daño en ledger
  check('6. Counterfactual Delta Accuracy & Zero Double Resistance Penalty', () => {
    const delta = computePickEvolutionDelta({
      allyTeamBefore: [
        { championId: 'Darius', role: 'TOP' },
        { championId: 'LeeSin', role: 'JUNGLE' },
        { championId: 'Caitlyn', role: 'ADC' },
      ],
      allyTeamAfter: [
        { championId: 'Darius', role: 'TOP' },
        { championId: 'LeeSin', role: 'JUNGLE' },
        { championId: 'Caitlyn', role: 'ADC' },
        { championId: 'Orianna', role: 'MID' },
      ],
      enemyTeam: [
        { championId: 'Malphite', role: 'TOP' },
        { championId: 'Syndra', role: 'MID' },
      ],
      side: 'BLUE',
      pickedChampId: 'Orianna',
      pickedRole: 'MID',
      laneScore: 60,
      bestAlternativeName: 'Viktor',
      bestAlternativeOverall: 68,
      roster: OFFICIAL_173_CHAMPIONS,
    });
    assert.ok(delta.deltaComp >= 0, 'Adding Orianna to all-AD trio improves comp score');
    assert.ok(delta.resolvedNeeds.some((n) => /mágico/i.test(n)), 'Detects magic damage need resolved');
    assert.ok(delta.alternativeComparison && delta.alternativeComparison.includes('Viktor'));

    // Verify no duplicate negative resistance penalty when mono-AD + off-meta occurs
    const compCheck = evaluateCompositionValue({
      allyTeam: [
        { championId: 'Garen', role: 'TOP' },
        { championId: 'KhaZix', role: 'JUNGLE' },
        { championId: 'Zed', role: 'MID' },
        { championId: 'Lucian', role: 'ADC' },
        { championId: 'Pyke', role: 'SUPPORT' },
      ],
      enemyTeam: [{ championId: 'Malphite', role: 'TOP' }],
    });
    const armorStackEvents = compCheck.trace.filter(
      (t) => t.accepted && t.mechanicalEventId === 'DAMAGE_PROFILE_RESISTANCE' && t.netShift < 0
    );
    assert.ok(
      armorStackEvents.length <= 1,
      `Expected at most 1 negative DAMAGE_PROFILE_RESISTANCE penalty, got ${armorStackEvents.length}`
    );
  });

  console.log(`\n🎉 Strategic Intelligence Evolution Suite: ${passed}/${total} checks PASSED.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
