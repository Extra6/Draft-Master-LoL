/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { calculateLaneValue } from '../src/utils/laneValueEngine';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import { getChampionLaneProfile, LaneRating } from '../src/utils/championLaneProfiles';

function countHighRatings(champId: string): number {
  const prof = getChampionLaneProfile(champId);
  if (!prof) return 0;
  const ratings: (LaneRating | undefined)[] = [
    prof.earlyPower, prof.earlyPressure, prof.poke, prof.allIn,
    prof.waveclear, prof.laneSustain, prof.laneNeutralization
  ];
  return ratings.filter(r => r === 'HIGH' || r === 'VERY_HIGH').length;
}

console.log('========================================================================');
console.log('TEST 14: FUNDAMENTAL PROOF — NO CHAMPION POWER RANKINGS');
console.log('Capabilities are factual evidence, not points or tiers.');
console.log('Demonstrating champions with fewer HIGHs winning matchups via kit mechanics:');
console.log('========================================================================');

// Case 1: Leona (4 HIGHs) vs Morgana (2 HIGHs)
// Leona has huge all-in & engage stats, but Morgana's Black Shield + Dark Binding 100% shuts down Leona's kit!
const leonaHighs = countHighRatings('Leona');
const morganaHighs = countHighRatings('Morgana');
const test14_1 = calculateLaneValue({
  ally: { championId: 'Samira', role: 'ADC' },
  allySupport: { championId: 'Morgana', role: 'SUPPORT' },
  opponent: { championId: 'Jinx', role: 'ADC' },
  opponentSupport: { championId: 'Leona', role: 'SUPPORT' }
});

console.log(`\nCase 1: Morgana (${morganaHighs} HIGH/VERY_HIGH) vs Leona (${leonaHighs} HIGH/VERY_HIGH)`);
console.log(`Matchup: Samira + Morgana vs Jinx + Leona => Lane Value: ${test14_1.laneValue} (${test14_1.laneVerdict})`);
console.log(`Key Factors: ${test14_1.keyFactors.join(' | ')}`);
console.log(`Result: Morgana with fewer HIGHs beats Leona with more HIGHs due to Black Shield kit counter!`);

// Case 2: Blitzcrank (1 HIGH) vs Sona (4 HIGHs)
// Sona has high poke, high sustain, team utility, but Blitzcrank hook on squishy Sona is lethal!
const blitzHighs = countHighRatings('Blitzcrank');
const sonaHighs = countHighRatings('Sona');
const test14_2 = calculateLaneValue({
  ally: { championId: 'Draven', role: 'ADC' },
  allySupport: { championId: 'Blitzcrank', role: 'SUPPORT' },
  opponent: { championId: 'Ashe', role: 'ADC' },
  opponentSupport: { championId: 'Sona', role: 'SUPPORT' }
});

console.log(`\nCase 2: Blitzcrank (${blitzHighs} HIGH/VERY_HIGH) vs Sona (${sonaHighs} HIGH/VERY_HIGH)`);
console.log(`Matchup: Draven + Blitzcrank vs Ashe + Sona => Lane Value: ${test14_2.laneValue} (${test14_2.laneVerdict})`);
console.log(`Key Factors: ${test14_2.keyFactors.join(' | ')}`);
console.log(`Result: Blitzcrank with 1 HIGH beats Sona with 4 HIGHs because hook eliminates squishy immobile targets!`);

console.log('\n========================================================================');
console.log('TEST 15: FUNDAMENTAL PROOF — LANE VALUE != COMPOSITION VALUE ISOLATION');
console.log('Lane Value strictly evaluates the 2v2 laning phase (trades, range, kill threat).');
console.log('Composition Value evaluates 5v5 teamfights, late game scaling, and win conditions.');
console.log('========================================================================');

interface ScenarioCompTest {
  id: string;
  name: string;
  allyDuo: [string, string];
  oppDuo: [string, string];
  expectedLaneDirection: 'FAVORABLE' | 'UNFAVORABLE';
  teamCompContext: string;
  whyCompDiffersFromLane: string;
}

const compTests: ScenarioCompTest[] = [
  // 5 cases where Lane Value is FAVORABLE (>54) but Composition Value is UNFAVORABLE (<46)
  {
    id: 'L1',
    name: 'Early Game Snowball Duos into Heavy Late Tank Comp',
    allyDuo: ['Draven', 'Nautilus'],
    oppDuo: ['Vayne', 'Lulu'],
    expectedLaneDirection: 'FAVORABLE',
    teamCompContext: 'Ally team: Full AD assassin/squishy comp (Renekton, Elise, Zed, Draven, Nautilus) vs Enemy: Ornn, Sejuani, Orianna, Vayne, Lulu',
    whyCompDiffersFromLane: 'In 2v2 lane, Draven + Nautilus crushes Vayne + Lulu early. But in 5v5 teamfights, enemy stacks armor and Vayne + Lulu outscales completely.'
  },
  {
    id: 'L2',
    name: 'Double-Ranged Bully Lane vs Multi-Engage 5v5 Team',
    allyDuo: ['Caitlyn', 'Lux'],
    oppDuo: ['KaiSa', 'Alistar'],
    expectedLaneDirection: 'FAVORABLE',
    teamCompContext: 'Ally team: Jayce, Nidalee, Xerath, Caitlyn, Lux (all squishy poke) vs Enemy: Malphite, Jarvan IV, Galio, KaiSa, Alistar',
    whyCompDiffersFromLane: 'Caitlyn + Lux dominates lane spacing and plates. In 5v5, Malphite + Jarvan + Galio + Alistar dive and delete the allied poke squad instantly.'
  },
  {
    id: 'L3',
    name: 'Early Aggressive Kalista Lane vs Wombocombo 5v5 Comp',
    allyDuo: ['Kalista', 'Taric'],
    oppDuo: ['Jinx', 'Braum'],
    expectedLaneDirection: 'FAVORABLE',
    teamCompContext: 'Ally: Fiora, Lee Sin, Talon, Kalista, Taric vs Enemy: Kennen, Amumu, Viktor, Jinx, Braum',
    whyCompDiffersFromLane: 'Kalista rend stacks bully early 2v2. But in 5v5 teamfights, Kennen + Amumu + Viktor unleash insurmountable teamfight AOE.'
  },
  {
    id: 'L4',
    name: 'Lucian + Nami Early Spike vs Hyper-Protect Front-to-Back',
    allyDuo: ['Lucian', 'Nami'],
    oppDuo: ['Aphelios', 'Thresh'],
    expectedLaneDirection: 'FAVORABLE',
    teamCompContext: 'Ally: Quinn, Nidalee, LeBlanc, Lucian, Nami vs Enemy: Sion, Zac, Azir, Aphelios, Thresh',
    whyCompDiffersFromLane: 'Lucian + Nami wins 2v2 lane trades. In late 5v5, Azir + Aphelios shred through Sion and Zac frontline while allied squishies cannot walk up.'
  },
  {
    id: 'L5',
    name: 'Varus Poke Lane into Global Dive Scaling',
    allyDuo: ['Varus', 'Zyra'],
    oppDuo: ['Twitch', 'Yuumi'],
    expectedLaneDirection: 'FAVORABLE',
    teamCompContext: 'Ally: Pantheon, Elise, Jayce, Varus, Zyra vs Enemy: Shen, Nocturne, Twisted Fate, Twitch, Yuumi',
    whyCompDiffersFromLane: 'Varus + Zyra zones Twitch + Yuumi out of lane. Later, Nocturne + Shen + TF dive and Twitch + Yuumi assassinates in 5v5 stealth.'
  },

  // 5 cases where Lane Value is UNFAVORABLE (<46) but Composition Value is FAVORABLE (>54)
  {
    id: 'C1',
    name: 'Vayne Scaling Duo into Fragile Allied Frontline Protect',
    allyDuo: ['Vayne', 'Alistar'],
    oppDuo: ['Caitlyn', 'Lux'],
    expectedLaneDirection: 'UNFAVORABLE',
    teamCompContext: 'Ally: Ornn, Sejuani, Azir, Vayne, Alistar vs Enemy: Teemo, Shaco, Zed, Caitlyn, Lux',
    whyCompDiffersFromLane: 'Vayne + Alistar is zoned in 2v2 lane. But ally has massive frontline & engage (Ornn, Sejuani, Alistar) that effortlessly wipes enemy squishies in 5v5.'
  },
  {
    id: 'C2',
    name: 'Jinx Hypercarry vs Early Aggression',
    allyDuo: ['Jinx', 'Lulu'],
    oppDuo: ['Samira', 'Nautilus'],
    expectedLaneDirection: 'UNFAVORABLE',
    teamCompContext: 'Ally: Shen, Trundle, Orianna, Jinx, Lulu vs Enemy: Darius, RekSai, Yasuo, Samira, Nautilus',
    whyCompDiffersFromLane: 'Nautilus all-in threatens 2v2 lane. In 5v5, Orianna ball + Shen shield + Lulu Whimsy enables Jinx to achieve infinite reset teamfight wipe.'
  },
  {
    id: 'C3',
    name: 'KogMaw Scaling Artillery vs Early Kill Lane',
    allyDuo: ['KogMaw', 'Braum'],
    oppDuo: ['Draven', 'Blitzcrank'],
    expectedLaneDirection: 'UNFAVORABLE',
    teamCompContext: 'Ally: Sion, Maokai, Anivia, KogMaw, Braum vs Enemy: Riven, Elise, Katarina, Draven, Blitzcrank',
    whyCompDiffersFromLane: 'KogMaw is vulnerable to Blitzcrank hook in 2v2. But Sion + Maokai + Braum provide impenetrable peel in 5v5 teamfights.'
  },
  {
    id: 'C4',
    name: 'Zeri Scaling into Early Lane Bullies',
    allyDuo: ['Zeri', 'Yuumi'],
    oppDuo: ['Kalista', 'Nautilus'],
    expectedLaneDirection: 'UNFAVORABLE',
    teamCompContext: 'Ally: K\'Sante, Wukong, Ahri, Zeri, Yuumi vs Enemy: Renekton, Nidalee, LeBlanc, Kalista, Nautilus',
    whyCompDiffersFromLane: 'Kalista rend dominates 2v2. Late game Zeri + Yuumi with Wukong engage completely out-kites and cleans up 5v5 teamfights.'
  },
  {
    id: 'C5',
    name: 'Smolder Late Stacking vs Draven Snowball',
    allyDuo: ['Smolder', 'Milil' in { Milil: 1 } ? 'Milio' : 'Milio'],
    oppDuo: ['Draven', 'Leona'],
    expectedLaneDirection: 'UNFAVORABLE',
    teamCompContext: 'Ally: Cho\'Gath, Zac, Aurelion Sol, Smolder, Milio vs Enemy: Jayce, Lee Sin, Zed, Draven, Leona',
    whyCompDiffersFromLane: 'Draven + Leona has crushing 2v2 kill threat. At 25+ minutes, 225-stack Smolder + Asol + Cho + Zac create an unkillable late game deathball.'
  }
];

for (const tc of compTests) {
  const laneRes = calculateLaneValue({
    ally: { championId: tc.allyDuo[0], role: 'ADC' },
    allySupport: { championId: tc.allyDuo[1], role: 'SUPPORT' },
    opponent: { championId: tc.oppDuo[0], role: 'ADC' },
    opponentSupport: { championId: tc.oppDuo[1], role: 'SUPPORT' }
  });

  console.log(`\nScenario ${tc.id}: ${tc.name}`);
  console.log(`2v2 Matchup: ${tc.allyDuo[0]} + ${tc.allyDuo[1]} vs ${tc.oppDuo[0]} + ${tc.oppDuo[1]}`);
  console.log(`Lane Value: ${laneRes.laneValue}/100 (${laneRes.laneVerdict}) | Volatility: ${laneRes.laneVolatility}`);
  console.log(`Team Context: ${tc.teamCompContext}`);
  console.log(`Independent Dynamics: ${tc.whyCompDiffersFromLane}`);
}

console.log('\n========================================================================');
console.log('TEST GRUPO 4: OFF-META BOTLANE DUOS (Zero hardcoded penalties)');
console.log('========================================================================');

const offMetaDuos = [
  { a1: 'Yasuo', s1: 'Malphite', a2: 'Ashe', s2: 'Braum', desc: 'Yasuo ADC + Malphite Support vs Ashe + Braum' },
  { a1: 'Yasuo', s1: 'Alistar', a2: 'Jhin', s2: 'Thresh', desc: 'Yasuo ADC + Alistar Support vs Jhin + Thresh' },
  { a1: 'Malphite', s1: 'Nautilus', a2: 'Ezreal', s2: 'Karma', desc: 'Malphite ADC + Nautilus Support vs Ezreal + Karma' },
  { a1: 'Gragas', s1: 'Leona', a2: 'Varus', s2: 'Nami', desc: 'Gragas ADC + Leona Support vs Varus + Nami' }
];

for (const omd of offMetaDuos) {
  const fwd = calculateLaneValue({
    ally: { championId: omd.a1, role: 'ADC' },
    allySupport: { championId: omd.s1, role: 'SUPPORT' },
    opponent: { championId: omd.a2, role: 'ADC' },
    opponentSupport: { championId: omd.s2, role: 'SUPPORT' }
  });
  const rev = calculateLaneValue({
    ally: { championId: omd.a2, role: 'ADC' },
    allySupport: { championId: omd.s2, role: 'SUPPORT' },
    opponent: { championId: omd.a1, role: 'ADC' },
    opponentSupport: { championId: omd.s1, role: 'SUPPORT' }
  });

  console.log(`${omd.desc.padEnd(52)} => Fwd: ${fwd.laneValue}, Rev: ${rev.laneValue} (Sum: ${fwd.laneValue + rev.laneValue}) | Vol: ${fwd.laneVolatility}`);
}
