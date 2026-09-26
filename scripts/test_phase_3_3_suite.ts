/**
 * PHASE 3.3 COMPREHENSIVE VERIFICATION SUITE
 */
import {
  evaluateCompositionValue,
  extractTeamSystemProfile,
  identifyTeamWinConditions,
  TeamCompositionParticipant
} from '../src/utils/compositionValueEngine';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import { LANE_PROFILES_REGISTRY } from '../src/utils/championLaneProfiles';

console.log('================================================================');
console.log('PHASE 3.3: MECHANICAL INTERACTION LEDGER VERIFICATION SUITE');
console.log('================================================================\n');

let allPassed = true;
function assert(desc: string, condition: boolean) {
  if (condition) {
    console.log(`[PASS] ${desc}`);
  } else {
    console.error(`[FAIL] ${desc}`);
    allPassed = false;
  }
}

// -----------------------------------------------------------------------------
// 1. TESTS A - F
// -----------------------------------------------------------------------------
console.log('--- SECTION 1: MANDATORY TESTS A - F ---');

// A. Wombo vs Disengage
const teamA_Wombo: TeamCompositionParticipant[] = [
  { championId: 'Malphite', role: 'TOP' },
  { championId: 'JarvanIV', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'MissFortune', role: 'ADC' },
  { championId: 'Nautilus', role: 'SUPPORT' }
];
const teamA_Disengage: TeamCompositionParticipant[] = [
  { championId: 'Poppy', role: 'TOP' },
  { championId: 'LeeSin', role: 'JUNGLE' },
  { championId: 'Azir', role: 'MID' },
  { championId: 'Ezreal', role: 'ADC' },
  { championId: 'Janna', role: 'SUPPORT' }
];
const resA_Fwd = evaluateCompositionValue({ allyTeam: teamA_Wombo, enemyTeam: teamA_Disengage });
const resA_Rev = evaluateCompositionValue({ allyTeam: teamA_Disengage, enemyTeam: teamA_Wombo });
console.log(`Test A (Wombo vs Disengage) -> Wombo: ${resA_Fwd.compositionValue}, Disengage: ${resA_Rev.compositionValue}`);
assert('Test A: Anti-symmetric sum is 100', resA_Fwd.compositionValue + resA_Rev.compositionValue === 100);
assert('Test A: Disengage holds advantage against Wombo combo', resA_Fwd.compositionValue < 50);

// B. Poke vs Dive
const teamB_Poke: TeamCompositionParticipant[] = [
  { championId: 'Jayce', role: 'TOP' },
  { championId: 'Nidalee', role: 'JUNGLE' },
  { championId: 'Zoe', role: 'MID' },
  { championId: 'Varus', role: 'ADC' },
  { championId: 'Xerath', role: 'SUPPORT' }
];
const teamB_Dive: TeamCompositionParticipant[] = [
  { championId: 'Camille', role: 'TOP' },
  { championId: 'JarvanIV', role: 'JUNGLE' },
  { championId: 'Akali', role: 'MID' },
  { championId: 'KaiSa', role: 'ADC' },
  { championId: 'Nautilus', role: 'SUPPORT' }
];
const resB_Fwd = evaluateCompositionValue({ allyTeam: teamB_Poke, enemyTeam: teamB_Dive });
console.log(`Test B (Poke vs Dive) -> Poke: ${resB_Fwd.compositionValue}, Dive: ${100 - resB_Fwd.compositionValue}`);
assert('Test B: Poke is disadvantaged against dive without peel', resB_Fwd.compositionValue < 50);
assert('Test B: Poke does NOT claim to dive carries', !resB_Fwd.keyInteractions.some(k => k.includes('DIVE_BURSTS_UNPROTECTED_CARRY')));

// C. Split vs Deathball
const teamC_Split: TeamCompositionParticipant[] = [
  { championId: 'Fiora', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Anivia', role: 'MID' },
  { championId: 'Sivir', role: 'ADC' },
  { championId: 'Braum', role: 'SUPPORT' }
];
const teamC_Deathball: TeamCompositionParticipant[] = [
  { championId: 'Malphite', role: 'TOP' },
  { championId: 'Amumu', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'MissFortune', role: 'ADC' },
  { championId: 'Leona', role: 'SUPPORT' }
];
const resC = evaluateCompositionValue({ allyTeam: teamC_Split, enemyTeam: teamC_Deathball });
console.log(`Test C (Split vs Deathball) -> Split: ${resC.compositionValue}, Deathball: ${100 - resC.compositionValue}`);
console.log(`Test C WinCon: ${resC.primaryWinCondition}`);
assert('Test C: Split push is recognized as primary win condition', resC.primaryWinCondition === 'SPLIT_PUSH_PRESSURE');
assert('Test C: Sivir does NOT force Protect Hypercarry', resC.primaryWinCondition !== 'PROTECT_THE_HYPERCARRY');

// D. Anti-Dive
const teamD_AntiDive: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Lissandra', role: 'MID' },
  { championId: 'Aphelios', role: 'ADC' },
  { championId: 'Braum', role: 'SUPPORT' }
];
const teamD_Dive: TeamCompositionParticipant[] = [
  { championId: 'Camille', role: 'TOP' },
  { championId: 'Nocturne', role: 'JUNGLE' },
  { championId: 'Akali', role: 'MID' },
  { championId: 'KaiSa', role: 'ADC' },
  { championId: 'Leona', role: 'SUPPORT' }
];
const resD = evaluateCompositionValue({ allyTeam: teamD_AntiDive, enemyTeam: teamD_Dive });
console.log(`Test D (Anti-Dive vs Dive) -> Anti-Dive: ${resD.compositionValue}, Dive: ${100 - resD.compositionValue}`);
assert('Test D: Anti-Dive favored against dive', resD.compositionValue >= 55);

// E. Damage Profile
const teamE_PureAD: TeamCompositionParticipant[] = [
  { championId: 'Aatrox', role: 'TOP' },
  { championId: 'Vi', role: 'JUNGLE' },
  { championId: 'Zed', role: 'MID' },
  { championId: 'Jhin', role: 'ADC' },
  { championId: 'Pyke', role: 'SUPPORT' }
];
const teamE_Tanks: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Maokai', role: 'JUNGLE' },
  { championId: 'Viktor', role: 'MID' },
  { championId: 'KogMaw', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];
const resE = evaluateCompositionValue({ allyTeam: teamE_PureAD, enemyTeam: teamE_Tanks });
console.log(`Test E (Pure AD vs Tanks) -> Pure AD: ${resE.compositionValue}, Tanks: ${100 - resE.compositionValue}`);
assert('Test E: Pure AD punished into Ornn/Maokai armor stacking', resE.compositionValue <= 40);

// F. Protect Carry
const teamF_Protect: TeamCompositionParticipant[] = [
  { championId: 'Sion', role: 'TOP' },
  { championId: 'Poppy', role: 'JUNGLE' },
  { championId: 'Galio', role: 'MID' },
  { championId: 'Aphelios', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];
const teamF_Aggro: TeamCompositionParticipant[] = [
  { championId: 'Kled', role: 'TOP' },
  { championId: 'Vi', role: 'JUNGLE' },
  { championId: 'Talon', role: 'MID' },
  { championId: 'Samira', role: 'ADC' },
  { championId: 'Nautilus', role: 'SUPPORT' }
];
const resF = evaluateCompositionValue({ allyTeam: teamF_Protect, enemyTeam: teamF_Aggro });
console.log(`Test F (Protect Aphelios vs Aggro) -> Protect: ${resF.compositionValue}`);
assert('Test F: Protect Hypercarry is recognized', resF.primaryWinCondition === 'PROTECT_THE_HYPERCARRY');
assert('Test F: Protect carry team is favored', resF.compositionValue >= 55);

// -----------------------------------------------------------------------------
// 2. CRITICAL CASE: BLITZCRANK VS HARD DIVE
// -----------------------------------------------------------------------------
console.log('\n--- SECTION 2: BLITZCRANK VS HARD DIVE ---');
const blueWithLulu: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Lissandra', role: 'MID' },
  { championId: 'Aphelios', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];
const blueWithBlitz: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Lissandra', role: 'MID' },
  { championId: 'Aphelios', role: 'ADC' },
  { championId: 'Blitzcrank', role: 'SUPPORT' }
];
const resLulu = evaluateCompositionValue({ allyTeam: blueWithLulu, enemyTeam: teamD_Dive });
const resBlitz = evaluateCompositionValue({ allyTeam: blueWithBlitz, enemyTeam: teamD_Dive });
console.log(`Anti-Dive with Lulu: ${resLulu.compositionValue} vs with Blitzcrank: ${resBlitz.compositionValue}`);
console.log(`Blitzcrank interactions:`, resBlitz.keyInteractions);
assert('Blitzcrank hook into dive team is recognized as counterproductive or worse than Lulu', resBlitz.compositionValue < resLulu.compositionValue);

// -----------------------------------------------------------------------------
// 3. CRITICAL CASE: POPPY VS SION/ORNN AGAINST DIVE
// -----------------------------------------------------------------------------
console.log('\n--- SECTION 3: TOP ANTI-DIVE (POPPY VS ORNN VS SION) ---');
const topPoppy: TeamCompositionParticipant[] = [
  { championId: 'Poppy', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Lissandra', role: 'MID' },
  { championId: 'Aphelios', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];
const topSion: TeamCompositionParticipant[] = [
  { championId: 'Sion', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Lissandra', role: 'MID' },
  { championId: 'Aphelios', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];
const resPoppy = evaluateCompositionValue({ allyTeam: topPoppy, enemyTeam: teamD_Dive });
const resSion = evaluateCompositionValue({ allyTeam: topSion, enemyTeam: teamD_Dive });
console.log(`Defense vs Camille/Akali/Nocturne -> Poppy: ${resPoppy.compositionValue}, Sion: ${resSion.compositionValue}`);
assert('Poppy provides superior anti-dash dive protection than Sion against Camille/Leona', resPoppy.compositionValue >= resSion.compositionValue);

// -----------------------------------------------------------------------------
// 4. CRITICAL CASE: SPLIT PUSH DUELISTS (FIORA VS JAX VS TRYNDAMERE VS SHEN)
// -----------------------------------------------------------------------------
console.log('\n--- SECTION 4: SPLIT PUSHERS VS SHEN ---');
const testSplit = (top: string) => evaluateCompositionValue({
  allyTeam: [
    { championId: top, role: 'TOP' },
    { championId: 'Sejuani', role: 'JUNGLE' },
    { championId: 'Anivia', role: 'MID' },
    { championId: 'Sivir', role: 'ADC' },
    { championId: 'Braum', role: 'SUPPORT' }
  ],
  enemyTeam: teamC_Deathball
});
const splitFiora = testSplit('Fiora');
const splitJax = testSplit('Jax');
const splitTrynd = testSplit('Tryndamere');
const splitShen = testSplit('Shen');
console.log(`Fiora: ${splitFiora.compositionValue} (${splitFiora.primaryWinCondition})`);
console.log(`Jax: ${splitJax.compositionValue} (${splitJax.primaryWinCondition})`);
console.log(`Tryndamere: ${splitTrynd.compositionValue} (${splitTrynd.primaryWinCondition})`);
console.log(`Shen: ${splitShen.compositionValue} (${splitShen.primaryWinCondition})`);
assert('Fiora commands higher split push value than Shen', splitFiora.compositionValue > splitShen.compositionValue);
assert('Shen does NOT claim uncontested split push duels', splitShen.primaryWinCondition !== 'SPLIT_PUSH_PRESSURE');

// -----------------------------------------------------------------------------
// 5. TRACE & DOUBLE COUNTING TEST
// -----------------------------------------------------------------------------
console.log('\n--- SECTION 5: TRACE & DOUBLE COUNTING AUDIT ---');
const traces = resA_Fwd.trace || [];
console.log(`Total mechanical events traced in Matchup A: ${traces.length}`);
const seenEventIds = new Set<string>();
let doubleCountFound = false;

for (const t of traces) {
  if (t.accepted) {
    if (seenEventIds.has(t.mechanicalEventId)) {
      console.error(`Double count found for eventId: ${t.mechanicalEventId}`);
      doubleCountFound = true;
    }
    seenEventIds.add(t.mechanicalEventId);
  }
}
assert('Double counting audit: zero duplicate accepted mechanicalEventIds', !doubleCountFound);

// Print 3 concrete trace examples
console.log('Sample mechanical trace events:');
traces.slice(0, 3).forEach(t => {
  console.log(`  * [${t.mechanicalEventId}] Accepted: ${t.accepted} | NetShift: ${t.netShift} | Context: ${t.context}`);
});

// -----------------------------------------------------------------------------
// 6. MIRROR TEST (A VS A)
// -----------------------------------------------------------------------------
console.log('\n--- SECTION 6: MIRROR TEST ---');
const mirror = evaluateCompositionValue({ allyTeam: teamA_Wombo, enemyTeam: teamA_Wombo });
console.log(`Mirror Score: ${mirror.compositionValue} | Verdict: ${mirror.verdict}`);
assert('Mirror score is exactly 50', mirror.compositionValue === 50);
assert('Mirror verdict is NEUTRAL', mirror.verdict === 'NEUTRAL');

// -----------------------------------------------------------------------------
// 7. 173 CHAMPIONS COVERAGE TEST
// -----------------------------------------------------------------------------
console.log('\n--- SECTION 7: 173 CHAMPIONS COVERAGE ---');
const all173 = Object.keys(LANE_PROFILES_REGISTRY);
console.log(`Checking all ${all173.length} champions for capability resolution...`);
let failedChampions = 0;
for (const champ of all173) {
  const cap = getChampionCapabilities(champ);
  if (!cap) failedChampions++;
}
assert('All 173 champions possess normalized mechanical capabilities', failedChampions === 0);

console.log('\n================================================================');
if (allPassed) {
  console.log('ALL PHASE 3.3 TESTS PASSED PERFECTLY!');
} else {
  console.error('SOME PHASE 3.3 TESTS FAILED! CHECK OUTPUT ABOVE.');
}
console.log('================================================================');
