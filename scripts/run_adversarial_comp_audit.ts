/**
 * ADVERSARIAL AUDIT OF PHASE 3 COMPOSITION VALUE ENGINE
 * Strictly testing and diagnostic script - DOES NOT MODIFY PRODUCTION CODE.
 */
import {
  evaluateCompositionValue,
  extractTeamSystemProfile,
  identifyTeamWinConditions,
  evaluateDirectionalCompositionAdvantage,
  mapShiftToCompositionValue,
  CompositionLedger,
  TeamCompositionParticipant
} from '../src/utils/compositionValueEngine';
import { LANE_PROFILES_REGISTRY, getChampionLaneProfile } from '../src/utils/championLaneProfiles';
import { CAPABILITY_REGISTRY, getChampionCapabilities } from '../src/utils/championCapabilities';

console.log('================================================================');
console.log('ADVERSARIAL AUDIT OF COMPOSITION VALUE ENGINE');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// 1. SPECIFIC MANDATORY AUDIT TEST MATCHUPS
// -----------------------------------------------------------------------------

// TEST A: Wombo vs Disengage
const testA_Ally: TeamCompositionParticipant[] = [
  { championId: 'Malphite', role: 'TOP' },
  { championId: 'JarvanIV', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'MissFortune', role: 'ADC' },
  { championId: 'Nautilus', role: 'SUPPORT' }
];
const testA_Enemy: TeamCompositionParticipant[] = [
  { championId: 'Poppy', role: 'TOP' },
  { championId: 'LeeSin', role: 'JUNGLE' },
  { championId: 'Azir', role: 'MID' },
  { championId: 'Ezreal', role: 'ADC' },
  { championId: 'Janna', role: 'SUPPORT' }
];

// TEST B: Poke/Siege vs Engage
const testB_Ally: TeamCompositionParticipant[] = [
  { championId: 'Jayce', role: 'TOP' },
  { championId: 'Nidalee', role: 'JUNGLE' },
  { championId: 'Zoe', role: 'MID' },
  { championId: 'Caitlyn', role: 'ADC' },
  { championId: 'Lux', role: 'SUPPORT' }
];
const testB_Enemy: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'JarvanIV', role: 'JUNGLE' },
  { championId: 'Lissandra', role: 'MID' },
  { championId: 'KaiSa', role: 'ADC' },
  { championId: 'Rell', role: 'SUPPORT' }
];

// TEST C: Split Push
const testC_Ally: TeamCompositionParticipant[] = [
  { championId: 'Fiora', role: 'TOP' },
  { championId: 'LeeSin', role: 'JUNGLE' },
  { championId: 'TwistedFate', role: 'MID' },
  { championId: 'Jinx', role: 'ADC' },
  { championId: 'Thresh', role: 'SUPPORT' }
];
const testC_Enemy: TeamCompositionParticipant[] = [
  { championId: 'Malphite', role: 'TOP' },
  { championId: 'JarvanIV', role: 'JUNGLE' },
  { championId: 'Viktor', role: 'MID' },
  { championId: 'Aphelios', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];

// TEST D: Anti-Dive
const testD_Ally: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Lissandra', role: 'MID' },
  { championId: 'Aphelios', role: 'ADC' },
  { championId: 'Braum', role: 'SUPPORT' }
];
const testD_Enemy: TeamCompositionParticipant[] = [
  { championId: 'Camille', role: 'TOP' },
  { championId: 'Nocturne', role: 'JUNGLE' },
  { championId: 'Akali', role: 'MID' },
  { championId: 'KaiSa', role: 'ADC' },
  { championId: 'Leona', role: 'SUPPORT' }
];

// TEST E: Full AD vs Mixed Damage
const testE_Ally: TeamCompositionParticipant[] = [
  { championId: 'Malphite', role: 'TOP' },
  { championId: 'Vi', role: 'JUNGLE' },
  { championId: 'Zed', role: 'MID' },
  { championId: 'Jhin', role: 'ADC' },
  { championId: 'Pyke', role: 'SUPPORT' }
];
const testE_Enemy: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Maokai', role: 'JUNGLE' },
  { championId: 'Viktor', role: 'MID' },
  { championId: 'KogMaw', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];

// TEST F: Protect the Carry
const testF_Ally: TeamCompositionParticipant[] = [
  { championId: 'Sion', role: 'TOP' },
  { championId: 'Poppy', role: 'JUNGLE' },
  { championId: 'Galio', role: 'MID' },
  { championId: 'Aphelios', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];
const testF_Enemy: TeamCompositionParticipant[] = [
  { championId: 'Kled', role: 'TOP' },
  { championId: 'Vi', role: 'JUNGLE' },
  { championId: 'Talon', role: 'MID' },
  { championId: 'Samira', role: 'ADC' },
  { championId: 'Nautilus', role: 'SUPPORT' }
];

const testSuites = [
  { name: 'TEST A: Wombo vs Disengage', a: testA_Ally, b: testA_Enemy },
  { name: 'TEST B: Poke/Siege vs Engage', a: testB_Ally, b: testB_Enemy },
  { name: 'TEST C: Split Push', a: testC_Ally, b: testC_Enemy },
  { name: 'TEST D: Anti-Dive', a: testD_Ally, b: testD_Enemy },
  { name: 'TEST E: Full AD vs Mixed Damage', a: testE_Ally, b: testE_Enemy },
  { name: 'TEST F: Protect the Carry', a: testF_Ally, b: testF_Enemy }
];

console.log('--- EXECUTING SPECIFIC TESTS A TO F ---\n');

for (const t of testSuites) {
  const fwd = evaluateCompositionValue({ allyTeam: t.a, enemyTeam: t.b });
  const rev = evaluateCompositionValue({ allyTeam: t.b, enemyTeam: t.a });

  console.log(`=== ${t.name} ===`);
  console.log(`  Forward Score (A vs B): ${fwd.compositionValue} (${fwd.verdict})`);
  console.log(`  Reverse Score (B vs A): ${rev.compositionValue} (${rev.verdict})`);
  console.log(`  Symmetry Sum         : ${fwd.compositionValue + rev.compositionValue}`);
  console.log(`  A Win Condition       : ${fwd.primaryWinCondition}`);
  console.log(`  B Win Condition       : ${fwd.enemyWinCondition}`);
  console.log(`  Key Interactions:`);
  fwd.keyInteractions.forEach(k => console.log(`    * ${k}`));
  console.log(`  Execution Dependencies:`);
  fwd.executionDependencies.forEach(d => console.log(`    - ${d}`));
  console.log(`  Redundancy:`);
  fwd.redundancy.forEach(r => console.log(`    - ${r}`));
  console.log(`  Explanation:\n    "${fwd.compositionExplanation}"\n`);
}

// -----------------------------------------------------------------------------
// 2. TEST G: EXTREME COMPOSITIONAL MISMATCHES
// -----------------------------------------------------------------------------
console.log('--- TEST G: EXTREME MISMATCHES ---');

// G1: 0 Engage, 0 Range, Squishy Melee into Extreme Kite & Range & Disengage
const extremeMismatched_A: TeamCompositionParticipant[] = [
  { championId: 'Garen', role: 'TOP' },
  { championId: 'MasterYi', role: 'JUNGLE' },
  { championId: 'Katarina', role: 'MID' },
  { championId: 'Samira', role: 'ADC' },
  { championId: 'Pyke', role: 'SUPPORT' }
];
const extremeMismatched_B: TeamCompositionParticipant[] = [
  { championId: 'Gragas', role: 'TOP' },
  { championId: 'Poppy', role: 'JUNGLE' },
  { championId: 'Anivia', role: 'MID' },
  { championId: 'Ashe', role: 'ADC' },
  { championId: 'Janna', role: 'SUPPORT' }
];

const evalG1 = evaluateCompositionValue({ allyTeam: extremeMismatched_A, enemyTeam: extremeMismatched_B });
const evalG1_Rev = evaluateCompositionValue({ allyTeam: extremeMismatched_B, enemyTeam: extremeMismatched_A });
console.log(`G1 (Immobile/Dash Into Poppy/Anivia/Janna Wall) => ${evalG1.compositionValue} / ${evalG1_Rev.compositionValue} (Sum: ${evalG1.compositionValue + evalG1_Rev.compositionValue})`);
console.log(`  Disadvantages A:`, evalG1.strategicDisadvantages);

// -----------------------------------------------------------------------------
// 3. NO-POWER-SCORE AUDIT: 20 COMPOSITION PAIRS
// -----------------------------------------------------------------------------
console.log('\n--- 3. NO-POWER-SCORE AUDIT (TESTING TANK/CC/ENGAGE COUNT CORRELATIONS) ---');

// Check if more tanks always win, or if tanks without protection/shred lose
const tanksWithoutDPS: TeamCompositionParticipant[] = [
  { championId: 'Sion', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Galio', role: 'MID' },
  { championId: 'ChoGath', role: 'ADC' },
  { championId: 'Nautilus', role: 'SUPPORT' }
];
const tankBusterComp: TeamCompositionParticipant[] = [
  { championId: 'Gwen', role: 'TOP' },
  { championId: 'Trundle', role: 'JUNGLE' },
  { championId: 'Azir', role: 'MID' },
  { championId: 'Vayne', role: 'ADC' },
  { championId: 'Milio', role: 'SUPPORT' }
];

const evalTanks = evaluateCompositionValue({ allyTeam: tanksWithoutDPS, enemyTeam: tankBusterComp });
console.log(`5 Tanks vs Tank Buster Composition (Vayne/Gwen/Trundle) => Tanks: ${evalTanks.compositionValue}, TankBusters: ${100 - evalTanks.compositionValue}`);
console.log(`  Tanks Key Interactions:`, evalTanks.keyInteractions);

// -----------------------------------------------------------------------------
// 4. STATISTICAL DISTRIBUTION ON 100 RANDOM COMPOSITION MATCHUPS
// -----------------------------------------------------------------------------
console.log('\n--- 4. STATISTICAL DISTRIBUTION ON 100 RANDOM DRAFTS ---');
const allChamps = Object.keys(LANE_PROFILES_REGISTRY);

function getRandomTeam(): TeamCompositionParticipant[] {
  const shuffled = [...allChamps].sort(() => 0.5 - Math.random());
  const roles: ('TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT')[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
  return roles.map((r, i) => ({ championId: shuffled[i], role: r }));
}

const sampleScores: number[] = [];
let exactZeros = 0;
let exactHundreds = 0;
let nearFifties = 0;

for (let i = 0; i < 100; i++) {
  const team1 = getRandomTeam();
  const team2 = getRandomTeam();
  const res = evaluateCompositionValue({ allyTeam: team1, enemyTeam: team2 });
  sampleScores.push(res.compositionValue);
  if (res.compositionValue === 0) exactZeros++;
  if (res.compositionValue === 100) exactHundreds++;
  if (res.compositionValue >= 45 && res.compositionValue <= 55) nearFifties++;
}

sampleScores.sort((a, b) => a - b);
const min = sampleScores[0];
const max = sampleScores[sampleScores.length - 1];
const mean = sampleScores.reduce((a, b) => a + b, 0) / sampleScores.length;
const median = sampleScores[Math.floor(sampleScores.length / 2)];
const variance = sampleScores.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / sampleScores.length;
const sd = Math.sqrt(variance);

console.log(`Sample Count : 100 random compositions`);
console.log(`Min          : ${min}`);
console.log(`Max          : ${max}`);
console.log(`Mean         : ${mean.toFixed(2)}`);
console.log(`Median       : ${median}`);
console.log(`Std Dev      : ${sd.toFixed(2)}`);
console.log(`Exact 0s     : ${exactZeros}`);
console.log(`Exact 100s   : ${exactHundreds}`);
console.log(`Between 45-55: ${nearFifties}`);
console.log(`P5           : ${sampleScores[Math.floor(sampleScores.length * 0.05)]}`);
console.log(`P10          : ${sampleScores[Math.floor(sampleScores.length * 0.10)]}`);
console.log(`P25          : ${sampleScores[Math.floor(sampleScores.length * 0.25)]}`);
console.log(`P75          : ${sampleScores[Math.floor(sampleScores.length * 0.75)]}`);
console.log(`P90          : ${sampleScores[Math.floor(sampleScores.length * 0.90)]}`);
console.log(`P95          : ${sampleScores[Math.floor(sampleScores.length * 0.95)]}`);
