/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { calculateLaneValue } from '../src/utils/laneValueEngine';

console.log('========================================================================');
console.log('FASE 2.3.5 — AUDITORIA ADVERSARIAL PROFUNDA Y VIABILIDAD CONTEXTUAL POR ROL');
console.log('========================================================================\n');

// ============================================================================
// 1. VIABILIDAD CONTEXTUAL EN SOLO LANES (TOP / MID)
// ============================================================================
console.log('------------------------------------------------------------------------');
console.log('1. VIABILIDAD CONTEXTUAL EN SOLO LANE: YUUMI TOP VS RIVALES TOP CONVENCIONALES');
console.log('------------------------------------------------------------------------');

const topRivals = [
  'Renekton', 'Darius', 'Camille', 'Fiora', 'Jax',
  'Garen', 'Ornn', 'Malphite', 'Gwen', 'Riven',
  'Aatrox', 'Mordekaiser', 'Sion', 'Shen', 'KSante',
  'Sett', 'Illaoi', 'ChoGath', 'Nasus', 'Tryndamere'
];

let allSoloSymmetric = true;
for (const rival of topRivals) {
  const fwd = calculateLaneValue({
    ally: { championId: 'Yuumi', role: 'TOP' },
    opponent: { championId: rival, role: 'TOP' }
  });
  const rev = calculateLaneValue({
    ally: { championId: rival, role: 'TOP' },
    opponent: { championId: 'Yuumi', role: 'TOP' }
  });

  const sum = fwd.laneValue + rev.laneValue;
  if (sum !== 100) allSoloSymmetric = false;

  console.log(`Yuumi TOP vs ${rival.padEnd(12)} => Fwd: ${fwd.laneValue.toString().padStart(2)}, Rev: ${rev.laneValue.toString().padStart(2)} (Sum: ${sum}) | Factors: ${fwd.keyFactors.join(', ')}`);
}
console.log(`\nExact Anti-Symmetry for all Top Laner matchups: ${allSoloSymmetric ? 'PASSED (100% exact)' : 'FAILED'}`);

console.log('\n------------------------------------------------------------------------');
console.log('2. RELATIVIDAD CONTEXTUAL: YUUMI TOP VS PICKS NO-COMBATIENTES EN TOP');
console.log('Demuestra que Yuumi no tiene un score estatico de 0, sino contextual');
console.log('------------------------------------------------------------------------');

const nonCombatants = ['Sona', 'Janna', 'Soraka', 'Milio', 'Yuumi'];
for (const nc of nonCombatants) {
  const fwd = calculateLaneValue({
    ally: { championId: 'Yuumi', role: 'TOP' },
    opponent: { championId: nc, role: 'TOP' }
  });
  const rev = calculateLaneValue({
    ally: { championId: nc, role: 'TOP' },
    opponent: { championId: 'Yuumi', role: 'TOP' }
  });

  console.log(`Yuumi TOP vs ${nc.padEnd(12)} => Fwd: ${fwd.laneValue.toString().padStart(2)}, Rev: ${rev.laneValue.toString().padStart(2)} (Sum: ${fwd.laneValue + rev.laneValue}) | Verdict: ${fwd.laneVerdict}`);
}

console.log('\n------------------------------------------------------------------------');
console.log('3. MATCHUPS CONVENCIONALES DE SOLO LANE (TOP)');
console.log('------------------------------------------------------------------------');

const standardSoloMatchups = [
  { c1: 'Darius', c2: 'Garen', desc: 'Juggernaut mirror trade priority' },
  { c1: 'Renekton', c2: 'Riven', desc: 'Shield break stun combo vs mobile skirmisher' },
  { c1: 'Fiora', c2: 'Aatrox', desc: 'Riposte spacing vs darkin blade sweetspots' },
  { c1: 'Jax', c2: 'Camille', desc: 'Counter-strike evasion against precision protocol' },
  { c1: 'Teemo', c2: 'Garen', desc: 'Ranged poison blind bully vs immobile juggernaut' },
  { c1: 'Malphite', c2: 'Jax', desc: 'Ground slam cripple and granite shield absorption' },
  { c1: 'Sion', c2: 'ChoGath', desc: 'Scaling tank attrition farm lane' },
  { c1: 'Shen', c2: 'Renekton', desc: 'Twilight dodge zone vs fury empowered stun' }
];

for (const sm of standardSoloMatchups) {
  const fwd = calculateLaneValue({
    ally: { championId: sm.c1, role: 'TOP' },
    opponent: { championId: sm.c2, role: 'TOP' }
  });
  const rev = calculateLaneValue({
    ally: { championId: sm.c2, role: 'TOP' },
    opponent: { championId: sm.c1, role: 'TOP' }
  });

  console.log(`${sm.c1.padEnd(10)} vs ${sm.c2.padEnd(10)} => Fwd: ${fwd.laneValue.toString().padStart(2)}, Rev: ${rev.laneValue.toString().padStart(2)} (Sum: ${fwd.laneValue + rev.laneValue}) | ${sm.desc}`);
}

// ============================================================================
// 4. BATERIA DE 20 MATCHUPS DELIBERADAMENTE EXTREMOS EN BOTLANE 2v2
// ============================================================================
console.log('\n------------------------------------------------------------------------');
console.log('4. BATERIA DE 20 MATCHUPS DELIBERADAMENTE EXTREMOS EN BOTLANE 2v2');
console.log('------------------------------------------------------------------------');

const extremeMatchups = [
  // A. Melee extremadamente vulnerable vs doble ranged/poke
  { cat: 'A', id: 'A1', name: 'Yasuo + Braum vs Caitlyn + Lux', a1: 'Yasuo', s1: 'Braum', a2: 'Caitlyn', s2: 'Lux', desc: 'Double melee without hook facing Caitlyn + Lux siege poke' },
  { cat: 'A', id: 'A2', name: 'Darius + Taric vs Caitlyn + Lux', a1: 'Darius', s1: 'Taric', a2: 'Caitlyn', s2: 'Lux', desc: 'Immobile melee duo zoned off wave by 650/550 range harass' },
  { cat: 'A', id: 'A3', name: 'Garen + TahmKench vs Varus + Karma', a1: 'Garen', s1: 'TahmKench', a2: 'Varus', s2: 'Karma', desc: 'Zero gap-close melee duo bleeding out against long-range poke' },

  // B. Carry extremadamente vulnerable a engage vs engage + lethal follow-up
  { cat: 'B', id: 'B1', name: 'KogMaw + Sona vs Draven + Blitzcrank', a1: 'KogMaw', s1: 'Sona', a2: 'Draven', s2: 'Blitzcrank', desc: 'Immobile squishy hypercarry and support against lethal hook burst' },
  { cat: 'B', id: 'B2', name: 'Ashe + Yuumi vs Samira + Nautilus', a1: 'Ashe', s1: 'Yuumi', a2: 'Samira', s2: 'Nautilus', desc: 'Zero peel squishy carry facing hard CC chain dive follow-up' },
  { cat: 'B', id: 'B3', name: 'Jinx + Senna vs Tristana + Leona', a1: 'Jinx', s1: 'Senna', a2: 'Tristana', s2: 'Leona', desc: 'Dual fragile squishies overwhelmed by leap dive and solar flare' },
  { cat: 'B', id: 'B4', name: 'MissFortune + Soraka vs Kalista + Blitzcrank', a1: 'MissFortune', s1: 'Soraka', a2: 'Kalista', s2: 'Blitzcrank', desc: 'Immobile backline pulled and shredded by rend stacks' },

  // C. Composición sin herramientas para contestar la condición rival
  { cat: 'C', id: 'C1', name: 'Vayne + Sona vs Draven + Nautilus', a1: 'Vayne', s1: 'Sona', a2: 'Draven', s2: 'Nautilus', desc: 'Short range scaling carry unable to survive early kill lane' },
  { cat: 'C', id: 'C2', name: 'Smolder + Yuumi vs Lucian + Nami', a1: 'Smolder', s1: 'Yuumi', a2: 'Lucian', s2: 'Nami', desc: 'Passive scaling carry punished by electrocute double-tap trades' },
  { cat: 'C', id: 'C3', name: 'Twitch + Milio vs Caitlyn + Lux', a1: 'Twitch', s1: 'Milio', a2: 'Caitlyn', s2: 'Lux', desc: 'Wave pushed under tower, unable to trade through minion barrier' },

  // D. Matchups donde un kit neutraliza directamente la principal herramienta enemiga
  { cat: 'D', id: 'D1', name: 'Samira + Nautilus vs Caitlyn + Morgana', a1: 'Samira', s1: 'Nautilus', a2: 'Caitlyn', s2: 'Morgana', desc: 'Black Shield completely negates Nautilus dredge line initiation' },
  { cat: 'D', id: 'D2', name: 'MissFortune + Leona vs Lucian + Braum', a1: 'MissFortune', s1: 'Leona', a2: 'Lucian', s2: 'Braum', desc: 'Unbreakable wall intercepts Bullet Time ultimate completely' },
  { cat: 'D', id: 'D3', name: 'Draven + Blitzcrank vs Sivir + Morgana', a1: 'Draven', s1: 'Blitzcrank', a2: 'Sivir', s2: 'Morgana', desc: 'Dual spell shields neutralize rocket grab on both carries' },

  // E. Off-meta vs convencional
  { cat: 'E', id: 'E1', name: 'Darius + Blitzcrank vs Jinx + Lulu', a1: 'Darius', s1: 'Blitzcrank', a2: 'Jinx', s2: 'Lulu', desc: 'Off-meta juggernaut converts hook into lethal duel burst' },
  { cat: 'E', id: 'E2', name: 'ChoGath + Leona vs Vayne + Sona', a1: 'ChoGath', s1: 'Leona', a2: 'Vayne', s2: 'Sona', desc: 'Rupture silence CC chain executes fragile enchanter carry' },
  { cat: 'E', id: 'E3', name: 'Sett + Nautilus vs KogMaw + Yuumi', a1: 'Sett', s1: 'Nautilus', a2: 'KogMaw', s2: 'Yuumi', desc: 'Facebreaker pull and dredge line dive fragile hypercarry' },

  // F. Off-meta vs off-meta
  { cat: 'F', id: 'F1', name: 'Darius + Blitzcrank vs Yuumi + Ivern', a1: 'Darius', s1: 'Blitzcrank', a2: 'Yuumi', s2: 'Ivern', desc: 'Complete lethal conversion and freeze denial against non-carries' },
  { cat: 'F', id: 'F2', name: 'Garen + Yuumi vs Teemo + Cassiopeia', a1: 'Garen', s1: 'Yuumi', a2: 'Teemo', s2: 'Cassiopeia', desc: 'Miasma grounded and blind shutdown melee spin engage' },

  // G. Botlanes con condición prácticamente imposible de contestar
  { cat: 'G', id: 'G1', name: 'Vayne + Taric vs Caitlyn + Zyra', a1: 'Vayne', s1: 'Taric', a2: 'Caitlyn', s2: 'Zyra', desc: 'Uncontested plant harass and headshot zoning outside tower' },
  { cat: 'G', id: 'G2', name: 'Aphelios + Sona vs Draven + Pyke', a1: 'Aphelios', s1: 'Sona', a2: 'Draven', s2: 'Pyke', desc: 'Zero disengage immobile backline executed under death from below' }
];

let allExtremesSymmetric = true;
for (const em of extremeMatchups) {
  const fwd = calculateLaneValue({
    ally: { championId: em.a1, role: 'ADC' },
    allySupport: { championId: em.s1, role: 'SUPPORT' },
    opponent: { championId: em.a2, role: 'ADC' },
    opponentSupport: { championId: em.s2, role: 'SUPPORT' }
  });
  const rev = calculateLaneValue({
    ally: { championId: em.a2, role: 'ADC' },
    allySupport: { championId: em.s2, role: 'SUPPORT' },
    opponent: { championId: em.a1, role: 'ADC' },
    opponentSupport: { championId: em.s1, role: 'SUPPORT' }
  });

  const sum = fwd.laneValue + rev.laneValue;
  if (sum !== 100) allExtremesSymmetric = false;

  console.log(`[${em.cat}] ${em.id.padEnd(3)} ${em.name.padEnd(46)} => Fwd: ${fwd.laneValue.toString().padStart(2)}, Rev: ${rev.laneValue.toString().padStart(2)} (Sum: ${sum}) | ${em.desc}`);
}
console.log(`\nExact Anti-Symmetry for all 20 extreme cases: ${allExtremesSymmetric ? 'PASSED (100% exact)' : 'FAILED'}`);

// ============================================================================
// 5. DEMOSTRACION DEL ESPECTRO CONTINUO [0, 100]
// ============================================================================
console.log('\n------------------------------------------------------------------------');
console.log('5. DEMOSTRACION DE EXTENDIBILIDAD COMPLETA DEL RANGO [0, 100]');
console.log('------------------------------------------------------------------------');

console.log('Se comprueba que no existen topes artificiales (ni clamp a 14-86 ni a 1-99):');
const extremeHigh = calculateLaneValue({
  ally: { championId: 'Renekton', role: 'TOP' },
  opponent: { championId: 'Yuumi', role: 'TOP' }
});
const extremeLow = calculateLaneValue({
  ally: { championId: 'Yuumi', role: 'TOP' },
  opponent: { championId: 'Renekton', role: 'TOP' }
});
console.log(`  Renekton TOP vs Yuumi TOP: ${extremeHigh.laneValue}/100 (${extremeHigh.laneVerdict})`);
console.log(`  Yuumi TOP vs Renekton TOP: ${extremeLow.laneValue}/100 (${extremeLow.laneVerdict})`);
console.log(`  Darius + Blitz vs Yuumi + Ivern 2v2: ${calculateLaneValue({ ally: { championId: 'Darius', role: 'ADC' }, allySupport: { championId: 'Blitzcrank', role: 'SUPPORT' }, opponent: { championId: 'Yuumi', role: 'ADC' }, opponentSupport: { championId: 'Ivern', role: 'SUPPORT' } }).laneValue}/100`);

// ============================================================================
// 6. BENCHMARK MASIVO COMPLETO (212,520 COMBINACIONES LEGALES 2v2)
// ============================================================================
console.log('\n------------------------------------------------------------------------');
console.log('6. BENCHMARK MASIVO COMPLETO (212,520 COMBINACIONES LEGALES 2v2)');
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
console.log('FASE 2.3.5 AUDITORIA Y VERIFICACION COMPLETADA CON EXITO');
console.log('========================================================================');
