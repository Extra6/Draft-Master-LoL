import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { getAbilityEffectProfile } from '../src/utils/abilityEffectProfiles';
import {
  evaluateAllMechanicalInteractions,
  checkChannelInterruption,
  checkShieldBreakCounter,
  checkCCImmunityCounter,
  checkGroundingAntiDashCounter,
  checkInvulnerabilityBurstCounter,
  checkSpellShieldCounter,
  checkTankBustingCounter,
  type MechanicalInteractionResult,
} from '../src/utils/mechanicalInteractions';
import {
  getCanonicalChampionIR,
  getCanonicalCacheStats,
  clearCanonicalCache,
  compileDraftBoardIR,
  type CanonicalChampionIR,
} from '../src/engines/canonical';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import { evaluatePair } from '../src/engines/interactions/deriver';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import type { Champion, DraftState } from '../src/types';

const champById = new Map<string, Champion>();
for (const c of OFFICIAL_173_CHAMPIONS) {
  champById.set(c.id.toLowerCase(), c);
}
function getChamp(id: string): Champion {
  const c = champById.get(id.toLowerCase());
  assert.ok(c, `Champion not found: ${id}`);
  return c;
}

function cloneIR(ir: CanonicalChampionIR): CanonicalChampionIR {
  return JSON.parse(JSON.stringify(ir)) as CanonicalChampionIR;
}

function keySet(results: MechanicalInteractionResult[]): Set<string> {
  return new Set(results.map(r => `${r.interactionType}:${r.advantagedChampId || ''}:${r.category}`));
}

function makeDraftState(opts: {
  blue: Array<{ id: string; role?: any; assigned?: boolean }>;
  red: Array<{ id: string; role?: any; assigned?: boolean }>;
  turnIndex?: number;
  playerSide?: 'BLUE' | 'RED';
}): DraftState {
  const pad = (arr: Array<{ id: string; role?: any; assigned?: boolean }>) => {
    const out = arr.map(p => ({
      championId: p.id,
      role: p.role,
      isAssigned: p.assigned ?? Boolean(p.role),
    }));
    while (out.length < 5) out.push({ championId: null as any, role: undefined, isAssigned: false });
    return out;
  };
  return {
    bluePicks: pad(opts.blue),
    redPicks: pad(opts.red),
    blueBans: [],
    redBans: [],
    turnIndex: opts.turnIndex ?? (6 + opts.blue.length + opts.red.length),
    playerSide: opts.playerSide ?? 'BLUE',
  };
}

function runCoreAssertions(): void {
  // 1. Hygiene: zero legacy registry calls/imports and zero hardcoded champion IDs in mechanicalInteractions.ts
  const srcPath = path.resolve(process.cwd(), 'src/utils/mechanicalInteractions.ts');
  const src = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
  assert.ok(!/getChampionCapabilities|getChampionLaneProfile|getAbilityModels|\bChampionCapabilities\b/.test(codeOnly),
    'mechanicalInteractions.ts must contain zero references to legacy registries');
  assert.ok(!/\bchamp(A|B)\.id\s*===\s*['"](taliyah|malzahar|zed|morgana|poppy|kayle|taric|bard|olaf|milio|vi|ornn|sivir)['"]/i.test(codeOnly),
    'mechanicalInteractions.ts must not hardcode champion ID exceptions');

  // 2. Taliyah E (DASH_PUNISH) vs dashes vs pure blinks
  const taliyahLeBlanc = evaluateAllMechanicalInteractions(getChamp('Taliyah'), getChamp('LeBlanc'), 'ENEMY');
  const tlPunish = taliyahLeBlanc.find(r => r.interactionType === 'GROUNDING_ANTI_DASH' && r.advantagedChampId === 'Taliyah');
  assert.ok(tlPunish, 'Taliyah E must emit GROUNDING_ANTI_DASH (DASH_PUNISH) vs LeBlanc');
  assert.match(tlPunish.description, /no aplica un anclaje|no aplica.*GROUND/i, 'Taliyah E must clarify it is NOT grounding');

  const taliyahYasuo = evaluateAllMechanicalInteractions(getChamp('Taliyah'), getChamp('Yasuo'), 'ENEMY');
  assert.ok(taliyahYasuo.some(r => r.interactionType === 'GROUNDING_ANTI_DASH' && r.advantagedChampId === 'Taliyah'),
    'Taliyah E must fire vs Yasuo dashes');

  const taliyahEzreal = evaluateAllMechanicalInteractions(getChamp('Taliyah'), getChamp('Ezreal'), 'ENEMY');
  assert.ok(!taliyahEzreal.some(r => r.interactionType === 'GROUNDING_ANTI_DASH' && r.advantagedChampId === 'Taliyah'),
    'Taliyah E must NOT fire vs Ezreal pure blink');

  const taliyahKassadin = evaluateAllMechanicalInteractions(getChamp('Taliyah'), getChamp('Kassadin'), 'ENEMY');
  assert.ok(!taliyahKassadin.some(r => r.interactionType === 'GROUNDING_ANTI_DASH' && r.advantagedChampId === 'Taliyah'),
    'Taliyah E must NOT fire vs Kassadin pure blink');

  // 3. Malzahar P zero double-count vs Blitzcrank
  const malzBlitz = evaluateAllMechanicalInteractions(getChamp('Malzahar'), getChamp('Blitzcrank'), 'ENEMY');
  assert.ok(malzBlitz.some(r => r.interactionType === 'SPELL_SHIELD_COUNTER' && r.advantagedChampId === 'Malzahar'),
    'Malzahar P must emit SPELL_SHIELD_COUNTER vs Blitzcrank');
  assert.ok(!malzBlitz.some(r => r.interactionType === 'CC_IMMUNITY_COUNTER' && r.advantagedChampId === 'Malzahar'),
    'Malzahar P must NOT double-count in CC_IMMUNITY_COUNTER');

  // 4. Zed R untargetable != invulnerability
  const zedMorg = evaluateAllMechanicalInteractions(getChamp('Zed'), getChamp('Morgana'), 'ENEMY');
  assert.ok(zedMorg.some(r => r.interactionType === 'UNTARGETABILITY_ACCESS' && r.advantagedChampId === 'Zed'),
    'Zed R must emit UNTARGETABILITY_ACCESS vs Morgana');
  assert.ok(!zedMorg.some(r => r.interactionType === 'INVULNERABILITY_BURST_COUNTER' && r.advantagedChampId === 'Zed'),
    'Zed R (UNTARGETABLE) must NOT emit INVULNERABILITY_BURST_COUNTER');

  // 5. Self vs Ally vs Area protection scopes
  const kayleZed = checkInvulnerabilityBurstCounter(
    getChamp('Kayle'), getAbilityEffectProfile('Kayle'),
    getChamp('Zed'), getAbilityEffectProfile('Zed'),
    'ENEMY'
  );
  assert.equal(kayleZed?.targetScope, 'ALLY', 'Kayle R must have targetScope=ALLY');

  const taricZed = checkInvulnerabilityBurstCounter(
    getChamp('Taric'), getAbilityEffectProfile('Taric'),
    getChamp('Zed'), getAbilityEffectProfile('Zed'),
    'ENEMY'
  );
  assert.equal(taricZed?.targetScope, 'ALLY', 'Taric R must have targetScope=ALLY');

  const bardZed = checkInvulnerabilityBurstCounter(
    getChamp('Bard'), getAbilityEffectProfile('Bard'),
    getChamp('Zed'), getAbilityEffectProfile('Zed'),
    'ENEMY'
  );
  assert.equal(bardZed?.targetScope, 'AREA', 'Bard R (neutral stasis) must have targetScope=AREA');
  assert.equal(bardZed?.isConditional, true, 'Bard R must be marked conditional');
  assert.match(bardZed?.description || '', /estasis neutral/i, 'Bard R description must distinguish neutral stasis');

  const tryndZed = checkInvulnerabilityBurstCounter(
    getChamp('Tryndamere'), getAbilityEffectProfile('Tryndamere'),
    getChamp('Zed'), getAbilityEffectProfile('Zed'),
    'ENEMY'
  );
  assert.equal(tryndZed?.targetScope, 'SELF', 'Tryndamere R must have targetScope=SELF');

  const morgBlitz = checkSpellShieldCounter(
    getChamp('Morgana'), getAbilityEffectProfile('Morgana'),
    getChamp('Blitzcrank'), getAbilityEffectProfile('Blitzcrank'),
    'ENEMY'
  );
  assert.equal(morgBlitz?.targetScope, 'ALLY', 'Morgana E must have targetScope=ALLY');
  assert.match(morgBlitz?.description || '', /no absorbe daño físico/i, 'Morgana E must note magic-only absorption');

  const sivirBlitz = checkSpellShieldCounter(
    getChamp('Sivir'), getAbilityEffectProfile('Sivir'),
    getChamp('Blitzcrank'), getAbilityEffectProfile('Blitzcrank'),
    'ENEMY'
  );
  assert.equal(sivirBlitz?.targetScope, 'SELF', 'Sivir E must have targetScope=SELF');

  // 6. Mixed mobility kits vs Poppy W & CCImmunity scope notes
  for (const id of ['Vi', 'Ornn', 'KSante', 'Warwick', 'Briar', 'Ambessa']) {
    const res = evaluateAllMechanicalInteractions(getChamp('Poppy'), getChamp(id), 'ENEMY');
    const gd = res.find(r => r.interactionType === 'GROUNDING_ANTI_DASH' && r.advantagedChampId === 'Poppy');
    assert.ok(gd, `Poppy W must still catch stoppable dash on mixed kit ${id}`);
    assert.equal(gd.sourceVerification, 'CONFLICTING', `CONFLICTING status must be preserved for Poppy vs ${id}`);
    const unstop = res.find(r => r.interactionType === 'UNSTOPPABLE_WINDOW_COUNTER' && r.advantagedChampId === id);
    if (unstop) {
      assert.ok(
        (unstop.limitations || []).some(l => /alcance por habilidad/i.test(l)),
        `Mixed kit ${id} UNSTOPPABLE_WINDOW_COUNTER must include per-ability scope note`
      );
    }
  }
  const poppyUdyr = evaluateAllMechanicalInteractions(getChamp('Poppy'), getChamp('Udyr'), 'ENEMY');
  assert.ok(!poppyUdyr.some(r => r.interactionType === 'GROUNDING_ANTI_DASH' && r.advantagedChampId === 'Poppy'),
    'Poppy W must NOT fire GROUNDING_ANTI_DASH against Udyr (no stoppable dashes)');
  for (const id of ['Ezreal', 'Kassadin']) {
    const res = evaluateAllMechanicalInteractions(getChamp('Poppy'), getChamp(id), 'ENEMY');
    assert.ok(!res.some(r => r.interactionType === 'GROUNDING_ANTI_DASH' && r.advantagedChampId === 'Poppy'),
      `Poppy W must NOT fire against pure blink ${id}`);
  }

  // 7. Olaf vs Milio vs Alistar (TOTAL_IMMUNITY vs CLEANSE)
  const olafAli = evaluateAllMechanicalInteractions(getChamp('Olaf'), getChamp('Alistar'), 'ENEMY');
  assert.ok(olafAli.some(r => r.interactionType === 'CC_IMMUNITY_COUNTER' && r.advantagedChampId === 'Olaf'),
    'Olaf R must emit CC_IMMUNITY_COUNTER vs Alistar');
  const milioAli = evaluateAllMechanicalInteractions(getChamp('Milio'), getChamp('Alistar'), 'ENEMY');
  assert.ok(!milioAli.some(r => r.interactionType === 'CC_IMMUNITY_COUNTER' && r.advantagedChampId === 'Milio'),
    'Milio R (CLEANSE) must NOT emit CC_IMMUNITY_COUNTER vs Alistar');
  assert.ok(milioAli.some(r => r.interactionType === 'CLEANSE_COUNTER' && r.advantagedChampId === 'Milio'),
    'Milio R (CLEANSE) should emit CLEANSE_COUNTER vs Alistar');

  // 8. Kassadin Q vs Malzahar R (CHANNEL_INTERRUPT without false Silence label)
  const kassMalz = checkChannelInterruption(
    getChamp('Kassadin'), getAbilityEffectProfile('Kassadin'),
    getChamp('Malzahar'), getAbilityEffectProfile('Malzahar'),
    'ENEMY'
  );
  assert.ok(kassMalz, 'Kassadin Q must interrupt Malzahar R');
  assert.ok(!/\[Silencio\]/i.test(kassMalz.description), 'Kassadin Q must NOT be labeled [Silencio]');

  // 9. Shield break vs real shield vs healer
  assert.ok(
    checkShieldBreakCounter(getChamp('Blitzcrank'), getAbilityEffectProfile('Blitzcrank'), getChamp('Shen'), getAbilityEffectProfile('Shen'), 'ENEMY'),
    'Blitzcrank R must emit SHIELD_BREAK_COUNTER vs Shen'
  );
  assert.ok(
    !checkShieldBreakCounter(getChamp('Blitzcrank'), getAbilityEffectProfile('Blitzcrank'), getChamp('Soraka'), getAbilityEffectProfile('Soraka'), 'ENEMY'),
    'Blitzcrank R must NOT emit SHIELD_BREAK_COUNTER vs Soraka (healer, not shield)'
  );

  // 10. Ability-scoped channel protection (mutating slot W to UNSTOPPABLE_DURING_CAST must NOT protect channeled slot R!)
  const malzOverride = cloneIR(getCanonicalChampionIR('Malzahar'));
  malzOverride.abilities.W.ccProtection.kind.value = 'UNSTOPPABLE_DURING_CAST';
  malzOverride.abilities.R.ccProtection.kind.value = 'NONE';
  const canonMap = new Map<string, CanonicalChampionIR>([['Malzahar', malzOverride]]);
  const stillInterrupted = checkChannelInterruption(
    getChamp('Alistar'), getAbilityEffectProfile('Alistar'),
    getChamp('Malzahar'), getAbilityEffectProfile('Malzahar'),
    { relationshipType: 'ENEMY', canonicalById: canonMap }
  );
  assert.ok(stillInterrupted, 'UNSTOPPABLE_DURING_CAST on slot W must NOT shield channeled slot R');

  // And mutating slot R itself to UNSTOPPABLE_DURING_CAST MUST shield slot R
  const malzROverride = cloneIR(getCanonicalChampionIR('Malzahar'));
  malzROverride.abilities.R.ccProtection.kind.value = 'UNSTOPPABLE_DURING_CAST';
  const protectedR = checkChannelInterruption(
    getChamp('Alistar'), getAbilityEffectProfile('Alistar'),
    getChamp('Malzahar'), getAbilityEffectProfile('Malzahar'),
    { relationshipType: 'ENEMY', canonicalById: new Map([['Malzahar', malzROverride]]) }
  );
  assert.equal(protectedR, null, 'UNSTOPPABLE_DURING_CAST on channeled slot R itself must block interruption');

  // 11. DraftBoardIR propagation: unconfirmed role downgrades MATCHUP -> THREAT + uncertaintyNotes; confirmed role restores MATCHUP
  const partialUnconfirmedBoard = compileDraftBoardIR(makeDraftState({
    blue: [{ id: 'Taliyah', assigned: false }],
    red: [{ id: 'LeBlanc', assigned: false }],
    turnIndex: 8,
  }));
  const unconfRes = evaluateAllMechanicalInteractions(getChamp('Taliyah'), getChamp('LeBlanc'), {
    relationshipType: 'ENEMY',
    sideA: 'BLUE',
    sideB: 'RED',
    boardIR: partialUnconfirmedBoard,
  });
  const unconfTL = unconfRes.find(r => r.interactionType === 'GROUNDING_ANTI_DASH' && r.advantagedChampId === 'Taliyah');
  assert.ok(unconfTL, 'Taliyah vs LeBlanc GROUNDING_ANTI_DASH must still be present on unconfirmed partial board');
  assert.equal(unconfTL.category, 'THREAT', 'Unconfirmed roles in DraftBoardIR must downgrade MATCHUP -> THREAT');
  assert.equal(unconfTL.isConditional, true, 'Unconfirmed roles must set isConditional=true');
  assert.ok((unconfTL.uncertaintyNotes || []).length > 0, 'Partial unconfirmed DraftBoardIR must attach uncertaintyNotes');

  const confirmedBoard = compileDraftBoardIR(makeDraftState({
    blue: [{ id: 'Taliyah', role: 'MID', assigned: true }],
    red: [{ id: 'LeBlanc', role: 'MID', assigned: true }],
    turnIndex: 8,
  }));
  const confRes = evaluateAllMechanicalInteractions(getChamp('Taliyah'), getChamp('LeBlanc'), {
    relationshipType: 'ENEMY',
    sideA: 'BLUE',
    sideB: 'RED',
    boardIR: confirmedBoard,
  });
  const confTL = confRes.find(r => r.interactionType === 'GROUNDING_ANTI_DASH' && r.advantagedChampId === 'Taliyah');
  assert.equal(confTL?.category, 'MATCHUP', 'Confirmed same-lane roles in DraftBoardIR must yield MATCHUP');

  // 12. Property-based tests: symmetry, uniqueness, determinism across sampled corpus pairs
  const sampleIds = [
    'Taliyah', 'LeBlanc', 'Yasuo', 'Ezreal', 'Kassadin', 'Malzahar', 'Blitzcrank', 'Zed',
    'Morgana', 'Kayle', 'Taric', 'Bard', 'Tryndamere', 'Poppy', 'Vi', 'Ornn', 'Fiora',
    'KSante', 'Warwick', 'Briar', 'Ambessa', 'Udyr', 'Olaf', 'Alistar', 'Milio', 'Shen',
    'Soraka', 'Sivir', 'Nocturne', 'Jinx', 'Vayne', 'Cassiopeia', 'Singed', 'Lucian',
  ];
  let pairCount = 0;
  for (let i = 0; i < sampleIds.length; i++) {
    for (let j = i + 1; j < sampleIds.length; j++) {
      const a = getChamp(sampleIds[i]);
      const b = getChamp(sampleIds[j]);
      for (const rel of ['ENEMY', 'ALLY'] as const) {
        const ab = evaluateAllMechanicalInteractions(a, b, rel);
        const ba = evaluateAllMechanicalInteractions(b, a, rel);
        // Zero duplicates
        const ks = keySet(ab);
        assert.equal(ks.size, ab.length, `Duplicate interaction in ${a.id} vs ${b.id} (${rel})`);
        // Symmetry
        const ksRev = keySet(ba);
        assert.deepEqual([...ks].sort(), [...ksRev].sort(), `Order asymmetry for ${a.id} vs ${b.id} (${rel})`);
        // Determinism
        const ab2 = evaluateAllMechanicalInteractions(a, b, rel);
        assert.deepEqual(ab.map(x => `${x.interactionType}:${x.advantagedChampId}:${x.intensity}`), ab2.map(x => `${x.interactionType}:${x.advantagedChampId}:${x.intensity}`),
          `Non-deterministic ordering for ${a.id} vs ${b.id} (${rel})`);
        pairCount++;
      }
    }
  }
  assert.ok(pairCount >= 1000, `Expected >= 1000 checked pairs, got ${pairCount}`);

  // 13. Metamorphic: side flip preserves DraftBoardIR outcome
  const blueOlafBoard = compileDraftBoardIR(makeDraftState({
    blue: [{ id: 'Olaf', role: 'TOP', assigned: true }],
    red: [{ id: 'Alistar', role: 'TOP', assigned: true }],
    playerSide: 'BLUE',
  }));
  const redOlafBoard = compileDraftBoardIR(makeDraftState({
    blue: [{ id: 'Alistar', role: 'TOP', assigned: true }],
    red: [{ id: 'Olaf', role: 'TOP', assigned: true }],
    playerSide: 'RED',
  }));
  const sideA = evaluateAllMechanicalInteractions(getChamp('Olaf'), getChamp('Alistar'), {
    relationshipType: 'ENEMY', sideA: 'BLUE', sideB: 'RED', boardIR: blueOlafBoard,
  });
  const sideB = evaluateAllMechanicalInteractions(getChamp('Olaf'), getChamp('Alistar'), {
    relationshipType: 'ENEMY', sideA: 'RED', sideB: 'BLUE', boardIR: redOlafBoard,
  });
  assert.deepEqual([...keySet(sideA)].sort(), [...keySet(sideB)].sort(), 'Side flip must preserve interaction set');

  // 14. Metamorphic: removing Olaf R immunity removes ONLY Olaf CC_IMMUNITY_COUNTER
  const olafNoImm = cloneIR(getCanonicalChampionIR('Olaf'));
  olafNoImm.abilities.R.ccProtection.kind.value = 'NONE';
  olafNoImm.abilityMobilitySummary.hasSustainedCCImmunity.value = false;
  olafNoImm.abilityMobilitySummary.sustainedCCImmunityKeys.value = [];
  const olafRemoved = checkCCImmunityCounter(
    getChamp('Olaf'), { ...getAbilityEffectProfile('Olaf'), ccImmunity: undefined },
    getChamp('Alistar'), getAbilityEffectProfile('Alistar'),
    { relationshipType: 'ENEMY', canonicalById: new Map([['Olaf', olafNoImm]]) }
  );
  assert.equal(olafRemoved, null, 'Removing Olaf R CC immunity must remove CC_IMMUNITY_COUNTER');

  // 15. Verify tank busting distinguishes sustained vs flat true damage
  const vayneOrnn = checkTankBustingCounter(
    getChamp('Vayne'), getAbilityEffectProfile('Vayne'),
    getChamp('Ornn'), getAbilityEffectProfile('Ornn'),
    { relationshipType: 'ENEMY', roleA: 'TOP', roleB: 'TOP' }
  );
  assert.ok(vayneOrnn && vayneOrnn.intensity === 4, 'Vayne vs Ornn must be intensity 4 sustained anti-tank');
}

interface M6Mutant {
  id: string;
  classLabel: string;
  find: string;
  replace: string;
}

const M6_MUTANTS: M6Mutant[] = [
  {
    id: 'M6_1_GLOBAL_UNSTOPPABLE_CHANNEL',
    classLabel: 'Loss of ability scope (UNSTOPPABLE global)',
    find: `    slotProtKind === 'TOTAL_IMMUNITY' ||\n    slotProtKind === 'UNSTOPPABLE_DURING_CAST'`,
    replace: `    ABILITY_SLOTS.some(k => irB.abilities[k]?.ccProtection.kind.value === 'UNSTOPPABLE_DURING_CAST')`,
  },
  {
    id: 'M6_2_BLINK_AS_DASH_PUNISH',
    classLabel: 'BLINK treated as DASH',
    find: `      : isDashPunish\n        ? (hasDash && dashIntensity !== 'NONE')`,
    replace: `      : isDashPunish\n        ? ((hasDash || hasBlink) && dashIntensity !== 'NONE')`,
  },
  {
    id: 'M6_3_UNTARGETABLE_AS_INVULN',
    classLabel: 'SPELL_SHIELD/UNTARGETABLE treated as INVULNERABILITY',
    find: `  const profileInvuln = profileA.invulnerability && profileA.invulnerability.type !== 'UNTARGETABLE'\n    ? profileA.invulnerability\n    : null;`,
    replace: `  const profileInvuln = profileA.invulnerability ?? null;`,
  },
  {
    id: 'M6_4_CLEANSE_AS_CC_IMMUNITY',
    classLabel: 'CLEANSE promoted to CC_IMMUNITY',
    find: `  if (immunity.type === 'CLEANSE') {`,
    replace: `  if (false && immunity.type === 'CLEANSE') {`,
  },
  {
    id: 'M6_5_DROP_MIXED_SCOPE_NOTE',
    classLabel: 'Loss of per-ability scope note',
    find: `  const mixedMobilityNote =\n    stoppableDashKeys.length > 0 && !hasAllDashesUnstoppable(irA) && !hasSustainedCCImmunity(irA)\n      ? \`Nota de alcance por habilidad: solo \${responseAbility} otorga esta protección; sus demás desplazamientos (\${stoppableDashKeys.join(', ')}) siguen siendo interrumpibles.\`\n      : undefined;`,
    replace: `  const mixedMobilityNote: string | undefined = undefined;`,
  },
  {
    id: 'M6_6_UNKNOWN_CONFLICTING_COERCED',
    classLabel: 'UNKNOWN/CONFLICTING coerced to VERIFIED',
    find: `  const sourceVerification: VerificationStatus = worstStatus([\n    irA.crowdControlSummary.grounding.status,\n    irB.abilityMobilitySummary.hasAnyStoppableDash.status,\n    irB.abilityMobilitySummary.dashIntensity.status,\n  ]);`,
    replace: `  const sourceVerification: VerificationStatus = 'VERIFIED';`,
  },
  {
    id: 'M6_7_SELF_AS_ALLY_SPELL_SHIELD',
    classLabel: 'Loss of ally vs self protection scope',
    find: `  const isAllySpellShield = hasAllySpellShield(irA) || isFieldTrue(irA.abilities[shield.abilityKey]?.ccProtection.protectsAllies);`,
    replace: `  const isAllySpellShield = true;`,
  },
  {
    id: 'M6_8_MALZAHAR_DOUBLE_COUNT',
    classLabel: 'Double counting (PASSIVE_ABSORPTION)',
    find: `  if (immunity.type === 'PASSIVE_ABSORPTION' && hasAnySpellShield(irA)) {\n    return null;\n  }`,
    replace: `  if (false && immunity.type === 'PASSIVE_ABSORPTION' && hasAnySpellShield(irA)) {\n    return null;\n  }`,
  },
  {
    id: 'M6_9_DROP_BOARDIR_UNCERTAINTY',
    classLabel: 'Loss of DraftBoardIR uncertainty propagation',
    find: `      if (roleUncertain && cand.category === 'MATCHUP') {\n        cand.category = 'THREAT';\n        cand.isConditional = true;\n      }`,
    replace: `      if (false && roleUncertain && cand.category === 'MATCHUP') {\n        cand.category = 'THREAT';\n        cand.isConditional = true;\n      }`,
  },
  {
    id: 'M6_10_HEAL_AS_SHIELD_BREAK',
    classLabel: 'Heal confused with Shield',
    find: `  const hasKeyShield = Boolean(\n    isFieldTrue(irB.survivability.passiveShield) ||\n    isFieldTrue(irB.survivability.selfShielding) ||\n    isFieldTrue(irB.survivability.allyShielding) ||\n    profileB.appliesStates?.some(s => s.description.toLowerCase().includes('escudo') || s.description.toLowerCase().includes('shield')) ||\n    profileB.conditionalEffects?.some(c => c.upgradeDescription?.toLowerCase().includes('shield') || c.baseEffect?.toLowerCase().includes('shield'))\n  );`,
    replace: `  const hasKeyShield = irB.macroAndTemporal.laneSustain.value === 'HIGH' || irB.macroAndTemporal.laneSustain.value === 'VERY_HIGH';`,
  },
];

function runMutations(): void {
  const repoRoot = process.cwd();
  const relTarget = 'src/utils/mechanicalInteractions.ts';
  const origContent = fs.readFileSync(path.join(repoRoot, relTarget), 'utf8');
  let killed = 0;

  for (const m of M6_MUTANTS) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `dm-m6-${m.id}-`));
    const start = performance.now();
    try {
      // Copy src and scripts via symlink for node_modules/static data and actual copy of target file
      fs.symlinkSync(path.join(repoRoot, 'node_modules'), path.join(tmpDir, 'node_modules'));
      fs.copyFileSync(path.join(repoRoot, 'tsconfig.json'), path.join(tmpDir, 'tsconfig.json'));
      fs.cpSync(path.join(repoRoot, 'src'), path.join(tmpDir, 'src'), { recursive: true });
      fs.mkdirSync(path.join(tmpDir, 'scripts'), { recursive: true });
      fs.copyFileSync(path.join(repoRoot, 'scripts/test_mechanical_interactions_m6.ts'), path.join(tmpDir, 'scripts/test_mechanical_interactions_m6.ts'));

      assert.ok(origContent.includes(m.find), `Pattern not found for ${m.id}`);
      const mutated = origContent.replace(m.find, m.replace);
      fs.writeFileSync(path.join(tmpDir, relTarget), mutated, 'utf8');

      try {
        execFileSync(process.execPath, [path.join(repoRoot, 'node_modules/tsx/dist/cli.mjs'), 'scripts/test_mechanical_interactions_m6.ts', '--assertions-only'], {
          cwd: tmpDir,
          stdio: 'pipe',
          timeout: 20000,
        });
        console.error(`✗ SURVIVED ${m.id} (${m.classLabel})`);
      } catch (err: any) {
        killed++;
        const stderr = String(err?.stderr || err?.stdout || '').split('\n').find(l => l.includes('AssertionError') || l.includes('ERR_ASSERTION')) || 'Assertion failed';
        console.log(`✓ KILLED ${m.id} [${Math.round(performance.now() - start)}ms] — ${m.classLabel} (${stderr.trim().slice(0, 120)})`);
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  assert.equal(killed, M6_MUTANTS.length, `Mutation score ${killed}/${M6_MUTANTS.length}`);
  console.log(`M6 Isolated Mutation Testing: ${killed}/${M6_MUTANTS.length} mutants KILLED (100%)`);
}

function runBenchmarks(): void {
  clearCanonicalCache();
  const s0 = getCanonicalCacheStats();

  const tCold0 = performance.now();
  evaluateAllMechanicalInteractions(getChamp('Poppy'), getChamp('Vi'), 'ENEMY');
  const mechColdMs = +(performance.now() - tCold0).toFixed(3);

  const pairs: Array<[Champion, Champion]> = [
    [getChamp('Taliyah'), getChamp('LeBlanc')],
    [getChamp('Malzahar'), getChamp('Blitzcrank')],
    [getChamp('Zed'), getChamp('Morgana')],
    [getChamp('Poppy'), getChamp('Ornn')],
    [getChamp('Olaf'), getChamp('Alistar')],
    [getChamp('Kayle'), getChamp('Zed')],
    [getChamp('Kassadin'), getChamp('Malzahar')],
    [getChamp('Milio'), getChamp('Alistar')],
    [getChamp('Sivir'), getChamp('Blitzcrank')],
    [getChamp('Vayne'), getChamp('Ornn')],
  ];
  const t1000 = performance.now();
  for (let i = 0; i < 1000; i++) {
    const [a, b] = pairs[i % pairs.length];
    evaluateAllMechanicalInteractions(a, b, 'ENEMY');
  }
  const mech1000Ms = +(performance.now() - t1000).toFixed(3);

  const allyTeam = [
    { championId: 'Ornn', role: 'TOP' as const },
    { championId: 'Vi', role: 'JUNGLE' as const },
    { championId: 'Orianna', role: 'MID' as const },
    { championId: 'Jinx', role: 'ADC' as const },
    { championId: 'Milio', role: 'SUPPORT' as const },
  ];
  const enemyTeam = [
    { championId: 'Poppy', role: 'TOP' as const },
    { championId: 'Sejuani', role: 'JUNGLE' as const },
    { championId: 'Taliyah', role: 'MID' as const },
    { championId: 'Vayne', role: 'ADC' as const },
    { championId: 'Alistar', role: 'SUPPORT' as const },
  ];
  const tComp = performance.now();
  for (let i = 0; i < 20; i++) {
    evaluateCompositionValue({ allyTeam, enemyTeam, allySide: 'BLUE' });
  }
  const comp20Ms = +(performance.now() - tComp).toFixed(3);

  const draft = makeDraftState({
    blue: [{ id: 'Ornn', role: 'TOP', assigned: true }, { id: 'Jinx', role: 'ADC', assigned: true }],
    red: [{ id: 'Poppy', role: 'TOP', assigned: true }, { id: 'Alistar', role: 'SUPPORT', assigned: true }],
    turnIndex: 10,
  });
  const tRec = performance.now();
  getBuilderRecommendationsDeterministic(draft, 'MID', OFFICIAL_173_CHAMPIONS);
  const recMs = +(performance.now() - tRec).toFixed(3);

  const tDer = performance.now();
  for (let i = 0; i < 50; i++) {
    const [a, b] = pairs[i % pairs.length];
    evaluatePair(a.id, b.id, 'ENEMY');
  }
  const deriver50Ms = +(performance.now() - tDer).toFixed(3);

  const tPartial = performance.now();
  const partialBoard = compileDraftBoardIR(draft);
  for (let i = 0; i < 20; i++) {
    evaluateAllMechanicalInteractions(getChamp('Olaf'), getChamp('Alistar'), {
      relationshipType: 'ENEMY', sideA: 'BLUE', sideB: 'RED', boardIR: partialBoard,
    });
  }
  const partialDraft20Ms = +(performance.now() - tPartial).toFixed(3);

  const s1 = getCanonicalCacheStats();
  console.log('AFTER_M6_BENCH=' + JSON.stringify({
    mechColdMs,
    mech1000Ms,
    comp20Ms,
    recMs,
    deriver50Ms,
    partialDraft20Ms,
    compilationsDelta: s1.compilations - s0.compilations,
    cacheHitsDelta: s1.hits - s0.hits,
  }));
}

const args = new Set(process.argv.slice(2));
runCoreAssertions();
console.log('✓ M6 Core + Property + Metamorphic assertions passed');
if (!args.has('--assertions-only')) {
  runMutations();
}
if (args.has('--bench')) {
  runBenchmarks();
}
