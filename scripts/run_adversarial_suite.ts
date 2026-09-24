/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { traceDuoEvaluation } from './adversarial_audit_2v2';
import { calculateLaneValue, LaneMatchupInput } from '../src/utils/laneValueEngine';
import { LANE_PROFILES_REGISTRY } from '../src/utils/championLaneProfiles';
import { getChampionCapabilities } from '../src/utils/championCapabilities';

console.log('================================================================');
console.log('SECTION 3: TRAZABILIDAD COMPLETA DE PUNTOS (A, B, E, F, G, H)');
console.log('================================================================');

const auditCases = [
  { id: 'A', name: 'Draven + Nautilus vs Lucian + Bard', a1: 'Draven', s1: 'Nautilus', a2: 'Lucian', s2: 'Bard' },
  { id: 'B', name: 'Draven + Nautilus vs Lucian + Nami', a1: 'Draven', s1: 'Nautilus', a2: 'Lucian', s2: 'Nami' },
  { id: 'E', name: 'Caitlyn + Lux vs Vayne + Alistar', a1: 'Caitlyn', s1: 'Lux', a2: 'Vayne', s2: 'Alistar' },
  { id: 'F', name: 'Caitlyn + Alistar vs Vayne + Lux', a1: 'Caitlyn', s1: 'Alistar', a2: 'Vayne', s2: 'Lux' },
  { id: 'G', name: 'Samira + Nautilus vs Jinx + Lulu', a1: 'Samira', s1: 'Nautilus', a2: 'Jinx', s2: 'Lulu' },
  { id: 'H', name: 'Samira + Morgana vs Jinx + Leona', a1: 'Samira', s1: 'Morgana', a2: 'Jinx', s2: 'Leona' }
];

for (const c of auditCases) {
  const t = traceDuoEvaluation(c.a1, c.s1, c.a2, c.s2);
  console.log(`\nCase ${c.id}: ${c.name}`);
  console.log('  Baseline: 50.0');
  for (const [k, v] of Object.entries(t.breakdown)) {
    if (v !== 0) {
      console.log(`  - ${k.padEnd(24)}: ${v > 0 ? '+' : ''}${v.toFixed(1)}`);
    }
  }
  console.log(`  Total Shift              : ${t.totalShift > 0 ? '+' : ''}${t.totalShift.toFixed(1)}`);
  console.log(`  Dampened Shift (tanh)    : ${t.dampenedShift > 0 ? '+' : ''}${t.dampenedShift.toFixed(2)}`);
  console.log(`  Final Lane Value         : ${t.finalLaneValue}`);
}

console.log('\n================================================================');
console.log('SECTION 4: TEST DE ABLACIÓN (A y B)');
console.log('================================================================');

const ablationBlocks = [
  'ADC_ADC',
  'DoubleRanged',
  'Poke_Sustain',
  'Engage_FollowUp',
  'Synergy_Steroid',
  'Support_Counters',
  'Wave_Control'
];

for (const id of ['A', 'B']) {
  const c = auditCases.find(x => x.id === id)!;
  const full = traceDuoEvaluation(c.a1, c.s1, c.a2, c.s2);
  console.log(`\n--- Ablation for Case ${id}: ${c.name} (Full Score: ${full.finalLaneValue}, Total Shift: ${full.totalShift}) ---`);
  for (const b of ablationBlocks) {
    const ab = traceDuoEvaluation(c.a1, c.s1, c.a2, c.s2, b);
    const deltaShift = ab.totalShift - full.totalShift;
    const deltaScore = ab.finalLaneValue - full.finalLaneValue;
    console.log(`  Without ${b.padEnd(18)} => Score: ${ab.finalLaneValue} (delta score: ${deltaScore >= 0 ? '+' : ''}${deltaScore}, delta shift: ${deltaShift >= 0 ? '+' : ''}${deltaShift.toFixed(1)})`);
  }
}

console.log('\n================================================================');
console.log('SECTION 6: TEST DE INTERCAMBIO DE ADC');
console.log('================================================================');
const adcSwaps = [
  { name: 'A: Draven + Nautilus vs Lucian + Bard', a1: 'Draven', s1: 'Nautilus', a2: 'Lucian', s2: 'Bard' },
  { name: 'B: Jinx + Nautilus vs Lucian + Bard',   a1: 'Jinx',   s1: 'Nautilus', a2: 'Lucian', s2: 'Bard' },
  { name: 'C: Caitlyn + Lux vs Vayne + Alistar',   a1: 'Caitlyn', s1: 'Lux',     a2: 'Vayne',  s2: 'Alistar' },
  { name: 'D: Varus + Lux vs Vayne + Alistar',     a1: 'Varus',   s1: 'Lux',     a2: 'Vayne',  s2: 'Alistar' }
];

for (const sw of adcSwaps) {
  const t = traceDuoEvaluation(sw.a1, sw.s1, sw.a2, sw.s2);
  console.log(`\n${sw.name} => Score: ${t.finalLaneValue} (Total Shift: ${t.totalShift.toFixed(1)})`);
  for (const [k, v] of Object.entries(t.breakdown)) {
    if (v !== 0) console.log(`   ${k}: ${v > 0 ? '+' : ''}${v.toFixed(1)}`);
  }
}

console.log('\n================================================================');
console.log('SECTION 15 & 16: DISTRIBUCIÓN Y EXTREMOS EN MUESTRA GRANDE');
console.log('================================================================');

// Generate a large sample of valid, unique-champion botlane combinations
const champions = Object.keys(LANE_PROFILES_REGISTRY);

// Typical ADCs and Supports for realistic botlane distribution
const adcs = [
  'Ashe', 'Caitlyn', 'Draven', 'Ezreal', 'Jhin', 'Jinx', 'kaisa', 'Kalista', 'kogmaw', 
  'Lucian', 'MissFortune', 'Nilah', 'Samira', 'Sivir', 'Tristana', 'Twitch', 'Varus', 
  'Vayne', 'Xayah', 'Zeri', 'Aphelios', 'Yasuo', 'Ziggs'
];

const supports = [
  'Alistar', 'Bard', 'Blitzcrank', 'Braum', 'Janna', 'Karma', 'Leona', 'Lulu', 
  'Lux', 'Milio', 'Morgana', 'Nami', 'Nautilus', 'Pyke', 'Rakan', 'Rell', 
  'renata', 'Senna', 'Seraphine', 'Sona', 'Soraka', 'Taric', 'Thresh', 'Yuumi', 'Zyra'
];

const scores: number[] = [];
const extremes: { duo1: string; duo2: string; score: number; shift: number; breakdown: Record<string, number> }[] = [];

for (let i = 0; i < adcs.length; i++) {
  for (let j = 0; j < supports.length; j++) {
    for (let k = 0; k < adcs.length; k++) {
      for (let l = 0; l < supports.length; l++) {
        const a1 = adcs[i];
        const s1 = supports[j];
        const a2 = adcs[k];
        const s2 = supports[l];

        // Ensure 4 UNIQUE champions
        if (a1 === s1 || a2 === s2 || a1 === a2 || a1 === s2 || s1 === a2 || s1 === s2) continue;

        const res = traceDuoEvaluation(a1, s1, a2, s2);
        scores.push(res.finalLaneValue);

        if (res.finalLaneValue >= 80 || res.finalLaneValue <= 20) {
          extremes.push({
            duo1: `${a1} + ${s1}`,
            duo2: `${a2} + ${s2}`,
            score: res.finalLaneValue,
            shift: res.totalShift,
            breakdown: res.breakdown
          });
        }
      }
    }
  }
}

scores.sort((a, b) => a - b);
const n = scores.length;
const min = scores[0];
const max = scores[n - 1];
const sum = scores.reduce((acc, x) => acc + x, 0);
const mean = sum / n;
const median = n % 2 === 0 ? (scores[n / 2 - 1] + scores[n / 2]) / 2 : scores[Math.floor(n / 2)];
const variance = scores.reduce((acc, x) => acc + Math.pow(x - mean, 2), 0) / n;
const stdDev = Math.sqrt(variance);

const p10 = scores[Math.floor(n * 0.1)];
const p25 = scores[Math.floor(n * 0.25)];
const p75 = scores[Math.floor(n * 0.75)];
const p90 = scores[Math.floor(n * 0.9)];

const buckets = {
  '< 30': scores.filter(s => s < 30).length,
  '30 - 40': scores.filter(s => s >= 30 && s < 40).length,
  '40 - 50': scores.filter(s => s >= 40 && s < 50).length,
  '50 - 60': scores.filter(s => s >= 50 && s < 60).length,
  '60 - 70': scores.filter(s => s >= 60 && s < 70).length,
  '70 - 80': scores.filter(s => s >= 70 && s <= 80).length,
  '> 80': scores.filter(s => s > 80).length,
};

console.log(`Total 2v2 Matchups Sampled (Strict 4 Unique Champions): ${n}`);
console.log(`Min: ${min} | Max: ${max} | Mean: ${mean.toFixed(2)} | Median: ${median} | StdDev: ${stdDev.toFixed(2)}`);
console.log(`Percentiles: P10=${p10}, P25=${p25}, P50=${median}, P75=${p75}, P90=${p90}`);
console.log('Histogram:');
for (const [bucket, count] of Object.entries(buckets)) {
  const pct = ((count / n) * 100).toFixed(2);
  console.log(`  ${bucket.padEnd(8)}: ${count.toString().padStart(6)} (${pct}%)`);
}

console.log(`\nExtremes (>= 80 or <= 20): Total found = ${extremes.length} (${((extremes.length / n) * 100).toFixed(2)}%)`);
console.log('Sample extreme cases (>= 80):');
for (const ext of extremes.filter(x => x.score >= 80).slice(0, 5)) {
  console.log(`  ${ext.duo1} vs ${ext.duo2} => Score: ${ext.score}, Shift: ${ext.shift.toFixed(1)}`);
  for (const [k, v] of Object.entries(ext.breakdown)) {
    if (v !== 0) console.log(`     ${k}: ${v > 0 ? '+' : ''}${v.toFixed(1)}`);
  }
}
