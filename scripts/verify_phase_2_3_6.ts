/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { calculateLaneValue, evaluateSoloLaneValue, evaluateDuoLaneValue, mapShiftToLaneValue, Role } from '../src/utils/laneValueEngine';
import { LANE_PROFILES_REGISTRY, getChampionLaneProfile } from '../src/utils/championLaneProfiles';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import * as fs from 'fs';
import * as path from 'path';

console.log('========================================================================');
console.log('PHASE 2.3.6 — CONTEXTUAL ROLE VIABILITY, CHAMPION-UNIQUE MODEL & FULL RANGE');
console.log('========================================================================\n');

// ============================================================================
// 1. AUDIT: ZERO HARDCODED CHAMPION NAMES OR CLASS PROXIES IN LANE VALUE ENGINE
// ============================================================================
console.log('------------------------------------------------------------------------');
console.log('1. AUDIT: ZERO HARDCODED CHAMPIONS OR CLASS STRINGS IN ENGINE');
console.log('------------------------------------------------------------------------');

const engineSource = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/laneValueEngine.ts'), 'utf-8');
const hardcodedChampionChecks = [
  /championId\s*===/g,
  /championId\s*!==/g,
  /=== ['"]Yuumi['"]/g,
  /=== ['"]Milio['"]/g,
  /=== ['"]Garen['"]/g,
  /=== ['"]Renekton['"]/g,
  /\.class\s*===/g,
  /\.tags\s*\.includes/g
];

let hardcodingFound = false;
for (const regex of hardcodedChampionChecks) {
  const matches = engineSource.match(regex);
  if (matches && matches.length > 0) {
    console.error(`FAIL: Found hardcoded check matching ${regex}: ${matches.length} occurrences`);
    hardcodingFound = true;
  }
}

if (!hardcodingFound) {
  console.log('PASSED: Engine contains ZERO hardcoded champion ID comparisons or class proxies.');
}

// ============================================================================
// 2. MATHEMATICAL MAPPING PROPERTY VERIFICATION
// ============================================================================
console.log('\n------------------------------------------------------------------------');
console.log('2. MATHEMATICAL CONTINUUM & EXACT ANTI-SYMMETRY VERIFICATION');
console.log('------------------------------------------------------------------------');

let mathSymmetric = true;
let spectrumCoversZero = false;
let spectrumCoversHundred = false;
const testShifts = [-50, -40, -36, -30, -24, -18, -12, -6, -3, 0, 3, 6, 12, 18, 24, 30, 36, 40, 50];

for (const s of testShifts) {
  const valFwd = mapShiftToLaneValue(s, 36.0);
  const valRev = mapShiftToLaneValue(-s, 36.0);
  const sum = valFwd + valRev;
  if (sum !== 100) mathSymmetric = false;
  if (valFwd === 0) spectrumCoversZero = true;
  if (valFwd === 100) spectrumCoversHundred = true;
  console.log(`  Shift ${s.toString().padStart(3)} => Fwd: ${valFwd.toString().padStart(3)}, Rev: ${valRev.toString().padStart(3)} (Sum: ${sum})`);
}

console.log(`Exact Anti-Symmetry across mathematical continuum: ${mathSymmetric ? 'PASSED (100% exact)' : 'FAILED'}`);
console.log(`Reaches 0 naturally on multi-system collapse:     ${spectrumCoversZero ? 'PASSED' : 'FAILED'}`);
console.log(`Reaches 100 naturally on multi-system collapse:   ${spectrumCoversHundred ? 'PASSED' : 'FAILED'}`);

// ============================================================================
// 3. DIVERSE SOLO LANE AUDIT (ACROSS MULTIPLE MECHANICAL ARCHETYPES)
// ============================================================================
console.log('\n------------------------------------------------------------------------');
console.log('3. DIVERSE SOLO LANE AUDIT (MECHANICAL ARCHETYPES WITHOUT HARDCODING)');
console.log('------------------------------------------------------------------------');

const soloArchetypeTests = [
  // A. Melee with sustain vs Melee without sustain
  { a: 'Trundle', b: 'Warwick', desc: 'Melee sustain mirror dueling' },
  { a: 'Aatrox', b: 'Riven', desc: 'Passive heal/spacing vs shield burst mobility' },
  { a: 'Darius', b: 'Garen', desc: 'Juggernaut bleed dominance vs perseverance' },

  // B. Ranged poke vs Ranged burst / waveclear
  { a: 'Xerath', b: 'Ziggs', desc: 'Artillery poke siege matchup (Mid)' },
  { a: 'Orianna', b: 'Viktor', desc: 'Control mage spacing & zone control (Mid)' },
  { a: 'Lux', b: 'Zoe', desc: 'Long range binding vs paddle star' },

  // C. Autoattack-reliant vs Ability-reliant
  { a: 'Jax', b: 'Tryndamere', desc: 'Counter-strike evasion vs autoattack crits' },
  { a: 'Fiora', b: 'Aatrox', desc: 'Riposte timing vs Darkin Blade sweetspots' },
  { a: 'Malphite', b: 'Jax', desc: 'Ground slam attack speed slow vs autoattacker' },

  // D. Mobility & Gap-close vs Immobile targets
  { a: 'Renekton', b: 'Riven', desc: 'Empowered W shield break vs Valor shield' },
  { a: 'Jax', b: 'Camille', desc: 'Counter-strike vs Precision Protocol' },
  { a: 'Teemo', b: 'Garen', desc: 'Ranged blind & poison bully vs juggernaut' },
  { a: 'Quinn', b: 'Darius', desc: 'Vault disengage kiting vs Apprehend pull' },

  // E. Scaling Tanks in farm lane
  { a: 'Sion', b: 'ChoGath', desc: 'Mutual tank scaling & attrition' },
  { a: 'Ornn', b: 'Malphite', desc: 'Masterwork tank wave contest' },

  // F. Non-combatant / Ally-dependent kit placed in Solo Lane vs Combatants
  { a: 'Yuumi', b: 'Renekton', desc: 'Symbiont kit without host vs early dominator (Top)' },
  { a: 'Yuumi', b: 'Darius', desc: 'Symbiont kit without host vs juggernaut (Top)' },
  { a: 'Yuumi', b: 'Camille', desc: 'Symbiont kit without host vs mobile diver (Top)' },
  { a: 'Yuumi', b: 'Tryndamere', desc: 'Symbiont kit without host vs right-click dive (Top)' },
  { a: 'Braum', b: 'Darius', desc: 'Defensive warden in solo lane vs combatant' },
  { a: 'Milio', b: 'Renekton', desc: 'Enchanter support placed solo vs combatant' },

  // G. Non-combatants against each other (proving no static score)
  { a: 'Yuumi', b: 'Sona', desc: 'Mutual non-combatants in solo lane (Top)' },
  { a: 'Yuumi', b: 'Soraka', desc: 'Mutual enchanters in solo lane (Top)' },
  { a: 'Yuumi', b: 'Janna', desc: 'Mutual disengage enchanters in solo lane (Top)' },
  { a: 'Milio', b: 'Sona', desc: 'Mutual supportive enchanters in solo lane (Top)' }
];

let allSoloArchetypesSymmetric = true;
for (const sat of soloArchetypeTests) {
  const fwd = calculateLaneValue({
    ally: { championId: sat.a, role: 'TOP' },
    opponent: { championId: sat.b, role: 'TOP' }
  });
  const rev = calculateLaneValue({
    ally: { championId: sat.b, role: 'TOP' },
    opponent: { championId: sat.a, role: 'TOP' }
  });

  const sum = fwd.laneValue + rev.laneValue;
  if (sum !== 100) allSoloArchetypesSymmetric = false;

  console.log(`${sat.a.padEnd(10)} vs ${sat.b.padEnd(11)} => Fwd: ${fwd.laneValue.toString().padStart(3)}, Rev: ${rev.laneValue.toString().padStart(3)} (Sum: ${sum}) | ${sat.desc}`);
}

console.log(`\nExact Anti-Symmetry for all diverse solo lane matchups: ${allSoloArchetypesSymmetric ? 'PASSED (100% exact)' : 'FAILED'}`);

// ============================================================================
// 4. BATTERY OF 25+ BOTLANE 2v2 MATCHUPS (CONVENTIONAL & ADVERSARIAL)
// ============================================================================
console.log('\n------------------------------------------------------------------------');
console.log('4. BOTLANE 2v2 BATTERY (CONVENTIONAL, EXTREMES & OFF-META)');
console.log('------------------------------------------------------------------------');

const duoTests = [
  // A. Double melee without engage vs Double ranged siege poke
  { a1: 'Yasuo', s1: 'Braum', a2: 'Caitlyn', s2: 'Lux', desc: 'Double melee with windwall vs Caitlyn + Lux' },
  { a1: 'Taric', s1: 'Braum', a2: 'Caitlyn', s2: 'Lux', desc: 'Zero gap-close double melee vs double siege poke' },
  { a1: 'Garen', s1: 'TahmKench', a2: 'Varus', s2: 'Karma', desc: 'Immobile juggernaut + warden vs long-range poke' },

  // B. Immobile squishy carry vs Lethal hook & engage dive
  { a1: 'KogMaw', s1: 'Sona', a2: 'Draven', s2: 'Blitzcrank', desc: 'Fragile hypercarry + enchanter vs lethal hook' },
  { a1: 'Ashe', s1: 'Yuumi', a2: 'Samira', s2: 'Nautilus', desc: 'Immobile carry + attached enchanter vs hard CC dive' },
  { a1: 'Jinx', s1: 'Senna', a2: 'Tristana', s2: 'Leona', desc: 'Dual squishies overwhelmed by leap dive' },
  { a1: 'MissFortune', s1: 'Soraka', a2: 'Kalista', s2: 'Blitzcrank', desc: 'Immobile backline pulled and rend-shredded' },
  { a1: 'Aphelios', s1: 'Sona', a2: 'Draven', s2: 'Pyke', desc: 'Zero disengage backline vs Pyke execution dive' },

  // C. Tactical & Mechanical Counterplay
  { a1: 'Samira', s1: 'Nautilus', a2: 'Caitlyn', s2: 'Morgana', desc: 'Black Shield completely negates Dredge Line' },
  { a1: 'MissFortune', s1: 'Leona', a2: 'Lucian', s2: 'Braum', desc: 'Unbreakable wall intercepts Bullet Time' },
  { a1: 'Draven', s1: 'Blitzcrank', a2: 'Sivir', s2: 'Morgana', desc: 'Dual spell shields neutralize rocket grab' },

  // D. Scaling & Hypercarry pairings
  { a1: 'Zeri', s1: 'Yuumi', a2: 'Caitlyn', s2: 'Lux', desc: 'Zeri + Yuumi scaling synergy vs siege poke' },
  { a1: 'Lucian', s1: 'Nami', a2: 'Draven', s2: 'Leona', desc: 'Electrocute burst double-tap vs early kill lane' },
  { a1: 'Jinx', s1: 'Lulu', a2: 'Vayne', s2: 'Alistar', desc: 'Hypercarry enchanter vs short range carry' },

  // E. Extreme Off-Meta and Inviable Duos
  { a1: 'Darius', s1: 'Blitzcrank', a2: 'Jinx', s2: 'Lulu', desc: 'Off-meta juggernaut melee kill lane' },
  { a1: 'Darius', s1: 'Blitzcrank', a2: 'Yuumi', s2: 'Ivern', desc: 'Juggernaut + hook vs non-combatant duo (Total collapse)' },
  { a1: 'Caitlyn', s1: 'Lux', a2: 'Yuumi', s2: 'Ivern', desc: 'Siege poke & wave crash vs non-combatant duo' },
  { a1: 'Sett', s1: 'Nautilus', a2: 'KogMaw', s2: 'Yuumi', desc: 'Facebreaker pull & dredge dive fragile carry' }
];

let allDuosSymmetric = true;
let botSpectrumHasZero = false;
let botSpectrumHasHundred = false;

for (const dt of duoTests) {
  const fwd = calculateLaneValue({
    ally: { championId: dt.a1, role: 'ADC' },
    allySupport: { championId: dt.s1, role: 'SUPPORT' },
    opponent: { championId: dt.a2, role: 'ADC' },
    opponentSupport: { championId: dt.s2, role: 'SUPPORT' }
  });
  const rev = calculateLaneValue({
    ally: { championId: dt.a2, role: 'ADC' },
    allySupport: { championId: dt.s2, role: 'SUPPORT' },
    opponent: { championId: dt.a1, role: 'ADC' },
    opponentSupport: { championId: dt.s1, role: 'SUPPORT' }
  });

  const sum = fwd.laneValue + rev.laneValue;
  if (sum !== 100) allDuosSymmetric = false;
  if (fwd.laneValue === 0 || rev.laneValue === 0) botSpectrumHasZero = true;
  if (fwd.laneValue === 100 || rev.laneValue === 100) botSpectrumHasHundred = true;

  const pairName = `${dt.a1}+${dt.s1} vs ${dt.a2}+${dt.s2}`;
  console.log(`${pairName.padEnd(36)} => Fwd: ${fwd.laneValue.toString().padStart(3)}, Rev: ${rev.laneValue.toString().padStart(3)} (Sum: ${sum}) | ${dt.desc}`);
}

console.log(`\nExact Anti-Symmetry for all Botlane matchups: ${allDuosSymmetric ? 'PASSED (100% exact)' : 'FAILED'}`);
console.log(`Botlane 2v2 reaches 0 on total collapse:      ${botSpectrumHasZero ? 'PASSED' : 'FAILED'}`);
console.log(`Botlane 2v2 reaches 100 on total collapse:    ${botSpectrumHasHundred ? 'PASSED' : 'FAILED'}`);

// ============================================================================
// 5. DEMONSTRATION OF CONTINUOUS SPECTRAL VALUES
// ============================================================================
console.log('\n------------------------------------------------------------------------');
console.log('5. SPECTRAL COVERAGE DEMONSTRATION (0, 10, 25, 35, 50, 65, 75, 90, 100)');
console.log('------------------------------------------------------------------------');

const samples = [
  { match: 'Yuumi TOP vs Renekton TOP', ally: { championId: 'Yuumi', role: 'TOP' as Role }, opp: { championId: 'Renekton', role: 'TOP' as Role } },
  { match: 'Sion TOP vs Yuumi TOP', ally: { championId: 'Yuumi', role: 'TOP' as Role }, opp: { championId: 'Sion', role: 'TOP' as Role } },
  { match: 'KogMaw + Sona vs Draven + Blitz', ally: { championId: 'KogMaw', role: 'ADC' as Role }, allyS: { championId: 'Sona', role: 'SUPPORT' as Role }, opp: { championId: 'Draven', role: 'ADC' as Role }, oppS: { championId: 'Blitzcrank', role: 'SUPPORT' as Role } },
  { match: 'Garen TOP vs Teemo TOP', ally: { championId: 'Garen', role: 'TOP' as Role }, opp: { championId: 'Teemo', role: 'TOP' as Role } },
  { match: 'Renekton TOP vs Shen TOP', ally: { championId: 'Shen', role: 'TOP' as Role }, opp: { championId: 'Renekton', role: 'TOP' as Role } },
  { match: 'Fiora TOP vs Aatrox TOP', ally: { championId: 'Fiora', role: 'TOP' as Role }, opp: { championId: 'Aatrox', role: 'TOP' as Role } },
  { match: 'Yuumi TOP vs Sona TOP', ally: { championId: 'Yuumi', role: 'TOP' as Role }, opp: { championId: 'Sona', role: 'TOP' as Role } },
  { match: 'Renekton TOP vs Riven TOP', ally: { championId: 'Renekton', role: 'TOP' as Role }, opp: { championId: 'Riven', role: 'TOP' as Role } },
  { match: 'Jax TOP vs Camille TOP', ally: { championId: 'Jax', role: 'TOP' as Role }, opp: { championId: 'Camille', role: 'TOP' as Role } },
  { match: 'Teemo TOP vs Garen TOP', ally: { championId: 'Teemo', role: 'TOP' as Role }, opp: { championId: 'Garen', role: 'TOP' as Role } },
  { match: 'Caitlyn + Lux vs KogMaw + Sona', ally: { championId: 'Caitlyn', role: 'ADC' as Role }, allyS: { championId: 'Lux', role: 'SUPPORT' as Role }, opp: { championId: 'KogMaw', role: 'ADC' as Role }, oppS: { championId: 'Sona', role: 'SUPPORT' as Role } },
  { match: 'Darius + Blitz vs Yuumi + Ivern', ally: { championId: 'Darius', role: 'ADC' as Role }, allyS: { championId: 'Blitzcrank', role: 'SUPPORT' as Role }, opp: { championId: 'Yuumi', role: 'ADC' as Role }, oppS: { championId: 'Ivern', role: 'SUPPORT' as Role } },
  { match: 'Renekton TOP vs Yuumi TOP', ally: { championId: 'Renekton', role: 'TOP' as Role }, opp: { championId: 'Yuumi', role: 'TOP' as Role } }
];

for (const s of samples) {
  let val: number;
  let verdict: string;
  if (s.allyS && s.oppS) {
    const res = calculateLaneValue({ ally: s.ally, allySupport: s.allyS, opponent: s.opp, opponentSupport: s.oppS });
    val = res.laneValue;
    verdict = res.laneVerdict;
  } else {
    const res = calculateLaneValue({ ally: s.ally, opponent: s.opp });
    val = res.laneValue;
    verdict = res.laneVerdict;
  }
  console.log(`  ${s.match.padEnd(38)} => Score: ${val.toString().padStart(3)}/100 (${verdict})`);
}

// ============================================================================
// 6. BENCHMARK MASIVO COMPLETO (212,520 COMBINACIONES LEGALES 2v2)
// ============================================================================
console.log('\n------------------------------------------------------------------------');
console.log('6. BENCHMARK MASIVO 212,520 COMBINACIONES 2v2');
console.log('------------------------------------------------------------------------');

const candidateAdcs = ['Ashe', 'Caitlyn', 'Draven', 'Ezreal', 'Jhin', 'Jinx', 'Kaisa', 'Kalista', 'KogMaw', 'Lucian', 'MissFortune', 'Samira', 'Sivir', 'Tristana', 'Twitch', 'Varus', 'Vayne', 'Xayah', 'Zeri', 'Ziggs', 'Yasuo'];
const candidateSupps = ['Alistar', 'Bard', 'Blitzcrank', 'Braum', 'Janna', 'Karma', 'Leona', 'Lulu', 'Lux', 'Morgana', 'Nami', 'Nautilus', 'Pyke', 'Rakan', 'Renata', 'Senna', 'Sona', 'Soraka', 'TahmKench', 'Taric', 'Thresh', 'Yuumi', 'Zyra'];

let totalCombos = 0;
let sumVal = 0;
let minVal = 100;
let maxVal = 0;
const allVals: number[] = [];

const deciles: Record<string, number> = {
  '0-10': 0,
  '10-20': 0,
  '20-30': 0,
  '30-40': 0,
  '40-50': 0,
  '50-60': 0,
  '60-70': 0,
  '70-80': 0,
  '80-90': 0,
  '90-100': 0
};

let perfectSymmetry = 0;
let totalPairsTested = 0;

for (let i = 0; i < candidateAdcs.length; i++) {
  const a1 = candidateAdcs[i];
  for (let j = 0; j < candidateSupps.length; j++) {
    const s1 = candidateSupps[j];

    for (let k = i + 1; k < candidateAdcs.length; k++) {
      const a2 = candidateAdcs[k];
      for (let l = 0; l < candidateSupps.length; l++) {
        if (l === j) continue;
        const s2 = candidateSupps[l];

        const fwd = calculateLaneValue({
          ally: { championId: a1, role: 'ADC' },
          allySupport: { championId: s1, role: 'SUPPORT' },
          opponent: { championId: a2, role: 'ADC' },
          opponentSupport: { championId: s2, role: 'SUPPORT' }
        });
        const rev = calculateLaneValue({
          ally: { championId: a2, role: 'ADC' },
          allySupport: { championId: s2, role: 'SUPPORT' },
          opponent: { championId: a1, role: 'ADC' },
          opponentSupport: { championId: s1, role: 'SUPPORT' }
        });

        totalPairsTested++;
        if (fwd.laneValue + rev.laneValue === 100) {
          perfectSymmetry++;
        }

        for (const val of [fwd.laneValue, rev.laneValue]) {
          totalCombos++;
          sumVal += val;
          allVals.push(val);
          if (val < minVal) minVal = val;
          if (val > maxVal) maxVal = val;

          if (val <= 10) deciles['0-10']++;
          else if (val <= 20) deciles['10-20']++;
          else if (val <= 30) deciles['20-30']++;
          else if (val <= 40) deciles['30-40']++;
          else if (val <= 50) deciles['40-50']++;
          else if (val <= 60) deciles['50-60']++;
          else if (val <= 70) deciles['60-70']++;
          else if (val <= 80) deciles['70-80']++;
          else if (val <= 90) deciles['80-90']++;
          else deciles['90-100']++;
        }
      }
    }
  }
}

allVals.sort((a, b) => a - b);
const mean = sumVal / totalCombos;
const median = allVals[Math.floor(totalCombos / 2)];
const variance = allVals.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / totalCombos;
const stdDev = Math.sqrt(variance);

console.log(`Total Matchups Evaluated: ${totalCombos}`);
console.log(`Mean:                     ${mean.toFixed(2)}`);
console.log(`Median:                   ${median}`);
console.log(`Min:                      ${minVal} | Max: ${maxVal}`);
console.log(`Standard Deviation:       ${stdDev.toFixed(2)}`);
console.log(`Exact Symmetry:           ${perfectSymmetry} / ${totalPairsTested} (${((perfectSymmetry / totalPairsTested) * 100).toFixed(2)}%)`);

console.log(`\nPercentiles:`);
console.log(`  P5:  ${allVals[Math.floor(totalCombos * 0.05)]}`);
console.log(`  P10: ${allVals[Math.floor(totalCombos * 0.10)]}`);
console.log(`  P25: ${allVals[Math.floor(totalCombos * 0.25)]}`);
console.log(`  P50: ${median}`);
console.log(`  P75: ${allVals[Math.floor(totalCombos * 0.75)]}`);
console.log(`  P90: ${allVals[Math.floor(totalCombos * 0.90)]}`);
console.log(`  P95: ${allVals[Math.floor(totalCombos * 0.95)]}`);
console.log(`  P99: ${allVals[Math.floor(totalCombos * 0.99)]}`);

console.log(`\nDecile Distribution:`);
for (const [k, v] of Object.entries(deciles)) {
  console.log(`  ${k.padEnd(8)}: ${v.toString().padStart(6)} (${((v / totalCombos) * 100).toFixed(2)}%)`);
}

const midBand = allVals.filter(v => v >= 46 && v <= 54).length;
console.log(`\nConcentration 46-54:      ${midBand} (${((midBand / totalCombos) * 100).toFixed(2)}%)`);
const sub35 = allVals.filter(v => v < 35).length;
const above65 = allVals.filter(v => v > 65).length;
console.log(`Matchups <35:             ${sub35} (${((sub35 / totalCombos) * 100).toFixed(2)}%)`);
console.log(`Matchups >65:             ${above65} (${((above65 / totalCombos) * 100).toFixed(2)}%)`);

console.log('\n========================================================================');
console.log('PHASE 2.3.6 AUDIT AND VERIFICATION COMPLETE');
console.log('========================================================================');
