/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Phase 7 Adversarial & Comprehensive Verification Suite for Draftmaster Evolution.
 * Verifies:
 * 1. Full 173/173 champion coverage x 5 roles = 865 combinations (capabilities, lane profiles, codex details, viability, lane & composition engines).
 * 2. Mechanical precision across 17 interaction families, transform ranges, conditional vs guaranteed mechanics,
 *    displacement vs anti-displacement, and %HP vs true damage.
 * 3. Win conditions with strict prerequisites (positive and negative cases).
 * 4. Partial draft & attribution regressions (Aurora vs Poppy JUNGLE; Xin Zhao + Gragas vs Alistar + Aphelios hidden roles).
 * 5. All 5 ban classifications + chronological snapshot no-hindsight (buildBoardStateAtTurn).
 * 6. All 15 canonical scenario archetypes + deterministic validation & rejection of invalid states.
 * 7. EvaluationConfidence independence from overall score & longitudinal 8-decision minimum sample gating.
 */

import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import { getChampionLaneProfile } from '../src/utils/championLaneProfiles';
import { getChampionCodexDetails } from '../src/utils/codexData';
import { ALL_ROLES, getRoleViabilityAssessment } from '../src/utils/championRoles';
import { calculateLaneValue } from '../src/utils/laneValueEngine';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import { evaluateAllMechanicalInteractions } from '../src/utils/mechanicalInteractions';
import { evaluateContextualBan, buildBoardStateAtTurn } from '../src/utils/banEvaluationEngine';
import { buildDraftEvidencePackage } from '../src/utils/draftEvidenceBuilder';
import {
  CANONICAL_SCENARIO_ARCHETYPES,
  createPristineTacticalScenario,
  validateScenarioConsistency,
  ensureScenarioConsistency,
  validateCandidateMatchupExplanation
} from '../src/utils/scenarioValidationEngine';
import { generateLongitudinalLearningSummary } from '../src/services/longitudinalLearningService';
import { Champion, DraftScenario, DraftState, Role, TacticalDecisionRecord } from '../src/types';

let totalAssertions = 0;
let passedAssertions = 0;

function assert(condition: boolean, label: string) {
  totalAssertions++;
  if (!condition) {
    console.error(`  [FAIL] Assertion #${totalAssertions}: ${label}`);
    throw new Error(`Adversarial test failed: ${label}`);
  }
  passedAssertions++;
}

function findChamp(id: string): Champion {
  const c = OFFICIAL_173_CHAMPIONS.find(x => x.id.toLowerCase() === id.toLowerCase());
  if (!c) throw new Error(`Champion not found in OFFICIAL_173_CHAMPIONS: ${id}`);
  return c;
}

function runSection1Roster865() {
  console.log('\n--- SECTION 1: 173/173 CHAMPIONS x 5 ROLES = 865 COMBINATIONS ---');
  assert(OFFICIAL_173_CHAMPIONS.length === 173, `OFFICIAL_173_CHAMPIONS contains exactly 173 champions (got ${OFFICIAL_173_CHAMPIONS.length})`);

  let combinationsTested = 0;
  for (const champ of OFFICIAL_173_CHAMPIONS) {
    const caps = getChampionCapabilities(champ.id);
    const laneProf = getChampionLaneProfile(champ.id);
    const codex = getChampionCodexDetails(champ);

    assert(Boolean(caps && typeof caps.attackRange === 'number' && caps.damageProfile), `${champ.id} has valid ChampionCapabilities`);
    assert(Boolean(laneProf && laneProf.earlyPressure && laneProf.waveclear), `${champ.id} has valid ChampionLaneProfile`);
    assert(
      Boolean(
        codex &&
        codex.championId.toLowerCase() === champ.id.toLowerCase() &&
        codex.stats &&
        codex.abilities &&
        codex.abilities.passive?.name &&
        codex.abilities.q?.name &&
        codex.abilities.w?.name &&
        codex.abilities.e?.name &&
        codex.abilities.r?.name
      ),
      `${champ.id} has authentic non-fallback CodexDetails`
    );

    for (const role of ALL_ROLES) {
      const viability = getRoleViabilityAssessment(champ.id, role, champ.tags);
      assert(Boolean(viability && viability.tier && viability.label && Number.isFinite(viability.flexScore)), `${champ.id} (${role}) has valid viability assessment`);

      const lane = calculateLaneValue({
        ally: { championId: champ.id, role },
        opponent: { championId: 'Garen', role }
      });
      assert(
        Number.isFinite(lane.laneValue) && lane.laneValue >= 0 && lane.laneValue <= 100 && Boolean(lane.laneVerdict),
        `${champ.id} (${role}) calculateLaneValue finite in [0,100]`
      );

      const comp = evaluateCompositionValue({
        allyTeam: [{ championId: champ.id, role, roleConfirmed: true }],
        enemyTeam: [{ championId: 'Garen', role, roleConfirmed: true }]
      });
      assert(
        Number.isFinite(comp.compositionValue) && comp.compositionValue >= 0 && comp.compositionValue <= 100,
        `${champ.id} (${role}) evaluateCompositionValue finite in [0,100]`
      );

      combinationsTested++;
    }
  }
  assert(combinationsTested === 865, `Verified all 865 champion x role combinations (got ${combinationsTested})`);
  console.log(`  [PASS] 173/173 champions & 865/865 role combinations verified without errors or NaN.`);
}

function runSection2MechanicalPrecision() {
  console.log('\n--- SECTION 2: MECHANICAL PRECISION & INTERACTION FAMILIES ---');

  // Displacement vs Anti-displacement: Gragas vs Poppy
  const gragas = getChampionCapabilities('Gragas');
  const poppy = getChampionCapabilities('Poppy');
  const cass = getChampionCapabilities('Cassiopeia');
  assert(!gragas.crowdControl.createsAntiDashZone && !gragas.crowdControl.hasGrounding, 'Gragas does NOT have anti-dash zone or grounding');
  assert(Boolean(gragas.crowdControl.hasDisengagePeel), 'Gragas has disengage/peel knockback');
  assert(Boolean(poppy.crowdControl.createsAntiDashZone), 'Poppy has createsAntiDashZone');
  assert(Boolean(cass.crowdControl.hasGrounding), 'Cassiopeia has grounding');

  // Transform dynamic ranges: Gnar & Jayce
  const gnar = getChampionCapabilities('Gnar');
  const jayce = getChampionCapabilities('Jayce');
  assert(
    Boolean(gnar.attackProfile && gnar.attackProfile.earlyRange >= 400 && !gnar.attackProfile.isMeleeEarly && gnar.attackProfile.isMeleeTeamfight),
    'Gnar tracks ranged early form vs melee Mega Gnar teamfight form'
  );
  assert(
    Boolean(jayce.attackProfile && jayce.attackProfile.earlyRange >= 450 && !jayce.attackProfile.isMeleeEarly),
    'Jayce tracks ranged cannon early range'
  );

  // %HP vs True damage distinction
  const brand = getChampionCapabilities('Brand');
  const vayne = getChampionCapabilities('Vayne');
  assert(brand.offensive.hasPercentMaxHp && !brand.damageProfile.dealsTrue, 'Brand has %HP magic damage WITHOUT true damage');
  assert(vayne.offensive.hasPercentMaxHp && vayne.damageProfile.dealsTrue, 'Vayne has %HP true damage');

  // Dash vs Blink vs Linear Charge
  const ezreal = getChampionCapabilities('Ezreal');
  const sion = getChampionCapabilities('Sion');
  assert(ezreal.mobility.hasBlinks && !ezreal.mobility.hasDashes, 'Ezreal E is blink, not dash');
  assert(Boolean(sion.mobility.hasLinearCharge), 'Sion R is linear charge');

  // Generalized mechanical interactions across key pairs
  const pairs: { a: string; b: string; side: 'ALLY' | 'ENEMY'; expectMatch: (types: string[]) => boolean; desc: string }[] = [
    { a: 'Sivir', b: 'Malphite', side: 'ENEMY', expectMatch: t => t.includes('SPELL_SHIELD_COUNTER'), desc: 'Spell shield vs major engage ult' },
    { a: 'Teemo', b: 'Vayne', side: 'ENEMY', expectMatch: t => t.includes('BLIND_ANTI_ATTACK') || t.includes('BASIC_ATTACK_DENIAL'), desc: 'Blind vs basic-attack hypercarry' },
    { a: 'Olaf', b: 'Malzahar', side: 'ENEMY', expectMatch: t => t.includes('CC_IMMUNITY_COUNTER'), desc: 'CC immunity vs suppression' },
    { a: 'Poppy', b: 'Yasuo', side: 'ENEMY', expectMatch: t => t.includes('GROUNDING_ANTI_DASH') || t.includes('MOBILITY_COUNTER'), desc: 'Anti-dash zone vs high-dash' },
    { a: 'Yasuo', b: 'MissFortune', side: 'ENEMY', expectMatch: t => t.includes('PROJECTILE_INTERCEPTION'), desc: 'Projectile wall vs channeled projectile ult' },
    { a: 'Kayle', b: 'Darius', side: 'ENEMY', expectMatch: t => t.includes('INVULNERABILITY_BURST_COUNTER'), desc: 'Invulnerability vs delayed execute' },
    { a: 'TwistedFate', b: 'Akali', side: 'ENEMY', expectMatch: t => t.includes('TRUE_SIGHT_STEALTH_REVEAL'), desc: 'True sight vs stealth' },
    { a: 'Soraka', b: 'Katarina', side: 'ENEMY', expectMatch: t => t.includes('SILENCE_CHANNEL_INTERRUPT') || t.includes('CHANNEL_INTERRUPT'), desc: 'Silence/interrupt vs channeled ult' },
    { a: 'Trundle', b: 'Ornn', side: 'ENEMY', expectMatch: t => t.includes('RESISTANCE_SHRED_TANK') || t.includes('TANK_BUSTING_COUNTER'), desc: 'Resistance shred vs tank' },
    { a: 'Kled', b: 'Aatrox', side: 'ENEMY', expectMatch: t => t.includes('ANTI_HEAL_COUNTER'), desc: 'Anti-heal vs drain fighter' },
    { a: 'Blitzcrank', b: 'Sett', side: 'ENEMY', expectMatch: t => t.includes('SHIELD_BREAK_COUNTER'), desc: 'Shield break vs heavy shielder' },
    { a: 'Caitlyn', b: 'Vayne', side: 'ENEMY', expectMatch: t => t.includes('RANGE_SPACING_ADVANTAGE'), desc: 'Range & spacing advantage' },
    { a: 'Braum', b: 'Lucian', side: 'ALLY', expectMatch: t => t.includes('CONCUSSIVE_STACKING_SYNERGY') || t.includes('RAPID_ON_HIT_SYNERGY'), desc: 'Rapid on-hit / passive stacking synergy' }
  ];

  for (const p of pairs) {
    const res = evaluateAllMechanicalInteractions(findChamp(p.a), findChamp(p.b), p.side);
    const types = res.map(r => r.interactionType);
    assert(res.length > 0 && p.expectMatch(types), `${p.a} vs ${p.b} (${p.side}) detects ${p.desc} (got: ${types.join(', ')})`);
    assert(res.every(r => typeof r.description === 'string' && r.description.length > 10), `${p.a} vs ${p.b} has non-empty descriptions`);
  }
  console.log(`  [PASS] All mechanical precision & ${pairs.length} interaction family invariants verified.`);
}

function runSection3WinConditions() {
  console.log('\n--- SECTION 3: WIN CONDITIONS WITH PREREQUISITES (POSITIVE & NEGATIVE) ---');

  // Positive: Full Front-to-Back + Protect-the-Hypercarry composition
  const fullFrontToBack = evaluateCompositionValue({
    allyTeam: [
      { championId: 'Ornn', role: 'TOP', roleConfirmed: true },
      { championId: 'Sejuani', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Orianna', role: 'MID', roleConfirmed: true },
      { championId: 'Jinx', role: 'ADC', roleConfirmed: true },
      { championId: 'Lulu', role: 'SUPPORT', roleConfirmed: true }
    ],
    enemyTeam: [
      { championId: 'Renekton', role: 'TOP', roleConfirmed: true },
      { championId: 'LeeSin', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Ahri', role: 'MID', roleConfirmed: true },
      { championId: 'Lucian', role: 'ADC', roleConfirmed: true },
      { championId: 'Nautilus', role: 'SUPPORT', roleConfirmed: true }
    ]
  });

  const hasFrontOrProtect = (fullFrontToBack.detailedPlans || []).some(
    w => (w.winCondition === 'FRONT_TO_BACK_TEAMFIGHT' || w.winCondition === 'PROTECT_THE_HYPERCARRY') && w.realizable
  );
  assert(hasFrontOrProtect, 'Full Ornn/Sejuani/Orianna/Jinx/Lulu realizes Front-to-Back or Protect-the-Hypercarry');

  // Negative: Lone hypercarry Jinx with 4 unknown slots must NOT assert realizable Protect-the-Hypercarry
  const loneHypercarry = evaluateCompositionValue({
    allyTeam: [{ championId: 'Jinx', role: 'ADC', roleConfirmed: true }],
    enemyTeam: [{ championId: 'Caitlyn', role: 'ADC', roleConfirmed: true }]
  });
  const protectOnLone = (loneHypercarry.detailedPlans || []).find(w => w.winCondition === 'PROTECT_THE_HYPERCARRY');
  assert(!protectOnLone || !protectOnLone.realizable, 'Lone Jinx does NOT falsely claim realizable PROTECT_THE_HYPERCARRY without peel/enchanter');
  assert(loneHypercarry.winConditionState === 'UNRESOLVED', '1-pick partial draft sets winConditionState = UNRESOLVED');

  // Negative: Lone split-pusher Fiora without team waveclear/disengage does NOT claim STRONG realizable split push
  const loneSplit = evaluateCompositionValue({
    allyTeam: [{ championId: 'Fiora', role: 'TOP', roleConfirmed: true }],
    enemyTeam: [{ championId: 'Sion', role: 'TOP', roleConfirmed: true }]
  });
  const splitOnLone = (loneSplit.detailedPlans || []).find(w => w.winCondition === 'SPLIT_PUSH_PRESSURE');
  assert(!splitOnLone || splitOnLone.status !== 'STRONG', 'Lone Fiora cannot reach STRONG SPLIT_PUSH_PRESSURE without waveclear/disengage support');

  // Negative: High CC without burst/followup team (pure defensive peel/utility) shouldn't emit STRONG WOMBO_COMBO
  const lowBurstTeam = evaluateCompositionValue({
    allyTeam: [
      { championId: 'Braum', role: 'TOP', roleConfirmed: true },
      { championId: 'Ivern', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Zilean', role: 'MID', roleConfirmed: true },
      { championId: 'Ashe', role: 'ADC', roleConfirmed: true },
      { championId: 'Janna', role: 'SUPPORT', roleConfirmed: true }
    ],
    enemyTeam: [
      { championId: 'Garen', role: 'TOP', roleConfirmed: true },
      { championId: 'Viego', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Syndra', role: 'MID', roleConfirmed: true },
      { championId: 'KaiSa', role: 'ADC', roleConfirmed: true },
      { championId: 'Thresh', role: 'SUPPORT', roleConfirmed: true }
    ]
  });
  const womboLowBurst = (lowBurstTeam.detailedPlans || []).find(w => w.winCondition === 'WOMBO_COMBO');
  assert(!womboLowBurst || womboLowBurst.status !== 'STRONG', 'Defensive peel comp without AoE engage burst is NOT labeled STRONG WOMBO_COMBO');

  console.log('  [PASS] Positive and negative win-condition prerequisite checks verified.');
}

function runSection4PartialAndHiddenRegressions() {
  console.log('\n--- SECTION 4: PARTIAL DRAFT & HIDDEN ROLE REGRESSIONS ---');

  // Regression A: Blue Aurora vs Red Poppy JUNGLE (user picks Poppy JUNGLE)
  const poppyPartial: DraftState = {
    bluePicks: [
      { championId: 'Aurora', role: 'MID', isAssigned: true },
      { championId: null, role: 'TOP', isAssigned: false },
      { championId: null, role: 'JUNGLE', isAssigned: false },
      { championId: null, role: 'ADC', isAssigned: false },
      { championId: null, role: 'SUPPORT', isAssigned: false }
    ],
    redPicks: [
      { championId: null, role: 'TOP', isAssigned: false },
      { championId: 'Poppy', role: 'JUNGLE', isAssigned: true },
      { championId: null, role: 'MID', isAssigned: false },
      { championId: null, role: 'ADC', isAssigned: false },
      { championId: null, role: 'SUPPORT', isAssigned: false }
    ],
    blueBans: [],
    redBans: [],
    turnIndex: 7,
    playerSide: 'RED'
  };
  const poppyEv = buildDraftEvidencePackage(poppyPartial, 'Poppy', 'JUNGLE', OFFICIAL_173_CHAMPIONS, 'Consolidar presencia temprana en jungla.');
  assert(poppyEv.compositionEvidence.winConditionState === 'UNRESOLVED', '1v1 partial draft keeps winConditionState UNRESOLVED');
  assert(poppyEv.scoreAuthority.engineCompositionValue >= 45 && poppyEv.scoreAuthority.engineCompositionValue <= 65, `Partial draft Poppy JUNGLE composition score not harshly penalized (got ${poppyEv.scoreAuthority.engineCompositionValue})`);
  const confirmed = (poppyEv.compositionEvidence.confirmedAspects || []).join(' ');
  assert(!/daño verdadero|porcentual/i.test(confirmed), 'Aurora-only enemy does NOT emit confirmed true/%HP frontline negation');

  // Regression B: Xin Zhao TOP + Gragas MID vs Alistar + Aphelios (hidden enemy roles)
  const hiddenEnemyDraft: DraftState = {
    bluePicks: [
      { championId: 'XinZhao', role: 'TOP', isAssigned: true },
      { championId: 'Gragas', role: 'MID', isAssigned: true },
      { championId: null, role: 'JUNGLE', isAssigned: false },
      { championId: null, role: 'ADC', isAssigned: false },
      { championId: null, role: 'SUPPORT', isAssigned: false }
    ],
    redPicks: [
      { championId: 'Alistar', role: null, isAssigned: false },
      { championId: 'Aphelios', role: null, isAssigned: false },
      { championId: null, role: null, isAssigned: false },
      { championId: null, role: null, isAssigned: false },
      { championId: null, role: null, isAssigned: false }
    ],
    blueBans: [],
    redBans: [],
    turnIndex: 8,
    playerSide: 'BLUE'
  };
  const hiddenEv = buildDraftEvidencePackage(hiddenEnemyDraft, 'Gragas', 'MID', OFFICIAL_173_CHAMPIONS, 'Asegura un campeón flexible ante carriles ocultos.');
  assert(!hiddenEv.laneEvidence.isOpponentRevealed && hiddenEv.laneEvidence.directOpponent === null, 'Hidden enemy roles (isAssigned=false) NEVER fabricate a direct opponent for Gragas MID');
  assert(hiddenEv.damageContribution?.championContribution.primaryStyle === 'MAGIC' && !hiddenEv.damageContribution?.championContribution.isHybridChampion, 'Gragas individual damage is MAGIC and NOT hybrid');
  assert(hiddenEv.damageContribution?.compositionContribution.distributionType === 'DUAL_PHYSICAL_MAGIC', 'Xin Zhao + Gragas composition damage is DUAL_PHYSICAL_MAGIC');

  console.log('  [PASS] Partial draft and hidden-role regressions verified.');
}

function runSection5BanAndNoHindsight() {
  console.log('\n--- SECTION 5: BAN CLASSIFICATIONS & CHRONOLOGICAL NO-HINDSIGHT SNAPSHOT ---');

  // Create a 20-turn complete draft where Blue picked MID/ADC/SUPPORT in Phase 1 and TOP/JUNGLE in Phase 2
  const completeState: DraftState = {
    bluePicks: [
      { championId: 'Ornn', role: 'TOP', isAssigned: true, pickNumber: 17 },
      { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true, pickNumber: 19 },
      { championId: 'Orianna', role: 'MID', isAssigned: true, pickNumber: 6 },
      { championId: 'Jinx', role: 'ADC', isAssigned: true, pickNumber: 9 },
      { championId: 'Lulu', role: 'SUPPORT', isAssigned: true, pickNumber: 10 }
    ],
    redPicks: [
      { championId: 'Fiora', role: 'TOP', isAssigned: true, pickNumber: 16 },
      { championId: 'Viego', role: 'JUNGLE', isAssigned: true, pickNumber: 7 },
      { championId: 'Sylas', role: 'MID', isAssigned: true, pickNumber: 8 },
      { championId: 'KaiSa', role: 'ADC', isAssigned: true, pickNumber: 11 },
      { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true, pickNumber: 18 }
    ],
    blueBans: ['Malphite', 'Yasuo', 'Poppy', 'Camille', 'Thresh'],
    redBans: ['LeBlanc', 'Kassadin', 'Rell', 'Gwen', 'Braum'],
    turnIndex: 20,
    playerSide: 'BLUE'
  };

  // Turn 1 (Phase 1 ban): zero picks must exist in snapshot!
  const snapT1 = buildBoardStateAtTurn(completeState, 1);
  assert(snapT1.bluePicks.length === 0 && snapT1.redPicks.length === 0, 'Phase 1 ban snapshot (T1) contains 0 future picks');
  assert(snapT1.blueBans.length === 1 && snapT1.redBans.length === 0, 'Phase 1 ban snapshot (T1) only sees B1 ban');

  // Turn 12 (Phase 2 ban): Blue had Orianna(6), Jinx(9), Lulu(10); Ornn(17) and Sejuani(19) must NOT leak!
  const snapT12 = buildBoardStateAtTurn(completeState, 12);
  const blueIdsT12 = snapT12.bluePicks.map(p => p.championId);
  assert(
    blueIdsT12.length === 3 &&
    blueIdsT12.includes('Orianna') &&
    blueIdsT12.includes('Jinx') &&
    blueIdsT12.includes('Lulu') &&
    !blueIdsT12.includes('Ornn') &&
    !blueIdsT12.includes('Sejuani'),
    `Turn 12 snapshot chronologically keeps Phase 1 picks (Orianna, Jinx, Lulu) without leaking Phase 2 Ornn/Sejuani (got: ${blueIdsT12.join(', ')})`
  );

  // Verify all 5 ban classifications
  const emptyState: DraftState = {
    bluePicks: ALL_ROLES.map(r => ({ championId: null, role: r, isAssigned: false })),
    redPicks: ALL_ROLES.map(r => ({ championId: null, role: r, isAssigned: false })),
    blueBans: [],
    redBans: [],
    turnIndex: 0,
    playerSide: 'BLUE'
  };

  // 1. PREVENTIVE (Phase 1 priority/flex anchor)
  const preventiveBan = evaluateContextualBan({
    bannedChampId: 'Maokai',
    turnIndex: 0,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: emptyState,
    allChampions: OFFICIAL_173_CHAMPIONS
  });
  assert(preventiveBan.classification === 'PREVENTIVE', `Early flex Maokai ban classified as PREVENTIVE (got ${preventiveBan.classification})`);

  // 2. COMFORT_EXCLUSION (Phase 1 niche non-priority comfort target)
  const comfortBan = evaluateContextualBan({
    bannedChampId: 'Nasus',
    turnIndex: 0,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: emptyState,
    allChampions: OFFICIAL_173_CHAMPIONS,
    comfortTargets: ['Nasus']
  });
  assert(comfortBan.classification === 'COMFORT_EXCLUSION', `Comfort Nasus ban classified as COMFORT_EXCLUSION (got ${comfortBan.classification})`);

  // 3. LOW_EFFICIENCY (Phase 2 targeting role already filled by enemy: Red already locked ADC KaiSa, banning niche ADC Jhin or filled-role champion)
  const phase2FilledRoleState: DraftState = {
    bluePicks: [
      { championId: 'Garen', role: 'TOP', isAssigned: true },
      { championId: 'Amumu', role: 'JUNGLE', isAssigned: true },
      { championId: 'Ahri', role: 'MID', isAssigned: true }
    ],
    redPicks: [
      { championId: 'KaiSa', role: 'ADC', isAssigned: true },
      { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true },
      { championId: 'Orianna', role: 'MID', isAssigned: true }
    ],
    blueBans: ['A', 'B', 'C'],
    redBans: ['D', 'E', 'F'],
    turnIndex: 12,
    playerSide: 'BLUE'
  };
  const lowEffBan = evaluateContextualBan({
    bannedChampId: 'Sivir',
    turnIndex: 12,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: phase2FilledRoleState,
    allChampions: OFFICIAL_173_CHAMPIONS
  });
  assert(lowEffBan.classification === 'LOW_EFFICIENCY', `Ban targeting already-locked enemy ADC role classified as LOW_EFFICIENCY (got ${lowEffBan.classification})`);

  // 4. DIRECT_THREAT (Phase 2 banning Poppy when Red still has JUNGLE/TOP open and Blue has dashes like Yasuo + LeeSin)
  const phase2ThreatState: DraftState = {
    bluePicks: [
      { championId: 'Yasuo', role: 'MID', isAssigned: true },
      { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true },
      { championId: 'Lucian', role: 'ADC', isAssigned: true }
    ],
    redPicks: [
      { championId: 'Orianna', role: 'MID', isAssigned: true },
      { championId: 'Jinx', role: 'ADC', isAssigned: true },
      { championId: 'Thresh', role: 'SUPPORT', isAssigned: true }
    ],
    blueBans: [],
    redBans: [],
    turnIndex: 13,
    playerSide: 'BLUE'
  };
  const directThreatBan = evaluateContextualBan({
    bannedChampId: 'Poppy',
    turnIndex: 13,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: phase2ThreatState,
    allChampions: OFFICIAL_173_CHAMPIONS
  });
  assert(directThreatBan.classification === 'DIRECT_THREAT', `Poppy ban against Yasuo/LeeSin with Red TOP/JUNGLE open classified as DIRECT_THREAT (got ${directThreatBan.classification})`);

  // 5. SYNERGY_DENIAL (Phase 2 banning Yasuo when Red has Malphite + Sejuani knockup combo and Blue has melee fighters without projectile threats)
  const phase2SynergyState: DraftState = {
    bluePicks: [
      { championId: 'Garen', role: 'TOP', isAssigned: true },
      { championId: 'Udyr', role: 'JUNGLE', isAssigned: true },
      { championId: 'Alistar', role: 'SUPPORT', isAssigned: true }
    ],
    redPicks: [
      { championId: 'Malphite', role: 'TOP', isAssigned: true },
      { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true },
      { championId: 'MissFortune', role: 'ADC', isAssigned: true }
    ],
    blueBans: [],
    redBans: [],
    turnIndex: 13,
    playerSide: 'BLUE'
  };
  const synergyDenialBan = evaluateContextualBan({
    bannedChampId: 'Yasuo',
    turnIndex: 13,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: phase2SynergyState,
    allChampions: OFFICIAL_173_CHAMPIONS
  });
  assert(
    synergyDenialBan.classification === 'SYNERGY_DENIAL',
    `Yasuo ban denying Malphite/Sejuani knockup combo strictly classified as SYNERGY_DENIAL (got ${synergyDenialBan.classification})`
  );

  console.log('  [PASS] Chronological ban snapshot and contextual ban classifications verified.');
}

function runSection6All15Scenarios() {
  console.log('\n--- SECTION 6: ALL 15 CANONICAL SCENARIO ARCHETYPES & CONSISTENCY ---');
  assert(CANONICAL_SCENARIO_ARCHETYPES.length === 15, `Exactly 15 canonical scenario archetypes defined (got ${CANONICAL_SCENARIO_ARCHETYPES.length})`);

  for (const arch of CANONICAL_SCENARIO_ARCHETYPES) {
    for (const side of ['BLUE', 'RED'] as const) {
      const sc = createPristineTacticalScenario(OFFICIAL_173_CHAMPIONS, side, arch.id, 'PICK');
      const check = validateScenarioConsistency(sc);
      assert(check.isValid, `Pristine scenario ${arch.id} (${side}) passes validateScenarioConsistency (errors: ${check.errors.join('; ')})`);
      const sidePicks = side === 'BLUE' ? sc.initialState.bluePicks : sc.initialState.redPicks;
      assert(
        Boolean(sc.targetRole && !sidePicks.some(p => p.role === sc.targetRole)),
        `Pristine scenario ${arch.id} (${side}) keeps targetRole ${sc.targetRole} open`
      );
    }
  }

  // Adversarial invalid scenario rejection: Blue already locked AurelionSol MID + objective demands MID counter
  const brokenScenario: DraftScenario = {
    id: 'broken-aurelion-mid',
    archetype: 'off-meta-counter',
    title: 'Invalid Mid Scenario',
    description: 'Broken scenario test',
    goal: 'Lock in a high-utility MID counter that disrupts Red side unconventional pocket pick.',
    decisionType: 'PICK',
    decisionPhase: 'MID',
    targetTurnIndex: 9,
    targetRole: 'MID',
    targetEnemyRole: 'MID',
    targetEnemyChampionId: 'Akshan',
    playerSide: 'BLUE',
    initialState: {
      bluePicks: [
        { championId: 'AurelionSol', role: 'MID' },
        { championId: 'LeeSin', role: 'JUNGLE' },
        { championId: 'Jinx', role: 'ADC' }
      ],
      redPicks: [
        { championId: 'Akshan', role: 'TOP' },
        { championId: 'Sejuani', role: 'JUNGLE' },
        { championId: 'Orianna', role: 'MID' }
      ],
      blueBans: ['Syndra', 'Ahri', 'Thresh'],
      redBans: ['LeBlanc', 'Vi', 'Nautilus'],
      currentTurn: 'BLUE'
    }
  };

  const invalidRes = validateScenarioConsistency(brokenScenario);
  assert(!invalidRes.isValid && invalidRes.errors.length >= 2, 'Broken scenario (occupied Blue MID + mismatched Akshan TOP) is REJECTED');
  const repaired = ensureScenarioConsistency(brokenScenario, OFFICIAL_173_CHAMPIONS);
  const repairedCheck = validateScenarioConsistency(repaired);
  assert(repairedCheck.isValid, 'ensureScenarioConsistency produces a 100% valid repaired/regenerated scenario');

  // Candidate explanation cross-lane contamination rejection
  const crossLaneReject = validateCandidateMatchupExplanation(
    {
      championId: 'Malphite',
      reasoning: 'Great armor scaling while easily dealing with the enemy Akshan top.',
      countersWhat: 'Akshan top'
    },
    'MID',
    [{ championId: 'Akshan', role: 'TOP' }, { championId: 'Orianna', role: 'MID' }]
  );
  assert(!crossLaneReject.isValid, 'Candidate reasoning for Malphite MID citing enemy Akshan TOP as direct matchup is REJECTED');

  console.log('  [PASS] All 15 archetypes (Blue & Red = 30 scenarios) + invalid rejection/repair verified.');
}

function runSection7ConfidenceAndLearning() {
  console.log('\n--- SECTION 7: EVALUATION CONFIDENCE DECOUPLING & LONGITUDINAL LEARNING GATING ---');

  // Compare confidence on 1v0 partial blind draft vs 5v5 complete draft
  const earlyState: DraftState = {
    bluePicks: [
      { championId: 'Orianna', role: 'MID', isAssigned: true },
      { championId: null, role: 'TOP', isAssigned: false },
      { championId: null, role: 'JUNGLE', isAssigned: false },
      { championId: null, role: 'ADC', isAssigned: false },
      { championId: null, role: 'SUPPORT', isAssigned: false }
    ],
    redPicks: ALL_ROLES.map(r => ({ championId: null, role: r, isAssigned: false })),
    blueBans: [],
    redBans: [],
    turnIndex: 6,
    playerSide: 'BLUE'
  };
  const completeState: DraftState = {
    bluePicks: [
      { championId: 'Ornn', role: 'TOP', isAssigned: true },
      { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true },
      { championId: 'Orianna', role: 'MID', isAssigned: true },
      { championId: 'Jinx', role: 'ADC', isAssigned: true },
      { championId: 'Lulu', role: 'SUPPORT', isAssigned: true }
    ],
    redPicks: [
      { championId: 'Renekton', role: 'TOP', isAssigned: true },
      { championId: 'Viego', role: 'JUNGLE', isAssigned: true },
      { championId: 'Sylas', role: 'MID', isAssigned: true },
      { championId: 'Lucian', role: 'ADC', isAssigned: true },
      { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true }
    ],
    blueBans: ['A', 'B', 'C', 'D', 'E'],
    redBans: ['F', 'G', 'H', 'I', 'J'],
    turnIndex: 20,
    playerSide: 'BLUE'
  };

  const earlyEv = buildDraftEvidencePackage(earlyState, 'Orianna', 'MID', OFFICIAL_173_CHAMPIONS, 'Blind pick');
  const completeEv = buildDraftEvidencePackage(completeState, 'Orianna', 'MID', OFFICIAL_173_CHAMPIONS, 'Complete draft');
  assert(Boolean(earlyEv.confidence && completeEv.confidence), 'Both packages provide decoupled confidence');
  assert(
    earlyEv.confidence!.score < completeEv.confidence!.score,
    `Partial blind draft confidence (${earlyEv.confidence!.score}%) < complete 5v5 confidence (${completeEv.confidence!.score}%)`
  );
  assert(
    earlyEv.confidence!.level !== 'HIGH' && completeEv.confidence!.level === 'HIGH',
    `Partial draft confidence is ${earlyEv.confidence!.level} (not HIGH), complete draft is ${completeEv.confidence!.level}`
  );

  // Longitudinal learning < 8 decisions gating
  const makeRecord = (i: number, champ: string, blindspot: string): TacticalDecisionRecord => ({
    id: `rec-${i}`,
    timestamp: new Date(2026, 0, i + 1).toISOString(),
    scenarioId: `sc-${i}`,
    archetype: 'blind-pick-safety',
    turnIndex: 6,
    decisionType: 'PICK',
    side: 'BLUE',
    championId: champ,
    role: 'MID',
    boardStateSnapshot: { bluePicks: [], redPicks: [], blueBans: [], redBans: [], turnIndex: 6 },
    score: 72,
    laneValue: 45,
    compositionValue: 68,
    verdict: 'SOLID',
    missedBlindspot: blindspot,
    strategicConcept: 'Blind pick stability'
  });

  const smallSample = Array.from({ length: 7 }, (_, i) => makeRecord(i, 'Orianna', 'Falta daño mágico'));
  const smallSummary = generateLongitudinalLearningSummary(smallSample);
  assert(
    !smallSummary.sufficientSampleAvailable && (smallSummary.behavioralPatterns?.length ?? 0) === 0,
    'Longitudinal summary with 7 decisions (< 8) suppresses behavioral patterns and marks sample insufficient'
  );

  const validSample = Array.from({ length: 10 }, (_, i) => makeRecord(i, 'Orianna', 'Desequilibrio de daño físico/mágico'));
  const validSummary = generateLongitudinalLearningSummary(validSample);
  assert(
    validSummary.sufficientSampleAvailable && (validSummary.behavioralPatterns?.length ?? 0) >= 2,
    `Longitudinal summary with 10 decisions (>= 8) emits factual behavioral patterns (got ${validSummary.behavioralPatterns?.length})`
  );

  console.log('  [PASS] EvaluationConfidence decoupling and 8-decision sample gating verified.');
}

function main() {
  console.log('=== PHASE 7: DRAFTMASTER EVOLUTION ADVERSARIAL VERIFICATION SUITE ===');
  runSection1Roster865();
  runSection2MechanicalPrecision();
  runSection3WinConditions();
  runSection4PartialAndHiddenRegressions();
  runSection5BanAndNoHindsight();
  runSection6All15Scenarios();
  runSection7ConfidenceAndLearning();
  console.log(`\n🎉 ALL ${passedAssertions}/${totalAssertions} ADVERSARIAL EVOLUTION ASSERTIONS PASSED!`);
}

main();
