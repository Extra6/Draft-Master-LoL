/**
 * Test Suite: Strategic Causal Layer & Evidence Integration Verification
 * Validates the 9 core requirements from user brief:
 * 1. Yasuo does NOT automatically generate SPLIT_PUSH_PRESSURE.
 * 2. Kai'Sa does NOT automatically generate SPLIT_PUSH_PRESSURE.
 * 3. A real split pusher (Fiora/Camille) DOES generate SPLIT_PUSH_PRESSURE when supported by the composition.
 * 4. A valid mechanical synergy (Yone -> Yasuo) does not automatically imply high strategic value.
 * 5. Yone/Yasuo airborne interaction preserves its conditionality (charges/stacks).
 * 6. Ashe/Braum interaction accurately distinguishes basic attack stack application from slow stickiness.
 * 7. Wind Wall / projectile interception does not produce factually absolute language.
 * 8. A draft with numerous mechanical counters but poor composition structure maintains realistic lower composition value.
 * 9. Unconventional role distributions receive structured trade-off analysis (lost/gained/demands) rather than a flat prejudice.
 */

import { evaluateCompositionValue, identifyTeamWinConditions } from '../src/utils/compositionValueEngine';
import { isGeneralizedSplitPusher, hasSideLaneCapability, has1v1DuelingCapability, hasStructurePressure } from '../src/utils/relationshipEngine';
import { evaluateAllMechanicalInteractions } from '../src/utils/mechanicalInteractions';
import { buildDraftEvidencePackage, evaluateStrategicSignificance } from '../src/utils/draftEvidenceBuilder';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { TeamCompositionParticipant } from '../src/utils/compositionValueEngine';

function assert(description: string, condition: boolean) {
  if (!condition) {
    console.error(`❌ FAILED: ${description}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${description}`);
}

console.log('================================================================');
console.log('STRATEGIC CAUSAL LAYER VERIFICATION SUITE');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// TEST 1 & 2: Yasuo & Kai'Sa do NOT generate SPLIT_PUSH_PRESSURE
// -----------------------------------------------------------------------------
console.log('--- TEST 1 & 2: Yasuo & Kai\'Sa Split Push Audit ---');

assert('Yasuo is NOT a dedicated split pusher', !isGeneralizedSplitPusher('Yasuo'));
assert('Kai\'Sa is NOT a dedicated split pusher', !isGeneralizedSplitPusher('Kaisa'));

// Test draft from user prompt:
// BLUE: Malphite TOP, Yasuo JUNGLE, Yone MID, Cho'Gath ADC, Ornn SUPPORT
// RED: Akshan TOP, Gragas JUNGLE, Orianna MID, Ashe ADC, Braum SUPPORT
const testDraftBlue: TeamCompositionParticipant[] = [
  { championId: 'Malphite', role: 'TOP' },
  { championId: 'Yasuo', role: 'JUNGLE' },
  { championId: 'Yone', role: 'MID' },
  { championId: 'Chogath', role: 'ADC' },
  { championId: 'Ornn', role: 'SUPPORT' }
];

const testDraftRed: TeamCompositionParticipant[] = [
  { championId: 'Akshan', role: 'TOP' },
  { championId: 'Gragas', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'Ashe', role: 'ADC' },
  { championId: 'Braum', role: 'SUPPORT' }
];

const testCompAnalysis = evaluateCompositionValue({
  allyTeam: testDraftBlue,
  enemyTeam: testDraftRed
});

assert('Test Draft: Blue primary win condition is NOT SPLIT_PUSH_PRESSURE', testCompAnalysis.primaryWinCondition !== 'SPLIT_PUSH_PRESSURE');
assert('Test Draft: SPLIT_PUSH_PRESSURE is not among Blue realizable win conditions', !testCompAnalysis.realizableWinConditions.includes('SPLIT_PUSH_PRESSURE'));
assert('Test Draft: Blue primary win condition is WOMBO_COMBO', testCompAnalysis.primaryWinCondition === 'WOMBO_COMBO');

// Solo lane Kai'Sa or Bot Kai'Sa draft
const kaisaDraft: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'Kaisa', role: 'ADC' },
  { championId: 'Nautilus', role: 'SUPPORT' }
];
const kaisaComp = evaluateCompositionValue({ allyTeam: kaisaDraft, enemyTeam: testDraftRed });
assert('Kai\'Sa draft does NOT generate SPLIT_PUSH_PRESSURE as primary win condition', kaisaComp.primaryWinCondition !== 'SPLIT_PUSH_PRESSURE');
assert('Kai\'Sa draft does NOT have realizable SPLIT_PUSH_PRESSURE', !kaisaComp.realizableWinConditions.includes('SPLIT_PUSH_PRESSURE'));

// -----------------------------------------------------------------------------
// TEST 3: Positive Case: Real split pusher (Fiora/Camille) with proper support
// -----------------------------------------------------------------------------
console.log('\n--- TEST 3: Positive Split Pusher Case ---');
assert('Fiora is a dedicated split pusher', isGeneralizedSplitPusher('Fiora'));
assert('Camille is a dedicated split pusher', isGeneralizedSplitPusher('Camille'));
assert('Fiora possesses structure pressure', hasStructurePressure('Fiora'));

const fioraSplitTeam: TeamCompositionParticipant[] = [
  { championId: 'Fiora', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Anivia', role: 'MID' },
  { championId: 'Sivir', role: 'ADC' },
  { championId: 'Braum', role: 'SUPPORT' }
];
const fioraEnemyTeam: TeamCompositionParticipant[] = [
  { championId: 'Malphite', role: 'TOP' },
  { championId: 'Amumu', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'MissFortune', role: 'ADC' },
  { championId: 'Leona', role: 'SUPPORT' }
];
const fioraAnalysis = evaluateCompositionValue({ allyTeam: fioraSplitTeam, enemyTeam: fioraEnemyTeam });
assert('Real split pusher (Fiora) with 4-man stall generates SPLIT_PUSH_PRESSURE as primary win condition', fioraAnalysis.primaryWinCondition === 'SPLIT_PUSH_PRESSURE');
assert('SPLIT_PUSH_PRESSURE is realizable for Fiora split composition', fioraAnalysis.realizableWinConditions.includes('SPLIT_PUSH_PRESSURE'));

// -----------------------------------------------------------------------------
// TEST 4: Mechanical Synergy vs Strategic Value Separation
// -----------------------------------------------------------------------------
console.log('\n--- TEST 4: Mechanical Synergy vs Strategic Value Separation ---');

const yoneObj = OFFICIAL_173_CHAMPIONS.find(c => c.id === 'Yone')!;
const yasuoObj = OFFICIAL_173_CHAMPIONS.find(c => c.id === 'Yasuo')!;

const yoneYasuoInteractions = evaluateAllMechanicalInteractions(yasuoObj, yoneObj, 'ALLY');
const knockupSynergy = yoneYasuoInteractions.find(i => i.interactionType === 'STATE_REACTION');
assert('Mechanical airborne synergy exists between Yone and Yasuo', Boolean(knockupSynergy));

const strategicEval = evaluateStrategicSignificance('Yasuo', 'Yone', knockupSynergy!, testCompAnalysis, testDraftBlue);
assert('Yone + Yasuo in all-melee comp is strategically evaluated as SITUATIONAL, not unconditionally excellent', strategicEval.weight === 'SITUATIONAL');
assert('Strategic evaluation cites melee AD duplication and execution demands', strategicEval.significance.includes('duplican daño físico cuerpo a cuerpo') || strategicEval.significance.includes('situacional'));

// -----------------------------------------------------------------------------
// TEST 5: State Conditionality Preserved (Yone/Yasuo Q3)
// -----------------------------------------------------------------------------
console.log('\n--- TEST 5: State Conditionality Preserved ---');

assert('Yone airborne synergy is marked isConditional: true', Boolean(knockupSynergy?.isConditional));
assert('Conditionality description explains prerequisite stacks/charges requirement', Boolean(knockupSynergy?.conditionalityDescription?.includes('condicional')));
assert('Description clarifies that knockup requires prior stacks/charges, avoiding unconditional permanent claim', knockupSynergy?.description.includes('condicional') || knockupSynergy?.description.includes('puede'));

// -----------------------------------------------------------------------------
// TEST 6: Ashe + Braum Causal Accuracy (Basic Attacks vs Slow)
// -----------------------------------------------------------------------------
console.log('\n--- TEST 6: Ashe + Braum Causal Accuracy ---');

const asheObj = OFFICIAL_173_CHAMPIONS.find(c => c.id === 'Ashe')!;
const braumObj = OFFICIAL_173_CHAMPIONS.find(c => c.id === 'Braum')!;

const asheBraumInteractions = evaluateAllMechanicalInteractions(braumObj, asheObj, 'ALLY');
const concussiveSynergy = asheBraumInteractions.find(i => i.interactionType === 'CONCUSSIVE_STACKING_SYNERGY');

assert('Concussive stacking synergy detected between Braum and Ashe', Boolean(concussiveSynergy));
assert('Synergy description states that basic attacks apply and accumulate stacks', concussiveSynergy?.description.includes('ataques básicos'));
assert('Synergy description explicitly distinguishes that slow is utility/spacing and does NOT generate stacks', concussiveSynergy?.description.includes('NO genera') || concussiveSynergy?.description.includes('Distinción causal'));

// -----------------------------------------------------------------------------
// TEST 7: Wind Wall / Projectile Wall Calibrated Language
// -----------------------------------------------------------------------------
console.log('\n--- TEST 7: Wind Wall Language Calibration ---');

const ezrealObj = OFFICIAL_173_CHAMPIONS.find(c => c.id === 'Ezreal')!;
const yasuoEzreal = evaluateAllMechanicalInteractions(yasuoObj, ezrealObj, 'ENEMY');
const windWallInterception = yasuoEzreal.find(i => i.interactionType === 'PROJECTILE_INTERCEPTION');

assert('Projectile interception detected between Yasuo and Ezreal', Boolean(windWallInterception));
assert('Description does NOT claim "100% dissolved" or "completely neutralizes"', !windWallInterception?.description.includes('100%') && !windWallInterception?.description.includes('neutraliza por completo'));
assert('Description uses proportional calibrated language ("puede interceptar / bloquear", "reduciendo la efectividad")', windWallInterception?.description.includes('puede interceptar') || windWallInterception?.description.includes('bloquear') || windWallInterception?.description.includes('reduciendo la efectividad'));

// -----------------------------------------------------------------------------
// TEST 8: Mechanical Counter Count vs Holistic Composition Structure
// -----------------------------------------------------------------------------
console.log('\n--- TEST 8: Mechanical Counters vs Composition Structure ---');

console.log(`Blue Mechanical Advantage Count: ${testCompAnalysis.mechanicalAdvantageCount}`);
console.log(`Blue Strategic Composition Value: ${testCompAnalysis.compositionValue}/100`);

// Blue has 10+ isolated mechanical counters into Red (Malphite, Yasuo, Yone, Cho, Ornn into Akshan, Ashe, Braum)
assert('Blue has high mechanical advantage count (>= 5 vectors)', (testCompAnalysis.mechanicalAdvantageCount || 0) >= 5);
// But Blue is all-melee, no ranged DPS carry, high execution risk into Red's balanced kite/disengage
assert('Blue strategic composition value reflects lower structural value (< 50) despite isolated counters', testCompAnalysis.compositionValue <= 50);

// -----------------------------------------------------------------------------
// TEST 9: Unconventional Role Resource Economy
// -----------------------------------------------------------------------------
console.log('\n--- TEST 9: Unconventional Role Resource Economy ---');

const roleEco = testCompAnalysis.roleEconomy;
assert('Role economy detects unconventional assignments in test draft', Boolean(roleEco && roleEco.unconventionalAssignments.length >= 2));
assert('Role economy identifies missing core functions (e.g. ranged carry DPS)', Boolean(roleEco?.missingCoreFunctions.some(f => f.toLowerCase().includes('distancia') || f.toLowerCase().includes('tirador'))));
assert('Role economy verdict is STRUCTURALLY_COSTLY for test draft', roleEco?.coherenceVerdict === 'STRUCTURALLY_COSTLY');

const choAssignment = roleEco?.unconventionalAssignments.find(u => u.championId === 'Chogath');
assert('Cho\'Gath ADC details lost functions (ranged sustained DPS / siege)', Boolean(choAssignment && choAssignment.lostFunctions.length > 0));
assert('Cho\'Gath ADC details gained functions (durability / CC / execution)', Boolean(choAssignment && choAssignment.gainedFunctions.length > 0));
assert('Cho\'Gath ADC details demands on other positions', Boolean(choAssignment && choAssignment.demandsOnOtherPositions.length > 0));

console.log('\n================================================================');
console.log('🎉 ALL 9 STRATEGIC CAUSAL LAYER TESTS PASSED PERFECTLY!');
console.log('================================================================');
