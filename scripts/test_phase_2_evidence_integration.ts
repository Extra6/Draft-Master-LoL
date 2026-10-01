/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { buildDraftEvidencePackage } from '../src/utils/draftEvidenceBuilder';
import { evaluateDraft } from '../server/geminiService';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { DraftState, Role } from '../src/types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`  ✅ Passed: ${message}`);
}

async function runPhase2IntegrationSuite() {
  console.log('================================================================');
  console.log('PHASE 2: DETERMINISTIC ENGINES & GEMINI EVIDENCE INTEGRATION SUITE');
  console.log('================================================================\n');

  // ---------------------------------------------------------------------------
  // TEST 1: Temporal Context & No Hindsight Discipline
  // ---------------------------------------------------------------------------
  console.log('Test 1: Temporal Context & No Hindsight Discipline');

  // B3 Galio pick (Turn 10 in DRAFT_ORDER)
  // At Turn 10:
  // Blue has picks B1, B2 (2 picks made). Now picking B3 Galio (3rd pick).
  // Red has picks R1, R2, R3 (3 picks made).
  // Blue picks B4 and B5 have NOT been made yet!
  const stateAtB3: DraftState = {
    bluePicks: [
      { championId: 'Renekton', role: 'TOP', isAssigned: true },
      { championId: 'JarvanIV', role: 'JUNGLE', isAssigned: true },
    ],
    redPicks: [
      { championId: 'Camille', role: 'TOP', isAssigned: true },
      { championId: 'Syndra', role: 'MID', isAssigned: true },
      { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true }, // Future pick at Turn 11 (R3)
    ],
    blueBans: ['Draven', 'Lulu', 'Ashe'],
    redBans: ['Caitlyn', 'Vi', 'Varus'],
    turnIndex: 10, // Turn 10 is Blue B3
    playerSide: 'BLUE'
  };

  const evidenceB3 = buildDraftEvidencePackage(
    stateAtB3,
    'Galio',
    'MID',
    OFFICIAL_173_CHAMPIONS,
    'Secure solid anti-magic teamfight core into Syndra'
  );

  assert(evidenceB3.draftContext.playerSide === 'BLUE', 'DraftContext playerSide is BLUE');
  assert(evidenceB3.draftContext.currentTurnIndex === 10, 'DraftContext currentTurnIndex is 10');
  assert(evidenceB3.draftContext.draftPhase === 'FIRST_PICK', 'DraftContext phase is FIRST_PICK');
  assert(evidenceB3.draftContext.alliedRevealedPicks.length === 3, 'Allied revealed picks count is exactly 3 (Renekton, JarvanIV, Galio)');
  assert(evidenceB3.draftContext.enemyRevealedPicks.length === 2, 'Enemy revealed picks count is exactly 2 (Camille, Syndra) - Sejuani filtered out as future turn');
  assert(!evidenceB3.draftContext.enemyRevealedPicks.some(p => p.championId === 'Sejuani'), 'Sejuani is NOT revealed yet at Turn 10 (Strict Temporal Filter)');
  assert(!evidenceB3.draftContext.alliedRevealedPicks.some(p => p.role === 'ADC'), 'No allied ADC revealed yet (Strict No Hindsight)');
  assert(!evidenceB3.draftContext.alliedRevealedPicks.some(p => p.role === 'SUPPORT'), 'No allied Support revealed yet (Strict No Hindsight)');
  assert(evidenceB3.draftContext.remainingPicksCount.ally === 2, 'Ally has exactly 2 picks remaining (B4, B5)');
  assert(evidenceB3.draftContext.remainingPicksCount.enemy === 3, 'Enemy has exactly 3 picks remaining (R3, R4, R5)');

  // ---------------------------------------------------------------------------
  // TEST 2: Direct Matchup Evidence (Galio vs Syndra MID)
  // ---------------------------------------------------------------------------
  console.log('\nTest 2: Direct Matchup Lane Evidence');
  assert(evidenceB3.laneEvidence.isOpponentRevealed === true, 'Opponent is marked as revealed');
  assert(evidenceB3.laneEvidence.directOpponent === 'Syndra', 'Direct opponent correctly identified as Syndra');
  assert(typeof evidenceB3.laneEvidence.score === 'number' && evidenceB3.laneEvidence.score > 0, 'Lane score is deterministic positive number');
  assert(evidenceB3.laneEvidence.keyFactors.length > 0, 'Lane evidence includes key factors');
  assert(evidenceB3.laneEvidence.matchupExplanation.includes('Syndra') && evidenceB3.laneEvidence.matchupExplanation.includes('Galio'), 'Matchup explanation cites both champions');

  // ---------------------------------------------------------------------------
  // TEST 3: Blind Pick Safety (Unrevealed Opponent)
  // ---------------------------------------------------------------------------
  console.log('\nTest 3: Blind Pick Lane Evidence (Unrevealed Opponent)');
  const stateBlind: DraftState = {
    bluePicks: [],
    redPicks: [],
    blueBans: ['Draven', 'Lulu'],
    redBans: ['Caitlyn', 'Vi'],
    turnIndex: 6, // B1 first pick
    playerSide: 'BLUE'
  };

  const evidenceB1 = buildDraftEvidencePackage(
    stateBlind,
    'Orianna',
    'MID',
    OFFICIAL_173_CHAMPIONS,
    'Blind pick safe control mage'
  );

  assert(evidenceB1.laneEvidence.isOpponentRevealed === false, 'Opponent correctly marked as unrevealed (Blind pick)');
  assert(evidenceB1.laneEvidence.directOpponent === null, 'Direct opponent is null');
  assert(evidenceB1.laneEvidence.score >= 50, 'Blind pick safety score is solid for stable control mage Orianna');
  assert(evidenceB1.laneEvidence.advantages.length > 0, 'Blind pick advantages provided');
  assert(evidenceB1.laneEvidence.disadvantages.length > 0, 'Blind pick risks/disadvantages provided');

  // ---------------------------------------------------------------------------
  // TEST 4: Composition Fit & Mechanical Trace Evidence
  // ---------------------------------------------------------------------------
  console.log('\nTest 4: Composition Fit & Mechanical Trace Evidence');
  assert(typeof evidenceB3.compositionEvidence.score === 'number', 'Composition score is numeric');
  assert(Boolean(evidenceB3.compositionEvidence.primaryWinCondition), 'Primary win condition identified');
  assert(Boolean(evidenceB3.compositionEvidence.enemyWinCondition), 'Enemy win condition identified');
  assert(evidenceB3.compositionEvidence.strategicAdvantages.length > 0, 'Composition strategic advantages present');
  assert(Array.isArray(evidenceB3.compositionEvidence.notableMechanicalEvents), 'Notable mechanical trace events present');

  // ---------------------------------------------------------------------------
  // TEST 5: Mechanical Interactions (Mobility & States)
  // ---------------------------------------------------------------------------
  console.log('\nTest 5: Mechanical Interactions & State Upgrades');

  // Seraphine + Ashe test
  const stateSeraphineAshe: DraftState = {
    bluePicks: [
      { championId: 'Ashe', role: 'ADC', isAssigned: true }
    ],
    redPicks: [],
    blueBans: [],
    redBans: [],
    turnIndex: 9, // Turn 9 is Blue B2 pick
    playerSide: 'BLUE'
  };

  const evidenceSera = buildDraftEvidencePackage(
    stateSeraphineAshe,
    'Seraphine',
    'SUPPORT',
    OFFICIAL_173_CHAMPIONS
  );

  assert(evidenceSera.selectedChampion.capabilitiesSummary.hasDashes === false, 'Seraphine hasDashes is false');
  assert(evidenceSera.selectedChampion.capabilitiesSummary.hasBlinks === false, 'Seraphine hasBlinks is false');

  const slowToRootSynergy = evidenceSera.mechanicalInteractions.alliedSynergies.find(
    s => s.description.includes('SLOW') && s.description.includes('ROOT')
  );
  assert(Boolean(slowToRootSynergy), 'Ashe slow triggering Seraphine E root is detected via general state reaction');
  assert(!slowToRootSynergy?.description.includes('attack speed steroid'), 'Seraphine does NOT falsely claim attack speed steroid');

  // ---------------------------------------------------------------------------
  // TEST 6: Candidate Alternatives Evaluated Deterministically
  // ---------------------------------------------------------------------------
  console.log('\nTest 6: Evaluated Candidate Alternatives');
  assert(evidenceB3.evaluatedAlternatives.length === 3, 'Exactly 3 candidate alternatives evaluated');
  for (const alt of evidenceB3.evaluatedAlternatives) {
    assert(typeof alt.championId === 'string' && alt.championId.length > 0, `Alternative ID valid: ${alt.championId}`);
    assert(typeof alt.laneScore === 'number', `Alternative ${alt.championId} has laneScore`);
    assert(typeof alt.compositionScore === 'number', `Alternative ${alt.championId} has compositionScore`);
    assert(typeof alt.overallScore === 'number', `Alternative ${alt.championId} has overallScore`);
    assert(typeof alt.isClearlySuperior === 'boolean', `Alternative ${alt.championId} has isClearlySuperior boolean`);
    assert(alt.strategicDifferences.length > 0, `Alternative ${alt.championId} has strategic differences`);
    // Legality: Not already taken
    assert(alt.championId !== 'Galio', 'Alternative does not suggest current pick');
    assert(alt.championId !== 'Renekton' && alt.championId !== 'JarvanIV', 'Alternative does not suggest taken allies');
    assert(alt.championId !== 'Camille' && alt.championId !== 'Sejuani' && alt.championId !== 'Syndra', 'Alternative does not suggest taken enemies');
    assert(!stateAtB3.blueBans.includes(alt.championId) && !stateAtB3.redBans.includes(alt.championId), 'Alternative does not suggest banned champions');
  }

  // ---------------------------------------------------------------------------
  // TEST 7: Score Authority & Bounds
  // ---------------------------------------------------------------------------
  console.log('\nTest 7: Score Authority & Permitted Bounds');
  const { scoreAuthority } = evidenceB3;
  assert(scoreAuthority.engineLaneValue === evidenceB3.laneEvidence.score, 'Engine lane value matches lane evidence score');
  assert(scoreAuthority.engineCompositionValue === evidenceB3.compositionEvidence.score, 'Engine comp value matches comp evidence score');
  const expectedOverall = Math.round(scoreAuthority.engineLaneValue * 0.4 + scoreAuthority.engineCompositionValue * 0.6);
  assert(scoreAuthority.calculatedOverallValue === expectedOverall, `Calculated overall (${scoreAuthority.calculatedOverallValue}) matches formula (${expectedOverall})`);
  assert(scoreAuthority.laneBounds.min <= scoreAuthority.engineLaneValue && scoreAuthority.laneBounds.max >= scoreAuthority.engineLaneValue, 'Lane bounds enclose engine lane value');
  assert(scoreAuthority.compositionBounds.min <= scoreAuthority.engineCompositionValue && scoreAuthority.compositionBounds.max >= scoreAuthority.engineCompositionValue, 'Comp bounds enclose engine comp value');

  // ---------------------------------------------------------------------------
  // TEST 8: Full evaluateDraft Pipeline Integration
  // ---------------------------------------------------------------------------
  console.log('\nTest 8: Full evaluateDraft Pipeline & Post-Processing');
  const fullEval = await evaluateDraft(
    stateAtB3,
    'Galio',
    'MID',
    'Lock down enemy dive and provide magic resistance into Syndra',
    OFFICIAL_173_CHAMPIONS
  );

  assert(Boolean(fullEval.evidencePackage), 'evaluateDraft returns attached evidencePackage');
  assert(typeof fullEval.laneValue === 'number', `Lane value is numeric: ${fullEval.laneValue}`);
  assert(typeof fullEval.compositionValue === 'number', `Composition value is numeric: ${fullEval.compositionValue}`);
  assert(typeof fullEval.overallValue === 'number', `Overall value is numeric: ${fullEval.overallValue}`);
  assert(fullEval.score === fullEval.overallValue, `Score (${fullEval.score}) equals overallValue (${fullEval.overallValue})`);

  // Verify bounded fidelity
  const evalBounds = fullEval.evidencePackage!.scoreAuthority;
  assert(
    fullEval.laneValue! >= evalBounds.laneBounds.min && fullEval.laneValue! <= evalBounds.laneBounds.max,
    `Lane value (${fullEval.laneValue}) is bounded by [${evalBounds.laneBounds.min}, ${evalBounds.laneBounds.max}]`
  );
  assert(
    fullEval.compositionValue! >= evalBounds.compositionBounds.min && fullEval.compositionValue! <= evalBounds.compositionBounds.max,
    `Composition value (${fullEval.compositionValue}) is bounded by [${evalBounds.compositionBounds.min}, ${evalBounds.compositionBounds.max}]`
  );

  const recomputedOverall = Math.round(fullEval.laneValue! * 0.4 + fullEval.compositionValue! * 0.6);
  assert(fullEval.overallValue === recomputedOverall, `Backend deterministic calculation preserved: ${fullEval.overallValue} === ${recomputedOverall}`);

  console.log('\n================================================================');
  console.log('🎉 ALL 8 PHASE 2 EVIDENCE INTEGRATION TESTS PASSED PERFECTLY!');
  console.log('================================================================');
}

runPhase2IntegrationSuite().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
