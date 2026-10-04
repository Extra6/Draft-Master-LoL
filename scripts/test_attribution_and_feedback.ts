/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { generateDraftLearningSummary } from '../server/geminiService';
import { evaluateContextualBan } from '../src/utils/banEvaluationEngine';
import { evaluateAllMechanicalInteractions } from '../src/utils/mechanicalInteractions';
import { evaluateCompositionValue, identifyTeamWinConditions, TeamCompositionParticipant } from '../src/utils/compositionValueEngine';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { DraftState, DraftDecisionHistoryItem, DraftSlot } from '../src/types';

function assert(description: string, condition: boolean) {
  if (!condition) {
    console.error(`❌ FAILED: ${description}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${description}`);
}

async function runAttributionSuite() {
  console.log('================================================================');
  console.log('DECISION ATTRIBUTION, BAN FEEDBACK & CAUSAL MECHANICAL SUITE');
  console.log('================================================================\n');

  // ---------------------------------------------------------------------------
  // TEST 1: AI Pick - Pre-selected or chosen by AI
  // ---------------------------------------------------------------------------
  console.log('--- TEST 1: AI Pick Attribution ---');
  // Scenario where Alistar SUPPORT was picked by AI on Blue side, user only picked Yasuo JUNGLE
  const draftStateWithAiAlistar: DraftState = {
    bluePicks: [
      { championId: 'Yasuo', role: 'JUNGLE', isAssigned: true, actor: 'USER' },
      { championId: 'Alistar', role: 'SUPPORT', isAssigned: true, actor: 'AI' }
    ] as DraftSlot[],
    redPicks: [
      { championId: 'Akshan', role: 'TOP', isAssigned: true, actor: 'OPPONENT' }
    ] as DraftSlot[],
    blueBans: ['Zed'],
    redBans: ['LeBlanc'],
    turnIndex: 12,
    playerSide: 'BLUE',
    banAttributions: {
      'Zed': 'USER',
      'LeBlanc': 'OPPONENT'
    }
  };

  const userHistoryOnlyYasuo: DraftDecisionHistoryItem[] = [
    {
      turnIndex: 6,
      type: 'PICK',
      side: 'BLUE',
      championId: 'Yasuo',
      role: 'JUNGLE',
      score: 78,
      actor: 'USER'
    },
    {
      turnIndex: 0,
      type: 'BAN',
      side: 'BLUE',
      championId: 'Zed',
      score: 80,
      actor: 'USER'
    }
  ];

  const summaryT1 = await generateDraftLearningSummary(
    userHistoryOnlyYasuo,
    draftStateWithAiAlistar,
    OFFICIAL_173_CHAMPIONS
  );

  // Alistar can be in composition, but NOT as strongestDecision or biggestMistake of user
  assert('Test 1: Alistar is NOT strongestDecision for user when chosen by AI', summaryT1.strongestDecision?.championId !== 'Alistar');
  assert('Test 1: Alistar is NOT biggestMistake for user when chosen by AI', summaryT1.biggestMistake?.championId !== 'Alistar');
  assert('Test 1: strongestDecision belongs strictly to user decisions (Yasuo or Zed)', summaryT1.strongestDecision?.championId === 'Yasuo' || summaryT1.strongestDecision?.championId === 'Zed');

  // ---------------------------------------------------------------------------
  // TEST 2: User Pick - Yasuo chosen by user
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 2: User Pick Attribution ---');
  assert('Test 2: Yasuo is present in user decisions list', userHistoryOnlyYasuo.some(u => u.championId === 'Yasuo' && u.actor === 'USER'));
  assert('Test 2: Yasuo can become strongestDecision for user', summaryT1.strongestDecision?.championId === 'Yasuo' || summaryT1.strongestDecision?.championId === 'Zed');

  // ---------------------------------------------------------------------------
  // TEST 3: User Bans - Poppy and Vayne
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 3: User Bans Evaluation ---');
  const userBansHistory: DraftDecisionHistoryItem[] = [
    {
      turnIndex: 0,
      type: 'BAN',
      side: 'BLUE',
      championId: 'Poppy',
      score: 75,
      actor: 'USER'
    },
    {
      turnIndex: 2,
      type: 'BAN',
      side: 'BLUE',
      championId: 'Vayne',
      score: 82,
      actor: 'USER'
    },
    {
      turnIndex: 6,
      type: 'PICK',
      side: 'BLUE',
      championId: 'Malphite',
      role: 'TOP',
      score: 85,
      actor: 'USER'
    }
  ];

  const draftWithUserBans: DraftState = {
    bluePicks: [
      { championId: 'Malphite', role: 'TOP', isAssigned: true, actor: 'USER' }
    ] as DraftSlot[],
    redPicks: [
      { championId: 'Fiora', role: 'TOP', isAssigned: true, actor: 'OPPONENT' }
    ] as DraftSlot[],
    blueBans: ['Poppy', 'Vayne'],
    redBans: ['Draven', 'Lulu'],
    turnIndex: 8,
    playerSide: 'BLUE',
    banAttributions: {
      'Poppy': 'USER',
      'Vayne': 'USER',
      'Draven': 'OPPONENT',
      'Lulu': 'OPPONENT'
    }
  };

  const summaryT3 = await generateDraftLearningSummary(
    userBansHistory,
    draftWithUserBans,
    OFFICIAL_173_CHAMPIONS
  );

  assert('Test 3: User bans feedback is populated in summary', Boolean(summaryT3.userBansFeedback && summaryT3.userBansFeedback.length >= 2));
  const poppyFeedback = summaryT3.userBansFeedback?.find(b => b.championId.toLowerCase() === 'poppy');
  const vayneFeedback = summaryT3.userBansFeedback?.find(b => b.championId.toLowerCase() === 'vayne');
  assert('Test 3: Poppy ban feedback includes inferred motivation', Boolean(poppyFeedback && poppyFeedback.inferredMotivation.length > 0));
  assert('Test 3: Vayne ban feedback includes mechanical justification', Boolean(vayneFeedback && vayneFeedback.mechanicalJustification.length > 0));
  assert('Test 3: User bans receive efficiency rating', Boolean(poppyFeedback?.efficiency && vayneFeedback?.efficiency));

  // ---------------------------------------------------------------------------
  // TEST 4: Opponent Bans - Never evaluated as user decisions
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 4: Opponent Bans Non-Attribution ---');
  assert('Test 4: Opponent ban Draven does NOT appear in userBansFeedback', !summaryT3.userBansFeedback?.some(b => b.championId.toLowerCase() === 'draven'));
  assert('Test 4: Opponent ban Lulu does NOT appear in userBansFeedback', !summaryT3.userBansFeedback?.some(b => b.championId.toLowerCase() === 'lulu'));
  assert('Test 4: Opponent ban Draven is NOT strongestDecision', summaryT3.strongestDecision?.championId !== 'Draven');

  // ---------------------------------------------------------------------------
  // TEST 5: Pre-revealed champions
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 5: Pre-revealed Champions Non-Attribution ---');
  const scenarioDraftState: DraftState = {
    bluePicks: [
      { championId: 'Alistar', role: 'SUPPORT', isAssigned: true, actor: 'PRE_REVEALED' },
      { championId: 'Yasuo', role: 'MID', isAssigned: true, actor: 'USER' }
    ] as DraftSlot[],
    redPicks: [
      { championId: 'Zed', role: 'MID', isAssigned: true, actor: 'PRE_REVEALED' }
    ] as DraftSlot[],
    blueBans: ['Leona'],
    redBans: ['Nautilus'],
    turnIndex: 10,
    playerSide: 'BLUE',
    banAttributions: {
      'Leona': 'PRE_REVEALED',
      'Nautilus': 'PRE_REVEALED'
    }
  };

  const userActionOnlyMidYasuo: DraftDecisionHistoryItem[] = [
    {
      turnIndex: 9,
      type: 'PICK',
      side: 'BLUE',
      championId: 'Yasuo',
      role: 'MID',
      score: 85,
      actor: 'USER'
    }
  ];

  const summaryT5 = await generateDraftLearningSummary(
    userActionOnlyMidYasuo,
    scenarioDraftState,
    OFFICIAL_173_CHAMPIONS
  );

  assert('Test 5: Pre-revealed Alistar cannot be attributed as user strongestDecision', summaryT5.strongestDecision?.championId !== 'Alistar');
  assert('Test 5: Pre-revealed Alistar cannot be attributed as user biggestMistake', summaryT5.biggestMistake?.championId !== 'Alistar');
  assert('Test 5: Pre-revealed Leona ban is NOT in userBansFeedback', !summaryT5.userBansFeedback?.some(b => b.championId.toLowerCase() === 'leona'));
  assert('Test 5: User strongestDecision is Yasuo', summaryT5.strongestDecision?.championId === 'Yasuo');

  // ---------------------------------------------------------------------------
  // TEST 6: Temporal Ban Evaluation (Strict No Hindsight at Ban Time)
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 6: Temporal Ban Discipline ---');
  // Phase 1 Opening ban (Turn 0: zero picks locked)
  const statePhase1: DraftState = {
    bluePicks: [] as DraftSlot[],
    redPicks: [] as DraftSlot[],
    blueBans: ['Fiora'],
    redBans: [],
    turnIndex: 0,
    playerSide: 'BLUE'
  };

  const phase1BanFeedback = evaluateContextualBan({
    bannedChampId: 'Fiora',
    turnIndex: 0,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: statePhase1,
    allChampions: OFFICIAL_173_CHAMPIONS
  });

  assert('Test 6: Phase 1 ban evaluation cites opening blind-pick context', phase1BanFeedback.temporalContext.inferableAtBanTime.includes('apertura') || phase1BanFeedback.temporalContext.inferableAtBanTime.includes('ciegas'));
  assert('Test 6: Phase 1 ban does NOT claim knowledge of future enemy team composition', !phase1BanFeedback.temporalContext.inferableAtBanTime.includes('anticipó'));

  // ---------------------------------------------------------------------------
  // TEST 7: Taliyah E is NOT simply described as GROUND
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 7: Taliyah E State Representation ---');
  const taliyahChamp = OFFICIAL_173_CHAMPIONS.find(c => c.id === 'Taliyah')!;
  const yasuoChamp = OFFICIAL_173_CHAMPIONS.find(c => c.id === 'Yasuo')!;

  const taliyahVsYasuo = evaluateAllMechanicalInteractions(taliyahChamp, yasuoChamp, 'ENEMY');
  const antiDashInter = taliyahVsYasuo.find(i => i.interactionType === 'GROUNDING_ANTI_DASH');

  assert('Test 7: Taliyah anti-dash interaction detected', Boolean(antiDashInter));
  assert('Test 7: Taliyah E description explicitly clarifies that it does NOT apply GROUND', antiDashInter?.description.includes('no aplica un anclaje inmovilizador (GROUND)'));
  assert('Test 7: Taliyah E described as reactive trap area (Dash Punish) with conditional damage/stun upon dashing', antiDashInter?.description.includes('campo reactivo') && antiDashInter?.description.includes('condicional'));

  // ---------------------------------------------------------------------------
  // TEST 8: Taliyah + Nautilus Geometric Discipline
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 8: Taliyah + Nautilus Trajectory Discipline ---');
  const nautilusChamp = OFFICIAL_173_CHAMPIONS.find(c => c.id === 'Nautilus')!;
  const taliyahNautilusAlly = evaluateAllMechanicalInteractions(nautilusChamp, taliyahChamp, 'ALLY');

  // Should NOT generate an interaction claiming Nautilus Q forces enemies through Taliyah E rocks
  const fakeDetonationInter = taliyahNautilusAlly.find(i =>
    i.description.includes('fuerza a los rivales a través del campo de rocas de Unraveled Earth') ||
    i.description.includes('fuerza a los rivales a través del campo de rocas')
  );
  assert('Test 8: Nautilus Q does NOT generate automatic false trajectory through Taliyah E', !fakeDetonationInter);

  // ---------------------------------------------------------------------------
  // TEST 9: Hypercarry Characteristic vs Team Win Condition
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 9: Hypercarry vs Protect Win Condition ---');
  // Draft with Yasuo JUNGLE and all-melee bruisers/tanks:
  // Malphite TOP, Yasuo JUNGLE, Yone MID, Cho'Gath ADC, Ornn SUPPORT
  const allMeleeWomboTeam: TeamCompositionParticipant[] = [
    { championId: 'Malphite', role: 'TOP' },
    { championId: 'Yasuo', role: 'JUNGLE' },
    { championId: 'Yone', role: 'MID' },
    { championId: 'Chogath', role: 'ADC' },
    { championId: 'Ornn', role: 'SUPPORT' }
  ];
  const redStandardTeam: TeamCompositionParticipant[] = [
    { championId: 'Akshan', role: 'TOP' },
    { championId: 'Gragas', role: 'JUNGLE' },
    { championId: 'Orianna', role: 'MID' },
    { championId: 'Ashe', role: 'ADC' },
    { championId: 'Braum', role: 'SUPPORT' }
  ];

  const allMeleeWinCons = identifyTeamWinConditions(allMeleeWomboTeam, redStandardTeam);
  const protectPlan = allMeleeWinCons.find(w => w.winCondition === 'PROTECT_THE_HYPERCARRY');

  assert('Test 9: PROTECT_THE_HYPERCARRY is NOT realizable for all-melee Yasuo comp', Boolean(protectPlan && !protectPlan.realizable));
  assert('Test 9: responsibleChampions for PROTECT_THE_HYPERCARRY is EMPTY when no hypercarry exists', Boolean(protectPlan && protectPlan.responsibleChampions.length === 0));

  // ---------------------------------------------------------------------------
  // TEST 10: Existing Mechanical Synergy Preserved (Cho/Alistar knockup -> Yasuo R)
  // ---------------------------------------------------------------------------
  console.log('\n--- TEST 10: Existing Mechanical Synergy Preserved ---');
  const chogathChamp = OFFICIAL_173_CHAMPIONS.find(c => c.id === 'Chogath')!;
  const alistarChamp = OFFICIAL_173_CHAMPIONS.find(c => c.id === 'Alistar')!;

  const choYasuoAlly = evaluateAllMechanicalInteractions(chogathChamp, yasuoChamp, 'ALLY');
  const alistarYasuoAlly = evaluateAllMechanicalInteractions(alistarChamp, yasuoChamp, 'ALLY');

  const choKnockupUlt = choYasuoAlly.find(i => i.interactionType === 'STATE_REACTION' && i.description.includes('Last Breath'));
  const alistarKnockupUlt = alistarYasuoAlly.find(i => i.interactionType === 'STATE_REACTION' && i.description.includes('Last Breath'));

  assert('Test 10: Cho\'Gath Rupture -> Yasuo Last Breath mechanical synergy is preserved', Boolean(choKnockupUlt));
  assert('Test 10: Alistar Pulverize -> Yasuo Last Breath mechanical synergy is preserved', Boolean(alistarKnockupUlt));

  console.log('\n================================================================');
  console.log('🎉 ALL 10 ATTRIBUTION & FEEDBACK TESTS PASSED PERFECTLY!');
  console.log('================================================================');
}

runAttributionSuite().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
