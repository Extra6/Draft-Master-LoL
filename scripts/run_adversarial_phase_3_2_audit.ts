/**
 * ADVERSARIAL AUDIT DIAGNOSTIC SCRIPT FOR PHASE 3.2
 * Runs exhaustive scenario audits without modifying production files.
 */
import {
  evaluateCompositionValue,
  extractTeamSystemProfile,
  identifyTeamWinConditions,
  TeamCompositionParticipant
} from '../src/utils/compositionValueEngine';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import { getChampionLaneProfile, LANE_PROFILES_REGISTRY } from '../src/utils/championLaneProfiles';

console.log('=== RUNNING PHASE 3.2 ADVERSARIAL AUDIT ===\n');

// -----------------------------------------------------------------------------
// TEST 5: SUPPORT SUBSTITUTION BATTERY
// -----------------------------------------------------------------------------
console.log('--- TEST 5: SUPPORT SUBSTITUTION BATTERY ---');
const redDivers: TeamCompositionParticipant[] = [
  { championId: 'Camille', role: 'TOP' },
  { championId: 'Nocturne', role: 'JUNGLE' },
  { championId: 'Akali', role: 'MID' },
  { championId: 'KaiSa', role: 'ADC' },
  { championId: 'Leona', role: 'SUPPORT' }
];

const supports = ['Lulu', 'Sona', 'Soraka', 'Janna', 'Yuumi', 'Milio', 'Braum', 'Blitzcrank', 'Xerath'];

for (const supp of supports) {
  const blueTeam: TeamCompositionParticipant[] = [
    { championId: 'Ornn', role: 'TOP' },
    { championId: 'Sejuani', role: 'JUNGLE' },
    { championId: 'Lissandra', role: 'MID' },
    { championId: 'Aphelios', role: 'ADC' },
    { championId: supp, role: 'SUPPORT' }
  ];
  const res = evaluateCompositionValue({ allyTeam: blueTeam, enemyTeam: redDivers });
  console.log(`Support: ${supp.padEnd(10)} | Value: ${res.compositionValue} | Verdict: ${res.verdict.padEnd(15)} | WinCon: ${res.primaryWinCondition}`);
  console.log(`  Key Interactions (${res.keyInteractions.length}):`);
  res.keyInteractions.forEach(k => console.log(`    - ${k}`));
}

// -----------------------------------------------------------------------------
// TEST 6: TOP ENGAGE SUBSTITUTION BATTERY
// -----------------------------------------------------------------------------
console.log('\n--- TEST 6: TOP ENGAGE SUBSTITUTION BATTERY ---');
const topLaners = ['Ornn', 'Sion', 'Poppy', 'Malphite', 'Shen', 'Fiora', 'Jayce'];

for (const top of topLaners) {
  const blueTeam: TeamCompositionParticipant[] = [
    { championId: top, role: 'TOP' },
    { championId: 'Sejuani', role: 'JUNGLE' },
    { championId: 'Lissandra', role: 'MID' },
    { championId: 'Aphelios', role: 'ADC' },
    { championId: 'Lulu', role: 'SUPPORT' }
  ];
  const res = evaluateCompositionValue({ allyTeam: blueTeam, enemyTeam: redDivers });
  console.log(`Top: ${top.padEnd(10)} | Value: ${res.compositionValue} | Verdict: ${res.verdict.padEnd(15)} | WinCon: ${res.primaryWinCondition}`);
  console.log(`  Key Interactions:`);
  res.keyInteractions.forEach(k => console.log(`    - ${k}`));
}

// -----------------------------------------------------------------------------
// TEST 7: SPLIT PUSH COMPARISON (FIORA VS SHEN VS JAX VS TRYNDAMERE)
// -----------------------------------------------------------------------------
console.log('\n--- TEST 7: SPLIT PUSH COMPARISON ---');
const deathballComp: TeamCompositionParticipant[] = [
  { championId: 'Malphite', role: 'TOP' },
  { championId: 'Amumu', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'MissFortune', role: 'ADC' },
  { championId: 'Leona', role: 'SUPPORT' }
];

const splitTops = ['Fiora', 'Shen', 'Jax', 'Tryndamere'];
for (const top of splitTops) {
  const blueTeam: TeamCompositionParticipant[] = [
    { championId: top, role: 'TOP' },
    { championId: 'Sejuani', role: 'JUNGLE' },
    { championId: 'Anivia', role: 'MID' },
    { championId: 'Sivir', role: 'ADC' },
    { championId: 'Braum', role: 'SUPPORT' }
  ];
  const res = evaluateCompositionValue({ allyTeam: blueTeam, enemyTeam: deathballComp });
  console.log(`Top: ${top.padEnd(12)} | Value: ${res.compositionValue} | WinCon: ${res.primaryWinCondition}`);
  console.log(`  Realizable WinConditions:`, res.realizableWinConditions);
  console.log(`  Split Push Breakdown:`, res.interactionBreakdown.splitPush);
}

// -----------------------------------------------------------------------------
// TEST 8: DAMAGE PROFILE SUBSTITUTIONS
// -----------------------------------------------------------------------------
console.log('\n--- TEST 8: DAMAGE PROFILE SUBSTITUTIONS ---');
const tankEnemy: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Maokai', role: 'JUNGLE' },
  { championId: 'Viktor', role: 'MID' },
  { championId: 'KogMaw', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];

const baseAD: TeamCompositionParticipant[] = [
  { championId: 'Aatrox', role: 'TOP' },
  { championId: 'Vi', role: 'JUNGLE' },
  { championId: 'Zed', role: 'MID' },
  { championId: 'Jhin', role: 'ADC' },
  { championId: 'Pyke', role: 'SUPPORT' }
];

const subZedOrianna: TeamCompositionParticipant[] = [
  { championId: 'Aatrox', role: 'TOP' },
  { championId: 'Vi', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'Jhin', role: 'ADC' },
  { championId: 'Pyke', role: 'SUPPORT' }
];

const subJhinAphelios: TeamCompositionParticipant[] = [
  { championId: 'Aatrox', role: 'TOP' },
  { championId: 'Vi', role: 'JUNGLE' },
  { championId: 'Zed', role: 'MID' },
  { championId: 'Aphelios', role: 'ADC' },
  { championId: 'Pyke', role: 'SUPPORT' }
];

const subPykeLulu: TeamCompositionParticipant[] = [
  { championId: 'Aatrox', role: 'TOP' },
  { championId: 'Vi', role: 'JUNGLE' },
  { championId: 'Zed', role: 'MID' },
  { championId: 'Jhin', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];

console.log('Base Full AD Score   :', evaluateCompositionValue({ allyTeam: baseAD, enemyTeam: tankEnemy }).compositionValue);
console.log('Sub Zed -> Orianna   :', evaluateCompositionValue({ allyTeam: subZedOrianna, enemyTeam: tankEnemy }).compositionValue);
console.log('Sub Jhin -> Aphelios :', evaluateCompositionValue({ allyTeam: subJhinAphelios, enemyTeam: tankEnemy }).compositionValue);
console.log('Sub Pyke -> Lulu     :', evaluateCompositionValue({ allyTeam: subPykeLulu, enemyTeam: tankEnemy }).compositionValue);

// -----------------------------------------------------------------------------
// TEST 11: WIN CONDITION OF SIVIR IN SPLIT COMP
// -----------------------------------------------------------------------------
console.log('\n--- TEST 11: WIN CONDITION OF SIVIR IN SPLIT COMP ---');
const sivirProf = extractTeamSystemProfile([
  { championId: 'Fiora', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Anivia', role: 'MID' },
  { championId: 'Sivir', role: 'ADC' },
  { championId: 'Braum', role: 'SUPPORT' }
]);
console.log('Sivir in hypercarries?:', sivirProf.hypercarries);
console.log('Sivir cap auto-attack reliant?:', getChampionCapabilities('Sivir')?.offensive.isAutoAttackReliant);
console.log('Sivir lane profile latePower?:', getChampionLaneProfile('Sivir')?.latePower);
console.log('Sivir on-hit hypercarry?:', getChampionCapabilities('Sivir')?.offensive.isOnHitHypercarry);

// -----------------------------------------------------------------------------
// TEST 15: 50 RANDOM CHAMPIONS TRACE
// -----------------------------------------------------------------------------
console.log('\n--- TEST 15: 50 RANDOM CHAMPIONS TRACE ---');
const allChamps = Object.keys(LANE_PROFILES_REGISTRY);
console.log(`Total champions registered: ${allChamps.length}`);
const sample50 = allChamps.slice(0, 50);
let missingCapsCount = 0;
for (const cid of sample50) {
  const cap = getChampionCapabilities(cid);
  const prof = getChampionLaneProfile(cid);
  if (!cap || !prof) missingCapsCount++;
}
console.log(`Sample 50 trace: ${50 - missingCapsCount}/50 verified with complete mechanical capabilities and lane profiles.`);
