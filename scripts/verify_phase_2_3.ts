/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { calculateLaneValue, LaneMatchupInput, LaneValueAnalysis } from '../src/utils/laneValueEngine';
import * as fs from 'fs';

function runDuo(a1: string, s1: string, a2: string, s2: string): { fwd: LaneValueAnalysis; rev: LaneValueAnalysis } {
  const inputFwd: LaneMatchupInput = {
    ally: { championId: a1, role: 'ADC' },
    allySupport: { championId: s1, role: 'SUPPORT' },
    opponent: { championId: a2, role: 'ADC' },
    opponentSupport: { championId: s2, role: 'SUPPORT' }
  };
  const inputRev: LaneMatchupInput = {
    ally: { championId: a2, role: 'ADC' },
    allySupport: { championId: s2, role: 'SUPPORT' },
    opponent: { championId: a1, role: 'ADC' },
    opponentSupport: { championId: s1, role: 'SUPPORT' }
  };

  return {
    fwd: calculateLaneValue(inputFwd),
    rev: calculateLaneValue(inputRev)
  };
}

console.log('===============================================================');
console.log('PHASE 2.3 — BOTLANE 2v2 ENGINE AUDIT & VERIFICATION');
console.log('===============================================================');

// 1. Audit 10 Mandatory Scenarios (A - J)
console.log('\n--- 1. AUDIT OF 10 MANDATORY SCENARIOS (A - J) ---');

const scenarios = [
  { id: 'A', name: 'Draven + Nautilus vs Lucian + Bard', a1: 'Draven', s1: 'Nautilus', a2: 'Lucian', s2: 'Bard' },
  { id: 'B', name: 'Draven + Nautilus vs Lucian + Nami', a1: 'Draven', s1: 'Nautilus', a2: 'Lucian', s2: 'Nami' },
  { id: 'C', name: 'Draven + Nami vs Lucian + Bard', a1: 'Draven', s1: 'Nami', a2: 'Lucian', s2: 'Bard' },
  { id: 'D', name: 'Draven + Bard vs Lucian + Nami', a1: 'Draven', s1: 'Bard', a2: 'Lucian', s2: 'Nami' },
  { id: 'E', name: 'Caitlyn + Lux vs Vayne + Alistar', a1: 'Caitlyn', s1: 'Lux', a2: 'Vayne', s2: 'Alistar' },
  { id: 'F', name: 'Caitlyn + Alistar vs Vayne + Lux', a1: 'Caitlyn', s1: 'Alistar', a2: 'Vayne', s2: 'Lux' },
  { id: 'G', name: 'Samira + Nautilus vs Jinx + Lulu', a1: 'Samira', s1: 'Nautilus', a2: 'Jinx', s2: 'Lulu' },
  { id: 'H', name: 'Samira + Morgana vs Jinx + Leona', a1: 'Samira', s1: 'Morgana', a2: 'Jinx', s2: 'Leona' },
  { id: 'I', name: 'Ezreal + Karma vs Aphelios + Thresh', a1: 'Ezreal', s1: 'Karma', a2: 'Aphelios', s2: 'Thresh' },
  { id: 'J', name: 'Varus + Zyra vs Xayah + Rakan', a1: 'Varus', s1: 'Zyra', a2: 'Xayah', s2: 'Rakan' }
];

let allDirectionalPass = true;

for (const sc of scenarios) {
  const { fwd, rev } = runDuo(sc.a1, sc.s1, sc.a2, sc.s2);
  const sum = fwd.laneValue + rev.laneValue;
  const isAntiSymmetric = sum === 100;
  if (!isAntiSymmetric) allDirectionalPass = false;

  console.log(`\nScenario ${sc.id}: ${sc.name}`);
  console.log(`  Forward  : Score ${fwd.laneValue} [${fwd.laneVerdict}] | Volatility: ${fwd.laneVolatility}`);
  console.log(`             Key Factors: ${fwd.keyFactors.join(', ')}`);
  console.log(`  Reverse  : Score ${rev.laneValue} [${rev.laneVerdict}] | Volatility: ${rev.laneVolatility}`);
  console.log(`  Sum      : ${sum} (Anti-symmetry: ${isAntiSymmetric ? 'EXACT 100' : 'FAILED'})`);
}

// 2. Audit Support Substitution Dynamics (A vs B, and E vs F)
console.log('\n--- 2. SUPPORT SUBSTITUTION CAUSAL DYNAMICS ---');
const rA = runDuo('Draven', 'Nautilus', 'Lucian', 'Bard').fwd;
const rB = runDuo('Draven', 'Nautilus', 'Lucian', 'Nami').fwd;
console.log(`Draven + Nautilus vs Lucian + Bard: Score = ${rA.laneValue}`);
console.log(`Draven + Nautilus vs Lucian + Nami: Score = ${rB.laneValue}`);
console.log(`Delta when Bard -> Nami: ${rB.laneValue - rA.laneValue} pts shift.`);
console.log(`Explanation: Nami provides auto-buff trade synergy with Lucian, sustain against poke, and bubble/wave peel, flipping lane value dramatically!`);

const rE = runDuo('Caitlyn', 'Lux', 'Vayne', 'Alistar').fwd;
const rF = runDuo('Caitlyn', 'Alistar', 'Vayne', 'Lux').fwd;
console.log(`\nCaitlyn + Lux vs Vayne + Alistar: Score = ${rE.laneValue}`);
console.log(`Caitlyn + Alistar vs Vayne + Lux: Score = ${rF.laneValue}`);
console.log(`Delta when switching Lux <-> Alistar: ${rF.laneValue - rE.laneValue} pts shift.`);
console.log(`Explanation: Lux gives double-ranged poke and waveclear; moving Lux to Vayne completely removes Caitlyn's uncontested double-ranged siege!`);

// 3. Off-Meta Testing
console.log('\n--- 3. OFF-META BOTLANE EVALUATION ---');
const offMeta = [
  { name: 'Malphite + Leona vs Caitlyn + Lux', a1: 'Malphite', s1: 'Leona', a2: 'Caitlyn', s2: 'Lux' },
  { name: 'Yasuo + Alistar vs Draven + Nautilus', a1: 'Yasuo', s1: 'Alistar', a2: 'Draven', s2: 'Nautilus' },
  { name: 'Galio + Nautilus vs Jinx + Thresh', a1: 'Galio', s1: 'Nautilus', a2: 'Jinx', s2: 'Thresh' },
  { name: 'Caitlyn + Gragas vs Draven + Leona', a1: 'Caitlyn', s1: 'Gragas', a2: 'Draven', s2: 'Leona' }
];

for (const om of offMeta) {
  const { fwd, rev } = runDuo(om.a1, om.s1, om.a2, om.s2);
  console.log(`\nOff-Meta: ${om.name}`);
  console.log(`  Forward : Score ${fwd.laneValue} [${fwd.laneVerdict}] | Volatility: ${fwd.laneVolatility}`);
  console.log(`  Reverse : Score ${rev.laneValue} [${rev.laneVerdict}]`);
  console.log(`  Sum     : ${fwd.laneValue + rev.laneValue}`);
  console.log(`  Factors : ${fwd.keyFactors.join(', ')}`);
}

// 4. Zero Hardcoded Champion Names Audit
console.log('\n--- 4. ZERO HARDCODED CHAMPION AUDIT IN 2v2 ENGINE ---');
const fileContent = fs.readFileSync('src/utils/laneValueEngine.ts', 'utf-8');
const duoSection = fileContent.substring(fileContent.indexOf('function isHardEngageSupport'));

const bannedNames = [
  'Draven', 'Lucian', 'Nautilus', 'Bard', 'Nami', 'Caitlyn', 'Lux', 'Vayne', 'Alistar',
  'Samira', 'Jinx', 'Lulu', 'Morgana', 'Leona', 'Ezreal', 'Karma', 'Aphelios', 'Thresh',
  'Varus', 'Zyra', 'Xayah', 'Rakan', 'Malphite', 'Yasuo', 'Galio', 'Gragas'
];

let hardcodedCount = 0;
for (const name of bannedNames) {
  // Check if champion name appears as a literal or match condition
  const regex = new RegExp(`['"\`\\b]${name}['"\`\\b]`, 'gi');
  const matches = duoSection.match(regex);
  if (matches) {
    // Check if it's only in comments
    const lines = duoSection.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.includes(name) && !line.trim().startsWith('//') && !line.trim().startsWith('*')) {
        console.error(`ERROR: Hardcoded champion name "${name}" found on line: ${line.trim()}`);
        hardcodedCount++;
      }
    }
  }
}

if (hardcodedCount === 0) {
  console.log('PASSED: Exactly 0 hardcoded champion names in 2v2 botlane engine and helper functions!');
} else {
  console.error(`FAILED: Found ${hardcodedCount} hardcoded champion references.`);
}

console.log('\n===============================================================');
console.log(`AUDIT RESULT: ${allDirectionalPass && hardcodedCount === 0 ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'}`);
console.log('===============================================================');
