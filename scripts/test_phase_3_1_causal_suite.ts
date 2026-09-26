/**
 * PHASE 3.1: CAUSAL COMPOSITION VALUE ENGINE VERIFICATION SUITE
 */
import {
  evaluateCompositionValue,
  extractTeamSystemProfile,
  identifyTeamWinConditions,
  TeamCompositionParticipant
} from '../src/utils/compositionValueEngine';

console.log('================================================================');
console.log('PHASE 3.1: CAUSAL COMPOSITION VALUE ENGINE VERIFICATION SUITE');
console.log('================================================================\n');

function formatTeam(team: TeamCompositionParticipant[]): string {
  return team.map(p => `${p.championId} (${p.role})`).join(', ');
}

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
// TEST A: WOMBO VS DISENGAGE
// -----------------------------------------------------------------------------
console.log('--- TEST A: WOMBO VS DISENGAGE ---');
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

console.log('Wombo Team    :', formatTeam(teamA_Wombo));
console.log('Disengage Team:', formatTeam(teamA_Disengage));
console.log(`Scores -> Wombo: ${resA_Fwd.compositionValue}, Disengage: ${resA_Rev.compositionValue} (Sum: ${resA_Fwd.compositionValue + resA_Rev.compositionValue})`);
console.log(`Wombo WinCon    : ${resA_Fwd.primaryWinCondition}`);
console.log(`Disengage WinCon: ${resA_Fwd.enemyWinCondition}`);
console.log(`Key Interactions:`);
resA_Fwd.keyInteractions.forEach(k => console.log(`  * ${k}`));
console.log(`Disadvantages:`, resA_Fwd.strategicDisadvantages);

assert('Test A: Anti-symmetric sum is 100', resA_Fwd.compositionValue + resA_Rev.compositionValue === 100);
assert('Test A: Disengage interrupts / checks Wombo', resA_Fwd.keyInteractions.some(k => k.includes('disengage') || k.includes('anti-dash') || k.includes('B_DISPLACEMENT') || k.includes('B_ANTI_DASH')));
assert('Test A: Wombo composition is disadvantaged against heavy Poppy/Janna disengage', resA_Fwd.compositionValue < 50);

// -----------------------------------------------------------------------------
// TEST B: POKE VS DIVE
// -----------------------------------------------------------------------------
console.log('\n--- TEST B: POKE VS DIVE ---');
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
const resB_Rev = evaluateCompositionValue({ allyTeam: teamB_Dive, enemyTeam: teamB_Poke });

console.log('Poke Team:', formatTeam(teamB_Poke));
console.log('Dive Team:', formatTeam(teamB_Dive));
console.log(`Scores -> Poke: ${resB_Fwd.compositionValue}, Dive: ${resB_Rev.compositionValue} (Sum: ${resB_Fwd.compositionValue + resB_Rev.compositionValue})`);
console.log(`Poke WinCon: ${resB_Fwd.primaryWinCondition}`);
console.log(`Dive WinCon: ${resB_Fwd.enemyWinCondition}`);
console.log(`Key Interactions:`);
resB_Fwd.keyInteractions.forEach(k => console.log(`  * ${k}`));

assert('Test B: Anti-symmetric sum is 100', resB_Fwd.compositionValue + resB_Rev.compositionValue === 100);
assert('Test B: Poke team does NOT claim to dive enemy carries', !resB_Fwd.keyInteractions.some(k => k.includes('Allied high-mobility divers') && k.includes('command direct lethal access')));
assert('Test B: Dive team exploits lack of peel against squishy poke squad', resB_Fwd.compositionValue <= 45);

// -----------------------------------------------------------------------------
// TEST C: SPLIT VS DEATHBALL
// -----------------------------------------------------------------------------
console.log('\n--- TEST C: SPLIT VS DEATHBALL ---');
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

const resC_Fwd = evaluateCompositionValue({ allyTeam: teamC_Split, enemyTeam: teamC_Deathball });
const resC_Rev = evaluateCompositionValue({ allyTeam: teamC_Deathball, enemyTeam: teamC_Split });

console.log('Split Team    :', formatTeam(teamC_Split));
console.log('Deathball Team:', formatTeam(teamC_Deathball));
console.log(`Scores -> Split: ${resC_Fwd.compositionValue}, Deathball: ${resC_Rev.compositionValue} (Sum: ${resC_Fwd.compositionValue + resC_Rev.compositionValue})`);
console.log(`Split WinCon    : ${resC_Fwd.primaryWinCondition}`);
console.log(`Deathball WinCon: ${resC_Fwd.enemyWinCondition}`);
console.log(`Realizable WinConditions:`, resC_Fwd.realizableWinConditions);
console.log(`Key Interactions:`);
resC_Fwd.keyInteractions.forEach(k => console.log(`  * ${k}`));

assert('Test C: Anti-symmetric sum is 100', resC_Fwd.compositionValue + resC_Rev.compositionValue === 100);
assert('Test C: Fiora side lane pressure recognized and Deathball wombo intercepted by Braum/disengage', resC_Fwd.keyInteractions.some(k => k.includes('SPLIT_PUSH') || k.includes('TEAMFIGHT_STRUCTURE')));

// -----------------------------------------------------------------------------
// TEST D: ANTI-DIVE
// -----------------------------------------------------------------------------
console.log('\n--- TEST D: ANTI-DIVE ---');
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

const resD_Fwd = evaluateCompositionValue({ allyTeam: teamD_AntiDive, enemyTeam: teamD_Dive });
const resD_Rev = evaluateCompositionValue({ allyTeam: teamD_Dive, enemyTeam: teamD_AntiDive });

console.log('Anti-Dive Team:', formatTeam(teamD_AntiDive));
console.log('Dive Team     :', formatTeam(teamD_Dive));
console.log(`Scores -> Anti-Dive: ${resD_Fwd.compositionValue}, Dive: ${resD_Rev.compositionValue} (Sum: ${resD_Fwd.compositionValue + resD_Rev.compositionValue})`);
console.log(`Key Interactions:`);
resD_Fwd.keyInteractions.forEach(k => console.log(`  * ${k}`));

assert('Test D: Anti-Dive favored against pure dive without tank shred', resD_Fwd.compositionValue >= 55);

// -----------------------------------------------------------------------------
// TEST E: DAMAGE PROFILE (MONO-AD INTO ARMOR STACKERS)
// -----------------------------------------------------------------------------
console.log('\n--- TEST E: DAMAGE PROFILE ---');
const teamE_MonoAD: TeamCompositionParticipant[] = [
  { championId: 'Malphite', role: 'TOP' }, // Malphite magic
  { championId: 'Vi', role: 'JUNGLE' },
  { championId: 'Zed', role: 'MID' },
  { championId: 'Jhin', role: 'ADC' },
  { championId: 'Pyke', role: 'SUPPORT' }
];

// Let's create a pure mono-physical team: Aatrox, Vi, Zed, Jhin, Pyke
const teamE_PureAD: TeamCompositionParticipant[] = [
  { championId: 'Aatrox', role: 'TOP' },
  { championId: 'Vi', role: 'JUNGLE' },
  { championId: 'Zed', role: 'MID' },
  { championId: 'Jhin', role: 'ADC' },
  { championId: 'Pyke', role: 'SUPPORT' }
];

const teamE_ArmorTanks: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Maokai', role: 'JUNGLE' },
  { championId: 'Viktor', role: 'MID' },
  { championId: 'KogMaw', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];

const resE_Fwd = evaluateCompositionValue({ allyTeam: teamE_PureAD, enemyTeam: teamE_ArmorTanks });
const resE_Rev = evaluateCompositionValue({ allyTeam: teamE_ArmorTanks, enemyTeam: teamE_PureAD });

console.log('Pure AD Team   :', formatTeam(teamE_PureAD));
console.log('Armor Tank Team:', formatTeam(teamE_ArmorTanks));
console.log(`Scores -> Pure AD: ${resE_Fwd.compositionValue}, Tanks: ${resE_Rev.compositionValue}`);
console.log(`Key Interactions:`);
resE_Fwd.keyInteractions.forEach(k => console.log(`  * ${k}`));

assert('Test E: Mono-physical is punished when enemy has armor stacking tanks', resE_Fwd.keyInteractions.some(k => k.includes('DAMAGE_PROFILE_RESISTANCE') && k.includes('armor')));
assert('Test E: Pure AD is disadvantaged against Ornn + Maokai + KogMaw + Lulu', resE_Fwd.compositionValue <= 40);

// -----------------------------------------------------------------------------
// TEST F: PROTECT THE HYPERCARRY
// -----------------------------------------------------------------------------
console.log('\n--- TEST F: PROTECT THE HYPERCARRY ---');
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

const resF_Fwd = evaluateCompositionValue({ allyTeam: teamF_Protect, enemyTeam: teamF_Aggro });
const resF_Rev = evaluateCompositionValue({ allyTeam: teamF_Aggro, enemyTeam: teamF_Protect });

console.log('Protect Team:', formatTeam(teamF_Protect));
console.log('Aggro Team  :', formatTeam(teamF_Aggro));
console.log(`Scores -> Protect: ${resF_Fwd.compositionValue}, Aggro: ${resF_Rev.compositionValue}`);
console.log(`Protect WinCon: ${resF_Fwd.primaryWinCondition}`);
console.log(`Key Interactions:`);
resF_Fwd.keyInteractions.forEach(k => console.log(`  * ${k}`));

assert('Test F: Protect-the-carry is recognized', resF_Fwd.primaryWinCondition === 'PROTECT_THE_HYPERCARRY');
assert('Test F: Anti-dash and peel protects Aphelios from Vi/Talon', resF_Fwd.compositionValue >= 58);

// -----------------------------------------------------------------------------
// TEST G: SUBSTITUTION TESTS (LULU -> SONA, POPPY -> BRAUM, ETC.)
// -----------------------------------------------------------------------------
console.log('\n--- TEST G: SUBSTITUTION TESTS ---');
// G1: Lulu vs Sona (Peel vs Dive)
const teamG_WithLulu: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Viktor', role: 'MID' },
  { championId: 'Jinx', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];

const teamG_WithSona: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Viktor', role: 'MID' },
  { championId: 'Jinx', role: 'ADC' },
  { championId: 'Sona', role: 'SUPPORT' }
];

const enemyDivers: TeamCompositionParticipant[] = [
  { championId: 'Camille', role: 'TOP' },
  { championId: 'Nocturne', role: 'JUNGLE' },
  { championId: 'Akali', role: 'MID' },
  { championId: 'KaiSa', role: 'ADC' },
  { championId: 'Leona', role: 'SUPPORT' }
];

const evalLulu = evaluateCompositionValue({ allyTeam: teamG_WithLulu, enemyTeam: enemyDivers });
const evalSona = evaluateCompositionValue({ allyTeam: teamG_WithSona, enemyTeam: enemyDivers });
console.log(`G1 Defense vs Dive -> With Lulu: ${evalLulu.compositionValue}, With Sona: ${evalSona.compositionValue}`);
assert('Test G1: Lulu provides superior anti-dive peel compared to Sona against Camille/Nocturne/Akali', evalLulu.compositionValue > evalSona.compositionValue);

// G2: Janna vs Soraka (Disengage vs Wombo)
const womboOpponents: TeamCompositionParticipant[] = [
  { championId: 'Malphite', role: 'TOP' },
  { championId: 'Amumu', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'MissFortune', role: 'ADC' },
  { championId: 'Rell', role: 'SUPPORT' }
];
const teamJanna: TeamCompositionParticipant[] = [
  { championId: 'Gragas', role: 'TOP' },
  { championId: 'LeeSin', role: 'JUNGLE' },
  { championId: 'Azir', role: 'MID' },
  { championId: 'Ezreal', role: 'ADC' },
  { championId: 'Janna', role: 'SUPPORT' }
];
const teamSoraka: TeamCompositionParticipant[] = [
  { championId: 'Gragas', role: 'TOP' },
  { championId: 'LeeSin', role: 'JUNGLE' },
  { championId: 'Azir', role: 'MID' },
  { championId: 'Ezreal', role: 'ADC' },
  { championId: 'Soraka', role: 'SUPPORT' }
];
const evalJanna = evaluateCompositionValue({ allyTeam: teamJanna, enemyTeam: womboOpponents });
const evalSoraka = evaluateCompositionValue({ allyTeam: teamSoraka, enemyTeam: womboOpponents });
console.log(`G2 Disengage vs Wombo -> With Janna: ${evalJanna.compositionValue}, With Soraka: ${evalSoraka.compositionValue}`);
assert('Test G2: Janna provides superior disengage reset against Wombo combo compared to Soraka', evalJanna.compositionValue > evalSoraka.compositionValue);

// G3: Fiora vs Shen (Split Push 1-3-1 Threat)
const deathballCore: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Viktor', role: 'MID' },
  { championId: 'Jinx', role: 'ADC' },
  { championId: 'Braum', role: 'SUPPORT' }
];
const teamFiora: TeamCompositionParticipant[] = [
  { championId: 'Fiora', role: 'TOP' },
  { championId: 'JarvanIV', role: 'JUNGLE' },
  { championId: 'Anivia', role: 'MID' },
  { championId: 'Sivir', role: 'ADC' },
  { championId: 'Janna', role: 'SUPPORT' }
];
const teamShen: TeamCompositionParticipant[] = [
  { championId: 'Shen', role: 'TOP' },
  { championId: 'JarvanIV', role: 'JUNGLE' },
  { championId: 'Anivia', role: 'MID' },
  { championId: 'Sivir', role: 'ADC' },
  { championId: 'Janna', role: 'SUPPORT' }
];
const evalFiora = evaluateCompositionValue({ allyTeam: teamFiora, enemyTeam: deathballCore });
const evalShen = evaluateCompositionValue({ allyTeam: teamShen, enemyTeam: deathballCore });
console.log(`G3 Side-Lane Pressure -> With Fiora: ${evalFiora.compositionValue}, With Shen: ${evalShen.compositionValue}`);
assert('Test G3: Fiora commands superior split-push leverage against teamfight draft compared to Shen', evalFiora.compositionValue > evalShen.compositionValue);

// G4: Vayne vs Jhin (% Max HP Tank Shred into 2 Tanks)
const heavyTankEnemy: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Viktor', role: 'MID' },
  { championId: 'Ashe', role: 'ADC' },
  { championId: 'Braum', role: 'SUPPORT' }
];
const teamVayne: TeamCompositionParticipant[] = [
  { championId: 'Darius', role: 'TOP' },
  { championId: 'LeeSin', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'Vayne', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];
const teamJhin: TeamCompositionParticipant[] = [
  { championId: 'Darius', role: 'TOP' },
  { championId: 'LeeSin', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'Jhin', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];
const evalVayne = evaluateCompositionValue({ allyTeam: teamVayne, enemyTeam: heavyTankEnemy });
const evalJhin = evaluateCompositionValue({ allyTeam: teamJhin, enemyTeam: heavyTankEnemy });
console.log(`G4 Tank Shred into Ornn/Sejuani/Braum -> With Vayne: ${evalVayne.compositionValue}, With Jhin: ${evalJhin.compositionValue}`);
assert('Test G4: Vayne (%HP true damage) outperforms flat damage Jhin into heavy tank frontline', evalVayne.compositionValue > evalJhin.compositionValue);

// G5: Ornn vs Kennen (Frontline Anchor into Full AD)
const fullADEnemy: TeamCompositionParticipant[] = [
  { championId: 'Aatrox', role: 'TOP' },
  { championId: 'Vi', role: 'JUNGLE' },
  { championId: 'Zed', role: 'MID' },
  { championId: 'Jhin', role: 'ADC' },
  { championId: 'Pyke', role: 'SUPPORT' }
];
const teamOrnn: TeamCompositionParticipant[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'JarvanIV', role: 'JUNGLE' },
  { championId: 'Viktor', role: 'MID' },
  { championId: 'KogMaw', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];
const teamKennen: TeamCompositionParticipant[] = [
  { championId: 'Kennen', role: 'TOP' },
  { championId: 'JarvanIV', role: 'JUNGLE' },
  { championId: 'Viktor', role: 'MID' },
  { championId: 'KogMaw', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' }
];
const evalOrnn = evaluateCompositionValue({ allyTeam: teamOrnn, enemyTeam: fullADEnemy });
const evalKennen = evaluateCompositionValue({ allyTeam: teamKennen, enemyTeam: fullADEnemy });
console.log(`G5 Frontline Anchor into Full AD -> With Ornn: ${evalOrnn.compositionValue}, With Kennen: ${evalKennen.compositionValue}`);
assert('Test G5: Ornn provides superior armor stacking frontline against full AD compared to Kennen', evalOrnn.compositionValue > evalKennen.compositionValue);

// -----------------------------------------------------------------------------
// TEST H: MIRROR TEST (A VS A)
// -----------------------------------------------------------------------------
console.log('\n--- TEST H: MIRROR TEST (A VS A) ---');
const mirrorComp: TeamCompositionParticipant[] = [
  { championId: 'Aatrox', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Ahri', role: 'MID' },
  { championId: 'Jinx', role: 'ADC' },
  { championId: 'Thresh', role: 'SUPPORT' }
];

const resMirror = evaluateCompositionValue({ allyTeam: mirrorComp, enemyTeam: mirrorComp });
console.log(`Mirror Score: ${resMirror.compositionValue}, Verdict: ${resMirror.verdict}`);
console.log(`Explanation: "${resMirror.compositionExplanation}"`);

assert('Test H: Mirror matchup produces exactly 50', resMirror.compositionValue === 50);
assert('Test H: Mirror matchup has NEUTRAL verdict', resMirror.verdict === 'NEUTRAL');
assert('Test H: Mirror explanation denotes strategic parity without contradictory insults', !resMirror.keyInteractions.some(k => k.includes('dismantles allied frontline')));

// -----------------------------------------------------------------------------
// CODE SEARCH AUDIT (VERIFY ZERO FORBIDDEN STRINGS / SCORES)
// -----------------------------------------------------------------------------
console.log('\n--- CODE SEARCH AUDIT ---');
console.log('Checking compositionValueEngine.ts for forbidden power scores and averages...');

import * as fs from 'fs';
const code = fs.readFileSync('./src/utils/compositionValueEngine.ts', 'utf-8');

const forbiddenScalars = [
  'aInitiatePower',
  'bDisengagePower',
  'aDiveThreat',
  'bCarryVulnerability',
  'aFrontlineCount',
  'bShredCount',
  'avgEarlyPower',
  'avgMidPower',
  'avgLatePower',
  'avgScaling',
  'avgWaveclear',
  'engageCapacity',
  'teamEngageScore',
  'aggregateEngage',
  'averageScaling',
  'teamWaveValue',
  'A_BALANCED_MIXED_DAMAGE'
];

for (const f of forbiddenScalars) {
  assert(`Forbidden variable/scalar absent: ${f}`, !code.includes(f));
}

console.log('\n================================================================');
if (allPassed) {
  console.log('ALL PHASE 3.1 TESTS PASSED SUCCESSFULLY!');
} else {
  console.error('SOME TESTS FAILED! CHECK OUTPUT ABOVE.');
}
console.log('================================================================');
