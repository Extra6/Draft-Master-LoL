import { getPairRelation, evaluateChampionRelation, areSameLane } from '../src/utils/relationshipEngine';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import { evaluateParticipants, evaluateDirectionalCompositionAdvantage, CompositionLedger, evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import { checkEnchanterHypercarrySynergy } from '../src/utils/mechanicalInteractions';
import { getAbilityEffectProfile } from '../src/utils/abilityEffectProfiles';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
}

console.log('=== STARTING RELATIONSHIP INTEGRITY AUDIT TESTS ===\n');

const getChamp = (nameOrId: string) => {
  const c = OFFICIAL_173_CHAMPIONS.find(
    ch => ch.id.toLowerCase() === nameOrId.toLowerCase() || ch.name.toLowerCase() === nameOrId.toLowerCase()
  );
  if (!c) throw new Error(`Champion not found: ${nameOrId}`);
  return c;
};

const jayce = getChamp('Jayce');
const nidalee = getChamp('Nidalee');
const ziggs = getChamp('Ziggs');
const chogath = getChamp('Chogath');
const seraphine = getChamp('Seraphine');
const ornn = getChamp('Ornn');
const ahri = getChamp('Ahri');
const nautilus = getChamp('Nautilus');
const pantheon = getChamp('Pantheon');

// Test 1: Cho'Gath vs Ornn (Identity check & no self-referential text)
console.log('Test 1: Cho\'Gath vs Ornn');
const chogathOrnnRel = getPairRelation(chogath, ornn, { relationshipType: 'ENEMY', roleA: 'MID', roleB: 'TOP' });
console.log('  Result:', chogathOrnnRel);
assert(!chogathOrnnRel.description.includes('Cho\'Gath mitiga la ventaja de vida y armadura de Cho\'Gath'), 'Cho\'Gath vs Ornn must not describe Cho\'Gath fighting itself');
assert(!chogathOrnnRel.description.includes('Ornn mitiga la ventaja de vida y armadura de Ornn'), 'Cho\'Gath vs Ornn must not describe Ornn fighting itself');
assert(chogathOrnnRel.category === 'NONE', 'Cho\'Gath MID vs Ornn TOP must return NONE across lanes');
console.log('  ✅ Passed\n');

// Test 2: Cho'Gath vs Ahri (Identity check & no false template)
console.log('Test 2: Cho\'Gath vs Ahri');
const chogathAhriRel = getPairRelation(chogath, ahri, { relationshipType: 'ENEMY', roleA: 'MID', roleB: 'MID' });
console.log('  Result:', chogathAhriRel);
assert(!chogathAhriRel.description.includes('Cho\'Gath mitiga la ventaja de vida y armadura de Cho\'Gath'), 'Cho\'Gath vs Ahri must not describe Cho\'Gath fighting itself');
assert(chogathAhriRel.category === 'NONE', 'Cho\'Gath vs Ahri should return NONE without false anti-tank template');
console.log('  ✅ Passed\n');

// Test 3: Pantheon vs Nidalee (Identity check in Rule 8)
console.log('Test 3: Pantheon vs Nidalee');
const panthNidRel = getPairRelation(pantheon, nidalee, 'ENEMY');
console.log('  Result:', panthNidRel);
assert(!panthNidRel.description.includes('remate de Pantheon'), 'Pantheon vs Nidalee must not say remate de Pantheon');
assert(panthNidRel.description.includes('remate de Nidalee'), 'Pantheon vs Nidalee must correctly identify Nidalee as the execute user');
assert(panthNidRel.advantagedChampId === 'Pantheon', 'Pantheon holds the edge');
console.log('  ✅ Passed\n');

// Test 4: Jayce TOP vs Nautilus SUPPORT (Lane context check)
console.log('Test 4: Jayce TOP vs Nautilus SUPPORT (different lanes)');
const jayceNautRel = getPairRelation(jayce, nautilus, { relationshipType: 'ENEMY', roleA: 'TOP', roleB: 'SUPPORT' });
console.log('  Result:', jayceNautRel);
assert(jayceNautRel.category === 'NONE', 'Jayce TOP vs Nautilus SUPPORT must return NONE (no false lane matchup)');
console.log('  ✅ Passed\n');

// Test 5: Seraphine vs Ornn (Ally vs Enemy separation)
console.log('Test 5: Seraphine vs Ornn (Ally vs Enemy separation)');
const seraOrnnEnemy = getPairRelation(seraphine, ornn, 'ENEMY');
console.log('  Enemy result:', seraOrnnEnemy);
assert(seraOrnnEnemy.category !== 'SYNERGY', 'Seraphine vs Ornn as ENEMIES must never return SYNERGY');
assert(seraOrnnEnemy.type !== 'SYNERGY', 'Seraphine vs Ornn as ENEMIES must never return type SYNERGY');

const seraOrnnAlly = getPairRelation(seraphine, ornn, 'ALLY');
console.log('  Ally result:', seraOrnnAlly);
assert(seraOrnnAlly.category === 'SYNERGY', 'Seraphine + Ornn as ALLIES can return SYNERGY (wombo combo)');
console.log('  ✅ Passed\n');

// Test 6: Real Mechanical Synergies: Jayce + Nidalee
console.log('Test 6: Jayce + Nidalee (Dual poke & siege synergy)');
const jayceNidRel = getPairRelation(jayce, nidalee, 'ALLY');
console.log('  Result:', jayceNidRel);
assert(jayceNidRel.category === 'SYNERGY', 'Jayce + Nidalee must return SYNERGY');
assert(jayceNidRel.intensity >= 3, 'Jayce + Nidalee must have intensity >= 3');
assert(jayceNidRel.description.includes('hostigamiento dual'), 'Jayce + Nidalee must mention dual poke');
console.log('  ✅ Passed\n');

// Test 7: Real Mechanical Synergies: Ziggs + Seraphine
console.log('Test 7: Ziggs + Seraphine (Minefield slow triggers root + Mega Inferno Bomb)');
const ziggsSeraRel = getPairRelation(ziggs, seraphine, 'ALLY');
console.log('  Result:', ziggsSeraRel);
assert(ziggsSeraRel.category === 'SYNERGY', 'Ziggs + Seraphine must return SYNERGY');
assert(ziggsSeraRel.intensity >= 3, 'Ziggs + Seraphine must have intensity >= 3');
assert(ziggsSeraRel.description.includes('Beat Drop'), 'Ziggs + Seraphine must mention Beat Drop CC synergy');
console.log('  ✅ Passed\n');

// Test 7B: Critical Mechanical Test: Ashe + Seraphine (Cross-state slow -> root upgrade)
console.log('Test 7B: Ashe + Seraphine (Basic attack slow triggers Seraphine E root without whitelist)');
const asheChamp = getChamp('Ashe');
const asheSeraRel = getPairRelation(asheChamp, seraphine, 'ALLY');
console.log('  Result:', asheSeraRel);
assert(asheSeraRel.category === 'SYNERGY', 'Ashe + Seraphine must return SYNERGY');
assert(asheSeraRel.intensity >= 3, 'Ashe + Seraphine must have intensity >= 3');
assert(asheSeraRel.description.includes('Frost Shot') || asheSeraRel.description.includes('ataques básicos de Ashe'), 'Must mention Ashe attacks/Frost Shot');
assert(asheSeraRel.description.includes('Beat Drop') && asheSeraRel.description.includes('inmovilización (ROOT)'), 'Must mention Beat Drop upgrade to ROOT');
console.log('  ✅ Passed\n');

// Test 7C: Cross-State Reaction: Yasuo + Malphite (Airborne enablement)
console.log('Test 7C: Yasuo + Malphite (Airborne enables Last Breath)');
const yasuoChamp = getChamp('Yasuo');
const malphiteChamp = getChamp('Malphite');
const yasuoMalphRel = getPairRelation(yasuoChamp, malphiteChamp, 'ALLY');
console.log('  Result:', yasuoMalphRel);
assert(yasuoMalphRel.category === 'SYNERGY', 'Yasuo + Malphite must return SYNERGY');
assert(yasuoMalphRel.description.includes('Last Breath'), 'Must mention Last Breath activation');
console.log('  ✅ Passed\n');

// Test 7D: Cross-State Reaction: Cassiopeia + Teemo (Poison enables Twin Fang)
console.log('Test 7D: Cassiopeia + Teemo (Poison enables empowered Twin Fang)');
const cassChamp = getChamp('Cassiopeia');
const teemoChamp = getChamp('Teemo');
const cassTeemoRel = getPairRelation(cassChamp, teemoChamp, 'ALLY');
console.log('  Result:', cassTeemoRel);
assert(cassTeemoRel.category === 'SYNERGY', 'Cassiopeia + Teemo must return SYNERGY');
assert(cassTeemoRel.description.includes('Twin Fang'), 'Must mention Twin Fang activation');
console.log('  ✅ Passed\n');

// Test 7E: Artificial Terrain Combo: Poppy + Anivia
console.log('Test 7E: Poppy + Anivia (Crystallize wall enables Heroic Charge stun)');
const poppyChamp = getChamp('Poppy');
const aniviaChamp = getChamp('Anivia');
const poppyAniviaRel = getPairRelation(poppyChamp, aniviaChamp, 'ALLY');
console.log('  Result:', poppyAniviaRel);
assert(poppyAniviaRel.category === 'SYNERGY', 'Poppy + Anivia must return SYNERGY');
assert(poppyAniviaRel.description.includes('Heroic Charge') && poppyAniviaRel.description.includes('Crystallize'), 'Must mention Heroic Charge and Crystallize');
console.log('  ✅ Passed\n');

// Test 8: All pairs where both have hasTrueDamage
console.log('Test 8: Pairs where both have hasTrueDamage');
const trueDamageChamps = OFFICIAL_173_CHAMPIONS.filter(c => getChampionCapabilities(c.id).offensive.hasTrueDamage).slice(0, 10);
for (let i = 0; i < trueDamageChamps.length; i++) {
  for (let j = i + 1; j < trueDamageChamps.length; j++) {
    const cA = trueDamageChamps[i];
    const cB = trueDamageChamps[j];
    const rel = getPairRelation(cA, cB, 'ENEMY');
    if (rel.category !== 'NONE') {
      assert(!rel.description.includes(`de ${cA.name} mitiga la ventaja de vida y armadura de ${cA.name}`), `Self-referential text detected for ${cA.name}`);
      assert(!rel.description.includes(`de ${cB.name} mitiga la ventaja de vida y armadura de ${cB.name}`), `Self-referential text detected for ${cB.name}`);
      assert(!rel.description.includes(`de ${cA.name} absorbe la detonación acumulada del remate de ${cA.name}`), `Self-referential execute for ${cA.name}`);
    }
  }
}
console.log(`  ✅ Passed for ${trueDamageChamps.length} true damage champions\n`);

// Test 9: All pairs where both have hasDelayedExecute
console.log('Test 9: Pairs where both have hasDelayedExecute');
const delayedExecuteChamps = OFFICIAL_173_CHAMPIONS.filter(c => getChampionCapabilities(c.id).offensive.hasDelayedExecute);
for (let i = 0; i < delayedExecuteChamps.length; i++) {
  for (let j = i + 1; j < delayedExecuteChamps.length; j++) {
    const cA = delayedExecuteChamps[i];
    const cB = delayedExecuteChamps[j];
    const rel = getPairRelation(cA, cB, 'ENEMY');
    if (rel.category !== 'NONE') {
      assert(!rel.description.includes(`remate de ${rel.advantagedChampId}`), `Attacker execute self-reference for ${cA.name} vs ${cB.name}`);
    }
  }
}
console.log(`  ✅ Passed for ${delayedExecuteChamps.length} delayed execute champions\n`);

// Test 10: All pairs where both have inflatedResistancesTank
console.log('Test 10: Pairs where both have inflatedResistancesTank');
const tankChamps = OFFICIAL_173_CHAMPIONS.filter(c => getChampionCapabilities(c.id).utility.inflatedResistancesTank);
for (let i = 0; i < tankChamps.length; i++) {
  for (let j = i + 1; j < tankChamps.length; j++) {
    const cA = tankChamps[i];
    const cB = tankChamps[j];
    const rel = getPairRelation(cA, cB, 'ENEMY');
    if (rel.category !== 'NONE') {
      assert(!rel.description.includes(`mitiga la ventaja de vida y armadura de ${cA.name}`), `Self-tank buster for ${cA.name}`);
      assert(!rel.description.includes(`mitiga la ventaja de vida y armadura de ${cB.name}`), `Self-tank buster for ${cB.name}`);
    }
  }
}
console.log(`  ✅ Passed for ${tankChamps.length} tank champions\n`);

// Test 11: Non-dash ranged initiators do NOT trigger DISPLACEMENT_RESETS_DASH or ANTI_DASH_INTERRUPTS_DASH
console.log('Test 11: Non-dash ranged initiators (Seraphine, Orianna, Annie) do NOT trigger dash reset/interrupt');
const nonDashSquad = evaluateParticipants([
  { championId: 'Seraphine', role: 'SUPPORT' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'Annie', role: 'MID' },
  { championId: 'Ashe', role: 'ADC' },
  { championId: 'Viktor', role: 'MID' }
]);
const peelSquad = evaluateParticipants([
  { championId: 'Syndra', role: 'MID' },
  { championId: 'Poppy', role: 'TOP' },
  { championId: 'Janna', role: 'SUPPORT' },
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Jinx', role: 'ADC' }
]);
const ledgerNonDash = new CompositionLedger();
evaluateDirectionalCompositionAdvantage(nonDashSquad, peelSquad, ledgerNonDash);
const nonDashEvents = ledgerNonDash.getAcceptedEvents();

assert(!nonDashEvents.some(e => e.mechanicalEventId.includes('DISPLACEMENT_RESETS_DASH_Seraphine')), 'Seraphine must NOT trigger DISPLACEMENT_RESETS_DASH');
assert(!nonDashEvents.some(e => e.mechanicalEventId.includes('ANTI_DASH_INTERRUPTS_DASH_Seraphine')), 'Seraphine must NOT trigger ANTI_DASH_INTERRUPTS_DASH');
assert(!nonDashEvents.some(e => e.mechanicalEventId.includes('DISPLACEMENT_RESETS_DASH_Orianna')), 'Orianna must NOT trigger DISPLACEMENT_RESETS_DASH');
assert(!nonDashEvents.some(e => e.mechanicalEventId.includes('ANTI_DASH_INTERRUPTS_DASH_Orianna')), 'Orianna must NOT trigger ANTI_DASH_INTERRUPTS_DASH');
assert(!nonDashEvents.some(e => e.mechanicalEventId.includes('DISPLACEMENT_RESETS_DASH_Annie')), 'Annie must NOT trigger DISPLACEMENT_RESETS_DASH');
console.log('  ✅ Passed: Ranged non-dash initiations are never treated as physical dashes\n');

// Test 12: Genuine dashing initiators DO trigger dash displacement and anti-dash intercepts
console.log('Test 12: Real dashing initiators (Renekton, Jarvan IV, Xin Zhao) DO trigger dash mechanics');
const dashSquad = evaluateParticipants([
  { championId: 'Renekton', role: 'TOP' },
  { championId: 'JarvanIV', role: 'JUNGLE' },
  { championId: 'XinZhao', role: 'JUNGLE' },
  { championId: 'Ashe', role: 'ADC' },
  { championId: 'Seraphine', role: 'SUPPORT' }
]);
const ledgerDash = new CompositionLedger();
evaluateDirectionalCompositionAdvantage(dashSquad, peelSquad, ledgerDash);
const dashEvents = ledgerDash.getAcceptedEvents();

assert(dashEvents.some(e => /DISPLACEMENT_RESETS_DASH_(Renekton|JarvanIV|XinZhao)_VS_/.test(e.mechanicalEventId)), 'A real dashing initiator must trigger DISPLACEMENT_RESETS_DASH against Syndra/Janna');
assert(dashEvents.some(e => e.mechanicalEventId.includes('ANTI_DASH_INTERRUPTS_DASH_JarvanIV')), 'Jarvan IV must trigger ANTI_DASH_INTERRUPTS_DASH against Poppy');
console.log('  ✅ Passed: True physical dashes are accurately intercepted/reset\n');

// Test 13: Enchanter hypercarry vs sustained marksman factual description audit
console.log('Test 13: Enchanter synergy factual grounding (no fake attack speed, correct carry tier)');
const sera = getChamp('Seraphine');
const asheC = getChamp('Ashe');
const seraProf = getAbilityEffectProfile(sera.id, sera.name);
const asheProf = getAbilityEffectProfile(asheC.id, asheC.name);
const seraAsheEnchanter = checkEnchanterHypercarrySynergy(sera, seraProf, asheC, asheProf);

assert(seraAsheEnchanter !== null, 'Seraphine + Ashe must produce enchanter synergy');
assert(!seraAsheEnchanter!.description.includes('velocidad de ataque'), 'Seraphine must NOT claim attack speed steroid');
assert(seraAsheEnchanter!.description.includes('tirador de daño sostenido'), 'Ashe must be identified as sustained marksman, not hypercarry');
assert(seraAsheEnchanter!.intensity === 4, 'Standard sustained marksman synergy must have intensity 4');
assert(seraAsheEnchanter!.description.includes('sostenimiento') || seraAsheEnchanter!.description.includes('escudos'), 'Must mention sustain or shields');

const milio = getChamp('Milio');
const jinxC = getChamp('Jinx');
const milioProf = getAbilityEffectProfile(milio.id, milio.name);
const jinxProf = getAbilityEffectProfile(jinxC.id, jinxC.name);
const milioJinxEnchanter = checkEnchanterHypercarrySynergy(milio, milioProf, jinxC, jinxProf);

assert(milioJinxEnchanter !== null, 'Milio + Jinx must produce enchanter synergy');
assert(milioJinxEnchanter!.description.includes('ampliación de rango de ataque'), 'Milio must mention attack range extension');
assert(milioJinxEnchanter!.description.includes('hipercarry de escalado tardío'), 'Jinx must be identified as true late-game hypercarry');
assert(milioJinxEnchanter!.intensity === 5, 'True hypercarry synergy must have intensity 5');

console.log('  ✅ Passed: Enchanter descriptions are factually grounded and properly tiered\n');

// Test 14: Conceptual initiation separation (Dash vs Linear Charge vs Blink vs Ranged Initiate)
console.log('Test 14: Conceptual initiation separation across movement topologies');
const multiInitiatorSquad = evaluateParticipants([
  { championId: 'JarvanIV', role: 'TOP' },      // Physical dash
  { championId: 'Nunu', role: 'JUNGLE' },        // Linear charge
  { championId: 'Fiddlesticks', role: 'JUNGLE' },// Instant blink
  { championId: 'Seraphine', role: 'SUPPORT' },  // Ranged projectile / AoE
  { championId: 'Ashe', role: 'ADC' }            // Ranged projectile
]);
const defendingPeelSquad = evaluateParticipants([
  { championId: 'Syndra', role: 'MID' },         // Displacement peel
  { championId: 'Poppy', role: 'TOP' },          // Anti-dash zone + displacement peel
  { championId: 'Jinx', role: 'ADC' }
]);
const ledgerMulti = new CompositionLedger();
evaluateDirectionalCompositionAdvantage(multiInitiatorSquad, defendingPeelSquad, ledgerMulti);
const multiEvents = ledgerMulti.getAcceptedEvents();

// 1. JarvanIV (physical dash) -> targetMechanics strictly ['hasDashes']
const renektonEvents = multiEvents.filter(e => e.targetChampions.includes('JarvanIV') && (e.mechanicalEventId.includes('DASH') || e.mechanicalEventId.includes('DISPLACEMENT')));
assert(renektonEvents.some(e => e.mechanicalEventId.includes('DISPLACEMENT_RESETS_DASH_JarvanIV_VS_Syndra')), 'JarvanIV must trigger DISPLACEMENT_RESETS_DASH');
assert(renektonEvents.every(e => e.targetMechanics.includes('hasDashes')), 'JarvanIV dash events must have targetMechanics hasDashes');

// 2. Nunu (linear charge) -> targetMechanics strictly ['hasLinearCharge']
const nunuEvents = multiEvents.filter(e => e.targetChampions.includes('Nunu') && (e.mechanicalEventId.includes('CHARGE') || e.mechanicalEventId.includes('DISPLACEMENT')));
assert(nunuEvents.some(e => e.mechanicalEventId === 'DISPLACEMENT_RESETS_CHARGE_Nunu_VS_Syndra'), 'Nunu must trigger DISPLACEMENT_RESETS_CHARGE against Syndra');
assert(nunuEvents.every(e => e.targetMechanics.includes('hasLinearCharge')), 'Nunu charge events must have targetMechanics hasLinearCharge, NOT hasDashes');

// 3. Fiddlesticks (blink) -> targetMechanics strictly ['hasBlinks']
const fiddleEvents = multiEvents.filter(e => e.targetChampions.includes('Fiddlesticks') && (e.mechanicalEventId.includes('BLINK') || e.mechanicalEventId.includes('DISPLACEMENT')));
assert(fiddleEvents.some(e => e.mechanicalEventId.includes('POST_BLINK_DISPLACEMENT_RESETS_Fiddlesticks')), 'Fiddlesticks must trigger post-blink displacement');
assert(fiddleEvents.every(e => e.targetMechanics.includes('hasBlinks')), 'Fiddlesticks blink events must have targetMechanics hasBlinks, NOT hasDashes');

// 4. Seraphine (ranged non-dash) -> NEVER triggers dash/charge/blink resets
assert(!multiEvents.some(e => e.mechanicalEventId.includes('DISPLACEMENT_RESETS_DASH_Seraphine')), 'Seraphine must NEVER trigger DISPLACEMENT_RESETS_DASH');
assert(!multiEvents.some(e => e.mechanicalEventId.includes('ANTI_DASH_INTERRUPTS_DASH_Seraphine')), 'Seraphine must NEVER trigger ANTI_DASH_INTERRUPTS_DASH');
assert(multiEvents.some(e => e.mechanicalEventId.includes('LONG_RANGE_PICK_CATCHES_CARRY_Seraphine')), 'Seraphine must trigger long-range projectile pick');
console.log('  ✅ Passed: Complete conceptual separation of dash, linear charge, blink, and ranged initiate\n');

// Test 15: Exact Audited Draft Full-Match Regression
console.log('Test 15: Exact Audited Draft Full-Match Regression (Blue vs Red)');
const auditedRed = [
  { championId: 'JarvanIV', role: 'TOP' as const },
  { championId: 'Viego', role: 'JUNGLE' as const },
  { championId: 'Viktor', role: 'MID' as const },
  { championId: 'Ashe', role: 'ADC' as const },
  { championId: 'Seraphine', role: 'SUPPORT' as const }
];
const auditedBlue = [
  { championId: 'Ornn', role: 'TOP' as const },
  { championId: 'Xin Zhao', role: 'JUNGLE' as const },
  { championId: 'Syndra', role: 'MID' as const },
  { championId: 'Jinx', role: 'ADC' as const },
  { championId: 'Thresh', role: 'SUPPORT' as const }
];
const auditedCompAnalysis = evaluateCompositionValue({ allyTeam: auditedRed, enemyTeam: auditedBlue });
const auditedTrace = auditedCompAnalysis.trace || [];

// Check Syndra -> Seraphine: MUST NOT trigger DISPLACEMENT_RESETS_DASH
const seraSyndraDash = auditedTrace.find(t =>
  t.mechanicalEventId.includes('DISPLACEMENT_RESETS_DASH') &&
  t.targetChampions.includes('Seraphine')
);
assert(!seraSyndraDash, 'Syndra must NOT displace/reset a dash for Seraphine');

// Check Syndra -> JarvanIV: MUST trigger DISPLACEMENT_RESETS_DASH
const renektonSyndraDash = auditedTrace.find(t =>
  t.mechanicalEventId === 'DISPLACEMENT_RESETS_DASH_JarvanIV_VS_Syndra'
);
assert(Boolean(renektonSyndraDash), 'Syndra MUST displace/reset a dash for JarvanIV');
assert(renektonSyndraDash!.targetMechanics.includes('hasDashes'), 'JarvanIV targetMechanics must be hasDashes');

// Check Seraphine Ranged Pick onto Syndra
const seraPick = auditedTrace.find(t =>
  t.mechanicalEventId.includes('LONG_RANGE_PICK_CATCHES_CARRY_Seraphine')
);
assert(Boolean(seraPick), 'Seraphine must trigger LONG_RANGE_PICK_CATCHES_CARRY onto enemy backline');

// Check Lulu + KogMaw offensive hypercarry enablement
const luluC = getChamp('Lulu');
const kogC = getChamp('KogMaw');
const luluProf = getAbilityEffectProfile(luluC.id, luluC.name);
const kogProf = getAbilityEffectProfile(kogC.id, kogC.name);
const luluKogEnchanter = checkEnchanterHypercarrySynergy(luluC, luluProf, kogC, kogProf);
assert(luluKogEnchanter !== null, 'Lulu + KogMaw must produce enchanter synergy');
assert(luluKogEnchanter!.description.includes('velocidad de ataque'), 'Lulu must mention attack speed');
assert(luluKogEnchanter!.description.includes('daño mágico al impacto'), 'Lulu must mention on-hit magic damage');
assert(luluKogEnchanter!.description.includes('hipercarry de escalado tardío'), 'KogMaw must be identified as true hypercarry');
assert(luluKogEnchanter!.intensity === 5, 'Lulu + KogMaw synergy must be intensity 5');
console.log('  ✅ Passed: Exact audited draft and enchanter tier regressions verified\n');

console.log('🎉 ALL 15 AUDIT INTEGRITY TESTS PASSED SUCCESSFULLY!');
