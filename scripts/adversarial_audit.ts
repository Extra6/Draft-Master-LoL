import { calculateLaneValue, evaluateSoloLaneValue, evaluateDuoLaneValue, Role } from '../src/utils/laneValueEngine';
import { LANE_PROFILES_REGISTRY, getChampionLaneProfile } from '../src/utils/championLaneProfiles';
import { getChampionCapabilities } from '../src/utils/championCapabilities';

console.log('===============================================================');
console.log('PHASE 2.1 — ADVERSARIAL AUDIT OF LANE VALUE ENGINE');
console.log('===============================================================\n');

// -------------------------------------------------------------
// 1. BATTERY OF 40+ MATCHUPS
// -------------------------------------------------------------
interface MatchupTest {
  name: string;
  ally: string;
  allyRole: Role;
  opp: string;
  oppRole: Role;
  allySupp?: string;
  oppSupp?: string;
  category: string;
}

const matchups40: MatchupTest[] = [
  // Favorables conocidos
  { name: 'Renekton vs Yasuo (Top)', ally: 'Renekton', allyRole: 'TOP', opp: 'Yasuo', oppRole: 'TOP', category: 'Known Favorable' },
  { name: 'Poppy vs Riven (Top)', ally: 'Poppy', allyRole: 'TOP', opp: 'Riven', oppRole: 'TOP', category: 'Known Favorable' },
  { name: 'Poppy vs Irelia (Top)', ally: 'Poppy', allyRole: 'TOP', opp: 'Irelia', oppRole: 'TOP', category: 'Known Favorable' },
  { name: 'Sivir vs Blitzcrank (Bot Supp vs ADC)', ally: 'Sivir', allyRole: 'ADC', opp: 'Blitzcrank', oppRole: 'SUPPORT', category: 'Known Favorable' },
  { name: 'Jax vs Tryndamere (Top)', ally: 'Jax', allyRole: 'TOP', opp: 'Tryndamere', oppRole: 'TOP', category: 'Known Favorable' },
  { name: 'Darius vs Sion (Top)', ally: 'Darius', allyRole: 'TOP', opp: 'Sion', oppRole: 'TOP', category: 'Known Favorable' },
  { name: 'Caitlyn vs Vayne (Bot solo)', ally: 'Caitlyn', allyRole: 'ADC', opp: 'Vayne', oppRole: 'ADC', category: 'Known Favorable' },
  
  // Desfavorables conocidos
  { name: 'Renekton vs Quinn (Top)', ally: 'Renekton', allyRole: 'TOP', opp: 'Quinn', oppRole: 'TOP', category: 'Known Unfavorable' },
  { name: 'Darius vs Quinn (Top)', ally: 'Darius', allyRole: 'TOP', opp: 'Quinn', oppRole: 'TOP', category: 'Known Unfavorable' },
  { name: 'Darius vs Gnar (Top)', ally: 'Darius', allyRole: 'TOP', opp: 'Gnar', oppRole: 'TOP', category: 'Known Unfavorable' },
  { name: 'Garen vs Vayne (Top)', ally: 'Garen', allyRole: 'TOP', opp: 'Vayne', oppRole: 'TOP', category: 'Known Unfavorable' },
  { name: 'Blitzcrank vs Morgana (Supp solo)', ally: 'Blitzcrank', allyRole: 'SUPPORT', opp: 'Morgana', oppRole: 'SUPPORT', category: 'Known Unfavorable' },
  { name: 'Yasuo vs Renekton (Mid)', ally: 'Yasuo', allyRole: 'MID', opp: 'Renekton', oppRole: 'MID', category: 'Known Unfavorable' },
  { name: 'Riven vs Poppy (Top)', ally: 'Riven', allyRole: 'TOP', opp: 'Poppy', oppRole: 'TOP', category: 'Known Unfavorable' },

  // Skill / Neutral
  { name: 'Orianna vs Viktor (Mid)', ally: 'Orianna', allyRole: 'MID', opp: 'Viktor', oppRole: 'MID', category: 'Skill / Neutral' },
  { name: 'Syndra vs Ahri (Mid)', ally: 'Syndra', allyRole: 'MID', opp: 'Ahri', oppRole: 'MID', category: 'Skill / Neutral' },
  { name: 'Fiora vs Riven (Top)', ally: 'Fiora', allyRole: 'TOP', opp: 'Riven', oppRole: 'TOP', category: 'Skill / Neutral' },
  { name: 'Aatrox vs Camille (Top)', ally: 'Aatrox', allyRole: 'TOP', opp: 'Camille', oppRole: 'TOP', category: 'Skill / Neutral' },
  { name: 'Sion vs Cho\'Gath (Top)', ally: 'Sion', allyRole: 'TOP', opp: 'Chogath', oppRole: 'TOP', category: 'Skill / Neutral' },
  { name: 'Kaisa vs Xayah (ADC solo)', ally: 'Kaisa', allyRole: 'ADC', opp: 'Xayah', oppRole: 'ADC', category: 'Skill / Neutral' },

  // Contradicciones de Perfil (pocos VERY_HIGH vs muchos VERY_HIGH)
  { name: 'Morgana vs Thresh (Supp solo)', ally: 'Morgana', allyRole: 'SUPPORT', opp: 'Thresh', oppRole: 'SUPPORT', category: 'Profile Contradiction' },
  { name: 'Shen vs Jax (Top)', ally: 'Shen', allyRole: 'TOP', opp: 'Jax', oppRole: 'TOP', category: 'Profile Contradiction' },
  { name: 'Warwick vs Renekton (Top)', ally: 'Warwick', allyRole: 'TOP', opp: 'Renekton', oppRole: 'TOP', category: 'Profile Contradiction' },
  { name: 'Malzahar vs Yasuo (Mid)', ally: 'Malzahar', allyRole: 'MID', opp: 'Yasuo', oppRole: 'MID', category: 'Profile Contradiction' },

  // Mechanical Counters
  { name: 'Yasuo vs Lux (Mid)', ally: 'Yasuo', allyRole: 'MID', opp: 'Lux', oppRole: 'MID', category: 'Mechanical Counter' },
  { name: 'Braum vs Ezreal (Bot supp vs ADC)', ally: 'Braum', allyRole: 'SUPPORT', opp: 'Ezreal', oppRole: 'ADC', category: 'Mechanical Counter' },
  { name: 'Samira vs Caitlyn (ADC solo)', ally: 'Samira', allyRole: 'ADC', opp: 'Caitlyn', oppRole: 'ADC', category: 'Mechanical Counter' },

  // Counterplay Fuerte (aparente ventaja pero jugable)
  { name: 'Illaoi vs Darius (Top)', ally: 'Illaoi', allyRole: 'TOP', opp: 'Darius', oppRole: 'TOP', category: 'Strong Counterplay' },
  { name: 'Gangplank vs Jayce (Top)', ally: 'Gangplank', allyRole: 'TOP', opp: 'Jayce', oppRole: 'TOP', category: 'Strong Counterplay' },
  { name: 'Katarina vs Kassadin (Mid)', ally: 'Katarina', allyRole: 'MID', opp: 'Kassadin', oppRole: 'MID', category: 'Strong Counterplay' },

  // Ranged vs Ranged
  { name: 'Xerath vs Ziggs (Mid)', ally: 'Xerath', allyRole: 'MID', opp: 'Ziggs', oppRole: 'MID', category: 'Ranged vs Ranged' },
  { name: 'Azir vs Ryze (Mid)', ally: 'Azir', allyRole: 'MID', opp: 'Ryze', oppRole: 'MID', category: 'Ranged vs Ranged' },
  { name: 'Lux vs Zoe (Mid)', ally: 'Lux', allyRole: 'MID', opp: 'Zoe', oppRole: 'MID', category: 'Ranged vs Ranged' },

  // Melee vs Melee
  { name: 'Darius vs Renekton (Top)', ally: 'Darius', allyRole: 'TOP', opp: 'Renekton', oppRole: 'TOP', category: 'Melee vs Melee' },
  { name: 'Trundle vs Warwick (Top)', ally: 'Trundle', allyRole: 'TOP', opp: 'Warwick', oppRole: 'TOP', category: 'Melee vs Melee' },
  { name: 'Nasus vs Kayle (Top)', ally: 'Nasus', allyRole: 'TOP', opp: 'Kayle', oppRole: 'TOP', category: 'Melee vs Melee (Scaling)' },

  // Melee vs Ranged
  { name: 'Garen vs Teemo (Top)', ally: 'Garen', allyRole: 'TOP', opp: 'Teemo', oppRole: 'TOP', category: 'Melee vs Ranged' },
  { name: 'Irelia vs Syndra (Mid)', ally: 'Irelia', allyRole: 'MID', opp: 'Syndra', oppRole: 'MID', category: 'Melee vs Ranged' },
  { name: 'Zed vs Anivia (Mid)', ally: 'Zed', allyRole: 'MID', opp: 'Anivia', oppRole: 'MID', category: 'Melee vs Ranged' },

  // Bot 2v2 Duos
  { name: 'Caitlyn+Lux vs Vayne+Alistar (2v2)', ally: 'Caitlyn', allyRole: 'ADC', opp: 'Vayne', oppRole: 'ADC', allySupp: 'Lux', oppSupp: 'Alistar', category: 'Bot 2v2' },
  { name: 'Lucian+Nami vs Draven+Leona (2v2)', ally: 'Lucian', allyRole: 'ADC', opp: 'Draven', oppRole: 'ADC', allySupp: 'Nami', oppSupp: 'Leona', category: 'Bot 2v2' },
  { name: 'Samira+Nautilus vs Sona+Jinx (2v2)', ally: 'Samira', allyRole: 'ADC', opp: 'Jinx', oppRole: 'ADC', allySupp: 'Nautilus', oppSupp: 'Sona', category: 'Bot 2v2' },
  { name: 'Ashe+Zyra vs Ezreal+Yuumi (2v2)', ally: 'Ashe', allyRole: 'ADC', opp: 'Ezreal', oppRole: 'ADC', allySupp: 'Zyra', oppSupp: 'Yuumi', category: 'Bot 2v2' },

  // Off-Meta Roles
  { name: 'Malphite ADC vs Caitlyn (ADC)', ally: 'Malphite', allyRole: 'ADC', opp: 'Caitlyn', oppRole: 'ADC', category: 'Off-Meta' },
  { name: 'Yasuo Jungle vs Lee Sin (Jungle)', ally: 'Yasuo', allyRole: 'JUNGLE', opp: 'LeeSin', oppRole: 'JUNGLE', category: 'Off-Meta' },
  { name: 'Aurora ADC vs Jinx (ADC)', ally: 'Aurora', allyRole: 'ADC', opp: 'Jinx', oppRole: 'ADC', category: 'Off-Meta' },
  { name: 'Galio Top vs Maokai (Top)', ally: 'Galio', allyRole: 'TOP', opp: 'Maokai', oppRole: 'TOP', category: 'Off-Meta' },
  { name: 'Gragas Support vs Leona (Support)', ally: 'Gragas', allyRole: 'SUPPORT', opp: 'Leona', oppRole: 'SUPPORT', category: 'Off-Meta' },
  { name: 'Jax Mid vs Zed (Mid)', ally: 'Jax', allyRole: 'MID', opp: 'Zed', oppRole: 'MID', category: 'Off-Meta' }
];

console.log('--- EXECUTING 40+ MATCHUPS BATTERY ---');
const results40 = matchups40.map(m => {
  let res;
  if (m.allySupp && m.oppSupp) {
    res = evaluateDuoLaneValue(
      { championId: m.ally, role: m.allyRole },
      { championId: m.allySupp, role: 'SUPPORT' },
      { championId: m.opp, role: m.oppRole },
      { championId: m.oppSupp, role: 'SUPPORT' }
    );
  } else {
    res = evaluateSoloLaneValue(
      { championId: m.ally, role: m.allyRole },
      { championId: m.opp, role: m.oppRole }
    );
  }
  return { ...m, res };
});

results40.forEach(r => {
  console.log(`[${r.category.padEnd(22)}] ${r.name.padEnd(42)} => Score: ${String(r.res.laneValue).padStart(2)} | Verdict: ${r.res.laneVerdict.padEnd(19)} | Factors: ${r.res.keyFactors.join(', ')}`);
});
console.log();

// -------------------------------------------------------------
// 2. DIRECTIONALITY AUDIT (A vs B vs B vs A)
// -------------------------------------------------------------
console.log('--- DIRECTIONALITY TEST (A vs B vs B vs A) ---');
const directionalPairs = [
  ['Renekton', 'Quinn', 'TOP'],
  ['Poppy', 'Riven', 'TOP'],
  ['Orianna', 'Viktor', 'MID'],
  ['Darius', 'Gnar', 'TOP'],
  ['Jax', 'Tryndamere', 'TOP'],
  ['Caitlyn', 'Vayne', 'ADC'],
  ['Garen', 'Teemo', 'TOP']
];

directionalPairs.forEach(([cA, cB, role]) => {
  const aVsB = evaluateSoloLaneValue({ championId: cA, role: role as Role }, { championId: cB, role: role as Role });
  const bVsA = evaluateSoloLaneValue({ championId: cB, role: role as Role }, { championId: cA, role: role as Role });
  const sum = aVsB.laneValue + bVsA.laneValue;
  console.log(`${cA} vs ${cB}: ${aVsB.laneValue} (${aVsB.laneVerdict})  <==>  ${cB} vs ${cA}: ${bVsA.laneValue} (${bVsA.laneVerdict}) | Sum: ${sum}`);
});
console.log();

// -------------------------------------------------------------
// 3. STATISTICAL MATRIX AUDIT (173 x 173)
// -------------------------------------------------------------
console.log('--- 173 x 173 FULL MATRIX AUDIT ---');
const allChamps = Object.keys(LANE_PROFILES_REGISTRY);
const scores: number[] = [];
let nanCount = 0;
let outOfBoundsCount = 0;
let emptyExplCount = 0;
let minVal = 999;
let maxVal = -999;

// Sample 173 x 173 (29,929 pairs)
for (let i = 0; i < allChamps.length; i++) {
  for (let j = 0; j < allChamps.length; j++) {
    if (i === j) continue;
    const c1 = allChamps[i];
    const c2 = allChamps[j];
    const res = evaluateSoloLaneValue({ championId: c1, role: 'TOP' }, { championId: c2, role: 'TOP' });
    const val = res.laneValue;
    if (isNaN(val)) nanCount++;
    if (val < 0 || val > 100) outOfBoundsCount++;
    if (!res.matchupExplanation || res.matchupExplanation.length === 0) emptyExplCount++;
    if (val < minVal) minVal = val;
    if (val > maxVal) maxVal = val;
    scores.push(val);
  }
}

scores.sort((a, b) => a - b);
const total = scores.length;
const mean = scores.reduce((sum, s) => sum + s, 0) / total;
const median = scores[Math.floor(total / 2)];
const variance = scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / total;
const stdDev = Math.sqrt(variance);

const b_less30 = scores.filter(s => s < 30).length;
const b_30_40 = scores.filter(s => s >= 30 && s < 40).length;
const b_40_50 = scores.filter(s => s >= 40 && s < 50).length;
const b_50_60 = scores.filter(s => s >= 50 && s <= 60).length;
const b_60_70 = scores.filter(s => s > 60 && s <= 70).length;
const b_70_80 = scores.filter(s => s > 70 && s <= 80).length;
const b_above80 = scores.filter(s => s > 80).length;

console.log(`Total Matchups Evaluated: ${total}`);
console.log(`Min: ${minVal} | Max: ${maxVal} | Mean: ${mean.toFixed(2)} | Median: ${median} | StdDev: ${stdDev.toFixed(2)}`);
console.log(`NaN: ${nanCount} | Out of Bounds (0-100): ${outOfBoundsCount} | Empty Explanations: ${emptyExplCount}`);
console.log('Histogram Distribution:');
console.log(`  < 30    : ${b_less30.toString().padStart(5)} (${((b_less30 / total) * 100).toFixed(1)}%)`);
console.log(`  30 - 40 : ${b_30_40.toString().padStart(5)} (${((b_30_40 / total) * 100).toFixed(1)}%)`);
console.log(`  40 - 50 : ${b_40_50.toString().padStart(5)} (${((b_40_50 / total) * 100).toFixed(1)}%)`);
console.log(`  50 - 60 : ${b_50_60.toString().padStart(5)} (${((b_50_60 / total) * 100).toFixed(1)}%)`);
console.log(`  60 - 70 : ${b_60_70.toString().padStart(5)} (${((b_60_70 / total) * 100).toFixed(1)}%)`);
console.log(`  70 - 80 : ${b_70_80.toString().padStart(5)} (${((b_70_80 / total) * 100).toFixed(1)}%)`);
console.log(`  > 80    : ${b_above80.toString().padStart(5)} (${((b_above80 / total) * 100).toFixed(1)}%)`);
console.log();
