/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  validateScenarioConsistency,
  ensureScenarioConsistency,
  extractRoleFromObjective,
  extractEnemyTargetFromObjective,
  validateCandidateMatchupExplanation
} from '../src/utils/scenarioValidationEngine';
import { DraftScenario, Role, Side } from '../src/types';
import { BuilderRecommendation } from '../server/geminiService';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';

function assert(description: string, condition: boolean) {
  if (!condition) {
    console.error(`❌ FAILED: ${description}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${description}`);
}

async function runScenarioPipelineSuite() {
  console.log('================================================================');
  console.log('TACTICAL SCENARIO CHALLENGE: STRUCTURAL PIPELINE CONSISTENCY');
  console.log('================================================================\n');

  // ---------------------------------------------------------------------------
  // TEST 1: Objective MID + Blue MID already occupied -> REJECTED & REGENERATED
  // ---------------------------------------------------------------------------
  console.log('--- TEST 1: Objective MID + Blue MID already occupied ---');
  const invalidScenarioMidOccupied: DraftScenario = {
    id: 'test-invalid-mid',
    title: 'Unconventional Pocket Counter Dynamics',
    description: 'The enemy has drafted an unconventional pick in the mid lane.',
    goal: "Lock in a high-utility mid lane counter that disrupts Red side's unconventional pocket pick.",
    decisionType: 'PICK',
    decisionPhase: 'MID',
    targetTurnIndex: 9,
    targetRole: 'MID',
    playerSide: 'BLUE',
    initialState: {
      bluePicks: [
        { championId: 'AurelionSol', role: 'MID' },
        { championId: 'Sejuani', role: 'JUNGLE' }
      ],
      redPicks: [
        { championId: 'Akshan', role: 'TOP' },
        { championId: 'Cassiopeia', role: 'MID' }
      ],
      blueBans: ['Draven'],
      redBans: ['Caitlyn'],
      currentTurn: 'BLUE'
    }
  };

  const validationT1 = validateScenarioConsistency(invalidScenarioMidOccupied);
  assert('Test 1: Scenario with MID objective when Blue MID is already occupied is marked INVALID', !validationT1.isValid);
  assert('Test 1: Error message explicitly reports Rule 1 violation (occupied MID slot)', validationT1.errors.some(e => e.includes('Regla 1 violada') && e.includes('MID')));

  const repairedT1 = ensureScenarioConsistency(invalidScenarioMidOccupied, OFFICIAL_173_CHAMPIONS);
  const repairedValidationT1 = validateScenarioConsistency(repairedT1);
  assert('Test 1: ensureScenarioConsistency successfully repairs/regenerates scenario into a valid state', repairedValidationT1.isValid);
  assert('Test 1: Repaired scenario target role is now an open slot on Blue', !repairedT1.initialState.bluePicks.some(p => p.role === repairedT1.targetRole));

  // ---------------------------------------------------------------------------
  // TEST 2: Pocket pick Red MID -> candidate MID must be evaluated against that champion
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 2: Pocket pick Red MID Matchup Alignment ---');
  const validMidPocketDraft: DraftScenario = {
    id: 'test-valid-mid-pocket',
    title: 'Mid Pocket Counter',
    description: 'Red side locked Yasuo MID as a pocket pick.',
    goal: 'Lock in a mid lane counter that disrupts Red side pocket pick Yasuo MID.',
    decisionType: 'PICK',
    decisionPhase: 'MID',
    targetTurnIndex: 9,
    targetRole: 'MID',
    targetEnemyRole: 'MID',
    targetEnemyChampionId: 'Yasuo',
    playerSide: 'BLUE',
    initialState: {
      bluePicks: [
        { championId: 'Malphite', role: 'TOP' },
        { championId: 'JarvanIV', role: 'JUNGLE' }
      ],
      redPicks: [
        { championId: 'Akshan', role: 'TOP' },
        { championId: 'Yasuo', role: 'MID' }
      ],
      blueBans: [],
      redBans: [],
      currentTurn: 'BLUE'
    }
  };

  const validationT2 = validateScenarioConsistency(validMidPocketDraft);
  assert('Test 2: Valid scenario with open Blue MID and locked Red MID is marked VALID', validationT2.isValid);
  assert('Test 2: Inferred enemy target correctly points to Yasuo (MID)', validationT2.inferredEnemyTarget?.championId === 'Yasuo' && validationT2.inferredEnemyTarget?.role === 'MID');

  // ---------------------------------------------------------------------------
  // TEST 3: Candidate explanation must NOT use a TOP champion as direct lane matchup for MID
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 3: Candidate Explanation Cross-Lane Matchup Rejection ---');
  const candidateMidWithAkshanTopExplanation: BuilderRecommendation = {
    championId: 'Malphite',
    reasoning: 'Provides high armor and utility while easily dealing with the enemy Akshan top.',
    countersWhat: 'Akshan in lane',
    tier: 'S',
    playstyle: 'Teamfight',
    winCondition: 'Frontline engagement',
    difficulty: 'Low',
    damageType: 'AP'
  };

  const candidateValidationBad = validateCandidateMatchupExplanation(
    candidateMidWithAkshanTopExplanation,
    'MID',
    [
      { championId: 'Akshan', role: 'TOP' },
      { championId: 'Yasuo', role: 'MID' }
    ]
  );
  assert('Test 3: Malphite MID candidate reasoning against Akshan TOP as direct lane matchup is REJECTED', !candidateValidationBad.isValid);

  const candidateMidWithProperYasuoExplanation: BuilderRecommendation = {
    championId: 'Malphite',
    reasoning: 'Ground Slam reduces Yasuo attack speed in mid lane trades while absorbing burst with Granite Shield.',
    countersWhat: 'Yasuo mid lane priority',
    tier: 'S',
    playstyle: 'Teamfight',
    winCondition: 'Frontline engagement',
    difficulty: 'Low',
    damageType: 'AP'
  };

  const candidateValidationGood = validateCandidateMatchupExplanation(
    candidateMidWithProperYasuoExplanation,
    'MID',
    [
      { championId: 'Akshan', role: 'TOP' },
      { championId: 'Yasuo', role: 'MID' }
    ]
  );
  assert('Test 3: Malphite MID candidate reasoning against direct lane opponent Yasuo MID is ACCEPTED', candidateValidationGood.isValid);

  // ---------------------------------------------------------------------------
  // TEST 4: Objective TOP + Blue TOP occupied -> REJECTED
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 4: Objective TOP + Blue TOP occupied ---');
  const invalidTopOccupied: DraftScenario = {
    id: 'test-invalid-top',
    title: 'Top Lane Counter',
    description: 'Draft a top lane counter.',
    goal: 'Select a resilient top lane counter to answer enemy pressure.',
    decisionType: 'PICK',
    playerSide: 'BLUE',
    initialState: {
      bluePicks: [{ championId: 'Ornn', role: 'TOP' }],
      redPicks: [{ championId: 'Fiora', role: 'TOP' }],
      blueBans: [],
      redBans: [],
      currentTurn: 'BLUE'
    }
  };
  const valT4 = validateScenarioConsistency(invalidTopOccupied);
  assert('Test 4: Objective TOP + Blue TOP occupied is rejected', !valT4.isValid);
  assert('Test 4: Error specifically cites TOP occupancy', valT4.errors.some(e => e.includes('TOP')));

  // ---------------------------------------------------------------------------
  // TEST 5: Objective JUNGLE + Blue JUNGLE occupied -> REJECTED
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 5: Objective JUNGLE + Blue JUNGLE occupied ---');
  const invalidJungleOccupied: DraftScenario = {
    id: 'test-invalid-jungle',
    title: 'Jungle Response',
    description: 'Draft a jungler.',
    goal: 'Lock in an aggressive jungle counter to contest neutral objectives.',
    decisionType: 'PICK',
    playerSide: 'BLUE',
    initialState: {
      bluePicks: [{ championId: 'LeeSin', role: 'JUNGLE' }],
      redPicks: [{ championId: 'JarvanIV', role: 'JUNGLE' }],
      blueBans: [],
      redBans: [],
      currentTurn: 'BLUE'
    }
  };
  const valT5 = validateScenarioConsistency(invalidJungleOccupied);
  assert('Test 5: Objective JUNGLE + Blue JUNGLE occupied is rejected', !valT5.isValid);
  assert('Test 5: Error specifically cites JUNGLE occupancy', valT5.errors.some(e => e.includes('JUNGLE')));

  // ---------------------------------------------------------------------------
  // TEST 6: Objective ADC & SUPPORT occupied -> REJECTED
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 6: Objective ADC & SUPPORT occupied ---');
  const invalidAdcOccupied: DraftScenario = {
    id: 'test-invalid-adc',
    title: 'ADC Counter',
    description: 'Draft an ADC.',
    goal: 'Pick a high-scaling ADC counter to outpace enemy bot carry.',
    decisionType: 'PICK',
    playerSide: 'BLUE',
    initialState: {
      bluePicks: [{ championId: 'Jinx', role: 'ADC' }],
      redPicks: [{ championId: 'Draven', role: 'ADC' }],
      blueBans: [],
      redBans: [],
      currentTurn: 'BLUE'
    }
  };
  assert('Test 6A: Objective ADC + Blue ADC occupied is rejected', !validateScenarioConsistency(invalidAdcOccupied).isValid);

  const invalidSuppOccupied: DraftScenario = {
    id: 'test-invalid-supp',
    title: 'Support Peel',
    description: 'Draft a support.',
    goal: 'Draft a disengage support counter to protect the backline.',
    decisionType: 'PICK',
    playerSide: 'BLUE',
    initialState: {
      bluePicks: [{ championId: 'Lulu', role: 'SUPPORT' }],
      redPicks: [{ championId: 'Leona', role: 'SUPPORT' }],
      blueBans: [],
      redBans: [],
      currentTurn: 'BLUE'
    }
  };
  assert('Test 6B: Objective SUPPORT + Blue SUPPORT occupied is rejected', !validateScenarioConsistency(invalidSuppOccupied).isValid);

  // ---------------------------------------------------------------------------
  // TEST 7: Valid scenarios with off-meta picks MUST continue to be supported
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 7: Valid Scenarios with Off-Meta Picks Supported ---');
  const validOffMetaScenario: DraftScenario = {
    id: 'test-off-meta-yasuo-adc',
    title: 'Unconventional Bot Pocket',
    description: 'Red side locked Yasuo in ADC role.',
    goal: 'Pick a bot lane counter to disrupt Red side unconventional pocket pick Yasuo ADC.',
    decisionType: 'PICK',
    targetRole: 'ADC',
    playerSide: 'BLUE',
    initialState: {
      bluePicks: [
        { championId: 'Camille', role: 'TOP' },
        { championId: 'Sejuani', role: 'JUNGLE' }
      ],
      redPicks: [
        { championId: 'Aatrox', role: 'TOP' },
        { championId: 'Yasuo', role: 'ADC' }
      ],
      blueBans: [],
      redBans: [],
      currentTurn: 'BLUE'
    }
  };
  const valT7 = validateScenarioConsistency(validOffMetaScenario);
  assert('Test 7: Off-meta pick (Yasuo ADC) in target role is fully valid and supported', valT7.isValid);
  assert('Test 7: Target role remains ADC with Yasuo confirmed in Red ADC slot', valT7.inferredTargetRole === 'ADC');

  // ---------------------------------------------------------------------------
  // TEST 8: Scenario target and slot.role MUST always match
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 8: Target Scenario and slot.role Alignment ---');
  const mismatchedTargetRoleScenario: DraftScenario = {
    id: 'test-mismatched-target',
    title: 'Pocket Counter',
    description: 'Counter Akshan.',
    goal: 'Lock in a mid lane counter that disrupts Red side pocket pick Akshan.',
    decisionType: 'PICK',
    targetRole: 'MID',
    playerSide: 'BLUE',
    initialState: {
      bluePicks: [{ championId: 'Sejuani', role: 'JUNGLE' }],
      redPicks: [
        { championId: 'Akshan', role: 'TOP' },
        { championId: 'Syndra', role: 'MID' }
      ],
      blueBans: [],
      redBans: [],
      currentTurn: 'BLUE'
    }
  };
  const valT8 = validateScenarioConsistency(mismatchedTargetRoleScenario);
  assert('Test 8: Mismatch between target Akshan (slot.role = TOP) and objective MID counter is REJECTED', !valT8.isValid);
  assert('Test 8: Rejection error specifically cites slot.role authority violation', valT8.errors.some(e => e.includes('slot.role')));

  // ---------------------------------------------------------------------------
  // TEST 9: Candidate role and objective role must always match
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 9: Candidate Role and Objective Role Alignment ---');
  const scenarioRequiringMid: DraftScenario = {
    id: 'test-req-mid',
    title: 'Mid Anchor',
    description: 'Mid challenge.',
    goal: 'Lock in a mid lane counter to secure waveclear priority.',
    decisionType: 'PICK',
    targetRole: 'MID',
    playerSide: 'BLUE',
    initialState: {
      bluePicks: [{ championId: 'Renekton', role: 'TOP' }],
      redPicks: [{ championId: 'Orianna', role: 'MID' }],
      blueBans: [],
      redBans: [],
      currentTurn: 'BLUE'
    }
  };
  const extractedRole = extractRoleFromObjective(scenarioRequiringMid.goal);
  assert('Test 9: Extracted role from objective matches targetRole MID', extractedRole === 'MID');

  // ---------------------------------------------------------------------------
  // TEST 10: Pristine Tactical Scenario Generator Coherence
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 10: Pristine Tactical Scenario Generator Coherence ---');
  const pristineBlue = ensureScenarioConsistency(invalidScenarioMidOccupied, OFFICIAL_173_CHAMPIONS);
  assert('Test 10: Pristine scenario generated for Blue is 100% valid', validateScenarioConsistency(pristineBlue).isValid);
  assert('Test 10: Target role is open on Blue side', !pristineBlue.initialState.bluePicks.some(p => p.role === pristineBlue.targetRole));

  console.log('\n================================================================');
  console.log('🎉 ALL 10 TACTICAL SCENARIO CONSISTENCY TESTS PASSED PERFECTLY!');
  console.log('================================================================');
}

runScenarioPipelineSuite().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
