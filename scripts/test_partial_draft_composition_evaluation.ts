/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { evaluateCompositionValue, identifyTeamWinConditions } from '../src/utils/compositionValueEngine';
import { buildDraftEvidencePackage } from '../src/utils/draftEvidenceBuilder';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { DraftState } from '../src/types';

function assert(description: string, condition: boolean, detail?: any) {
  if (!condition) {
    console.error(`❌ FAILED: ${description}`, detail ? detail : '');
    process.exit(1);
  }
  console.log(`✅ PASSED: ${description}`);
}

async function runPartialDraftEvaluationSuite() {
  console.log('================================================================');
  console.log('PARTIAL DRAFT COMPOSITION VALUE & EPISTEMIC DISCIPLINE TESTS');
  console.log('================================================================\n');

  // ---------------------------------------------------------------------------
  // TEST 1: Draft with 1 ally pick cannot receive severe penalty for "no ranged DPS"
  // Composition Value must remain neutral (~50), not collapsed to 46.
  // ---------------------------------------------------------------------------
  console.log('--- TEST 1: 1 Ally Pick (Poppy JUNGLE) vs 1 Enemy Pick (Aurora MID) ---');
  const evalPoppyAurora = evaluateCompositionValue({
    allyTeam: [{ championId: 'Poppy', role: 'JUNGLE' }],
    enemyTeam: [{ championId: 'Aurora', role: 'MID' }]
  });

  assert(
    'Test 1: Composition Value in early 1v1 draft remains balanced/neutral (between 48 and 54)',
    evalPoppyAurora.compositionValue >= 48 && evalPoppyAurora.compositionValue <= 54,
    `Actual: ${evalPoppyAurora.compositionValue}`
  );

  assert(
    'Test 1: Verdict in early 1v1 draft is NEUTRAL (not DISADVANTAGED)',
    evalPoppyAurora.verdict === 'NEUTRAL',
    `Actual: ${evalPoppyAurora.verdict}`
  );

  const tracesPoppyAurora = evalPoppyAurora.trace || [];
  const hasAllMeleeKitePenalty = tracesPoppyAurora.some(
    t => t.mechanicalEventId.includes('RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION') && t.accepted
  );
  assert(
    'Test 1: RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION event does NOT trigger when carry roles are unpicked',
    !hasAllMeleeKitePenalty
  );

  const executionConstraints = evalPoppyAurora.executionConstraints || [];
  const hasSevereMeleeFatalClaim = executionConstraints.some(c =>
    c.includes('Composición enteramente dependiente de combate cuerpo a cuerpo sin daño sostenido a distancia')
  );
  assert(
    'Test 1: Execution constraints do NOT claim confirmed all-melee deficit when ADC/MID are open',
    !hasSevereMeleeFatalClaim
  );

  const hasUnresolvedCarryConstraint = executionConstraints.some(c =>
    c.includes('Aspecto pendiente de resolución: Los picks restantes deberían aportar suficiente daño sostenido a distancia')
  );
  assert(
    'Test 1: Execution constraints correctly frame ranged carry need as an unresolved aspect for upcoming picks',
    hasUnresolvedCarryConstraint
  );

  // ---------------------------------------------------------------------------
  // TEST 2: No false enemy true-damage claims when enemy only has percent damage
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 2: Accurate Enemy Damage Type Attribution (No False True Damage) ---');
  // Aurora passive deals % max HP magic damage, NOT true damage.
  const disadvantagesPoppyAurora = evalPoppyAurora.strategicDisadvantages || [];
  const mentionsFalseTrueDamage = disadvantagesPoppyAurora.some(d =>
    d.toLowerCase().includes('true damage') || d.toLowerCase().includes('daño verdadero')
  );
  assert(
    'Test 2: Aurora percentage damage does NOT cause false claims of "true damage" or "daño verdadero"',
    !mentionsFalseTrueDamage,
    disadvantagesPoppyAurora
  );

  const hasConditionalRiskMention = disadvantagesPoppyAurora.some(d =>
    d.toLowerCase().includes('riesgo condicional') || d.toLowerCase().includes('porcentual')
  );
  assert(
    'Test 2: Strategic disadvantages frames enemy % damage as a conditional/targeted risk, not total frontline negation',
    hasConditionalRiskMention,
    disadvantagesPoppyAurora
  );

  // ---------------------------------------------------------------------------
  // TEST 3: Win condition in incomplete draft must be UNRESOLVED, not a fatal failure
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 3: Win Condition State in Partial Draft ---');
  assert(
    'Test 3: winConditionState for 1 ally pick is UNRESOLVED (or NO_WAR_CONDITION_YET)',
    evalPoppyAurora.winConditionState === 'UNRESOLVED' || (evalPoppyAurora.winConditionState as any) === 'NO_WAR_CONDITION_YET',
    `Actual: ${evalPoppyAurora.winConditionState}`
  );

  const hasFatalNoWinConClaim = executionConstraints.some(c =>
    c.includes('Sin condición de victoria nítidamente realizable: el draft carece de los prerrequisitos fundamentales')
  );
  assert(
    'Test 3: Execution constraints do NOT assert fatal lack of win condition in incomplete draft',
    !hasFatalNoWinConClaim
  );

  const hasInDefinitionWinConClaim = executionConstraints.some(c =>
    c.includes('Condición de victoria en definición')
  );
  assert(
    'Test 3: Execution constraints declare win condition in definition (UNRESOLVED) subject to remaining picks',
    hasInDefinitionWinConClaim
  );

  // ---------------------------------------------------------------------------
  // TEST 4: Explicit draft completeness context in evaluation
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 4: Explicit Draft Completeness Context ---');
  const completeness = evalPoppyAurora.draftCompleteness;
  assert('Test 4: draftCompleteness is defined', Boolean(completeness));
  assert('Test 4: knownPicks is 1', completeness?.knownPicks === 1);
  assert('Test 4: unknownSlots is 4', completeness?.unknownSlots === 4);
  assert('Test 4: knownEnemyPicks is 1', completeness?.knownEnemyPicks === 1);
  assert('Test 4: unknownEnemySlots is 4', completeness?.unknownEnemySlots === 4);
  assert('Test 4: draftPhase is EARLY', completeness?.draftPhase === 'EARLY');
  assert('Test 4: isDraftComplete is false', completeness?.isDraftComplete === false);

  // ---------------------------------------------------------------------------
  // TEST 5: Confirmed vs Unresolved vs Conditional Aspects Separation
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 5: Confirmed vs Unresolved vs Conditional Separation ---');
  assert(
    'Test 5: confirmedAspects reflects Poppy frontline and anti-dash capabilities',
    (evalPoppyAurora.confirmedAspects || []).some(a => a.includes('Poppy') && (a.includes('primera línea') || a.includes('anti-desplazamiento'))),
    evalPoppyAurora.confirmedAspects
  );

  assert(
    'Test 5: unresolvedAspects highlights the need for ranged sustained DPS in remaining picks',
    (evalPoppyAurora.unresolvedAspects || []).some(a => a.includes('daño sostenido a distancia')),
    evalPoppyAurora.unresolvedAspects
  );

  assert(
    'Test 5: conditionalRisks identifies potential threat of percentage-health shred from Aurora or future picks',
    (evalPoppyAurora.conditionalRisks || []).some(a => a.includes('daño porcentual') || a.includes('futuras')),
    evalPoppyAurora.conditionalRisks
  );

  // ---------------------------------------------------------------------------
  // TEST 6: Flex pick in partial draft is NOT penalized as STRUCTURALLY_COSTLY
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 6: Flex Pick Integrity in Partial Draft ---');
  const roleEconomy = evalPoppyAurora.roleEconomy;
  assert(
    'Test 6: Poppy JUNGLE role economy is not marked STRUCTURALLY_COSTLY when 4 slots are open',
    roleEconomy?.coherenceVerdict !== 'STRUCTURALLY_COSTLY',
    roleEconomy
  );

  // ---------------------------------------------------------------------------
  // TEST 7: Complete draft retains full strict evaluation
  // When all 5 picks are locked and have genuine deficits, strict evaluation applies.
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 7: Complete 5v5 Draft Retains Full Strict Structural Evaluation ---');
  const fullAllMeleeTeam = [
    { championId: 'Darius', role: 'TOP' as const },
    { championId: 'Poppy', role: 'JUNGLE' as const },
    { championId: 'Garen', role: 'MID' as const },
    { championId: 'Yasuo', role: 'ADC' as const },
    { championId: 'Alistar', role: 'SUPPORT' as const }
  ];
  const fullEnemyRangedComp = [
    { championId: 'Gnar', role: 'TOP' as const },
    { championId: 'Sejuani', role: 'JUNGLE' as const },
    { championId: 'Azir', role: 'MID' as const },
    { championId: 'Ashe', role: 'ADC' as const },
    { championId: 'Braum', role: 'SUPPORT' as const }
  ];

  const evalCompleteDraft = evaluateCompositionValue({
    allyTeam: fullAllMeleeTeam,
    enemyTeam: fullEnemyRangedComp
  });

  assert(
    'Test 7: Complete 5v5 all-melee draft is properly identified as complete',
    evalCompleteDraft.draftCompleteness?.isDraftComplete === true
  );

  const completeConstraints = evalCompleteDraft.executionConstraints || [];
  assert(
    'Test 7: Complete 5v5 all-melee draft enforces confirmed melee deficit constraint',
    completeConstraints.some(c => c.includes('Composición enteramente dependiente de combate cuerpo a cuerpo')),
    completeConstraints
  );

  // ---------------------------------------------------------------------------
  // TEST 8: Full draft evidence package builder integration test
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 8: DraftEvidencePackage Integration for Partial Draft ---');
  const partialDraftState: DraftState = {
    turnIndex: 1,
    playerSide: 'RED',
    bluePicks: [{ championId: 'Aurora', role: 'MID', isAssigned: true }],
    redPicks: [{ championId: 'Poppy', role: 'JUNGLE', isAssigned: true }],
    blueBans: [],
    redBans: []
  };

  const evidencePkg = buildDraftEvidencePackage(
    partialDraftState,
    'Poppy',
    'JUNGLE',
    OFFICIAL_173_CHAMPIONS,
    'Select a strong flex pick for Red side.',
    {} as any
  );

  assert(
    'Test 8: buildDraftEvidencePackage populates draftCompleteness on compositionEvidence',
    Boolean(evidencePkg.compositionEvidence.draftCompleteness)
  );

  assert(
    'Test 8: buildDraftEvidencePackage compositionEvidence score is bounded and neutral (~50)',
    evidencePkg.scoreAuthority.engineCompositionValue >= 48 && evidencePkg.scoreAuthority.engineCompositionValue <= 54,
    `Score: ${evidencePkg.scoreAuthority.engineCompositionValue}`
  );

  assert(
    'Test 8: winConditionState in evidencePackage is UNRESOLVED',
    evidencePkg.compositionEvidence.winConditionState === 'UNRESOLVED'
  );

  console.log('\n================================================================');
  console.log('🎉 ALL 8 PARTIAL DRAFT COMPOSITION EVALUATION TESTS PASSED PERFECTLY!');
  console.log('================================================================');
}

runPartialDraftEvaluationSuite().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
