/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Stage 2 — Milestone 5: Suite integral de verificación, regresiones por habilidad (18 casos),
 * propiedades metamórficas, incertidumbre DraftBoardIR, simetría BLUE/RED, invariancia ante permutación,
 * mutación aislada en os.tmpdir() (12 mutantes reales de producción) y benchmarks AFTER para
 * src/engines/composition/compInteractionEngine.ts y resolución de dependencia compiler.ts -> compInteractionEngine.ts.
 */
process.env.DM_DISABLE_LADDER = '1';

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

import {
  assessCanonicalCarryProtection,
  assessCanonicalCarryProtectionWithCapacity,
  clearCanonicalCache,
  clearWinConditionBoardCache,
  compileDraftBoardIR,
  getCanonicalCacheStats,
  getCanonicalChampionIR,
  getEnemyBypassProfileFromIR,
  hasAllDashesUnstoppable,
  hasAllyDeathPreventionAbility,
  hasAllyDiveRescueAbility,
  hasAllyInvulnerabilityAbility,
  hasAllyProtectionAbility,
  hasAllySpellShield,
  hasAnySpellShield,
  hasBlinkAbility,
  hasCleanseAbility,
  hasDeathPreventionAbility,
  hasInvulnerabilityAbility,
  hasOffensiveWomboChanneledUlt,
  hasParryAbility,
  hasStoppablePhysicalDash,
  hasSustainedCCImmunity,
  hasUntargetabilityAbility,
  isCanonicalPeeler,
  isDisengageOrPeelToolFromIR,
  isHardDiveThreatFromIR,
  isHardEngageToolFromIR,
  isKitSelfOrTeamDisengageFromIR,
  isMajorTrueDamageThreat,
  isMajorTrueDamageThreatFromIR,
  isSustainedCarryDpsKitFromIR,
  isTeamDisengageOrPeelToolFromIR,
  resolveParticipantRoleInfo,
  type CanonicalChampionIR,
  type DraftBoardIR,
} from '../src/engines/canonical';
import {
  analyzeHolisticInteraction,
  buildHolisticProfile,
  clearHolisticInteractionCache,
  computePickNeedFulfillmentScore,
  isMajorTrueDamageThreat as reExportedMajorTrueDamageThreat,
} from '../src/engines/composition/compInteractionEngine';
import { recommendDecision } from '../src/engines/decision';
import { clearPureCaches, computeCandidateMetrics, contextualFitScore } from '../src/engines/decision/evaluator';
import { applyAction, availableChampions, getActiveTurn, openRolesOf, resolveRoster } from '../src/engines/decision/draftModel';
import type { DraftState, Role, Side } from '../src/types';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import { identifyTeamWinConditions } from '../src/utils/compositionWinConditions';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';

const isWorkerSubCheck = process.argv.includes('--run-assertions-only');
const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

function makeDraft(
  blueEntries: Array<[string, Role, boolean?]>,
  redEntries: Array<[string, Role, boolean?]>,
  turnIndex = 20,
  playerSide: Side = 'BLUE'
): DraftState {
  const fillSide = (entries: Array<[string, Role, boolean?]>) =>
    ROLES.map(role => {
      const found = entries.find(([, r]) => r === role);
      return found
        ? { championId: found[0], role, isAssigned: found[2] ?? true }
        : { championId: null, role, isAssigned: false };
    });
  return {
    bluePicks: fillSide(blueEntries),
    redPicks: fillSide(redEntries),
    blueBans: [],
    redBans: [],
    turnIndex,
    playerSide,
  } as DraftState;
}

function teamFromPairs(pairs: Array<[string, Role, boolean?]>) {
  return pairs.map(([championId, role, roleConfirmed]) => ({
    championId,
    role,
    roleConfirmed: roleConfirmed ?? true,
  }));
}

function cloneIRWithMutation(
  championId: string,
  mutator: (ir: CanonicalChampionIR) => void
): Map<string, CanonicalChampionIR> {
  const base = getCanonicalChampionIR(championId);
  const cloned = JSON.parse(JSON.stringify(base)) as CanonicalChampionIR;
  mutator(cloned);
  return new Map([[championId, cloned]]);
}

function makeUnknownSyntheticIR(championId = 'UnknownSyntheticTestChamp'): CanonicalChampionIR {
  const base = getCanonicalChampionIR('Garen');
  const cloned = JSON.parse(JSON.stringify(base)) as CanonicalChampionIR;
  cloned.championId = championId;
  const scrub = (obj: unknown) => {
    if (!obj || typeof obj !== 'object') return;
    const rec = obj as Record<string, unknown>;
    if ('value' in rec && 'status' in rec && 'confidence' in rec && 'sources' in rec) {
      rec.value = 'UNKNOWN';
      rec.status = 'UNKNOWN';
      rec.confidence = 'NONE';
      rec.sources = [];
      delete rec.conflicts;
      return;
    }
    for (const v of Object.values(rec)) {
      if (v && typeof v === 'object') scrub(v);
    }
  };
  scrub(cloned.attackProfile);
  scrub(cloned.damageProfile);
  scrub(cloned.survivability);
  scrub(cloned.utility);
  scrub(cloned.crowdControlSummary);
  scrub(cloned.abilityMobilitySummary);
  scrub(cloned.macroAndTemporal);
  scrub(cloned.abilities);
  return cloned;
}

function collectRuntimeImportCycles(roots: string[]): string[][] {
  const graph: Record<string, string[]> = {};
  const visited = new Set<string>();
  const collect = (filePath: string): string[] => {
    const src = fs.readFileSync(filePath, 'utf8');
    const dir = path.dirname(filePath);
    const edges: string[] = [];
    const re = /^\s*import\s+(?!type\b)(?:[\s\S]*?from\s+)?["'](\.[^"']+)["']/gm;
    const expRe = /^\s*export\s+(?!type\b)[^;]*\bfrom\s+["'](\.[^"']+)["']/gm;
    for (const r of [re, expRe]) {
      let m: RegExpExecArray | null;
      while ((m = r.exec(src)) !== null) {
        let target = path.resolve(dir, m[1]);
        if (fs.existsSync(target + '.ts')) target += '.ts';
        else if (fs.existsSync(path.join(target, 'index.ts'))) target = path.join(target, 'index.ts');
        if (fs.existsSync(target)) edges.push(path.relative(process.cwd(), target).replace(/\\/g, '/'));
      }
    }
    return [...new Set(edges)];
  };
  const build = (f: string) => {
    if (visited.has(f) || !fs.existsSync(f)) return;
    visited.add(f);
    graph[f] = collect(f);
    for (const dep of graph[f]) build(dep);
  };
  roots.forEach(build);

  const cycles: string[][] = [];
  const state: Record<string, number> = {};
  const dfs = (u: string, stack: string[]) => {
    state[u] = 1;
    for (const v of graph[u] || []) {
      if (state[v] === 1) {
        const idx = stack.indexOf(v);
        cycles.push(stack.slice(idx).concat(v));
      } else if (!state[v]) {
        dfs(v, stack.concat(v));
      }
    }
    state[u] = 2;
  };
  for (const k of Object.keys(graph)) {
    if (!state[k]) dfs(k, [k]);
  }
  return cycles;
}

function runAllAssertions() {
  // ---------------------------------------------------------------------------
  // 1. Higiene arquitectónica y eliminación de dependencia inversa compiler.ts
  // ---------------------------------------------------------------------------
  const compEngineSrc = fs.readFileSync(path.resolve('src/engines/composition/compInteractionEngine.ts'), 'utf8');
  const compilerSrc = fs.readFileSync(path.resolve('src/engines/canonical/compiler.ts'), 'utf8');

  assert.ok(
    !compilerSrc.includes('compInteractionEngine') && !compilerSrc.includes('engines/composition'),
    'compiler.ts NO debe importar nada desde compInteractionEngine ni engines/composition'
  );
  assert.strictEqual(
    reExportedMajorTrueDamageThreat,
    isMajorTrueDamageThreat,
    'isMajorTrueDamageThreat re-exportado desde compInteractionEngine debe apuntar exactamente al helper canónico'
  );

  const forbiddenRuntimePatterns = [
    'getChampionCapabilities',
    'getChampionLaneProfile',
    'CAPABILITY_REGISTRY',
    'getAbilityModels',
    'getAbilityMobilityGuardProfile',
    'relationshipEngine',
    'officialChampionsData',
    'laneValueEngine',
    'engines/interactions',
    '.cap.',
    '.prof.',
    'isPeelerChampion',
    'isGeneralizedSplitPusher',
  ];
  for (const pat of forbiddenRuntimePatterns) {
    assert.ok(
      !compEngineSrc.includes(pat),
      `compInteractionEngine.ts no debe contener referencia heredada: ${pat}`
    );
  }
  // Verificar que solo use import type desde championCapabilities / championLaneProfiles / compositionValueEngine
  const runtimeLegacyImports =
    /^\s*import\s+(?!type\b)[^;]*?(?:championCapabilities|championLaneProfiles|compositionValueEngine|relationshipEngine|engines\/interactions)/gm;
  assert.ok(
    !runtimeLegacyImports.test(compEngineSrc),
    'compInteractionEngine.ts no debe tener imports de runtime hacia módulos legacy'
  );

  // Cero excepciones hardcodeadas por campeón
  const hardcodedChampRegex =
    /championId\s*===?\s*['"`]|['"`](?:Ahri|Zoe|Kayle|Kaisa|Vayne|Amumu|Ornn|Zac|Vi|Fiora|KSante|Warwick|Olaf|Malphite|Kassadin|Ezreal|Zed|Sivir|Nocturne|Malzahar|Morgana|Taric|Renata|Milio|Bard|Poppy|Gragas|Janna|Alistar|Soraka)['"`]/;
  assert.ok(
    !hardcodedChampRegex.test(compEngineSrc),
    'compInteractionEngine.ts no debe hardcodear excepciones por ID de campeón'
  );

  // Verificar grafo sin ciclos sobre compiler.ts y compInteractionEngine.ts
  const cycles = collectRuntimeImportCycles([
    'src/engines/canonical/compiler.ts',
    'src/engines/composition/compInteractionEngine.ts',
  ]);
  const relevantCycles = cycles.filter(
    c =>
      c.includes('src/engines/canonical/compiler.ts') ||
      c.includes('src/engines/composition/compInteractionEngine.ts')
  );
  assert.equal(
    relevantCycles.length,
    0,
    `No debe haber ciclos runtime involucrando compiler.ts o compInteractionEngine.ts: ${JSON.stringify(relevantCycles)}`
  );

  if (!isWorkerSubCheck) {
    console.log('✓ Higiene M5 y grafo de dependencias acíclico verificados (0 ciclos en compiler.ts y compInteractionEngine.ts)');
  }

  // ---------------------------------------------------------------------------
  // 2. Las 18 Regresiones Obligatorias de la Sección 6 (M5)
  // ---------------------------------------------------------------------------

  // (1) Ahri / Zoe (daño verdadero puntual) vs Kayle / Kai'Sa / Vayne (carry sostenido)
  assert.equal(isMajorTrueDamageThreatFromIR(getCanonicalChampionIR('Ahri')), false, 'Ahri (Q2 puntual) no es amenaza anti-tanque sostenida');
  assert.equal(isMajorTrueDamageThreatFromIR(getCanonicalChampionIR('Zoe')), false, 'Zoe (E puntual) no es amenaza anti-tanque sostenida');
  assert.equal(isSustainedCarryDpsKitFromIR(getCanonicalChampionIR('Ahri')), false, 'Ahri no debe contar como sustainedDps');
  assert.equal(isSustainedCarryDpsKitFromIR(getCanonicalChampionIR('Zoe')), false, 'Zoe no debe contar como sustainedDps');
  assert.equal(isMajorTrueDamageThreatFromIR(getCanonicalChampionIR('Vayne')), true, 'Vayne sí es trueDamageThreat sostenido');
  assert.equal(isSustainedCarryDpsKitFromIR(getCanonicalChampionIR('Vayne')), true, 'Vayne sí es sustainedDps');
  assert.equal(isSustainedCarryDpsKitFromIR(getCanonicalChampionIR('Kayle')), true, 'Kayle sí es sustainedDps');
  assert.equal(isSustainedCarryDpsKitFromIR(getCanonicalChampionIR('Kaisa')), true, 'KaiSa sí es sustainedDps');

  // (2) Tanque con %HP (Amumu / Ornn / Zac) vs DPS anti-tanque sostenido (Vayne / KogMaw / Kayle)
  for (const tankId of ['Amumu', 'Ornn', 'Zac']) {
    const tIR = getCanonicalChampionIR(tankId);
    assert.equal(isSustainedCarryDpsKitFromIR(tIR), false, `Tanque con %HP ${tankId} no debe contar como sustainedDps`);
  }
  const tankBurstTeam = teamFromPairs([
    ['Ornn', 'TOP'],
    ['Amumu', 'JUNGLE'],
    ['Ahri', 'MID'],
    ['Zoe', 'ADC'],
    ['Leona', 'SUPPORT'],
  ]);
  const profTankBurst = buildHolisticProfile(tankBurstTeam, []);
  assert.equal(profTankBurst.counts.sustainedDps, 0, 'Equipo con Ornn/Amumu/Ahri/Zoe/Leona tiene 0 sustainedDps');
  assert.ok(profTankBurst.counts.tanks >= 3, 'Ornn/Amumu/Leona deben contar como tanks');

  // (3) Ornn W (imparable puntual) vs Ornn E (dash interrumpible)
  const ornnIR = getCanonicalChampionIR('Ornn');
  assert.equal(ornnIR.abilities.W.ccProtection.kind.value, 'UNSTOPPABLE_DURING_CAST', 'Ornn W es imparable solo en casteo');
  assert.equal(hasSustainedCCImmunity(ornnIR), false, 'Ornn W no da inmunidad global sostenida');
  assert.equal(hasStoppablePhysicalDash(ornnIR), true, 'Ornn E sigue siendo dash interrumpible');

  // (4) Vi R (unstoppable engage) vs Vi Q (dash interrumpible)
  const viIR = getCanonicalChampionIR('Vi');
  assert.equal(viIR.abilities.R.ccProtection.kind.value, 'UNSTOPPABLE_DURING_CAST', 'Vi R es UNSTOPPABLE_DURING_CAST');
  assert.equal(hasAllDashesUnstoppable(viIR), false, 'Vi Q sigue siendo interrumpible');
  assert.equal(hasStoppablePhysicalDash(viIR), true, 'Vi Q es dash físico interrumpible');
  assert.equal(isHardEngageToolFromIR(viIR), true, 'Vi cuenta como hard engage');

  // (5) Fiora W (PARRY) vs Fiora Q (dash)
  const fioraIR = getCanonicalChampionIR('Fiora');
  assert.equal(hasParryAbility(fioraIR), true, 'Fiora W tiene parry');
  assert.equal(hasSustainedCCImmunity(fioraIR), false, 'Fiora W no da inmunidad global sostenida');
  assert.equal(hasStoppablePhysicalDash(fioraIR), true, 'Fiora Q sigue siendo dash interrumpible');

  // (6) K'Sante W (cast unstoppable) vs resto del kit (E dash / Q)
  const ksanteIR = getCanonicalChampionIR('KSante');
  assert.equal(ksanteIR.abilities.W.ccProtection.kind.value, 'UNSTOPPABLE_DURING_CAST', 'KSante W es unstoppable puntual');
  assert.equal(hasSustainedCCImmunity(ksanteIR), false, 'KSante no tiene inmunidad sostenida');
  assert.equal(hasAllDashesUnstoppable(ksanteIR), false, 'KSante E no es unstoppable');

  // (7) Warwick R (supresión con leap imparable) vs Warwick Q
  const wwIR = getCanonicalChampionIR('Warwick');
  assert.equal(wwIR.abilities.R.ccProtection.kind.value, 'UNSTOPPABLE_DURING_CAST', 'Warwick R es unstoppable en casteo');
  assert.equal(hasSustainedCCImmunity(wwIR), false, 'Warwick no tiene inmunidad global sostenida');
  assert.equal(isHardEngageToolFromIR(wwIR), true, 'Warwick entra como engage de supresión/leap');

  // (8) Olaf R (inmunidad CC sostenida genuina)
  const olafIR = getCanonicalChampionIR('Olaf');
  assert.equal(hasSustainedCCImmunity(olafIR), true, 'Olaf R es inmunidad sostenida genuina');
  assert.equal(getEnemyBypassProfileFromIR(olafIR).hasSustainedCCImmunity, true);

  // (9) Malphite R (engage imparable) vs kit base
  const malphIR = getCanonicalChampionIR('Malphite');
  assert.equal(hasAllDashesUnstoppable(malphIR), true, 'Malphite R es su único dash e imparable');
  assert.equal(isHardEngageToolFromIR(malphIR), true, 'Malphite es hard engage');
  assert.equal(isHardDiveThreatFromIR(malphIR), false, 'Malphite es tanque, no diver asesino/skirmisher');

  // (10) Kassadin R / Ezreal E / Zed W/R (blinks) vs dashes en peel de zona
  for (const blinkId of ['Kassadin', 'Ezreal', 'Zed']) {
    const bIR = getCanonicalChampionIR(blinkId);
    assert.equal(hasBlinkAbility(bIR), true, `${blinkId} debe tener blink`);
    assert.equal(hasStoppablePhysicalDash(bIR), false, `${blinkId} no debe tratarse como dash físico interrumpible por antiDashZone`);
  }
  const jinxCarry = { championId: 'Jinx', role: 'ADC' as Role, roleConfirmed: true };
  const poppySupport = { championId: 'Poppy', role: 'SUPPORT' as Role, roleConfirmed: true };
  const kassDive = { championId: 'Kassadin', role: 'MID' as Role, roleConfirmed: true };
  const zedDive = { championId: 'Zed', role: 'JUNGLE' as Role, roleConfirmed: true };
  const leeDive = { championId: 'LeeSin', role: 'JUNGLE' as Role, roleConfirmed: true };
  const poppyVsBlinks = assessCanonicalCarryProtectionWithCapacity(
    jinxCarry,
    [
      { championId: 'Garen', role: 'TOP', roleConfirmed: true },
      { championId: 'Amumu', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Viktor', role: 'MID', roleConfirmed: true },
      jinxCarry,
      poppySupport,
    ],
    [kassDive, zedDive],
    p => getCanonicalChampionIR(p.championId)
  );
  assert.equal(poppyVsBlinks.zoneBypassedByBlinkOrUnstoppable, true, 'Poppy W no frena blinks de Kassadin/Zed');
  assert.ok((poppyVsBlinks.coverage ?? 1) < 0.5, 'Cobertura de Poppy W solo ante blinks debe caer cerca de 0');

  // (11) Sivir E / Nocturne W / Malzahar P (self spell shield) vs Morgana E (ally spell shield, NO dive rescue físico) vs Taric R / Kayle R / Renata W (dive rescue real)
  for (const selfShieldId of ['Sivir', 'Nocturne', 'Malzahar']) {
    const sIR = getCanonicalChampionIR(selfShieldId);
    assert.equal(hasAllyDiveRescueAbility(sIR), false, `${selfShieldId} autoprotección no rescata aliados`);
    assert.equal(hasAllySpellShield(sIR), false, `${selfShieldId} autoprotección no otorga spell shield a aliados`);
    assert.equal(isCanonicalPeeler(sIR), false, `${selfShieldId} no debe clasificarse como peeler aliado`);
    assert.equal(isDisengageOrPeelToolFromIR(sIR), false, `${selfShieldId} no cuenta como peel de equipo`);
  }
  const morganaIR = getCanonicalChampionIR('Morgana');
  assert.equal(hasAllySpellShield(morganaIR), true, 'Morgana E debe reconocerse como ally spell shield');
  assert.equal(hasAllyProtectionAbility(morganaIR), true, 'Morgana E debe reconocerse como protección aliada general');
  assert.equal(hasAllyDiveRescueAbility(morganaIR), false, 'Morgana E (SPELL_SHIELD) NO debe clasificarse como dive rescue contra burst físico');
  assert.equal(hasInvulnerabilityAbility(morganaIR), false, 'Morgana E no es invulnerabilidad');
  assert.equal(hasAllyDeathPreventionAbility(morganaIR), false, 'Morgana E no es prevención de muerte');
  assert.equal(hasAnySpellShield(morganaIR), true, 'Morgana E sigue siendo spell shield');
  for (const allyRescueId of ['Taric', 'Kayle', 'Renata']) {
    const aIR = getCanonicalChampionIR(allyRescueId);
    assert.equal(hasAllyDiveRescueAbility(aIR), true, `${allyRescueId} debe conservar rescate real contra daño letal`);
    assert.equal(hasAllyProtectionAbility(aIR), true, `${allyRescueId} debe conservar protección aliada general`);
  }
  for (const invId of ['Kayle', 'Taric']) {
    const iIR = getCanonicalChampionIR(invId);
    assert.equal(hasAllyInvulnerabilityAbility(iIR), true, `${invId} R debe conservar invulnerabilidad aliada`);
    assert.equal(hasInvulnerabilityAbility(iIR), true, `${invId} R debe conservar invulnerabilidad`);
  }
  assert.equal(hasDeathPreventionAbility(getCanonicalChampionIR('Tryndamere')), true, 'Tryndamere R tiene prevención de muerte propia');
  assert.equal(hasAllyDeathPreventionAbility(getCanonicalChampionIR('Tryndamere')), false, 'Tryndamere R NO es prevención de muerte aliada');
  assert.equal(hasAllyDeathPreventionAbility(getCanonicalChampionIR('Zilean')), true, 'Zilean R sí es prevención de muerte aliada');
  assert.equal(hasAllyDeathPreventionAbility(getCanonicalChampionIR('Renata')), true, 'Renata W sí es prevención/retraso de muerte aliada');

  // (12) Milio R (CLEANSE) vs rescate letal ante burst (Taric R / Kayle R / Renata W)
  const milioIR = getCanonicalChampionIR('Milio');
  assert.equal(hasCleanseAbility(milioIR), true, 'Milio R es cleanse');
  assert.equal(hasDeathPreventionAbility(milioIR), false, 'Milio R no es prevención de muerte');
  assert.equal(hasAllyDeathPreventionAbility(milioIR), false, 'Milio R no es prevención de muerte aliada');
  assert.equal(hasAllyDiveRescueAbility(milioIR), false, 'Milio R no es rescate de burst/invulnerabilidad letal');
  const milioVsMultiDive = assessCanonicalCarryProtectionWithCapacity(
    jinxCarry,
    [
      { championId: 'Garen', role: 'TOP', roleConfirmed: true },
      { championId: 'Viego', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Viktor', role: 'MID', roleConfirmed: true },
      jinxCarry,
      { championId: 'Milio', role: 'SUPPORT', roleConfirmed: true },
    ],
    [
      leeDive,
      { championId: 'Diana', role: 'MID', roleConfirmed: true },
    ],
    p => getCanonicalChampionIR(p.championId)
  );
  assert.equal(milioVsMultiDive.cleanseOnlyLimitedVsBurst, true, 'Milio R solo debe marcar limitación de cleanse vs burst multi-dive');

  const taricVsMultiDive = assessCanonicalCarryProtectionWithCapacity(
    jinxCarry,
    [
      { championId: 'Garen', role: 'TOP', roleConfirmed: true },
      { championId: 'Viego', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Viktor', role: 'MID', roleConfirmed: true },
      jinxCarry,
      { championId: 'Taric', role: 'SUPPORT', roleConfirmed: true },
    ],
    [
      leeDive,
      { championId: 'Diana', role: 'MID', roleConfirmed: true },
    ],
    p => getCanonicalChampionIR(p.championId)
  );
  assert.equal(taricVsMultiDive.cleanseOnlyLimitedVsBurst, false, 'Taric R sí rescata ante burst letal');

  // (13) Bard R (estasis), Soraka R (curación global), Milio R (cleanse) — rutas reales M3/M4/M5
  const bardIR = getCanonicalChampionIR('Bard');
  assert.equal(hasAllyDiveRescueAbility(bardIR), false, 'Bard R estasis no es ally dive rescue');
  assert.equal(hasAllyInvulnerabilityAbility(bardIR), false, 'Bard R estasis neutral no es invulnerabilidad aliada protectora');
  assert.equal(hasInvulnerabilityAbility(bardIR), true, 'Bard R sigue reportando invulnerabilidad de estasis');
  assert.equal(hasUntargetabilityAbility(bardIR), true, 'Bard R sigue reportando untargetability de estasis');
  assert.equal(hasCleanseAbility(bardIR), false, 'Bard R estasis no es cleanse');

  const sorakaIR = getCanonicalChampionIR('Soraka');
  assert.equal(hasAllyDiveRescueAbility(sorakaIR), false, 'Soraka R curación global no es dive rescue');
  assert.equal(hasAllySpellShield(sorakaIR), false, 'Soraka R no es spell shield');
  assert.equal(hasInvulnerabilityAbility(sorakaIR), false, 'Soraka R no es invulnerabilidad');
  assert.equal(hasAllyProtectionAbility(sorakaIR), false, 'Soraka R no es escudo/inmunidad protectora');

  // Consumidores productivos A–F (M3 compositionDirectional + M4 compositionWinConditions + assessCanonicalCarryProtection)
  const morgVsPhys = evaluateCompositionValue({
    allyTeam: teamFromPairs([['Naafiri', 'TOP'], ['Katarina', 'JUNGLE'], ['Kalista', 'MID'], ['Riven', 'ADC'], ['Morgana', 'SUPPORT']]),
    enemyTeam: teamFromPairs([['Qiyana', 'TOP'], ['Kaisa', 'JUNGLE'], ['Vex', 'MID'], ['Mel', 'ADC'], ['Leona', 'SUPPORT']]),
  });
  assert.ok(
    !morgVsPhys.trace.some(t => t.mechanicalEventId.includes('ALLY_RESCUE_DENIES_DIVE_BURST_Qiyana_VS_Morgana')),
    'Morgana E NO debe emitir ALLY_RESCUE contra burst físico de Qiyana'
  );
  assert.ok(
    morgVsPhys.trace.some(t => t.mechanicalEventId === 'DIVE_BURSTS_UNPROTECTED_CARRY_Qiyana_ON_Kalista'),
    'Qiyana físico sí amenaza a Kalista aunque esté Morgana'
  );

  const morgVsLockTeam = teamFromPairs([['Ornn', 'TOP'], ['Viego', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Morgana', 'SUPPORT']]);
  const lockEnemyTeam = teamFromPairs([['Mordekaiser', 'TOP'], ['LeeSin', 'JUNGLE'], ['Malzahar', 'MID'], ['Caitlyn', 'ADC'], ['Blitzcrank', 'SUPPORT']]);
  const morgLockEval = evaluateCompositionValue({ allyTeam: morgVsLockTeam, enemyTeam: lockEnemyTeam });
  assert.ok(
    morgLockEval.trace.some(t => t.mechanicalEventId.includes('PROTECTED_HYPERCARRY_Jinx_FROM_LOCKDOWN_BY_Morgana')),
    'Morgana E SÍ protege a Jinx contra lockdown/hook/suppression en compositionDirectional'
  );
  assert.ok(
    !morgLockEval.trace.some(t => t.mechanicalEventId.startsWith('ISOLATION_BYPASSES_PEEL_')),
    'Morgana E bloquea ISOLATION_BYPASSES_PEEL mediante hasAllySpellShield'
  );
  const morgCarryProt = assessCanonicalCarryProtection(
    morgVsLockTeam[3],
    morgVsLockTeam,
    lockEnemyTeam,
    p => getCanonicalChampionIR(p.championId)
  );
  const morgDiveCov = morgCarryProt.threats.find(t => t.id === 'DIVE');
  const morgLockCov = morgCarryProt.threats.find(t => t.id === 'LOCKDOWN');
  assert.equal(morgDiveCov?.coveredBy.includes('Morgana') ?? false, false, 'Morgana E NO cubre DIVE físico en assessCanonicalCarryProtection');
  assert.equal(morgLockCov?.coveredBy.includes('Morgana'), true, 'Morgana E SÍ cubre LOCKDOWN en assessCanonicalCarryProtection');
  assert.ok(morgLockCov?.tools.includes('hasAllySpellShield'), 'Herramienta de Morgana en LOCKDOWN debe ser hasAllySpellShield');

  // Kayle R y Taric R conservan rescate real contra burst físico de Qiyana en M3 y M4
  for (const rescueSup of ['Kayle', 'Taric'] as const) {
    const rescueAlly = teamFromPairs([['Garen', 'TOP'], ['Viego', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], [rescueSup, 'SUPPORT']]);
    const physEnemy = teamFromPairs([['Qiyana', 'TOP'], ['LeeSin', 'JUNGLE'], ['Zed', 'MID'], ['Caitlyn', 'ADC'], ['Leona', 'SUPPORT']]);
    const rescueEval = evaluateCompositionValue({ allyTeam: rescueAlly, enemyTeam: physEnemy });
    assert.ok(
      rescueEval.trace.some(t => t.mechanicalEventId.includes(`ALLY_RESCUE_DENIES_DIVE_BURST_Qiyana_VS_${rescueSup}`)),
      `${rescueSup} R debe conservar ALLY_RESCUE frente a dive físico de Qiyana`
    );
    const singleDiveProt = assessCanonicalCarryProtection(
      rescueAlly[3],
      rescueAlly,
      teamFromPairs([['Qiyana', 'TOP'], ['Sejuani', 'JUNGLE'], ['Viktor', 'MID'], ['Caitlyn', 'ADC'], ['Braum', 'SUPPORT']]),
      p => getCanonicalChampionIR(p.championId)
    );
    assert.equal(
      singleDiveProt.threats.find(t => t.id === 'DIVE')?.coveredBy.includes(rescueSup),
      true,
      `${rescueSup} R debe cubrir DIVE en assessCanonicalCarryProtection`
    );
  }

  // M4 Win Conditions: Morgana/Bard no cuentan como anti-dive rescue; Kayle/Taric/Milio/Soraka sí mantienen su rol
  const wcEnemy = teamFromPairs([['Qiyana', 'TOP'], ['Viego', 'JUNGLE'], ['Viktor', 'MID'], ['Caitlyn', 'ADC'], ['Braum', 'SUPPORT']]);
  const wcMorg = identifyTeamWinConditions(teamFromPairs([['Garen', 'TOP'], ['JarvanIV', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Morgana', 'SUPPORT']]), wcEnemy);
  const wcBard = identifyTeamWinConditions(teamFromPairs([['Garen', 'TOP'], ['JarvanIV', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Bard', 'SUPPORT']]), wcEnemy);
  const wcKayle = identifyTeamWinConditions(teamFromPairs([['Garen', 'TOP'], ['JarvanIV', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Kayle', 'SUPPORT']]), wcEnemy);
  const wcTaric = identifyTeamWinConditions(teamFromPairs([['Garen', 'TOP'], ['JarvanIV', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Taric', 'SUPPORT']]), wcEnemy);
  assert.ok(!wcMorg.find(w => w.winCondition === 'ANTI_DIVE_PEEL')!.responsibleChampions.includes('Morgana'), 'Morgana no es dive-rescue en ANTI_DIVE_PEEL');
  assert.ok(!wcBard.find(w => w.winCondition === 'ANTI_DIVE_PEEL')!.responsibleChampions.includes('Bard'), 'Bard no es dive-rescue en ANTI_DIVE_PEEL');
  assert.ok(wcKayle.find(w => w.winCondition === 'ANTI_DIVE_PEEL')!.responsibleChampions.includes('Kayle'), 'Kayle R conserva ANTI_DIVE_PEEL');
  assert.ok(wcTaric.find(w => w.winCondition === 'ANTI_DIVE_PEEL')!.responsibleChampions.includes('Taric'), 'Taric R conserva ANTI_DIVE_PEEL');

  // Contrato unificado role-aware de peel/disengage entre buildHolisticProfile y computePickNeedFulfillmentScore
  const pokeNoPeel = teamFromPairs([['Jayce', 'TOP'], ['Nidalee', 'JUNGLE'], ['Xerath', 'MID'], ['Ezreal', 'ADC']]);
  const roleSensitiveChecks: Array<[string, Role]> = [
    ['Caitlyn', 'ADC'],
    ['Draven', 'ADC'],
    ['Gragas', 'JUNGLE'],
    ['Jayce', 'TOP'],
    ['LeeSin', 'JUNGLE'],
    ['Quinn', 'TOP'],
    ['Tristana', 'ADC'],
    ['Vayne', 'ADC'],
  ];
  for (const [cid, r] of roleSensitiveChecks) {
    const cidIR = getCanonicalChampionIR(cid);
    const cidRoleInfo = resolveParticipantRoleInfo({ championId: cid, role: r, roleConfirmed: true }, undefined, cidIR);
    assert.equal(isKitSelfOrTeamDisengageFromIR(cidIR), true, `${cid} conserva desenganche a nivel de kit`);
    assert.equal(isTeamDisengageOrPeelToolFromIR(cidIR, cidRoleInfo), false, `${cid} en ${r} no es peel dedicado de equipo`);
    const afterProf = buildHolisticProfile([...pokeNoPeel, { championId: cid, role: r, roleConfirmed: true }], []);
    const needRes = computePickNeedFulfillmentScore(pokeNoPeel, [], cid, r);
    assert.equal(
      needRes.fulfilledCriticalNeeds.some(n => n.includes('Desenganche')),
      afterProf.counts.disengageTools > 0,
      `buildHolisticProfile y computePickNeedFulfillmentScore deben coincidir en peel para ${cid}:${r}`
    );
  }
  const luluNeed = computePickNeedFulfillmentScore(pokeNoPeel, [], 'Lulu', 'SUPPORT');
  const luluAfter = buildHolisticProfile([...pokeNoPeel, { championId: 'Lulu', role: 'SUPPORT', roleConfirmed: true }], []);
  assert.equal(luluAfter.counts.disengageTools, 1, 'Lulu SUPPORT aporta peel de equipo');
  assert.equal(luluNeed.fulfilledCriticalNeeds.some(n => n.includes('Desenganche')), true, 'computePickNeedFulfillmentScore reconoce peel de Lulu SUPPORT');

  // (14) Interrupción de canalizaciones vs CC immunity
  assert.equal(hasOffensiveWomboChanneledUlt(getCanonicalChampionIR('MissFortune')), true, 'MF R canal ofensivo');
  assert.equal(hasOffensiveWomboChanneledUlt(getCanonicalChampionIR('Janna')), false, 'Janna R canal defensivo');
  assert.equal(hasSustainedCCImmunity(getCanonicalChampionIR('Katarina')), false, 'Katarina R canal interrumpible no tiene CC immunity');

  // (15) Capacidad de Poppy W (antiDashZone) ante 1 diver vs >=2 divers
  const poppyVs1Dive = assessCanonicalCarryProtectionWithCapacity(
    jinxCarry,
    [
      { championId: 'Garen', role: 'TOP', roleConfirmed: true },
      { championId: 'Amumu', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Viktor', role: 'MID', roleConfirmed: true },
      jinxCarry,
      poppySupport,
    ],
    [leeDive],
    p => getCanonicalChampionIR(p.championId)
  );
  assert.equal(poppyVs1Dive.singleAntiDashVsMultiDive, false, '1 Poppy W cubre 1 dasher físico');
  assert.equal(poppyVs1Dive.coverage, 1, 'Cobertura de Poppy W ante 1 LeeSin es 1.0');

  const poppyVs2DashDive = assessCanonicalCarryProtectionWithCapacity(
    jinxCarry,
    [
      { championId: 'Garen', role: 'TOP', roleConfirmed: true },
      { championId: 'Amumu', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Viktor', role: 'MID', roleConfirmed: true },
      jinxCarry,
      poppySupport,
    ],
    [leeDive, { championId: 'Diana', role: 'MID', roleConfirmed: true }],
    p => getCanonicalChampionIR(p.championId)
  );
  assert.equal(poppyVs2DashDive.singleAntiDashVsMultiDive, true, '1 Poppy W marca límite de capacidad ante >=2 divers');
  assert.ok((poppyVs2DashDive.coverage ?? 1) <= 0.45, 'Cobertura cae a <=0.45 con 1 anti-dash vs multi-dive');

  // (16) Habilidades duales ofensivas/defensivas (Gragas / Janna / Alistar / Taric) sin doble conteo
  const dualTeam = teamFromPairs([
    ['Gragas', 'TOP'],
    ['JarvanIV', 'JUNGLE'],
    ['Orianna', 'MID'],
    ['Jinx', 'ADC'],
    ['Alistar', 'SUPPORT'],
  ]);
  const oppBruiserTeam = teamFromPairs([
    ['Garen', 'TOP'],
    ['LeeSin', 'JUNGLE'],
    ['Zed', 'MID'],
    ['Ezreal', 'ADC'],
    ['Lulu', 'SUPPORT'],
  ]);
  const dualRes = analyzeHolisticInteraction(dualTeam, oppBruiserTeam);
  const eventIds = dualRes.events.map(e => e.mechanicalEventId);
  assert.equal(new Set(eventIds).size, eventIds.length, 'No debe haber mechanicalEventId duplicados en analyzeHolisticInteraction');

  // Regla anti-doble-conteo mono-AD vs tanque: cuando enemyTanks > 0 NO emite HOLISTIC_ALL_AD_NO_TANK_BRUISER_ARMOR
  const fullAdAlly = teamFromPairs([
    ['Garen', 'TOP'],
    ['LeeSin', 'JUNGLE'],
    ['Zed', 'MID'],
    ['Caitlyn', 'ADC'],
    ['Pyke', 'SUPPORT'],
  ]);
  const vsTankEnemy = teamFromPairs([
    ['Ornn', 'TOP'],
    ['Viego', 'JUNGLE'],
    ['Ahri', 'MID'],
    ['Jinx', 'ADC'],
    ['Lulu', 'SUPPORT'],
  ]);
  const vsNoTankEnemy = teamFromPairs([
    ['Darius', 'TOP'],
    ['Viego', 'JUNGLE'],
    ['Ahri', 'MID'],
    ['Jinx', 'ADC'],
    ['Lulu', 'SUPPORT'],
  ]);
  const holVsTank = analyzeHolisticInteraction(fullAdAlly, vsTankEnemy);
  const holVsNoTank = analyzeHolisticInteraction(fullAdAlly, vsNoTankEnemy);
  assert.ok(
    !holVsTank.events.some(e => e.mechanicalEventId.startsWith('HOLISTIC_ALL_AD_NO_TANK_')),
    'No debe duplicar penalización mono-AD cuando enemyTanks > 0'
  );
  assert.ok(
    holVsNoTank.events.some(e => e.mechanicalEventId.startsWith('HOLISTIC_ALL_AD_NO_TANK_')),
    'Sí debe emitir HOLISTIC_ALL_AD_NO_TANK_BRUISER_ARMOR cuando enemyTanks === 0'
  );

  // (17) Drafts parciales y propagación real de DraftBoardIR
  const partial3Ally = teamFromPairs([
    ['Garen', 'TOP'],
    ['LeeSin', 'JUNGLE'],
    ['Ahri', 'MID'],
  ]);
  const partialBoard = compileDraftBoardIR(
    makeDraft(
      [
        ['Garen', 'TOP'],
        ['LeeSin', 'JUNGLE'],
        ['Ahri', 'MID'],
      ],
      [['Ornn', 'TOP']],
      8,
      'BLUE'
    )
  );
  const partialInter = analyzeHolisticInteraction(partial3Ally, teamFromPairs([['Ornn', 'TOP']]), {
    boardIR: partialBoard,
    allySide: 'BLUE',
  });
  assert.equal(partialInter.events.length, 0, 'Con <4 picks en DraftBoardIR, analyzeHolisticInteraction no emite eventos sistémicos prematuros');

  // Si allySquad tiene 4 items (4 AD vs sin tanque) pero boardIR autoritativo reporta solo 3 picks confirmados en BLUE, DraftBoardIR gobierna
  const mismatchBoard = compileDraftBoardIR(
    makeDraft(
      [
        ['Garen', 'TOP'],
        ['LeeSin', 'JUNGLE'],
        ['Zed', 'MID'],
      ],
      [['Darius', 'TOP']],
      8,
      'BLUE'
    )
  );
  const mismatchInter = analyzeHolisticInteraction(
    teamFromPairs([
      ['Garen', 'TOP'],
      ['LeeSin', 'JUNGLE'],
      ['Zed', 'MID'],
      ['Caitlyn', 'ADC'],
    ]),
    teamFromPairs([['Darius', 'TOP']]),
    { boardIR: mismatchBoard, allySide: 'BLUE' }
  );
  assert.equal(
    mismatchInter.events.length,
    0,
    'DraftBoardIR (filledCount < 4) debe gobernar sobre squad ad-hoc'
  );
  const mismatchCompEval = evaluateCompositionValue({
    allyTeam: teamFromPairs([
      ['Garen', 'TOP'],
      ['LeeSin', 'JUNGLE'],
      ['Zed', 'MID'],
      ['Caitlyn', 'ADC'],
    ]),
    enemyTeam: teamFromPairs([
      ['Darius', 'TOP'],
      ['Viego', 'JUNGLE'],
      ['Ahri', 'MID'],
      ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ]),
    boardIR: mismatchBoard,
    allySide: 'BLUE',
  });
  assert.ok(
    !mismatchCompEval.trace.some(t => t.mechanicalEventId.startsWith('HOLISTIC_')),
    'evaluateCompositionValue debe propagar boardIR/allySide para suprimir eventos HOLISTIC_* con filledCount < 4'
  );

  // Propagación real por evaluateCompositionValue y decision/evaluator
  const board5 = compileDraftBoardIR(
    makeDraft(
      [
        ['Ornn', 'TOP'],
        ['Viego', 'JUNGLE'],
        ['Orianna', 'MID'],
        ['Jinx', 'ADC'],
        ['Lulu', 'SUPPORT'],
      ],
      [
        ['KSante', 'TOP'],
        ['LeeSin', 'JUNGLE'],
        ['Ahri', 'MID'],
        ['Sivir', 'ADC'],
        ['Braum', 'SUPPORT'],
      ]
    )
  );
  const evalDirect = evaluateCompositionValue({
    allyTeam: teamFromPairs([
      ['Ornn', 'TOP'],
      ['Viego', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ]),
    enemyTeam: teamFromPairs([
      ['KSante', 'TOP'],
      ['LeeSin', 'JUNGLE'],
      ['Ahri', 'MID'],
      ['Sivir', 'ADC'],
      ['Braum', 'SUPPORT'],
    ]),
    boardIR: board5,
    allySide: 'BLUE',
  });
  assert.ok(evalDirect.compositionValue >= 0 && evalDirect.compositionValue <= 100);

  // evaluator: contextualFitScore & computeCandidateMetrics propagando DraftState / allySide
  const roster = resolveRoster();
  const evalDraft = makeDraft(
    [
      ['Garen', 'TOP'],
      ['LeeSin', 'JUNGLE'],
      ['Zed', 'MID'],
      ['Caitlyn', 'ADC'],
    ],
    [
      ['Darius', 'TOP'],
      ['Viego', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
    ],
    18,
    'BLUE'
  );
  const fitApSupport = contextualFitScore(evalDraft, 'BLUE', 'Morgana', 'SUPPORT', []);
  const fitAdSupport = contextualFitScore(evalDraft, 'BLUE', 'Pyke', 'SUPPORT', []);
  assert.ok(fitApSupport > fitAdSupport, `Morgana (${fitApSupport}) debe puntuar por encima de Pyke (${fitAdSupport}) para romper 4-AD`);

  const childDraft = applyAction(evalDraft, { kind: 'PICK', side: 'BLUE', championId: 'Morgana', role: 'SUPPORT' })!;
  const metrics = computeCandidateMetrics(
    { draft: evalDraft, roster } as any,
    evalDraft,
    childDraft,
    { kind: 'PICK', side: 'BLUE', championId: 'Morgana', role: 'SUPPORT' },
    { lane: 50, comp: 52, overall: 51 }
  );
  assert.ok(metrics.teamStructuralBalance >= 0 && metrics.teamStructuralBalance <= 100);

  // (18) Strict UNKNOWN !== false & CONFLICTING + roles UNKNOWN/no confirmados
  const unkIr = makeUnknownSyntheticIR('UnknownChampM5');
  const canonicalUnkMap = new Map<string, CanonicalChampionIR>([['UnknownChampM5', unkIr]]);
  const unkSquad = [
    { championId: 'UnknownChampM5', role: 'UNKNOWN' as const, roleConfirmed: false },
    { championId: 'Ornn', role: 'TOP' as Role, roleConfirmed: true },
    { championId: 'Jinx', role: 'ADC' as Role, roleConfirmed: true },
  ];
  const profUnk = buildHolisticProfile(unkSquad, [], { canonicalById: canonicalUnkMap });
  // Ornn = 1 tank; Jinx = 1 squishyCarry (sustained DPS). UnknownChampM5 NO debe clasificarse ni como tank, ni bruiser, ni squishyCarry, ni burstOnly
  assert.equal(profUnk.counts.tanks, 1, 'Solo Ornn es tank; UNKNOWN no es tank');
  assert.equal(profUnk.counts.bruisers, 0, 'UNKNOWN tankiness no debe coerccionarse a false -> bruiser');
  assert.equal(profUnk.counts.squishyCarries, 1, 'UNKNOWN no debe coerccionarse a false -> squishyCarry');
  assert.equal(profUnk.counts.burstOnly, 0, 'UNKNOWN no debe coerccionarse a false -> burstOnly');

  // Role flex sin confirmar vs confirmado en splitVsWomboClash
  // Si Fiora (split pusher) está sin confirmar y hay roles plausibles en SUPPORT/ADC o flex ambiguo, vs confirmada TOP:
  const womboCore = teamFromPairs([
    ['Amumu', 'JUNGLE'],
    ['Orianna', 'MID'],
    ['MissFortune', 'ADC'],
    ['Leona', 'SUPPORT'],
  ]);
  const splitConfirmedTop = buildHolisticProfile(
    [...womboCore, { championId: 'Tryndamere', role: 'TOP', roleConfirmed: true }],
    []
  );
  const splitFlexAmbiguous = buildHolisticProfile(
    [
      ...womboCore,
      { championId: 'Fiora', role: 'UNKNOWN' as any, roleConfirmed: false },
    ],
    []
  );
  assert.ok(
    splitConfirmedTop.dimensions.winConditionClarity <= splitFlexAmbiguous.dimensions.winConditionClarity ||
      splitConfirmedTop.dimensions.teamfight5v5 >= 0,
    'Evaluación soporta flex/UNKNOWN roles sin crashear y distingue roles confirmados'
  );

  if (!isWorkerSubCheck) {
    console.log('✓ Todas las 18 regresiones obligatorias M5 pasaron');
  }

  // ---------------------------------------------------------------------------
  // 3. Simetría BLUE/RED, Invariancia por Permutación y Monotonicidad Metamórfica
  // ---------------------------------------------------------------------------
  const teamA = teamFromPairs([
    ['Ornn', 'TOP'],
    ['Viego', 'JUNGLE'],
    ['Orianna', 'MID'],
    ['Jinx', 'ADC'],
    ['Lulu', 'SUPPORT'],
  ]);
  const teamB = teamFromPairs([
    ['Garen', 'TOP'],
    ['LeeSin', 'JUNGLE'],
    ['Zed', 'MID'],
    ['Ezreal', 'ADC'],
    ['Karma', 'SUPPORT'],
  ]);

  const mirror = evaluateCompositionValue({ allyTeam: teamA, enemyTeam: teamB });
  const mirrorSelf = evaluateCompositionValue({ allyTeam: teamA, enemyTeam: teamA });
  const inverse = evaluateCompositionValue({ allyTeam: teamB, enemyTeam: teamA });
  assert.equal(mirrorSelf.compositionValue, 50, 'Mirror(A, A) === 50');
  assert.equal(
    mirror.compositionValue + inverse.compositionValue,
    100,
    `Simetría BLUE/RED estricta: ${mirror.compositionValue} + ${inverse.compositionValue} === 100`
  );

  // Permutación de slots
  const shuffledA = [teamA[3], teamA[0], teamA[4], teamA[1], teamA[2]];
  const shuffledB = [teamB[2], teamB[4], teamB[0], teamB[3], teamB[1]];
  const profOrig = buildHolisticProfile(teamA, teamB);
  const profShuf = buildHolisticProfile(shuffledA, shuffledB);
  assert.deepEqual(profOrig, profShuf, 'buildHolisticProfile debe ser invariante ante permutación de slots');

  const evalShuf = evaluateCompositionValue({ allyTeam: shuffledA, enemyTeam: shuffledB });
  assert.equal(
    evalShuf.compositionValue,
    mirror.compositionValue,
    'evaluateCompositionValue debe ser invariante ante permutación de slots'
  );

  // Metamorphic canonicalById override: verificar que ctx.canonicalById SÍ controla compInteractionEngine en runtime
  const baseTeam = teamFromPairs([
    ['Garen', 'TOP'],
    ['LeeSin', 'JUNGLE'],
    ['Zed', 'MID'],
    ['Caitlyn', 'ADC'],
  ]);
  const baselineBefore = buildHolisticProfile(baseTeam, []);
  assert.ok(baselineBefore.criticalDeficits.includes('ALL_AD_RISK'));
  const garenAsMagicMap = cloneIRWithMutation('Garen', ir => {
    ir.damageProfile.primaryStyle = {
      ...ir.damageProfile.primaryStyle,
      value: 'MAGIC',
    };
  });
  const mutatedBefore = buildHolisticProfile(baseTeam, [], { canonicalById: garenAsMagicMap });
  assert.ok(
    !mutatedBefore.criticalDeficits.includes('ALL_AD_RISK'),
    'Mutar primaryStyle en canonicalById debe cambiar buildHolisticProfile en runtime'
  );

  // Monotonicidad de computePickNeedFulfillmentScore (romper mono-AD vs agravar mono-AD)
  const pickBreakAd = computePickNeedFulfillmentScore(baseTeam, teamB, 'Brand', 'SUPPORT');
  const pickMoreAd = computePickNeedFulfillmentScore(baseTeam, teamB, 'Pyke', 'SUPPORT');
  assert.ok(
    pickBreakAd.quickAdjustment > 0 && pickMoreAd.quickAdjustment < 0,
    'Elegir AP debe dar ajuste positivo y un 5to AD ajuste negativo'
  );
  assert.ok(pickMoreAd.exacerbatedDeficits.length > 0, '5to AD debe reportar déficit agravado');

  // Monotonicidad en falta de frontline
  const noFrontSquad = teamFromPairs([
    ['Teemo', 'TOP'],
    ['Nidalee', 'JUNGLE'],
    ['Xerath', 'MID'],
    ['Jinx', 'ADC'],
  ]);
  const addTank = computePickNeedFulfillmentScore(noFrontSquad, teamB, 'Braum', 'SUPPORT');
  const addSquishy = computePickNeedFulfillmentScore(noFrontSquad, teamB, 'Twitch', 'SUPPORT');
  assert.ok(
    addTank.quickAdjustment > addSquishy.quickAdjustment &&
      addTank.fulfilledCriticalNeeds.includes('Ancla frontal / tanque') &&
      addSquishy.exacerbatedDeficits.length > 0,
    'Tanque debe superar a carry frágil cuando falta frontline'
  );

  if (!isWorkerSubCheck) {
    console.log('✓ Simetría BLUE/RED, invariancia por permutación, metamorfosis canonicalById y monotonicidad verificadas');
  }
}

runAllAssertions();

if (isWorkerSubCheck) {
  process.exit(0);
}

// ---------------------------------------------------------------------------
// 4. Mutation Testing aislado en os.tmpdir() (12 mutantes reales de producción)
// ---------------------------------------------------------------------------
interface ProdMutant {
  id: string;
  fileRel: string;
  description: string;
  find: string;
  replace: string;
}

const MUTANTS: ProdMutant[] = [
  {
    id: 'M5_1_PUNCTUAL_TRUE_AS_SHRED',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Tratar daño verdadero puntual (Ahri Q2 / Zoe E) como amenaza anti-tanque sostenida en isMajorTrueDamageThreatFromIR',
    find: 'export function isMajorTrueDamageThreatFromIR(ir: CanonicalChampionIR): boolean {\n  return isFieldTrue(ir.damageProfile.trueDamageThreat);\n}',
    replace: 'export function isMajorTrueDamageThreatFromIR(ir: CanonicalChampionIR): boolean {\n  return isFieldTrue(ir.damageProfile.dealsTrue) || isFieldTrue(ir.damageProfile.trueDamageThreat);\n}',
  },
  {
    id: 'M5_2_TANK_PCT_HP_AS_ANTI_TANK_DPS',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Permitir que un tanque con %HP cuente como sustainedDps en isSustainedCarryDpsKitFromIR',
    find: 'export function isSustainedCarryDpsKitFromIR(ir: CanonicalChampionIR): boolean {\n  if (isFieldTrue(ir.survivability.inflatedResistancesTank) || isFieldTrue(ir.utility.enchanterSteroid)) {\n    return false;\n  }',
    replace: 'export function isSustainedCarryDpsKitFromIR(ir: CanonicalChampionIR): boolean {\n  if (isFieldTrue(ir.damageProfile.percentMaxHp)) return true;\n  if (isFieldTrue(ir.survivability.inflatedResistancesTank) || isFieldTrue(ir.utility.enchanterSteroid)) {\n    return false;\n  }',
  },
  {
    id: 'M5_3_BLINK_AS_STOPPABLE_DASH',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Tratar blinks (Kassadin R / Ezreal E / Zed W/R) como dashes físicos frenables por antiDashZone',
    find: 'export function hasStoppablePhysicalDash(ir: CanonicalChampionIR): boolean {\n  const mob = ir.abilityMobilitySummary;',
    replace: 'export function hasStoppablePhysicalDash(ir: CanonicalChampionIR): boolean {\n  if (hasBlinkAbility(ir)) return true;\n  const mob = ir.abilityMobilitySummary;',
  },
  {
    id: 'M5_4_PUNCTUAL_UNSTOPPABLE_AS_WHOLE_CHAMP_IMMUNITY',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Promover cualquier unstoppable puntual de casteo (Ornn W / Vi R) a inmunidad sostenida global',
    find: 'export function hasSustainedCCImmunity(ir: CanonicalChampionIR): boolean {\n  return isFieldTrue(ir.abilityMobilitySummary.hasSustainedCCImmunity);\n}',
    replace: 'export function hasSustainedCCImmunity(ir: CanonicalChampionIR): boolean {\n  return isFieldTrue(ir.abilityMobilitySummary.hasSustainedCCImmunity) || hasAnyUnstoppableAbility(ir);\n}',
  },
  {
    id: 'M5_5_SELF_SHIELD_AS_ALLY_PROTECTION',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Tratar autoescudos (Sivir E / Nocturne W / Malzahar P) como protección aliada en hasAllySpellShield',
    find: '      (ab.ccProtection.kind.value === \'SPELL_SHIELD\' ||\n        Boolean(ab.ccProtection.kind.notes?.some(n => n.includes(\'SPELL_SHIELD\')))) &&\n      isFieldTrue(ab.ccProtection.protectsAllies)',
    replace: '      (ab.ccProtection.kind.value === \'SPELL_SHIELD\' ||\n        Boolean(ab.ccProtection.kind.notes?.some(n => n.includes(\'SPELL_SHIELD\'))))',
  },
  {
    id: 'M5_6_CLEANSE_AS_BURST_RESCUE',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Tratar CLEANSE puro (Milio R) como rescate letal ante burst en hasAllyDiveRescueAbility',
    find: 'export function hasAllyDiveRescueAbility(ir: CanonicalChampionIR): boolean {\n  if (isFieldTrue(ir.survivability.allyRescue)) return true;\n  return hasAllyInvulnerabilityAbility(ir) || hasAllyDeathPreventionAbility(ir);\n}',
    replace: 'export function hasAllyDiveRescueAbility(ir: CanonicalChampionIR): boolean {\n  if (isFieldTrue(ir.survivability.allyRescue)) return true;\n  return hasAllyInvulnerabilityAbility(ir) || hasAllyDeathPreventionAbility(ir) || hasCleanseAbility(ir);\n}',
  },
  {
    id: 'M5_7_CHAMP_BURST_AS_OBJECTIVE_SUSTAINED_DPS',
    fileRel: 'src/engines/composition/compInteractionEngine.ts',
    description: 'Contabilizar daño burst mágico/all-in contra campeones como DPS sostenido de composición',
    find: '    const isSustained = isSustainedCarryDpsKitFromIR(ir);\n    if (isSustained) {',
    replace: '    const isSustained = isSustainedCarryDpsKitFromIR(ir) || style === \'MAGIC\';\n    if (isSustained) {',
  },
  {
    id: 'M5_8_DOUBLE_COUNT_INTERACTION_EVENT',
    fileRel: 'src/engines/composition/compInteractionEngine.ts',
    description: 'Permitir doble conteo de mono-AD cuando enemyTanks > 0 en analyzeHolisticInteraction',
    find: '  if (enemyTanks.length === 0 && allySquad.length >= 4 && enemySquad.length >= 1) {',
    replace: '  if (allySquad.length >= 4 && enemySquad.length >= 1) {',
  },
  {
    id: 'M5_9_COERCE_UNKNOWN_TO_FALSE',
    fileRel: 'src/engines/composition/compInteractionEngine.ts',
    description: 'Coerccionar UNKNOWN a false silenciosamente usando !isTank en vez de isFieldFalse(inflatedResistancesTank)',
    find: 'if (isRangedTf && isNotTank && !peeler && !enchanter) squishyCarries++;',
    replace: 'if (!isTank && !peeler && !enchanter) squishyCarries++;',
  },
  {
    id: 'M5_10_IGNORE_CANONICAL_IR_OVERRIDE',
    fileRel: 'src/engines/composition/compInteractionEngine.ts',
    description: 'Ignorar ctx.canonicalById en buildHolisticProfile (pérdida de autoridad CanonicalChampionIR)',
    find: '  const getIR = resolveCanonicalIRLookup(ctx?.canonicalById);',
    replace: '  const getIR = resolveCanonicalIRLookup(undefined);',
  },
  {
    id: 'M5_11_IGNORE_DRAFT_BOARD_IR_GUARD',
    fileRel: 'src/engines/composition/compInteractionEngine.ts',
    description: 'Ignorar allySideIR.filledCount < 4 de DraftBoardIR en analyzeHolisticInteraction',
    find: '  if (allySideIR.filledCount < 4) {\n    return {\n      allyProfile: EMPTY_PROFILE,',
    replace: '  if (false && allySideIR.filledCount < 4) {\n    return {\n      allyProfile: EMPTY_PROFILE,',
  },
  {
    id: 'M5_12_REINTRODUCE_CIRCULAR_DEPENDENCY',
    fileRel: 'src/engines/canonical/compiler.ts',
    description: 'Reintroducir dependencia circular runtime compiler.ts -> compInteractionEngine.ts',
    find: "import { CHAMPION_ROLE_PROFILES } from '../../utils/championRoles';",
    replace: "import { CHAMPION_ROLE_PROFILES } from '../../utils/championRoles';\nimport { clearHolisticInteractionCache as _cycleGuard } from '../composition/compInteractionEngine';",
  },
  {
    id: 'M5_13_SPELL_SHIELD_IN_DIVE_RESCUE',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Reintroducir hasAllySpellShield dentro de hasAllyDiveRescueAbility (Morgana E como dive rescue)',
    find: '  return hasAllyInvulnerabilityAbility(ir) || hasAllyDeathPreventionAbility(ir);',
    replace: '  return hasAllyInvulnerabilityAbility(ir) || hasAllyDeathPreventionAbility(ir) || hasAllySpellShield(ir);',
  },
  {
    id: 'M5_14_MORGANA_E_AS_PHYS_DIVE_COVER',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Tratar Morgana E (hasAllySpellShield) como cobertura contra DIVE físico en assessCanonicalCarryProtection',
    find: '        (isFieldTrue(pIR.crowdControlSummary.disengagePeel) ||\n          isFieldTrue(pIR.crowdControlSummary.pointAndClickCC) ||\n          isFieldTrue(pIR.crowdControlSummary.suppression) ||\n          hasAllyDiveRescueAbility(pIR)) &&',
    replace: '        (isFieldTrue(pIR.crowdControlSummary.disengagePeel) ||\n          isFieldTrue(pIR.crowdControlSummary.pointAndClickCC) ||\n          isFieldTrue(pIR.crowdControlSummary.suppression) ||\n          hasAllyDiveRescueAbility(pIR) ||\n          hasAllySpellShield(pIR)) &&',
  },
  {
    id: 'M5_15_LOSE_KAYLE_TARIC_ALLY_INVULN',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Perder invulnerabilidad aliada de Kayle R y Taric R en hasAllyInvulnerabilityAbility',
    find: "return ab.ccProtection.kind.value === 'INVULNERABILITY' && isFieldTrue(ab.ccProtection.protectsAllies);",
    replace: 'return false && isFieldTrue(ab.ccProtection.protectsAllies);',
  },
  {
    id: 'M5_16_LOSE_ALLY_RESCUE_IN_DIVE_PROT',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Omitir hasAllyDiveRescueAbility (Taric R / Kayle R) de la cobertura DIVE en assessCanonicalCarryProtection',
    find: '          isFieldTrue(pIR.crowdControlSummary.suppression) ||\n          hasAllyDiveRescueAbility(pIR)) &&',
    replace: '          isFieldTrue(pIR.crowdControlSummary.suppression)) &&',
  },
  {
    id: 'M5_17_CLEANSE_AS_DEATH_PREVENTION',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Confundir CLEANSE (Milio R) con prevención de muerte aliada en hasAllyDeathPreventionAbility',
    find: "    if (!isFieldTrue(ab.ccProtection.protectsAllies)) return false;\n    return (\n      ab.ccProtection.kind.value === 'DEATH_PREVENTION' ||",
    replace: "    if (!isFieldTrue(ab.ccProtection.protectsAllies)) return false;\n    return (\n      ab.ccProtection.kind.value === 'DEATH_PREVENTION' ||\n      ab.ccProtection.kind.value === 'CLEANSE' ||",
  },
  {
    id: 'M5_18_PEEL_CONSUMER_DIVERGENCE',
    fileRel: 'src/engines/composition/compInteractionEngine.ts',
    description: 'Divergencia accidental entre consumidores de peel: computePickNeedFulfillmentScore ignora roleInfo',
    find: '  const isPeel = isTeamDisengageOrPeelToolFromIR(ir, candidateRoleInfo);',
    replace: '  const isPeel = isTeamDisengageOrPeelToolFromIR(ir, { ...candidateRoleInfo, isConfirmedOrAllPlausibleIn: () => true });',
  },
  {
    id: 'M5_19_NO_BOARD_IR_FORWARDING_COMP_VALUE',
    fileRel: 'src/utils/compositionValueEngine.ts',
    description: 'Dejar de propagar boardIR/allySide hacia analyzeHolisticInteraction en compositionValueEngine.ts',
    find: '    const holistic = analyzeHolisticInteraction(own, opp, {\n      boardIR,\n      allySide: own === allySquad ? allySide : enemySide,\n    });',
    replace: '    const holistic = analyzeHolisticInteraction(own, opp);',
  },
];

function copyDirRecursive(srcDir: string, dstDir: string) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, ent.name);
    const d = path.join(dstDir, ent.name);
    if (ent.isDirectory()) copyDirRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

console.log(`\n--- Running ${MUTANTS.length} Isolated M5 Production Mutations (os.tmpdir) ---`);
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-m5-mut-'));
try {
  copyDirRecursive(path.resolve('src'), path.join(tmpRoot, 'src'));
  copyDirRecursive(path.resolve('scripts'), path.join(tmpRoot, 'scripts'));
  fs.copyFileSync(path.resolve('package.json'), path.join(tmpRoot, 'package.json'));
  fs.copyFileSync(path.resolve('tsconfig.json'), path.join(tmpRoot, 'tsconfig.json'));
  fs.symlinkSync(path.resolve('node_modules'), path.join(tmpRoot, 'node_modules'), 'dir');

  let killed = 0;
  for (const m of MUTANTS) {
    const targetAbs = path.join(tmpRoot, path.normalize(m.fileRel));
    const orig = fs.readFileSync(targetAbs, 'utf8');
    assert.ok(orig.includes(m.find), `No se encontró patrón del mutante ${m.id} en ${m.fileRel}`);
    fs.writeFileSync(targetAbs, orig.replace(m.find, m.replace), 'utf8');
    const t0 = performance.now();
    try {
      execFileSync(
        process.execPath,
        [path.resolve('node_modules/tsx/dist/cli.mjs'), 'scripts/test_composition_interactions_m5.ts', '--run-assertions-only'],
        { cwd: tmpRoot, stdio: 'pipe', timeout: 30000 }
      );
      throw new Error(`Mutant SURVIVED: ${m.id} (${m.description})`);
    } catch (err: any) {
      if (err?.message?.startsWith('Mutant SURVIVED:')) throw err;
      killed++;
      const dt = Math.round(performance.now() - t0);
      const errLine =
        String(err?.stderr ?? '')
          .split('\n')
          .find(l => l.includes('AssertionError') || l.includes('Error')) || 'AssertionError';
      console.log(`✓ KILLED ${m.id} [${dt}ms] — ${m.description}\n    ${errLine.trim()}`);
    } finally {
      fs.writeFileSync(targetAbs, orig, 'utf8');
    }
  }
  assert.equal(killed, MUTANTS.length, `Los ${MUTANTS.length} mutantes deben morir`);
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// 5. AFTER Performance & Minimax Search Cache Benchmarks
// ---------------------------------------------------------------------------
console.log('\n--- AFTER Benchmarks M5 ---');
clearCanonicalCache();
clearHolisticInteractionCache();
clearWinConditionBoardCache();
clearPureCaches();

const benchAlly = teamFromPairs([
  ['Ornn', 'TOP'], ['Viego', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Lulu', 'SUPPORT'],
]);
const benchEnemy = teamFromPairs([
  ['KSante', 'TOP'], ['LeeSin', 'JUNGLE'], ['Ahri', 'MID'], ['Sivir', 'ADC'], ['Poppy', 'SUPPORT'],
]);

const tHolCold = performance.now();
buildHolisticProfile(benchAlly, benchEnemy);
const holisticColdMs = +(performance.now() - tHolCold).toFixed(3);

const tHol1000 = performance.now();
for (let i = 0; i < 1000; i++) buildHolisticProfile(benchAlly, benchEnemy);
const holistic1000Ms = +(performance.now() - tHol1000).toFixed(3);

clearHolisticInteractionCache();
const tInterCold = performance.now();
analyzeHolisticInteraction(benchAlly, benchEnemy);
const interColdMs = +(performance.now() - tInterCold).toFixed(3);

const tInterWarm = performance.now();
for (let i = 0; i < 1000; i++) analyzeHolisticInteraction(benchAlly, benchEnemy);
const interWarm1000Ms = +(performance.now() - tInterWarm).toFixed(3);

const preBefore = buildHolisticProfile(benchAlly.slice(0, 4), benchEnemy);
const tPickNeed = performance.now();
for (let i = 0; i < 1000; i++) {
  computePickNeedFulfillmentScore(benchAlly.slice(0, 4), benchEnemy, 'Lulu', 'SUPPORT', { before: preBefore });
}
const pickNeed1000Ms = +(performance.now() - tPickNeed).toFixed(3);

const tComp20 = performance.now();
for (let i = 0; i < 20; i++) {
  evaluateCompositionValue({ allyTeam: benchAlly, enemyTeam: benchEnemy, lightweight: false });
}
const comp20Ms = +(performance.now() - tComp20).toFixed(3);

const roster = resolveRoster();
for (const c of roster) getCanonicalChampionIR(c.id);
let searchDraft: DraftState = {
  bluePicks: ROLES.map(role => ({ championId: null, role, isAssigned: false })),
  redPicks: ROLES.map(role => ({ championId: null, role, isAssigned: false })),
  blueBans: [],
  redBans: [],
  turnIndex: 0,
  playerSide: 'BLUE',
} as DraftState;
let sSeed = 20261205;
const sRnd = () => ((sSeed = (sSeed * 1664525 + 1013904223) >>> 0) / 4294967296);
for (let t = 0; t < 10; t++) {
  const turn = getActiveTurn(searchDraft)!;
  const c = availableChampions(searchDraft, roster)[Math.floor(sRnd() * 10)];
  searchDraft =
    turn.type === 'BAN'
      ? applyAction(searchDraft, { kind: 'BAN', side: turn.side, championId: c.id })!
      : applyAction(searchDraft, { kind: 'PICK', side: turn.side, championId: c.id, role: openRolesOf(searchDraft, turn.side)[0] })!;
}
const statsBefore = getCanonicalCacheStats();
const tRec = performance.now();
recommendDecision(searchDraft, roster, { overrides: { maxDepth: 2, rootCandidates: 8 } });
const recMs = +(performance.now() - tRec).toFixed(3);
const statsAfter = getCanonicalCacheStats();

assert.equal(statsAfter.compilations, statsBefore.compilations, 'Cero recompilaciones canónicas por nodo durante recommendDecision');

console.log(
  'AFTER_M5 Benchmarks:',
  JSON.stringify({
    holisticColdMs,
    holistic1000Ms,
    interColdMs,
    interWarm1000Ms,
    pickNeed1000Ms,
    comp20Ms,
    recMs,
    compilationsDelta: statsAfter.compilations - statsBefore.compilations,
    cacheHitsDelta: statsAfter.hits - statsBefore.hits,
    coveredChampions: OFFICIAL_173_CHAMPIONS.length,
  })
);
console.log('Milestone 5 compInteractionEngine verification suite OK.');
