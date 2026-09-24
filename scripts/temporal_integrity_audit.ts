/**
 * Temporal Integrity Adversarial Audit Script for Phase 2.3.8
 */
import * as fs from 'fs';
import { calculateLaneValue, evaluateSoloLaneValue, evaluateDuoLaneValue } from '../src/utils/laneValueEngine';
import { LANE_PROFILES_REGISTRY, getChampionLaneProfile } from '../src/utils/championLaneProfiles';
import { getChampionCapabilities } from '../src/utils/championCapabilities';

console.log('================================================================');
console.log('PHASE 2.3.8: LANE-PHASE TEMPORAL INTEGRITY ADVERSARIAL AUDIT');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// PART 1: CODEBASE SCAN FOR NON-LANE ATTRIBUTES
// -----------------------------------------------------------------------------
console.log('--- PART 1: CODEBASE SCAN FOR NON-LANE PROPERTIES ---');
const engineSource = fs.readFileSync('src/utils/laneValueEngine.ts', 'utf-8');
const lines = engineSource.split('\n');

const forbiddenProps = ['scaling', 'latePower', 'sideLanePressure', 'midPower', 'teamfight'];
const violations: { lineNum: number; line: string; prop: string }[] = [];

lines.forEach((line, idx) => {
  for (const prop of forbiddenProps) {
    // Check if property is accessed on a profile (e.g., .scaling, .latePower, .sideLanePressure)
    const regex = new RegExp(`\\b(allyProfile|oppProfile|allyAdcProf|oppAdcProf|allySuppProf|oppSuppProf)\\.${prop}\\b`);
    if (regex.test(line)) {
      violations.push({ lineNum: idx + 1, line: line.trim(), prop });
    }
  }
});

console.log(`Found ${violations.length} occurrences of non-lane properties influencing Lane Value:`);
violations.forEach(v => {
  console.log(`  [Line ${v.lineNum}] Property '${v.prop}': ${v.line}`);
});

// -----------------------------------------------------------------------------
// PART 2: AUDIT OF LEVEL 6 ULTIMATE INTERACTIONS
// -----------------------------------------------------------------------------
console.log('\n--- PART 2: LEVEL 6 ULTIMATE INTERACTIONS AUDIT ---');

const ultRules = [
  'isChanneledUlt',
  'hasMajorProjectileUlt',
  'hasBanishToRealm',
  'hasSuppression',
  'hasDelayedExecute'
];

console.log('Ultimate-only mechanics present in evaluateAllInAndDefensiveTools / evaluateDuoLaneValue:');
ultRules.forEach(rule => {
  const matches = lines.filter(l => l.includes(rule));
  console.log(`  Rule '${rule}': ${matches.length} references in engine.`);
});

// Case Study: Soraka vs Janna
console.log('\nCase Study: Soraka vs Janna in Solo Lane');
const sjFwd = calculateLaneValue({ ally: { championId: 'Soraka', role: 'TOP' }, opponent: { championId: 'Janna', role: 'TOP' } });
const jsFwd = calculateLaneValue({ ally: { championId: 'Janna', role: 'TOP' }, opponent: { championId: 'Soraka', role: 'TOP' } });
console.log(`  Soraka vs Janna: ${sjFwd.laneValue} (Verdict: ${sjFwd.laneVerdict})`);
console.log(`  Janna vs Soraka: ${jsFwd.laneValue} (Verdict: ${jsFwd.laneVerdict})`);
console.log(`  Key Factors: ${sjFwd.keyFactors.join(', ')}`);
console.log(`  Advantages for Soraka: ${sjFwd.advantages.join(' | ')}`);
console.log(`  Disadvantages for Janna: ${jsFwd.disadvantages.join(' | ')}`);

// Case Study: Sona vs Janna & Sona vs Soraka
console.log('\nCase Study: Sona vs Janna & Sona vs Soraka');
const sonajan = calculateLaneValue({ ally: { championId: 'Sona', role: 'TOP' }, opponent: { championId: 'Janna', role: 'TOP' } });
const sonasor = calculateLaneValue({ ally: { championId: 'Sona', role: 'TOP' }, opponent: { championId: 'Soraka', role: 'TOP' } });
console.log(`  Sona vs Janna: ${sonajan.laneValue} | Factors: ${sonajan.keyFactors.join(', ')}`);
console.log(`  Sona vs Soraka: ${sonasor.laneValue} | Factors: ${sonasor.keyFactors.join(', ')}`);

// -----------------------------------------------------------------------------
// PART 3: 30 MATCHUPS TEMPORAL TEST (EARLY L1-5 vs MID-LANE L6-11 vs CURRENT)
// -----------------------------------------------------------------------------
console.log('\n--- PART 3: 30 MATCHUPS TEMPORAL DISSECTION (Early L1-5 vs Mid-Lane L6-11) ---');

const testMatchups: [string, string][] = [
  ['Soraka', 'Janna'],
  ['Sona', 'Janna'],
  ['Sona', 'Soraka'],
  ['Yuumi', 'Soraka'],
  ['Yuumi', 'Janna'],
  ['Yuumi', 'Sona'],
  ['Kassadin', 'Pantheon'],
  ['Kayle', 'Darius'],
  ['Kayle', 'Renekton'],
  ['Malzahar', 'Yasuo'],
  ['Mordekaiser', 'Fiora'],
  ['Urgot', 'Riven'],
  ['Katarina', 'Lissandra'],
  ['Garen', 'Riven'],
  ['ChoGath', 'Vayne'],
  ['Nasus', 'Darius'],
  ['Alistar', 'Nasus'],
  ['Warwick', 'Trundle'],
  ['Camille', 'Fiora'],
  ['Renekton', 'Quinn'],
  ['Vayne', 'Darius'],
  ['Zed', 'Malzahar'],
  ['Akali', 'Katarina'],
  ['Syndra', 'Fizz'],
  ['Anivia', 'Kassadin'],
  ['Irelia', 'Jax'],
  ['Teemo', 'Garen'],
  ['Singed', 'Fiora'],
  ['Poppy', 'Riven'],
  ['Shen', 'Jax']
];

interface TemporalAuditRow {
  ally: string;
  opp: string;
  currentScore: number;
  hasUltDependency: boolean;
  ultFactors: string[];
  earlyDominantSide: string;
  temporalDivergenceRisk: 'LOW' | 'MEDIUM' | 'HIGH';
  notes: string;
}

const auditRows: TemporalAuditRow[] = [];

for (const [a, b] of testMatchups) {
  const res = calculateLaneValue({ ally: { championId: a, role: 'TOP' }, opponent: { championId: b, role: 'TOP' } });
  const aCap = getChampionCapabilities(a);
  const bCap = getChampionCapabilities(b);
  const aProf = getChampionLaneProfile(a);
  const bProf = getChampionLaneProfile(b);

  const ultFactors: string[] = [];
  if (aCap?.offensive.isChanneledUlt || bCap?.offensive.isChanneledUlt) ultFactors.push('ChanneledUlt');
  if (aCap?.offensive.hasMajorProjectileUlt || bCap?.offensive.hasMajorProjectileUlt) ultFactors.push('ProjectileUlt');
  if (aCap?.crowdControl.hasBanishToRealm || bCap?.crowdControl.hasBanishToRealm) ultFactors.push('DeathRealm');
  if (aCap?.crowdControl.hasSuppression || bCap?.crowdControl.hasSuppression) ultFactors.push('Suppression');
  if (aCap?.offensive.hasDelayedExecute || bCap?.offensive.hasDelayedExecute) ultFactors.push('ExecuteUlt');

  const hasUlt = ultFactors.length > 0;
  
  // Assess Early L1-5 dynamics based on basic abilities, earlyPower, range, sustain, waveclear
  const earlyPowerDiff = (aProf ? (aProf.earlyPower === 'VERY_HIGH' ? 4 : aProf.earlyPower === 'HIGH' ? 3 : aProf.earlyPower === 'MEDIUM' ? 2 : aProf.earlyPower === 'LOW' ? 1 : 0) : 0) -
                         (bProf ? (bProf.earlyPower === 'VERY_HIGH' ? 4 : bProf.earlyPower === 'HIGH' ? 3 : bProf.earlyPower === 'MEDIUM' ? 2 : bProf.earlyPower === 'LOW' ? 1 : 0) : 0);
  
  let earlySide = 'EVEN';
  if (earlyPowerDiff >= 2) earlySide = a;
  else if (earlyPowerDiff <= -2) earlySide = b;
  else if (aProf && bProf && aProf.effectiveRange !== bProf.effectiveRange) {
    if (aProf.effectiveRange !== 'MELEE' && bProf.effectiveRange === 'MELEE') earlySide = a;
    else if (aProf.effectiveRange === 'MELEE' && bProf.effectiveRange !== 'MELEE') earlySide = b;
  }

  let divergence: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
  if (hasUlt && (res.laneValue >= 65 || res.laneValue <= 35) && (earlySide !== 'EVEN' && ((earlySide === a && res.laneValue < 50) || (earlySide === b && res.laneValue > 50)))) {
    divergence = 'HIGH';
  } else if (hasUlt && ultFactors.includes('ChanneledUlt')) {
    divergence = 'MEDIUM';
  }

  auditRows.push({
    ally: a,
    opp: b,
    currentScore: res.laneValue,
    hasUltDependency: hasUlt,
    ultFactors,
    earlyDominantSide: earlySide,
    temporalDivergenceRisk: divergence,
    notes: res.keyFactors.join(', ')
  });
}

console.log('Sample of 15 / 30 Temporal Matchup Dissections:');
auditRows.slice(0, 15).forEach(r => {
  console.log(`  ${r.ally.padEnd(12)} vs ${r.opp.padEnd(12)} => Score: ${r.currentScore.toString().padStart(3)} | EarlyLead: ${r.earlyDominantSide.padEnd(8)} | UltRisk: ${r.temporalDivergenceRisk.padEnd(6)} | Ults: [${r.ultFactors.join(',')}]`);
});

// -----------------------------------------------------------------------------
// PART 4: EXPLANATIONS AUDIT ACROSS REGISTRY
// -----------------------------------------------------------------------------
console.log('\n--- PART 4: EXPLANATIONS AUDIT (Scanning for Forbidden Future/Scaling Words) ---');

const forbiddenWords = [
  'late game',
  'scaling',
  'teamfight',
  'eventually',
  'future',
  'unpunished scaling',
  'wins later',
  'stronger at 2 items',
  'better scaling'
];

const explanationViolations: { a: string; b: string; word: string; text: string; location: string }[] = [];

const sampleChamps = Object.keys(LANE_PROFILES_REGISTRY);

for (let i = 0; i < sampleChamps.length; i += 3) {
  for (let j = i + 1; j < sampleChamps.length; j += 7) {
    const a = sampleChamps[i];
    const b = sampleChamps[j];
    const res = calculateLaneValue({ ally: { championId: a, role: 'TOP' }, opponent: { championId: b, role: 'TOP' } });

    const fullText = [
      ...res.advantages,
      ...res.disadvantages,
      ...res.counterplay,
      res.matchupExplanation
    ].join(' ').toLowerCase();

    for (const word of forbiddenWords) {
      if (fullText.includes(word)) {
        explanationViolations.push({
          a,
          b,
          word,
          text: fullText.slice(0, 140) + '...',
          location: 'Solo Lane Value Analysis'
        });
        break;
      }
    }
  }
}

console.log(`Found ${explanationViolations.length} matchups with temporal/scaling buzzwords in their explanations:`);
explanationViolations.slice(0, 10).forEach(v => {
  console.log(`  ${v.a} vs ${v.b} triggered keyword '${v.word}':`);
  console.log(`    "${v.text}"`);
});

// -----------------------------------------------------------------------------
// PART 5: 60 EXTREMES AUDIT (30 Lowest, 30 Highest)
// -----------------------------------------------------------------------------
console.log('\n--- PART 5: AUDIT OF 60 EXTREME SCORES (30 Lowest, 30 Highest) ---');

const allMatchups: { a: string; b: string; val: number; factors: string[]; expl: string }[] = [];

for (let i = 0; i < sampleChamps.length; i++) {
  for (let j = i + 1; j < sampleChamps.length; j++) {
    const a = sampleChamps[i];
    const b = sampleChamps[j];
    const res = calculateLaneValue({ ally: { championId: a, role: 'TOP' }, opponent: { championId: b, role: 'TOP' } });
    allMatchups.push({ a, b, val: res.laneValue, factors: res.keyFactors, expl: res.matchupExplanation });
  }
}

allMatchups.sort((x, y) => x.val - y.val);

const lowest30 = allMatchups.slice(0, 30);
const highest30 = allMatchups.slice(-30).reverse();

console.log('Top 10 Lowest Lane Values:');
lowest30.slice(0, 10).forEach(m => {
  console.log(`  ${m.a} vs ${m.b} => ${m.val} | Factors: ${m.factors.join(', ')}`);
});

console.log('\nTop 10 Highest Lane Values:');
highest30.slice(0, 10).forEach(m => {
  console.log(`  ${m.a} vs ${m.b} => ${m.val} | Factors: ${m.factors.join(', ')}`);
});

// Check if any of these 60 extremes are driven by non-lane factors (scaling, sideLanePressure, etc.)
let falseExtremesCount = 0;
[...lowest30, ...highest30].forEach(m => {
  const hasScaling = m.factors.includes('Unpunished Hyper-Scaling') || m.expl.includes('scaling') || m.expl.includes('late-game');
  if (hasScaling) {
    falseExtremesCount++;
    console.log(`  [SUSPECT EXTREME] ${m.a} vs ${m.b} (${m.val}): influenced by scaling!`);
  }
});
console.log(`Suspect extremes driven by temporal scaling/non-lane: ${falseExtremesCount} / 60`);

// -----------------------------------------------------------------------------
// PART 6: 30 EXACT 50s AUDIT
// -----------------------------------------------------------------------------
console.log('\n--- PART 6: AUDIT OF 30 EXACT 50s ---');

const exact50s = allMatchups.filter(m => m.val === 50);
console.log(`Total exact 50s found: ${exact50s.length}`);

console.log('Sample of 15 Exact 50 Matchups:');
exact50s.slice(0, 15).forEach(m => {
  console.log(`  ${m.a.padEnd(12)} vs ${m.b.padEnd(12)} => Factors: [${m.factors.join(', ')}]`);
});

// Check for questionable 50s: do they cancel an early laning blowout with a late or ult factor?
let questionable50s = 0;
exact50s.slice(0, 30).forEach(m => {
  const aProf = getChampionLaneProfile(m.a);
  const bProf = getChampionLaneProfile(m.b);
  // If one has VERY_HIGH early power and other has LOW, yet it's 50
  if (aProf && bProf) {
    const earlyDiff = Math.abs(
      (aProf.earlyPower === 'VERY_HIGH' ? 4 : aProf.earlyPower === 'HIGH' ? 3 : aProf.earlyPower === 'MEDIUM' ? 2 : 1) -
      (bProf.earlyPower === 'VERY_HIGH' ? 4 : bProf.earlyPower === 'HIGH' ? 3 : bProf.earlyPower === 'MEDIUM' ? 2 : 1)
    );
    if (earlyDiff >= 3) {
      questionable50s++;
      console.log(`  [QUESTIONABLE 50] ${m.a} (${aProf.earlyPower}) vs ${m.b} (${bProf.earlyPower}): early power delta is 3, yet score is 50!`);
    }
  }
});
console.log(`Questionable 50s with high early divergence: ${questionable50s} / 30`);

// -----------------------------------------------------------------------------
// PART 7: HARDCODING AUDIT
// -----------------------------------------------------------------------------
console.log('\n--- PART 7: HARDCODING & CLASS AUDIT ---');
const champIdHardcodes = lines.filter(l => /championId\s*===|champion\s*===/i.test(l) && !l.includes('championId}') && !l.includes('championId,'));
console.log(`Hardcoded championId checks: ${champIdHardcodes.length}`);
champIdHardcodes.forEach(h => console.log(`  ${h}`));

const classHardcodes = lines.filter(l => /class\s*===|tags\.includes/i.test(l));
console.log(`Hardcoded class/tag checks: ${classHardcodes.length}`);
classHardcodes.forEach(c => console.log(`  ${c}`));
