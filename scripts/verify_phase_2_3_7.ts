/**
 * Verification Suite for Phase 2.3.7:
 * Neutrality Audit, Individual Champion Viability & Role Function.
 */
import { calculateLaneValue, evaluateSoloLaneValue, evaluateDuoLaneValue, mapShiftToLaneValue } from '../src/utils/laneValueEngine';
import { LANE_PROFILES_REGISTRY, getChampionLaneProfile } from '../src/utils/championLaneProfiles';
import { getChampionCapabilities } from '../src/utils/championCapabilities';

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, msg: string): void {
  if (condition) {
    testsPassed++;
    console.log(`  ✓ ${msg}`);
  } else {
    testsFailed++;
    console.error(`  ✗ FAIL: ${msg}`);
  }
}

console.log('================================================================');
console.log('PHASE 2.3.7 AUDIT: NEUTRALITY AUDIT & ROLE FUNCTION VERIFICATION');
console.log('================================================================\n');

// -------------------------------------------------------------------------
// SECTION 1: MANDATORY YUUMI TOP VS SONA/JANNA/SORAKA AUDIT
// -------------------------------------------------------------------------
console.log('SECTION 1: Mandatory Isolated Solo Enchanter Matchups (Yuumi vs Sona/Janna/Soraka)');

const enchanterOpponents = ['Sona', 'Janna', 'Soraka'];
for (const opp of enchanterOpponents) {
  const fwd = calculateLaneValue({ ally: { championId: 'Yuumi', role: 'TOP' }, opponent: { championId: opp, role: 'TOP' } });
  const rev = calculateLaneValue({ ally: { championId: opp, role: 'TOP' }, opponent: { championId: 'Yuumi', role: 'TOP' } });

  console.log(`  Yuumi vs ${opp} => Fwd: ${fwd.laneValue}, Rev: ${rev.laneValue} (Sum: ${fwd.laneValue + rev.laneValue})`);
  console.log(`    Factors: ${fwd.keyFactors.join(', ')}`);

  assert(fwd.laneValue < 40, `Yuumi TOP vs ${opp} TOP must be decisively unfavorable (< 40), got ${fwd.laneValue}`);
  assert(rev.laneValue > 60, `${opp} TOP vs Yuumi TOP must be decisively favorable (> 60), got ${rev.laneValue}`);
  assert(fwd.laneValue + rev.laneValue === 100, `Yuumi vs ${opp} must satisfy anti-symmetry (sum === 100), got ${fwd.laneValue + rev.laneValue}`);
  assert(fwd.keyFactors.includes('Solo Lane Viability & Kit Isolation'), `Yuumi vs ${opp} must cite Solo Lane Viability & Kit Isolation`);
}

// -------------------------------------------------------------------------
// SECTION 2: ENCHANTERS AGAINST EACH OTHER IN SOLO LANE
// -------------------------------------------------------------------------
console.log('\nSECTION 2: Enchanter Inter-Matchup Differentiation (Sona, Janna, Soraka)');

const pairs: [string, string][] = [
  ['Sona', 'Janna'],
  ['Sona', 'Soraka'],
  ['Janna', 'Soraka']
];

for (const [a, b] of pairs) {
  const fwd = calculateLaneValue({ ally: { championId: a, role: 'TOP' }, opponent: { championId: b, role: 'TOP' } });
  const rev = calculateLaneValue({ ally: { championId: b, role: 'TOP' }, opponent: { championId: a, role: 'TOP' } });

  console.log(`  ${a} vs ${b} => Fwd: ${fwd.laneValue}, Rev: ${rev.laneValue} (Sum: ${fwd.laneValue + rev.laneValue}) | Factors: ${fwd.keyFactors.join(', ')}`);

  assert(fwd.laneValue !== 50, `${a} vs ${b} must NOT return lazy 50; kits must be causally differentiated, got ${fwd.laneValue}`);
  assert(fwd.laneValue + rev.laneValue === 100, `${a} vs ${b} must satisfy anti-symmetry, got ${fwd.laneValue + rev.laneValue}`);
  assert(fwd.keyFactors.length > 0 && fwd.keyFactors[0] !== 'Mutual Kit Parity & Tool Neutralization', `${a} vs ${b} must cite real mechanical factors`);
}

// -------------------------------------------------------------------------
// SECTION 3: COMPLEX SOLO LANE REFINEMENTS (Camille vs Fiora, Aatrox vs Jarvan, etc.)
// -------------------------------------------------------------------------
console.log('\nSECTION 3: Complex Solo Lane Pairings Audit');

const soloCases = [
  { ally: 'Camille', opp: 'Fiora', expectedWinner: 'Fiora', note: 'Fiora melee reach (150 vs 125) and vitals poke' },
  { ally: 'Aatrox', opp: 'JarvanIV', expectedWinner: 'Aatrox', note: 'Aatrox superior sustain and poke' },
  { ally: 'Aatrox', opp: 'MonkeyKing', expectedWinner: 'MonkeyKing', note: 'Wukong stealth trade disruption' },
  { ally: 'Alistar', opp: 'Nasus', expectedWinner: 'Nasus', note: 'Nasus unpunished hyper-scaling' },
  { ally: 'Annie', opp: 'Gnar', expectedWinner: 'Gnar', note: 'Gnar range and poke vs Annie' },
  { ally: 'Azir', opp: 'Orianna', expectedWinner: 'Orianna', note: 'Ball trading & passive on-hit vs Azir' },
  { ally: 'Corki', opp: 'Jinx', expectedWinner: 'Corki', note: 'Corki 550 auto range vs Jinx 525' },
  { ally: 'Diana', opp: 'Shyvana', expectedWinner: 'Diana', note: 'Diana hard CC knockup and dash mobility' },
  { ally: 'Ekko', opp: 'Nocturne', expectedWinner: 'Nocturne', note: 'Nocturne sustain and spell shield' }
];

for (const c of soloCases) {
  const fwd = calculateLaneValue({ ally: { championId: c.ally, role: 'TOP' }, opponent: { championId: c.opp, role: 'TOP' } });
  const rev = calculateLaneValue({ ally: { championId: c.opp, role: 'TOP' }, opponent: { championId: c.ally, role: 'TOP' } });

  console.log(`  ${c.ally.padEnd(10)} vs ${c.opp.padEnd(10)} => Fwd: ${fwd.laneValue.toString().padStart(3)}, Rev: ${rev.laneValue.toString().padStart(3)} | Factors: ${fwd.keyFactors.join(', ')}`);

  assert(fwd.laneValue !== 50, `${c.ally} vs ${c.opp} must not fall back to 50, got ${fwd.laneValue}`);
  assert(fwd.laneValue + rev.laneValue === 100, `${c.ally} vs ${c.opp} must sum to 100, got ${fwd.laneValue + rev.laneValue}`);
  assert(fwd.keyFactors.length > 0 && fwd.keyFactors[0] !== 'Mutual Kit Parity & Tool Neutralization', `${c.ally} vs ${c.opp} must cite concrete factors`);
}

// -------------------------------------------------------------------------
// SECTION 4: BOT LANE 2v2 DIFFERENTIATION
// -------------------------------------------------------------------------
console.log('\nSECTION 4: Bot Lane 2v2 Interaction Audit');

const duoCases = [
  { allyAdc: 'Caitlyn', allySupp: 'Lulu', oppAdc: 'Caitlyn', oppSupp: 'Janna', desc: 'Lulu targeted polymorph disarm vs Janna' },
  { allyAdc: 'Jinx', allySupp: 'Lulu', oppAdc: 'Jinx', oppSupp: 'Janna', desc: 'Lulu polymorph & ult interruption vs Janna Monsoon' },
  { allyAdc: 'Vayne', allySupp: 'Nautilus', oppAdc: 'Vayne', oppSupp: 'Blitzcrank', desc: 'Nautilus point-click lockdown vs Blitzcrank' },
  { allyAdc: 'KaiSa', allySupp: 'Karma', oppAdc: 'Lucian', oppSupp: 'Lulu', desc: 'Karma wave tempo vs Lulu polymorph disarm' }
];

for (const d of duoCases) {
  const fwd = calculateLaneValue({
    ally: { championId: d.allyAdc, role: 'ADC' },
    allySupport: { championId: d.allySupp, role: 'SUPPORT' },
    opponent: { championId: d.oppAdc, role: 'ADC' },
    opponentSupport: { championId: d.oppSupp, role: 'SUPPORT' }
  });
  const rev = calculateLaneValue({
    ally: { championId: d.oppAdc, role: 'ADC' },
    allySupport: { championId: d.oppSupp, role: 'SUPPORT' },
    opponent: { championId: d.allyAdc, role: 'ADC' },
    opponentSupport: { championId: d.allySupp, role: 'SUPPORT' }
  });

  console.log(`  ${d.allyAdc}+${d.allySupp} vs ${d.oppAdc}+${d.oppSupp} => Fwd: ${fwd.laneValue}, Rev: ${rev.laneValue} (Sum: ${fwd.laneValue + rev.laneValue}) | Factors: ${fwd.keyFactors.join(', ')}`);

  assert(fwd.laneValue + rev.laneValue === 100, `${d.allyAdc}+${d.allySupp} vs ${d.oppAdc}+${d.oppSupp} must sum to 100, got ${fwd.laneValue + rev.laneValue}`);
  assert(fwd.keyFactors.length > 0 && fwd.keyFactors[0] !== 'Mutual Duo Neutralization & Tool Symmetry', `${d.allyAdc}+${d.allySupp} vs ${d.oppAdc}+${d.oppSupp} must cite active factors`);
}

// -------------------------------------------------------------------------
// SECTION 5: REGISTRY-WIDE NEUTRALITY AUDIT ACROSS 14,878 MATCHUPS
// -------------------------------------------------------------------------
console.log('\nSECTION 5: Registry-Wide Neutrality Audit (14,878 solo pairings)');

const allChamps = Object.keys(LANE_PROFILES_REGISTRY);
let totalSolo = 0;
let exact50Solo = 0;
let fallback50Solo = 0;

for (let i = 0; i < allChamps.length; i++) {
  for (let j = i + 1; j < allChamps.length; j++) {
    totalSolo++;
    const res = calculateLaneValue({ ally: { championId: allChamps[i], role: 'TOP' }, opponent: { championId: allChamps[j], role: 'TOP' } });
    if (res.laneValue === 50) {
      exact50Solo++;
      if (res.keyFactors[0] === 'Mutual Kit Parity & Tool Neutralization' || res.keyFactors.length === 0) {
        fallback50Solo++;
      }
    }
  }
}

const exact50Pct = (exact50Solo / totalSolo) * 100;
const fallback50Pct = (fallback50Solo / totalSolo) * 100;

console.log(`  Total solo matchups evaluated: ${totalSolo}`);
console.log(`  Exact 50 matchups: ${exact50Solo} (${exact50Pct.toFixed(2)}%)`);
console.log(`  Zero-factor fallback 50 matchups: ${fallback50Solo} (${fallback50Pct.toFixed(2)}%)`);

assert(fallback50Pct < 0.5, `Zero-factor fallback 50s must be under 0.5% (got ${fallback50Pct.toFixed(2)}%)`);
assert(exact50Pct < 4.0, `Total exact 50s must be rare (< 4.0%), got ${exact50Pct.toFixed(2)}%`);

// -------------------------------------------------------------------------
// SECTION 6: FULL SPECTRUM REACHABILITY [0, 100]
// -------------------------------------------------------------------------
console.log('\nSECTION 6: Full Spectrum Reachability [0, 100]');

const extreme0 = calculateLaneValue({ ally: { championId: 'Yuumi', role: 'TOP' }, opponent: { championId: 'Renekton', role: 'TOP' } });
const extreme100 = calculateLaneValue({ ally: { championId: 'Renekton', role: 'TOP' }, opponent: { championId: 'Yuumi', role: 'TOP' } });

assert(extreme0.laneValue === 0, `0 must be legitimate and reachable when multiple systems collapse (got ${extreme0.laneValue})`);
assert(extreme100.laneValue === 100, `100 must be legitimate and reachable (got ${extreme100.laneValue})`);

console.log(`\n================================================================`);
console.log(`AUDIT RESULTS: ${testsPassed} passed, ${testsFailed} failed`);
console.log(`================================================================`);

if (testsFailed > 0) {
  process.exit(1);
}
