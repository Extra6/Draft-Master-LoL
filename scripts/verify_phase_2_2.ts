import { evaluateSoloLaneValue, evaluateDuoLaneValue, calculateLaneValue, Role } from '../src/utils/laneValueEngine';
import { LANE_PROFILES_REGISTRY } from '../src/utils/championLaneProfiles';

console.log('===============================================================');
console.log('PHASE 2.2 — VERIFICATION SUITE FOR ARCHITECTURAL LANE ENGINE');
console.log('===============================================================\n');

// 1. MANDATORY MATCHUPS
const mandatoryMatchups = [
  { cA: 'Renekton', rA: 'TOP', cB: 'Quinn', rB: 'TOP' },
  { cA: 'Garen', rA: 'TOP', cB: 'Cassiopeia', rB: 'TOP' },
  { cA: 'Malzahar', rA: 'MID', cB: 'Yasuo', rB: 'MID' },
  { cA: 'Poppy', rA: 'TOP', cB: 'Riven', rB: 'TOP' },
  { cA: 'Shen', rA: 'TOP', cB: 'Jax', rB: 'TOP' },
  { cA: 'Morgana', rA: 'SUPPORT', cB: 'Thresh', rB: 'SUPPORT' },
  { cA: 'Sion', rA: 'TOP', cB: 'Chogath', rB: 'TOP' },
  { cA: 'Draven', rA: 'ADC', cB: 'Lucian', rB: 'ADC' },
  { cA: 'Darius', rA: 'TOP', cB: 'Gnar', rB: 'TOP' },
  // Off-meta
  { cA: 'Malphite', rA: 'ADC', cB: 'Caitlyn', rB: 'ADC' },
  { cA: 'Yasuo', rA: 'JUNGLE', cB: 'LeeSin', rB: 'JUNGLE' },
  { cA: 'Galio', rA: 'TOP', cB: 'Maokai', rB: 'TOP' },
  { cA: 'Gragas', rA: 'SUPPORT', cB: 'Leona', rB: 'SUPPORT' },
  // Generalizability check with OTHER champions having same capabilities:
  { cA: 'Pantheon', rA: 'TOP', cB: 'Yasuo', rB: 'TOP', note: 'Pantheon point-and-click stun vs high dash' },
  { cA: 'Blitzcrank', rA: 'SUPPORT', cB: 'Sett', rB: 'SUPPORT', note: 'Blitzcrank shield break vs Sett passive/grit shield' }
];

console.log('--- 1. MANDATORY PAIRS & DIRECTIONALITY ---');
for (const m of mandatoryMatchups) {
  const fwd = evaluateSoloLaneValue({ championId: m.cA, role: m.rA as Role }, { championId: m.cB, role: m.rB as Role });
  const rev = evaluateSoloLaneValue({ championId: m.cB, role: m.rB as Role }, { championId: m.cA, role: m.rA as Role });
  console.log(`${m.cA} (${m.rA}) vs ${m.cB} (${m.rB}):`);
  console.log(`  Forward : Score ${fwd.laneValue} [${fwd.laneVerdict}] | Volatility: ${fwd.laneVolatility}`);
  console.log(`            Factors: ${fwd.keyFactors.join('; ')}`);
  console.log(`  Reverse : Score ${rev.laneValue} [${rev.laneVerdict}] | Volatility: ${rev.laneVolatility}`);
  console.log(`  Sum: ${fwd.laneValue + rev.laneValue}\n`);
}

// 2. POKE VS SUSTAIN CAUSAL TEST CASES
console.log('--- 2. POKE VS SUSTAIN SCENARIO TEST ---');
// A) High poke + sufficient range + low rival sustain: Caitlyn vs Vayne
const caseA = evaluateSoloLaneValue({ championId: 'Caitlyn', role: 'ADC' }, { championId: 'Vayne', role: 'ADC' });
console.log(`Case A (High Poke + Long Range vs Low Sustain - Caitlyn vs Vayne):`);
console.log(`  Score: ${caseA.laneValue} | Factors: ${caseA.keyFactors.join('; ')}`);

// B) High poke but melee/insufficient range: Malphite vs Jayce
const caseB = evaluateSoloLaneValue({ championId: 'Malphite', role: 'TOP' }, { championId: 'Jayce', role: 'TOP' });
console.log(`Case B (Melee Poke vs Long Range - Malphite vs Jayce):`);
console.log(`  Score: ${caseB.laneValue} | Factors: ${caseB.keyFactors.join('; ')}`);

// C) High poke vs strong sustain/neutralization: Jayce vs Cho'Gath
const caseC = evaluateSoloLaneValue({ championId: 'Jayce', role: 'TOP' }, { championId: 'Chogath', role: 'TOP' });
console.log(`Case C (High Poke vs High Sustain - Jayce vs Cho'Gath):`);
console.log(`  Score: ${caseC.laneValue} | Factors: ${caseC.keyFactors.join('; ')}`);

// D) Low poke but strong all-in: Darius vs Sion
const caseD = evaluateSoloLaneValue({ championId: 'Darius', role: 'TOP' }, { championId: 'Sion', role: 'TOP' });
console.log(`Case D (Low Poke + Strong All-In - Darius vs Sion):`);
console.log(`  Score: ${caseD.laneValue} | Factors: ${caseD.keyFactors.join('; ')}`);

console.log();

// 3. GAREN VS CASSIOPEIA SPECIFIC CHECK
console.log('--- 3. GAREN VS CASSIOPEIA CONTEXTUAL RESOURCE CHECK ---');
const garenVsCass = evaluateSoloLaneValue({ championId: 'Garen', role: 'TOP' }, { championId: 'Cassiopeia', role: 'TOP' });
console.log(`Garen vs Cassiopeia Score: ${garenVsCass.laneValue} [${garenVsCass.laneVerdict}]`);
console.log(`Factors: ${garenVsCass.keyFactors.join('; ')}`);
console.log(`Does Garen get a false resource advantage? ${garenVsCass.advantages.some(a => a.includes('resourceless')) ? 'YES (BUG)' : 'NO (PASSED: Contextual check blocked false resource bonus)'}`);
console.log();

// 4. MALZAHAR VS YASUO SPECIFIC CHECK
console.log('--- 4. MALZAHAR VS YASUO WAVECLEAR CHECK ---');
const malzVsYas = evaluateSoloLaneValue({ championId: 'Malzahar', role: 'MID' }, { championId: 'Yasuo', role: 'MID' });
console.log(`Malzahar vs Yasuo Score: ${malzVsYas.laneValue} [${malzVsYas.laneVerdict}]`);
console.log(`Factors: ${malzVsYas.keyFactors.join('; ')}`);
console.log(`Advantage text: ${malzVsYas.advantages.join(' | ')}`);
console.log();

// 5. VOLATILITY CHECK: SION VS CHOGATH VS DRAVEN VS LUCIAN
console.log('--- 5. VOLATILITY EXPLANATORY METRIC CHECK ---');
const sionCho = evaluateSoloLaneValue({ championId: 'Sion', role: 'TOP' }, { championId: 'Chogath', role: 'TOP' });
const dravenLucian = evaluateSoloLaneValue({ championId: 'Draven', role: 'ADC' }, { championId: 'Lucian', role: 'ADC' });
console.log(`Sion vs Cho'Gath     => Value: ${sionCho.laneValue} | Volatility: ${sionCho.laneVolatility}`);
console.log(`Draven vs Lucian    => Value: ${dravenLucian.laneValue} | Volatility: ${dravenLucian.laneVolatility}`);
console.log();

// 6. ANTI-POWER-RANKING TEST
console.log('--- 6. ANTI-POWER-RANKING TEST ---');
const poppyVsRiven = evaluateSoloLaneValue({ championId: 'Poppy', role: 'TOP' }, { championId: 'Riven', role: 'TOP' });
const renektonVsQuinn = evaluateSoloLaneValue({ championId: 'Renekton', role: 'TOP' }, { championId: 'Quinn', role: 'TOP' });
console.log(`Poppy (0 VERY_HIGHs) vs Riven: ${poppyVsRiven.laneValue}`);
console.log(`Renekton (4 VERY_HIGHs) vs Quinn: ${renektonVsQuinn.laneValue}`);
if (poppyVsRiven.laneValue > renektonVsQuinn.laneValue) {
  console.log('[PASS] Contextual interaction beats raw attribute count.');
} else {
  console.log('[FAIL] Power score anomaly.');
}
console.log();

// 7. FULL 173 x 173 MATRIX & STATS
console.log('--- 7. FULL 173 x 173 MATRIX STATS ---');
const allChamps = Object.keys(LANE_PROFILES_REGISTRY);
const scores: number[] = [];
let nanCount = 0;
let outOfBoundsCount = 0;
let minVal = 999;
let maxVal = -999;
const extremeHighs: Array<{ ally: string; opp: string; score: number }> = [];
const extremeLows: Array<{ ally: string; opp: string; score: number }> = [];

for (let i = 0; i < allChamps.length; i++) {
  for (let j = 0; j < allChamps.length; j++) {
    if (i === j) continue;
    const c1 = allChamps[i];
    const c2 = allChamps[j];
    const res = evaluateSoloLaneValue({ championId: c1, role: 'TOP' }, { championId: c2, role: 'TOP' });
    const val = res.laneValue;
    if (isNaN(val)) nanCount++;
    if (val < 0 || val > 100) outOfBoundsCount++;
    if (val < minVal) minVal = val;
    if (val > maxVal) maxVal = val;
    if (val >= 80) extremeHighs.push({ ally: c1, opp: c2, score: val });
    if (val <= 20) extremeLows.push({ ally: c1, opp: c2, score: val });
    scores.push(val);
  }
}

scores.sort((a, b) => a - b);
const total = scores.length;
const mean = scores.reduce((sum, s) => sum + s, 0) / total;
const median = scores[Math.floor(total / 2)];
const variance = scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / total;
const stdDev = Math.sqrt(variance);

const b_less20 = scores.filter(s => s < 20).length;
const b_20_30 = scores.filter(s => s >= 20 && s < 30).length;
const b_30_40 = scores.filter(s => s >= 30 && s < 40).length;
const b_40_50 = scores.filter(s => s >= 40 && s < 50).length;
const b_50_60 = scores.filter(s => s >= 50 && s <= 60).length;
const b_60_70 = scores.filter(s => s > 60 && s <= 70).length;
const b_70_80 = scores.filter(s => s > 70 && s <= 80).length;
const b_above80 = scores.filter(s => s >= 80).length;

console.log(`Total Matrix Size: ${total} matchups`);
console.log(`Min: ${minVal} | Max: ${maxVal} | Mean: ${mean.toFixed(2)} | Median: ${median} | StdDev: ${stdDev.toFixed(2)}`);
console.log(`NaN: ${nanCount} | Out of Bounds: ${outOfBoundsCount}`);
console.log(`Histogram:`);
console.log(`  < 20    : ${b_less20.toString().padStart(5)} (${((b_less20 / total) * 100).toFixed(2)}%)`);
console.log(`  20 - 30 : ${b_20_30.toString().padStart(5)} (${((b_20_30 / total) * 100).toFixed(2)}%)`);
console.log(`  30 - 40 : ${b_30_40.toString().padStart(5)} (${((b_30_40 / total) * 100).toFixed(2)}%)`);
console.log(`  40 - 50 : ${b_40_50.toString().padStart(5)} (${((b_40_50 / total) * 100).toFixed(2)}%)`);
console.log(`  50 - 60 : ${b_50_60.toString().padStart(5)} (${((b_50_60 / total) * 100).toFixed(2)}%)`);
console.log(`  60 - 70 : ${b_60_70.toString().padStart(5)} (${((b_60_70 / total) * 100).toFixed(2)}%)`);
console.log(`  70 - 80 : ${b_70_80.toString().padStart(5)} (${((b_70_80 / total) * 100).toFixed(2)}%)`);
console.log(`  >= 80   : ${b_above80.toString().padStart(5)} (${((b_above80 / total) * 100).toFixed(2)}%)`);

console.log(`\nSample Extreme Highs (>= 80):`);
extremeHighs.slice(0, 5).forEach(e => console.log(`  ${e.ally} vs ${e.opp} = ${e.score}`));

console.log(`\nSample Extreme Lows (<= 20):`);
extremeLows.slice(0, 5).forEach(e => console.log(`  ${e.ally} vs ${e.opp} = ${e.score}`));
