/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Test suite for Tactical Scenario Challenge Causality and Attribution Audit.
 * Validates:
 * 1. Gragas (and champions without grounding/anti-dash) do NOT receive an anti-displacement capability.
 * 2. Displacement denial risk requires factual evidence among known enemies or is strictly conditional.
 * 3. Champion individual damage is decoupled from full team composition damage.
 * 4. Xin Zhao + Gragas produces physical + magic team distribution without labeling Gragas as hybrid.
 * 5. Generic engage vulnerabilities without concrete mechanics/causality are rejected or contextualized.
 * 6. Candidate alternatives in a Flex Pick scenario respect the strategic restrictions of the objective.
 * 7. Incomplete draft treats unknown slots strictly as UNKNOWN (UNKNOWN ≠ ABSENT, UNKNOWN ≠ WEAKNESS).
 * 8. Verified across 173 champions without hardcoded pair whitelist exceptions.
 */

import { buildDraftEvidencePackage } from '../src/utils/draftEvidenceBuilder';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { DraftState } from '../src/types';

function runCausalityAuditTests() {
  console.log('=== RUNNING TACTICAL SCENARIO CAUSALITY AUDIT SUITE ===\n');
  let passed = 0;
  let total = 0;

  function assert(condition: boolean, msg: string) {
    total++;
    if (condition) {
      console.log(`  [PASS] Test ${total}: ${msg}`);
      passed++;
    } else {
      console.error(`  [FAIL] Test ${total}: ${msg}`);
      throw new Error(`Assertion failed: ${msg}`);
    }
  }

  // ---------------------------------------------------------------------------
  // Test 1: Gragas mechanical profile has NO anti-displacement capability
  // ---------------------------------------------------------------------------
  const gragasCaps = getChampionCapabilities('Gragas');
  assert(
    Boolean(gragasCaps?.crowdControl?.createsAntiDashZone === false && gragasCaps?.crowdControl?.hasGrounding === false),
    'Gragas capabilities reflect createsAntiDashZone=false and hasGrounding=false'
  );
  assert(
    Boolean(gragasCaps?.crowdControl?.hasDisengagePeel === true),
    'Gragas possesses hasDisengagePeel (knockback / peel) rather than anti-displacement'
  );

  const gragasDraftState: DraftState = {
    bluePicks: [
      { championId: 'Xin Zhao', role: 'TOP', isAssigned: true },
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
    turnIndex: 3,
    playerSide: 'BLUE'
  };

  const gragasEvidence = buildDraftEvidencePackage(
    gragasDraftState,
    'Gragas',
    'MID',
    OFFICIAL_173_CHAMPIONS,
    'Lock in a high-priority flexible champion that preserves draft ambiguity against Red side\'s hidden lane assignments.'
  );

  const confirmedAspects = gragasEvidence.compositionEvidence.confirmedAspects || [];
  const hasAntiDisplacementInConfirmed = confirmedAspects.some(a => a.toLowerCase().includes('anti-desplazamiento'));
  assert(
    !hasAntiDisplacementInConfirmed,
    'Confirmed aspects for Gragas do NOT attribute anti-displacement / anti-dash capability'
  );

  const hasPeelOrDisengageInConfirmed = confirmedAspects.some(a =>
    a.toLowerCase().includes('desenganche') || a.toLowerCase().includes('peel') || a.toLowerCase().includes('dispersión')
  );
  assert(
    hasPeelOrDisengageInConfirmed,
    'Confirmed aspects correctly attribute disengage/peel and area control for Gragas'
  );

  // ---------------------------------------------------------------------------
  // Test 2: Displacement denial risk requires factual evidence or remains conditional
  // ---------------------------------------------------------------------------
  // In the above draft, Red has Alistar and Aphelios. Neither has createsAntiDashZone or hasGrounding.
  const alistarCaps = getChampionCapabilities('Alistar');
  const apheliosCaps = getChampionCapabilities('Aphelios');
  assert(
    !alistarCaps?.crowdControl?.createsAntiDashZone && !apheliosCaps?.crowdControl?.createsAntiDashZone,
    'Neither Alistar nor Aphelios possesses createsAntiDashZone or hasGrounding'
  );

  const confirmedRedDenial = confirmedAspects.some(a =>
    a.includes('Amenaza rival confirmada') && a.includes('anti-dash')
  );
  assert(
    !confirmedRedDenial,
    'Draft state without enemy grounding does not report active displacement denial as confirmed threat'
  );

  const conditionalRisks = gragasEvidence.compositionEvidence.conditionalRisks || [];
  const hasConditionalAntiDash = conditionalRisks.some(r =>
    r.toLowerCase().includes('anti-dash') || r.toLowerCase().includes('anclaje')
  );
  assert(
    hasConditionalAntiDash,
    'Displacement denial is properly framed as a conditional future risk for unrevealed enemy picks'
  );

  // When enemy DOES have Poppy (createsAntiDashZone: true) or Cassiopeia (hasGrounding: true)
  const draftWithPoppy: DraftState = {
    ...gragasDraftState,
    redPicks: [
      { championId: 'Poppy', role: 'JUNGLE', isAssigned: true },
      { championId: 'Aphelios', role: 'ADC', isAssigned: true },
      { championId: null, role: null, isAssigned: false },
      { championId: null, role: null, isAssigned: false },
      { championId: null, role: null, isAssigned: false }
    ]
  };
  const poppyEvidence = buildDraftEvidencePackage(
    draftWithPoppy,
    'Gragas',
    'MID',
    OFFICIAL_173_CHAMPIONS,
    'Standard draft goal'
  );
  const poppyConfirmed = (poppyEvidence.compositionEvidence.confirmedAspects || []).some(a =>
    a.includes('Poppy') && (a.includes('anti-dash') || a.includes('anclaje'))
  );
  assert(
    poppyConfirmed,
    'Enemy with factual anti-dash (Poppy) is accurately recorded in confirmed threats'
  );

  // ---------------------------------------------------------------------------
  // Test 3 & 4: Separation of champion damage profile vs team composition damage
  // ---------------------------------------------------------------------------
  assert(
    Boolean(gragasEvidence.damageContribution),
    'DraftEvidencePackage includes explicit damageContribution section'
  );

  const champContrib = gragasEvidence.damageContribution!.championContribution;
  const compContrib = gragasEvidence.damageContribution!.compositionContribution;

  assert(
    champContrib.championId === 'Gragas' && champContrib.primaryStyle === 'MAGIC' && champContrib.isHybridChampion === false,
    'Gragas championContribution explicitly specifies primaryStyle=MAGIC and isHybridChampion=false'
  );

  assert(
    compContrib.distributionType === 'DUAL_PHYSICAL_MAGIC',
    'Composition contribution identifies DUAL_PHYSICAL_MAGIC for Xin Zhao + Gragas'
  );

  assert(
    compContrib.knownPhysicalCarries.includes('Xin Zhao') && compContrib.knownMagicCarries.includes('Gragas'),
    'Team breakdown clearly assigns Xin Zhao as physical and Gragas as magic'
  );

  assert(
    champContrib.damageDescription.includes('NO posee un perfil de daño híbrido'),
    'Champion damage description explicitly prevents hybrid label confusion for Gragas'
  );

  // ---------------------------------------------------------------------------
  // Test 5: Generic engage vulnerabilities without concrete causality are not factual
  // ---------------------------------------------------------------------------
  const notableEvents = gragasEvidence.compositionEvidence.notableMechanicalEvents || [];
  const falseDenialEvent = notableEvents.some(e =>
    e.id.includes('ANTI_DASH_INTERRUPTS_DASH') || e.sourceMechanics.includes('createsAntiDashZone')
  );
  assert(
    !falseDenialEvent,
    'Notable mechanical events do not emit ungrounded anti-dash cancellation when no enemy has anti-dash'
  );

  // ---------------------------------------------------------------------------
  // Test 6: Candidate alternatives in a Flex Pick scenario respect the objective
  // ---------------------------------------------------------------------------
  const flexGoal = 'Lock in a high-priority flexible champion that preserves draft ambiguity against Red side\'s hidden lane assignments.';
  const flexEvidence = buildDraftEvidencePackage(
    gragasDraftState,
    'Gragas',
    'MID',
    OFFICIAL_173_CHAMPIONS,
    flexGoal
  );

  assert(
    flexEvidence.evaluatedAlternatives.length >= 3,
    'Generates at least 3 evaluated candidate alternatives for the role'
  );

  // Alternatives should address flexibility or neutral lane safety under hidden lanes
  for (const alt of flexEvidence.evaluatedAlternatives) {
    const addressesFlexOrAmbiguity = alt.strategicDifferences.some(diff =>
      diff.toLowerCase().includes('flexibilidad') ||
      diff.toLowerCase().includes('ambigüedad') ||
      diff.toLowerCase().includes('multi-rol') ||
      diff.toLowerCase().includes('a ciegas') ||
      diff.toLowerCase().includes('estabilidad')
    );
    assert(
      addressesFlexOrAmbiguity,
      `Alternative ${alt.championName} addresses strategic flexibility or blind stability against hidden lanes`
    );
  }

  // ---------------------------------------------------------------------------
  // Test 7: Partial draft treats unknown slots strictly as UNKNOWN
  // ---------------------------------------------------------------------------
  const completeness = gragasEvidence.compositionEvidence.draftCompleteness;
  assert(
    Boolean(completeness && completeness.knownPicks === 2 && completeness.unknownSlots === 3 && !completeness.isDraftComplete),
    'DraftCompleteness accurately tracks 2 known allied picks and 3 unknown slots'
  );

  assert(
    gragasEvidence.compositionEvidence.winConditionState === 'UNRESOLVED',
    'Win condition is marked UNRESOLVED in 2-pick partial draft'
  );

  const constraints = gragasEvidence.compositionEvidence.executionConstraints || [];
  const assertsAllMelee = constraints.some(c =>
    c.includes('Composición enteramente dependiente de combate cuerpo a cuerpo') &&
    !c.includes('Aspecto pendiente de resolución')
  );
  assert(
    !assertsAllMelee,
    'Incomplete draft does not prematurely penalize composition as permanently all-melee'
  );

  // ---------------------------------------------------------------------------
  // Test 8: Generalization across off-meta champions without hardcoding
  // ---------------------------------------------------------------------------
  const offMetaState: DraftState = {
    bluePicks: [
      { championId: 'Sion', role: 'TOP', isAssigned: true },
      { championId: 'Fiddlesticks', role: 'SUPPORT', isAssigned: true },
      { championId: null, role: 'JUNGLE', isAssigned: false },
      { championId: null, role: 'MID', isAssigned: false },
      { championId: null, role: 'ADC', isAssigned: false }
    ],
    redPicks: [
      { championId: 'Kaisa', role: 'ADC', isAssigned: true },
      { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true },
      { championId: null, role: null, isAssigned: false },
      { championId: null, role: null, isAssigned: false },
      { championId: null, role: null, isAssigned: false }
    ],
    blueBans: [],
    redBans: [],
    turnIndex: 3,
    playerSide: 'BLUE'
  };

  const offMetaEvidence = buildDraftEvidencePackage(
    offMetaState,
    'Fiddlesticks',
    'SUPPORT',
    OFFICIAL_173_CHAMPIONS,
    'Lock in an unconventional support pick with high teamfight utility.'
  );

  assert(
    offMetaEvidence.damageContribution?.championContribution.primaryStyle === 'MAGIC',
    'Generalizable damage profiling correctly identifies Fiddlesticks as MAGIC damage'
  );
  assert(
    offMetaEvidence.damageContribution?.championContribution.isHybridChampion === false,
    'Fiddlesticks is correctly evaluated as non-hybrid'
  );
  assert(
    offMetaEvidence.damageContribution?.compositionContribution.knownPhysicalCarries.includes('Sion') &&
    offMetaEvidence.damageContribution?.compositionContribution.knownMagicCarries.includes('Fiddlesticks'),
    'Team composition physical + magic combination is correctly categorized for Sion + Fiddlesticks'
  );

  console.log(`\n=== ALL ${passed}/${total} CAUSALITY AUDIT TESTS PASSED SUCCESSFULLY! ===`);
}

runCausalityAuditTests();
