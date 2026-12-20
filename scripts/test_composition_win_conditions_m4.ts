/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Stage 2 — Milestone 4: Suite integral de verificación, invariantes por habilidad,
 * propiedades metamórficas, incertidumbre DraftBoardIR, mutación aislada en os.tmpdir()
 * y benchmarks AFTER para compositionWinConditions.ts.
 */
process.env.DM_DISABLE_LADDER = '1';

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

import {
  clearCanonicalCache,
  compileDraftBoardIR,
  getCanonicalCacheStats,
  getCanonicalChampionIR,
  hasAllDashesUnstoppable,
  hasAllyDiveRescueAbility,
  hasAllySpellShield,
  hasBlinkAbility,
  hasOffensiveWomboChanneledUlt,
  hasStoppablePhysicalDash,
  hasSustainedCCImmunity,
  type CanonicalChampionIR,
  type DraftBoardIR,
} from '../src/engines/canonical';
import { recommendDecision } from '../src/engines/decision';
import { applyAction, availableChampions, getActiveTurn, openRolesOf, resolveRoster } from '../src/engines/decision/draftModel';
import { computeTeamStrategicState } from '../src/engines/strategicStateEngine';
import type { DraftState, Role, Side } from '../src/types';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import { evaluateWinConditionSystem, identifyTeamWinConditions } from '../src/utils/compositionWinConditions';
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

function runAllAssertions() {
  // -------------------------------------------------------------------------
  // 1. Higiene arquitectónica y exclusividad canónica
  // -------------------------------------------------------------------------
  const wcSrc = fs.readFileSync(path.resolve('src/utils/compositionWinConditions.ts'), 'utf8');
  const forbiddenPatterns = [
    'getChampionCapabilities',
    'getChampionLaneProfile',
    'CAPABILITY_REGISTRY',
    'championCapabilities',
    'championLaneProfiles',
    'evaluateParticipants',
    'isPeelerChampion',
    'isGeneralizedSplitPusher',
    'getAbilityModels',
    'getAbilityMobilityGuardProfile',
    'officialChampionsData',
    'laneValueEngine',
    'compInteractionEngine',
    'engines/interactions',
    './compositionValueEngine',
    '.cap.',
    '.prof.',
  ];
  for (const pat of forbiddenPatterns) {
    assert.ok(!wcSrc.includes(pat), `compositionWinConditions.ts no debe contener referencia heredada: ${pat}`);
  }
  const hardcodedChampionCheck = /championId\s*===|['"`](?:Ornn|Fiora|Poppy|Olaf|Vayne|Morgana|Sivir|Milio|Soraka|Bard|Ahri|Zoe)['"`]/.test(
    wcSrc
  );
  assert.ok(!hardcodedChampionCheck, 'compositionWinConditions.ts no debe hardcodear IDs de campeones');
  if (!isWorkerSubCheck) {
    console.log('✓ Higiene arquitectónica: cero lecturas heredadas y cero excepciones por campeón');
  }

  // -------------------------------------------------------------------------
  // 2. Regresiones de alcance por habilidad (15 casos canónicos clave)
  // -------------------------------------------------------------------------
  const peelCore = teamFromPairs([
    ['Ornn', 'TOP'],
    ['Sejuani', 'JUNGLE'],
    ['Orianna', 'MID'],
    ['Jinx', 'ADC'],
    ['Poppy', 'SUPPORT'],
  ]);
  const disengageCore = teamFromPairs([
    ['Braum', 'TOP'],
    ['Taric', 'JUNGLE'],
    ['Orianna', 'MID'],
    ['Jinx', 'ADC'],
    ['Janna', 'SUPPORT'],
  ]);
  const zoneCore = teamFromPairs([
    ['Veigar', 'MID'],
    ['Poppy', 'TOP'],
    ['Sejuani', 'JUNGLE'],
    ['Jinx', 'ADC'],
    ['Thresh', 'SUPPORT'],
  ]);

  // 2a. Solo Olaf (TOTAL_IMMUNITY) / Malphite|Sion|Briar|Warwick|Vi (UNSTOPPABLE_CHARGE) — nunca Ornn/Fiora/KSante/Udyr
  const olafAntiDive = identifyTeamWinConditions(peelCore, teamFromPairs([
    ['Olaf', 'TOP'], ['Viego', 'JUNGLE'], ['Ahri', 'MID'], ['Ashe', 'ADC'], ['Lulu', 'SUPPORT'],
  ])).find(w => w.winCondition === 'ANTI_DIVE_PEEL')!;
  assert.ok(
    olafAntiDive.counterEvidence.some(c => c.includes('Olaf (R)') && c.includes('inmunidad sostenida')),
    `ANTI_DIVE_PEEL debe citar Olaf (R) inmunidad sostenida: ${JSON.stringify(olafAntiDive.counterEvidence)}`
  );

  const nonGlobalUnstoppableCases: Array<[string, Role]> = [
    ['Ornn', 'TOP'],
    ['Fiora', 'TOP'],
    ['KSante', 'TOP'],
    ['Udyr', 'JUNGLE'],
    ['Vi', 'JUNGLE'],
    ['Warwick', 'JUNGLE'],
    ['Briar', 'JUNGLE'],
  ];
  for (const [champ, role] of nonGlobalUnstoppableCases) {
    const wcAnti = identifyTeamWinConditions(peelCore, teamFromPairs([[champ, role]]))
      .find(w => w.winCondition === 'ANTI_DIVE_PEEL')!;
    const wcDis = identifyTeamWinConditions(disengageCore, teamFromPairs([[champ, role]]))
      .find(w => w.winCondition === 'DISENGAGE_COUNTER_ENGAGE')!;
    const wcZone = identifyTeamWinConditions(zoneCore, teamFromPairs([[champ, role]]))
      .find(w => w.winCondition === 'ZONE_CONTROL')!;
    assert.ok(
      !wcAnti.counterEvidence.some(c => c.includes(`${champ} (`) && c.includes('inmunidad sostenida')),
      `${champ} no debe tener inmunidad sostenida en ANTI_DIVE_PEEL`
    );
    assert.ok(
      !wcDis.counterEvidence.some(c => c.includes(`${champ} (`) && c.includes('inmunidad sostenida')),
      `${champ} no debe tener inmunidad sostenida en DISENGAGE_COUNTER_ENGAGE`
    );
    assert.ok(
      !wcZone.counterEvidence.some(c => c.includes(`${champ} (`)),
      `${champ} no debe atravesar ZONE_CONTROL por imparabilidad de cast/carga`
    );
  }

  // Vi, Briar, Warwick tienen dashes interrumpibles (Q / E) además de R imparable
  for (const id of ['Ornn', 'Vi', 'Fiora', 'KSante', 'Warwick', 'Briar']) {
    const ir = getCanonicalChampionIR(id);
    assert.equal(hasStoppablePhysicalDash(ir), true, `${id} conserva dash físico interrumpible fuera de su cast/R imparable`);
    assert.equal(hasAllDashesUnstoppable(ir), false, `${id} no puede tener hasAllDashesUnstoppable=true`);
    assert.equal(hasSustainedCCImmunity(ir), false, `${id} no puede tener hasSustainedCCImmunity=true`);
  }
  assert.equal(hasSustainedCCImmunity(getCanonicalChampionIR('Olaf')), true);
  assert.equal(hasAllDashesUnstoppable(getCanonicalChampionIR('Malphite')), true);

  // 2b. Ambessa (R blink + P dashes) & Ezreal (E blink) & Kassadin (R blink) vs Lucian (dash)
  assert.equal(hasBlinkAbility(getCanonicalChampionIR('Ambessa')), true);
  assert.equal(hasBlinkAbility(getCanonicalChampionIR('Ezreal')), true);
  assert.equal(hasBlinkAbility(getCanonicalChampionIR('Kassadin')), true);
  assert.equal(hasBlinkAbility(getCanonicalChampionIR('Lucian')), false);
  assert.equal(hasStoppablePhysicalDash(getCanonicalChampionIR('Ezreal')), false, 'Ezreal E es blink puro, nunca dash físico interrumpible');
  assert.equal(hasStoppablePhysicalDash(getCanonicalChampionIR('Kassadin')), false, 'Kassadin R es blink puro, nunca dash físico interrumpible');
  const zoneVsBlinks = identifyTeamWinConditions(
    zoneCore,
    teamFromPairs([['Ambessa', 'TOP'], ['Ezreal', 'ADC'], ['Lucian', 'MID']])
  ).find(w => w.winCondition === 'ZONE_CONTROL')!;
  assert.ok(zoneVsBlinks.counterEvidence.some(c => c.includes('Ambessa') && c.includes('parpadeo')));
  assert.ok(zoneVsBlinks.counterEvidence.some(c => c.includes('Ezreal') && c.includes('parpadeo')));
  assert.ok(!zoneVsBlinks.counterEvidence.some(c => c.includes('Lucian')));

  // 2c. Escudos de hechizo personales (Sivir E, Nocturne W, Malzahar P) vs aliado (Morgana E)
  assert.equal(hasAllySpellShield(getCanonicalChampionIR('Morgana')), true);
  assert.equal(hasAllyDiveRescueAbility(getCanonicalChampionIR('Morgana')), false);
  assert.equal(hasAllySpellShield(getCanonicalChampionIR('Sivir')), false);
  assert.equal(hasAllyDiveRescueAbility(getCanonicalChampionIR('Sivir')), false);
  assert.equal(hasAllyDiveRescueAbility(getCanonicalChampionIR('Nocturne')), false);
  assert.equal(hasAllyDiveRescueAbility(getCanonicalChampionIR('Malzahar')), false);

  const pickTeam = teamFromPairs([
    ['Thresh', 'SUPPORT'], ['Ashe', 'ADC'], ['Zed', 'MID'], ['Vi', 'JUNGLE'], ['Garen', 'TOP'],
  ]);
  const pickVsShields = identifyTeamWinConditions(
    pickTeam,
    teamFromPairs([['Nocturne', 'JUNGLE'], ['Malzahar', 'MID'], ['Sivir', 'ADC'], ['Morgana', 'SUPPORT']])
  ).find(w => w.winCondition === 'PICK_ISOLATION')!;
  assert.ok(pickVsShields.counterEvidence.some(c => c.includes('Morgana (E)') && c.includes('aliado')));
  assert.ok(pickVsShields.counterEvidence.some(c => c.includes('Sivir (E)') && c.includes('propio')));
  assert.ok(pickVsShields.counterEvidence.some(c => c.includes('Nocturne (W)') && c.includes('propio')));
  assert.ok(pickVsShields.counterEvidence.some(c => c.includes('Malzahar (P)') && c.includes('propio')));

  // Sivir E (propio) no rescata a otro aliado (Ashe) frente a dive en PROTECT_THE_HYPERCARRY / ANTI_DIVE_PEEL
  const asheSivirNoPeel = identifyTeamWinConditions(
    teamFromPairs([['Garen', 'TOP'], ['Nocturne', 'JUNGLE'], ['Sivir', 'MID'], ['Ashe', 'ADC'], ['Brand', 'SUPPORT']]),
    teamFromPairs([['Zed', 'MID'], ['Camille', 'TOP'], ['Vi', 'JUNGLE']])
  ).find(w => w.winCondition === 'ANTI_DIVE_PEEL')!;
  assert.ok(
    !asheSivirNoPeel.responsibleChampions.includes('Sivir') &&
    !asheSivirNoPeel.responsibleChampions.includes('Nocturne'),
    'Escudo de hechizos personal (Sivir E / Nocturne W) no convierte al campeón en peeler aliado'
  );

  // 2d. Bard R (stasis) / Soraka R (heal) / Milio R (cleanse) NO son rescate letal de dive/burst
  assert.equal(hasAllyDiveRescueAbility(getCanonicalChampionIR('Bard')), false);
  assert.equal(hasAllyDiveRescueAbility(getCanonicalChampionIR('Soraka')), false);
  assert.equal(hasAllyDiveRescueAbility(getCanonicalChampionIR('Milio')), false);
  assert.equal(hasAllyDiveRescueAbility(getCanonicalChampionIR('Taric')), true);
  assert.equal(hasAllyDiveRescueAbility(getCanonicalChampionIR('Kayle')), true);

  const milioBurstProtect = identifyTeamWinConditions(
    teamFromPairs([['DrMundo', 'TOP'], ['Karthus', 'JUNGLE'], ['Xerath', 'MID'], ['Jinx', 'ADC'], ['Milio', 'SUPPORT']]),
    teamFromPairs([['Zed', 'MID'], ['Nocturne', 'JUNGLE'], ['Vi', 'TOP']])
  ).find(w => w.winCondition === 'PROTECT_THE_HYPERCARRY')!;
  assert.ok(
    milioBurstProtect.limitations.some(l => l.includes('Limpieza de CC (cleanse) no mitiga ráfaga física letal')),
    `Milio R cleanse-only debe marcar limitación frente a burst de dive múltiple: ${JSON.stringify(milioBurstProtect.limitations)}`
  );

  // 2e. Daño verdadero puntual (Ahri Q2, Zoe E) vs sostenido (Vayne, Fiora, KogMaw, KaiSa, Kayle) y %HP de tanques (Ornn, Sejuani, Maokai)
  const tankF2B = teamFromPairs([
    ['Ornn', 'TOP'], ['Sejuani', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Braum', 'SUPPORT'],
  ]);
  const f2bVsTanksAndPokeTrue = identifyTeamWinConditions(
    tankF2B,
    teamFromPairs([['Maokai', 'TOP'], ['Sejuani', 'JUNGLE'], ['Ahri', 'MID'], ['Jhin', 'ADC'], ['Zoe', 'SUPPORT']])
  ).find(w => w.winCondition === 'FRONT_TO_BACK_TEAMFIGHT')!;
  assert.equal(
    f2bVsTanksAndPokeTrue.counterEvidence.length,
    0,
    `Ni tanques %HP (Maokai/Sejuani) ni daño verdadero puntual (Ahri/Zoe) deben figurar como trituradores de tanque: ${JSON.stringify(f2bVsTanksAndPokeTrue.counterEvidence)}`
  );

  const f2bVsRealShred = identifyTeamWinConditions(
    tankF2B,
    teamFromPairs([['Fiora', 'TOP'], ['Viego', 'JUNGLE'], ['Kayle', 'MID'], ['Vayne', 'ADC'], ['Lulu', 'SUPPORT']])
  ).find(w => w.winCondition === 'FRONT_TO_BACK_TEAMFIGHT')!;
  for (const buster of ['Fiora', 'Kayle', 'Vayne']) {
    assert.ok(
      f2bVsRealShred.counterEvidence.some(c => c.includes(buster)),
      `${buster} sí debe figurar como triturador sostenido de tanques`
    );
  }

  const ahriZoeDive = identifyTeamWinConditions(
    teamFromPairs([['Ahri', 'MID'], ['Zoe', 'SUPPORT'], ['Ornn', 'TOP'], ['Ivern', 'JUNGLE'], ['Ashe', 'ADC']]),
    teamFromPairs([['Jinx', 'ADC'], ['Braum', 'SUPPORT']])
  ).find(w => w.winCondition === 'DIVE_ASSASSINATION')!;
  assert.ok(!ahriZoeDive.responsibleChampions.includes('Ahri'), 'Ahri Q2 puntual no es asesina de dive');
  assert.ok(!ahriZoeDive.responsibleChampions.includes('Zoe'), 'Zoe E puntual no es asesina de dive');

  const tankObjControl = identifyTeamWinConditions(
    teamFromPairs([['Ornn', 'TOP'], ['Sejuani', 'JUNGLE'], ['Maokai', 'MID'], ['Braum', 'ADC'], ['Leona', 'SUPPORT']]),
    teamFromPairs([['Garen', 'TOP']])
  ).find(w => w.winCondition === 'OBJECTIVE_CONTROL')!;
  assert.equal(tankObjControl.realizable, false, '%HP base de tanques puros no otorga DPS sostenido a Barón/Dragón');
  assert.ok(tankObjControl.limitations.some(l => l.includes('Barón/Dragón')));

  // 2f. Canales ofensivos (Vel'Koz, Miss Fortune, Nunu) vs canales defensivos/single-target (Janna, Caitlyn, Poppy, Shen)
  assert.equal(hasOffensiveWomboChanneledUlt(getCanonicalChampionIR('Velkoz')), true);
  assert.equal(hasOffensiveWomboChanneledUlt(getCanonicalChampionIR('MissFortune')), true);
  assert.equal(hasOffensiveWomboChanneledUlt(getCanonicalChampionIR('Nunu')), true);
  assert.equal(hasOffensiveWomboChanneledUlt(getCanonicalChampionIR('Janna')), false);
  const velkozDefChannel = structuredClone(getCanonicalChampionIR('Velkoz'));
  velkozDefChannel.abilities.R.channeling.isDefensiveChannel = {
    value: true,
    status: 'VERIFIED',
    confidence: 'HIGH',
    sources: [{ sourceId: 'CURATED_MODELS', version: 'test', ref: 'synthetic_test', method: 'probe' }],
  };
  assert.equal(hasOffensiveWomboChanneledUlt(velkozDefChannel), false);
  assert.equal(hasOffensiveWomboChanneledUlt(getCanonicalChampionIR('Caitlyn')), false);
  assert.equal(hasOffensiveWomboChanneledUlt(getCanonicalChampionIR('Poppy')), false);
  assert.equal(hasOffensiveWomboChanneledUlt(getCanonicalChampionIR('Shen')), false);

  if (!isWorkerSubCheck) {
    console.log('✓ 15 regresiones de alcance por habilidad y semántica mecánica verificadas');
  }

  // -------------------------------------------------------------------------
  // 3. Capacidad multi-amenaza, doble función y no doble conteo
  // -------------------------------------------------------------------------
  const poppySoloProtect = identifyTeamWinConditions(
    teamFromPairs([['Ornn', 'TOP'], ['Poppy', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Brand', 'SUPPORT']]),
    teamFromPairs([['Camille', 'TOP'], ['Vi', 'JUNGLE'], ['Zed', 'MID']])
  ).find(w => w.winCondition === 'PROTECT_THE_HYPERCARRY')!;
  assert.equal(poppySoloProtect.realizable, false, 'Un único anti-dash (Poppy W) no cubre 3 divers sin otra capa real');
  assert.ok(
    poppySoloProtect.limitations.some(l => l.includes('Un único enfriamiento anti-dash')),
    `Debe reportar límite de capacidad multi-dive: ${JSON.stringify(poppySoloProtect.limitations)}`
  );

  const poppyPlusLulu = identifyTeamWinConditions(
    teamFromPairs([['Ornn', 'TOP'], ['Poppy', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Lulu', 'SUPPORT']]),
    teamFromPairs([['Camille', 'TOP'], ['Vi', 'JUNGLE'], ['Zed', 'MID']])
  ).find(w => w.winCondition === 'PROTECT_THE_HYPERCARRY')!;
  assert.equal(poppyPlusLulu.realizable, true, 'Poppy + Lulu sí cubren a Jinx frente a multi-dive');

  const pokeSinglePeel = identifyTeamWinConditions(
    teamFromPairs([['Jayce', 'TOP'], ['Nidalee', 'JUNGLE'], ['Xerath', 'MID'], ['Ezreal', 'ADC'], ['Janna', 'SUPPORT']]),
    teamFromPairs([['Camille', 'TOP'], ['Nocturne', 'JUNGLE'], ['Zed', 'MID'], ['Ekko', 'SUPPORT']])
  ).find(w => w.winCondition === 'POKE_SIEGE')!;
  assert.equal(pokeSinglePeel.realizable, false, 'POKE_SIEGE con <=1 herramienta de peel colapsa frente a >=3 divers');
  assert.ok(pokeSinglePeel.limitations.some(l => l.includes('Una única herramienta de pelado')));

  const evalAntiDouble = evaluateCompositionValue({
    allyTeam: teamFromPairs([['Ornn', 'TOP'], ['Poppy', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Lulu', 'SUPPORT']]),
    enemyTeam: teamFromPairs([['Camille', 'TOP'], ['Vi', 'JUNGLE'], ['Zed', 'MID'], ['Kaisa', 'ADC'], ['Nautilus', 'SUPPORT']]),
  });
  const acceptedIds = evalAntiDouble.trace.filter(t => t.accepted).map(t => t.mechanicalEventId);
  assert.equal(acceptedIds.length, new Set(acceptedIds).size, 'No debe existir doble conteo de eventos aceptados en el ledger');

  if (!isWorkerSubCheck) {
    console.log('✓ Capacidad multi-amenaza, POKE_SIEGE y cero doble conteo verificados');
  }

  // -------------------------------------------------------------------------
  // 4. DraftBoardIR, propagación end-to-end e incertidumbre (UNKNOWN != false)
  // -------------------------------------------------------------------------
  // 4a. Draft parcial con slots abiertos: nunca asume déficit irreversible de ADC o falta de winCon
  const partialDraft = makeDraft(
    [['Sejuani', 'JUNGLE'], ['Braum', 'SUPPORT']],
    [['Garen', 'TOP'], ['Ahri', 'MID']],
    6
  );
  const partialBoard = compileDraftBoardIR(partialDraft);
  const partialSys = evaluateWinConditionSystem(
    teamFromPairs([['Sejuani', 'JUNGLE'], ['Braum', 'SUPPORT']]),
    teamFromPairs([['Garen', 'TOP'], ['Ahri', 'MID']]),
    { boardIR: partialBoard, allySide: 'BLUE' }
  );
  assert.ok(
    !partialSys.conflicts.some(c => c.id.startsWith('ENGAGE_WITHOUT_DAMAGE_FOLLOWUP_')),
    'Con ADC/slots abiertos en DraftBoardIR parcial no debe penalizar falta de carry ADC'
  );
  assert.ok(
    !partialSys.conflicts.some(c => c.id.startsWith('NO_REALIZABLE_WIN_CONDITION_')),
    'Con draft parcial no debe emitir NO_REALIZABLE_WIN_CONDITION'
  );

  // 4b. Propagación real de boardIR: mismo input de participantes (roleConfirmed=false), distinto DraftBoardIR
  // Escenario A: 4 roles ya cerrados -> boardIR determina a Jinx como ADC unívoco -> FRONT_TO_BACK sí ve carry a distancia
  const closedNonAdcDraft = makeDraft(
    [['Ornn', 'TOP'], ['Vi', 'JUNGLE'], ['Orianna', 'MID'], ['Braum', 'SUPPORT']],
    [['Garen', 'TOP'], ['LeeSin', 'JUNGLE'], ['Syndra', 'MID'], ['Ashe', 'ADC'], ['Lulu', 'SUPPORT']],
    18
  );
  closedNonAdcDraft.bluePicks[3] = { championId: 'Jinx', role: 'MID', isAssigned: false }; // role sin confirmar en campo legacy
  const boardJinxDetermined = compileDraftBoardIR(closedNonAdcDraft);
  const ambiguousParticipants = [
    { championId: 'Ornn', role: 'TOP' as Role, roleConfirmed: true },
    { championId: 'Vi', role: 'JUNGLE' as Role, roleConfirmed: true },
    { championId: 'Orianna', role: 'MID' as Role, roleConfirmed: true },
    { championId: 'Braum', role: 'SUPPORT' as Role, roleConfirmed: true },
    { championId: 'Jinx', role: 'TOP' as Role, roleConfirmed: false },
  ];
  const enemy5 = teamFromPairs([
    ['Garen', 'TOP'], ['LeeSin', 'JUNGLE'], ['Syndra', 'MID'], ['Ashe', 'ADC'], ['Lulu', 'SUPPORT'],
  ]);
  const evWithBoard = evaluateCompositionValue({
    allyTeam: ambiguousParticipants,
    enemyTeam: enemy5,
    boardIR: boardJinxDetermined,
    allySide: 'BLUE',
  });
  assert.ok(
    evWithBoard.realizableWinConditions.includes('FRONT_TO_BACK_TEAMFIGHT'),
    'Cuando boardIR resuelve a Jinx (isAssigned=false) a ADC porque solo queda ADC abierto, FRONT_TO_BACK debe activarse mediante propagación real'
  );

  // Prueba directa de propagación boardIR en evaluateCompositionValue:
  // Modificar openRoles / emptySlotUncertainty en un DraftBoardIR clonado (con la misma lista de participantes [Malphite, Sejuani, Braum, Nautilus])
  // debe controlar si ENGAGE_WITHOUT_DAMAGE_FOLLOWUP se dispara o no, demostrando que compositionValueEngine reenvía boardIR a evaluateWinConditionSystem.
  const tankOnly4 = teamFromPairs([
    ['Malphite', 'TOP'], ['Sejuani', 'JUNGLE'], ['Braum', 'SUPPORT'], ['Nautilus', 'MID'],
  ]);
  const openBoard = compileDraftBoardIR(
    makeDraft([['Malphite', 'TOP'], ['Sejuani', 'JUNGLE'], ['Nautilus', 'MID'], ['Braum', 'SUPPORT']], [['Garen', 'TOP'], ['Ashe', 'ADC']], 12)
  );
  const closedSimBoard: DraftBoardIR = {
    ...openBoard,
    blue: {
      ...openBoard.blue,
      openRoles: [],
      emptySlotUncertainty: { ...openBoard.blue.emptySlotUncertainty, emptySlotCount: 0, hasEmptySlots: false },
    },
  };
  const evOpenBoard = evaluateCompositionValue({ allyTeam: tankOnly4, enemyTeam: enemy5, boardIR: openBoard, allySide: 'BLUE' });
  const evClosedBoard = evaluateCompositionValue({ allyTeam: tankOnly4, enemyTeam: enemy5, boardIR: closedSimBoard, allySide: 'BLUE' });
  assert.ok(
    !evOpenBoard.trace.some(t => t.accepted && t.mechanicalEventId.startsWith('ENGAGE_WITHOUT_DAMAGE_FOLLOWUP_')),
    'Con ADC aún abierto en boardIR, evaluateCompositionValue no debe disparar ENGAGE_WITHOUT_DAMAGE_FOLLOWUP'
  );
  assert.ok(
    evClosedBoard.trace.some(t => t.accepted && t.mechanicalEventId.startsWith('ENGAGE_WITHOUT_DAMAGE_FOLLOWUP_')),
    'Si boardIR indica 0 slots abiertos, evaluateCompositionValue debe propagar boardIR a evaluateWinConditionSystem y disparar ENGAGE_WITHOUT_DAMAGE_FOLLOWUP'
  );

  // 4c. Propagación en recommendDecision/explain y computeTeamStrategicState (ambos lados BLUE y RED)
  const partialDecisionDraft = makeDraft(
    [['Ornn', 'TOP'], ['Vi', 'JUNGLE'], ['Orianna', 'MID'], ['Lulu', 'SUPPORT']],
    [['KSante', 'TOP'], ['Viego', 'JUNGLE'], ['Ahri', 'MID'], ['Nautilus', 'SUPPORT']],
    17,
    'BLUE'
  );
  const recExplain = recommendDecision(partialDecisionDraft, resolveRoster(), {
    overrides: { maxDepth: 1, rootCandidates: 3 },
  });
  assert.ok(
    recExplain.best?.explanation && Array.isArray(recExplain.best.explanation.pros) && typeof recExplain.best.explanation.main === 'string',
    'recommendDecision/explain debe ejecutar con propagación de DraftBoardIR en draft parcial'
  );
  const stratRed = computeTeamStrategicState({
    allyTeam: teamFromPairs([['KSante', 'TOP'], ['Viego', 'JUNGLE'], ['Ahri', 'MID'], ['Nautilus', 'SUPPORT']]),
    enemyTeam: teamFromPairs([['Ornn', 'TOP'], ['Vi', 'JUNGLE'], ['Orianna', 'MID'], ['Lulu', 'SUPPORT']]),
    side: 'RED',
    draft: partialDecisionDraft,
    boardIR: partialBoard,
  });
  assert.ok(stratRed.winConditions.length > 0 && Boolean(stratRed.identity.primaryIdentity));

  // 4d. UNKNOWN != false en campos canónicos vía canonicalById clonado
  const clonedMap = new Map<string, CanonicalChampionIR>();
  const jinxUnknown = structuredClone(getCanonicalChampionIR('Jinx'));
  jinxUnknown.attackProfile.isMeleeBase = {
    value: 'UNKNOWN',
    status: 'UNKNOWN',
    confidence: 'NONE',
    sources: [],
  };
  jinxUnknown.attackProfile.isMeleeTeamfight = {
    value: 'UNKNOWN',
    status: 'UNKNOWN',
    confidence: 'NONE',
    sources: [],
  };
  clonedMap.set('Jinx', jinxUnknown);
  const f2bWithUnknownJinx = identifyTeamWinConditions(
    teamFromPairs([['Ornn', 'TOP'], ['Poppy', 'JUNGLE'], ['Zed', 'MID'], ['Jinx', 'ADC'], ['Lulu', 'SUPPORT']]),
    enemy5,
    { canonicalById: clonedMap }
  ).find(w => w.winCondition === 'PROTECT_THE_HYPERCARRY')!;
  assert.equal(
    f2bWithUnknownJinx.realizable,
    false,
    'Con isMeleeTeamfight=UNKNOWN, UNKNOWN nunca puede coerccionarse silenciosamente a false en PROTECT_THE_HYPERCARRY'
  );

  if (!isWorkerSubCheck) {
    console.log('✓ DraftBoardIR, propagación real en compositionValueEngine/explain/strategicState y UNKNOWN!=false verificados');
  }

  // -------------------------------------------------------------------------
  // 5. Pruebas de propiedades y metamórficas
  // -------------------------------------------------------------------------
  // 5a. Invarianza por permutación del orden de participantes
  const baseTeam = teamFromPairs([
    ['Ornn', 'TOP'], ['Poppy', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Lulu', 'SUPPORT'],
  ]);
  const permutedTeam = [baseTeam[4], baseTeam[2], baseTeam[0], baseTeam[3], baseTeam[1]];
  const baseSys = evaluateWinConditionSystem(baseTeam, enemy5);
  const permSys = evaluateWinConditionSystem(permutedTeam, [...enemy5].reverse());
  assert.deepEqual(
    baseSys.plans.map(p => [p.winCondition, p.realizable, p.score]),
    permSys.plans.map(p => [p.winCondition, p.realizable, p.score]),
    'Permutar el orden de participantes no debe cambiar winConditions ni scores'
  );

  // 5b. Metamórfica de habilidad aislada vía canonicalById (activar/desactivar protectsAllies en Morgana E frente a LOCKDOWN)
  const morgNormal = identifyTeamWinConditions(
    teamFromPairs([['Garen', 'TOP'], ['Vi', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Morgana', 'SUPPORT']]),
    teamFromPairs([['Blitzcrank', 'SUPPORT'], ['Malzahar', 'MID'], ['Mordekaiser', 'TOP']])
  ).find(w => w.winCondition === 'PROTECT_THE_HYPERCARRY')!;
  const noProtectMap = new Map<string, CanonicalChampionIR>();
  const morgNoAlly = structuredClone(getCanonicalChampionIR('Morgana'));
  morgNoAlly.abilities.E.ccProtection.protectsAllies = {
    value: false,
    status: 'VERIFIED',
    confidence: 'HIGH',
    sources: [{ sourceId: 'CURATED_MODELS', version: 'test', ref: 'synthetic_mutation', method: 'probe' }],
  };
  noProtectMap.set('Morgana', morgNoAlly);
  const morgWithoutAllyE = identifyTeamWinConditions(
    teamFromPairs([['Garen', 'TOP'], ['Vi', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Morgana', 'SUPPORT']]),
    teamFromPairs([['Blitzcrank', 'SUPPORT'], ['Malzahar', 'MID'], ['Mordekaiser', 'TOP']]),
    { canonicalById: noProtectMap }
  ).find(w => w.winCondition === 'PROTECT_THE_HYPERCARRY')!;
  assert.ok(
    morgNormal.score > morgWithoutAllyE.score,
    `Desactivar protectsAllies en Morgana E debe reducir PROTECT_THE_HYPERCARRY frente a LOCKDOWN (${morgNormal.score} > ${morgWithoutAllyE.score})`
  );

  if (!isWorkerSubCheck) {
    console.log('✓ Propiedades metamórficas (permutación + mutación de habilidad por canonicalById) verificadas');
  }
}

runAllAssertions();

if (isWorkerSubCheck) {
  process.exit(0);
}

// ---------------------------------------------------------------------------
// 6. Mutation Testing aislado en os.tmpdir() (11 mutantes reales de producción)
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
    id: 'M4_1_CHAMPION_WIDE_UNSTOPPABLE',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Generalizar cualquier unstoppable de cast puntual (Ornn W) a hasSustainedCCImmunity en getEnemyBypassProfileFromIR',
    find: '  return {\n    hasSustainedCCImmunity: hasSustainedCCImmunity(ir),',
    replace: '  return {\n    hasSustainedCCImmunity: hasSustainedCCImmunity(ir) || hasAnyUnstoppableAbility(ir),',
  },
  {
    id: 'M4_2_BLINK_AS_STOPPABLE_DASH',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Tratar BLINK puro (Ezreal E) como dash interrumpible en hasStoppablePhysicalDash',
    find: 'export function hasStoppablePhysicalDash(ir: CanonicalChampionIR): boolean {\n  const mob = ir.abilityMobilitySummary;',
    replace: 'export function hasStoppablePhysicalDash(ir: CanonicalChampionIR): boolean {\n  if (hasBlinkAbility(ir)) return true;\n  const mob = ir.abilityMobilitySummary;',
  },
  {
    id: 'M4_3_ALL_DASHES_UNSTOPPABLE_FROM_ONE',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Promover una sola R imparable (Vi R) a hasAllDashesUnstoppable global',
    find: 'export function hasAllDashesUnstoppable(ir: CanonicalChampionIR): boolean {\n  return isFieldTrue(ir.abilityMobilitySummary.hasAllDashesUnstoppable);\n}',
    replace: 'export function hasAllDashesUnstoppable(ir: CanonicalChampionIR): boolean {\n  return hasAnyUnstoppableAbility(ir);\n}',
  },
  {
    id: 'M4_4_SELF_SHIELD_AS_ALLY_RESCUE',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Ignorar protectsAllies en hasAllySpellShield (trata Sivir E como escudo de hechizos aliado)',
    find: '      isFieldTrue(ab.ccProtection.protectsAllies)\n    );\n  });\n}',
    replace: '      true\n    );\n  });\n}',
  },
  {
    id: 'M4_5_CLEANSE_AS_BURST_RESCUE',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Tratar CLEANSE (Milio R) como invulnerabilidad/rescate letal contra burst en hasAllyDiveRescueAbility',
    find: 'export function hasAllyDiveRescueAbility(ir: CanonicalChampionIR): boolean {\n  if (isFieldTrue(ir.survivability.allyRescue)) return true;\n  return hasAllyInvulnerabilityAbility(ir) || hasAllyDeathPreventionAbility(ir);\n}',
    replace: 'export function hasAllyDiveRescueAbility(ir: CanonicalChampionIR): boolean {\n  if (isFieldTrue(ir.survivability.allyRescue)) return true;\n  return hasAllyInvulnerabilityAbility(ir) || hasAllyDeathPreventionAbility(ir) || hasCleanseAbility(ir);\n}',
  },
  {
    id: 'M4_6_RAW_TRUE_AS_DIVE_THREAT',
    fileRel: 'src/utils/compositionWinConditions.ts',
    description: 'Permitir dealsTrue puntual (Ahri Q2 / Zoe E) como amenaza de DIVE_ASSASSINATION',
    find: '      isFieldTrue(ir.damageProfile.delayedExecute) ||\n      isFieldTrue(ir.damageProfile.trueDamageThreat) ||',
    replace: '      isFieldTrue(ir.damageProfile.dealsTrue) ||\n      isFieldTrue(ir.damageProfile.delayedExecute) ||\n      isFieldTrue(ir.damageProfile.trueDamageThreat) ||',
  },
  {
    id: 'M4_7_UNLIMITED_SINGLE_ANTIDASH',
    fileRel: 'src/utils/compositionWinConditions.ts',
    description: 'Eliminar límite de capacidad multi-dive sobre un único anti-dash (Poppy W)',
    find: '      diveThreat &&\n      diveThreat.enemies.length >= 2 &&\n      allyZonePeelers.length === 1 &&\n      allyHardDivePeelers.length === 0',
    replace: '      false &&\n      diveThreat &&\n      diveThreat.enemies.length >= 2 &&\n      allyZonePeelers.length === 1 &&\n      allyHardDivePeelers.length === 0',
  },
  {
    id: 'M4_8_NO_BOARD_IR_FORWARDING_WCS',
    fileRel: 'src/utils/compositionValueEngine.ts',
    description: 'Dejar de propagar boardIR hacia evaluateWinConditionSystem en compositionValueEngine.ts',
    find: '    const wcSys = evaluateWinConditionSystem(own, opp, {\n      boardIR,\n      allySide: own === allySquad ? allySide : enemySide,\n    });',
    replace: '    const wcSys = evaluateWinConditionSystem(own, opp, {\n      allySide: own === allySquad ? allySide : enemySide,\n    });',
  },
  {
    id: 'M4_9_UNKNOWN_COERCE_TO_FALSE',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Coerccionar UNKNOWN a false silenciosamente dentro de isFieldFalse',
    find: 'export function isFieldFalse(field: SourcedField<boolean> | undefined): boolean {\n  return field !== undefined && field.value === false;\n}',
    replace: 'export function isFieldFalse(field: SourcedField<boolean> | undefined): boolean {\n  return field !== undefined && field.value !== true;\n}',
  },
  {
    id: 'M4_10_TANK_PCT_HP_AS_EPIC_DPS',
    fileRel: 'src/utils/compositionWinConditions.ts',
    description: 'Permitir %HP base de tanques puros como DPS sostenido a Barón/Dragón en OBJECTIVE_CONTROL',
    find: '  const sustainedObjectiveDps = allySquad.filter(\n    a =>\n      isPrimaryRangeCarryLike(a.ir) ||\n      isFieldTrue(a.ir.damageProfile.sustainedAntiTank) ||\n      isDeployableSustainedZoneMage(a.ir)\n  );',
    replace: '  const sustainedObjectiveDps = allySquad.filter(\n    a =>\n      isPrimaryRangeCarryLike(a.ir) ||\n      isFieldTrue(a.ir.damageProfile.sustainedAntiTank) ||\n      isFieldTrue(a.ir.damageProfile.percentMaxHp) ||\n      isDeployableSustainedZoneMage(a.ir)\n  );',
  },
  {
    id: 'M4_11_DEFENSIVE_CHANNEL_IN_WOMBO',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Omitir exclusión de canales defensivos (Janna R) en hasOffensiveWomboChanneledUlt',
    find: '  if (isFieldTrue(r.channeling.isDefensiveChannel)) return false;',
    replace: '  if (false && isFieldTrue(r.channeling.isDefensiveChannel)) return false;',
  },
  {
    id: 'M4_12_IGNORE_BLINK_ZONE_BYPASS',
    fileRel: 'src/utils/compositionWinConditions.ts',
    description: 'Omitir bypass.hasBlinks en enemyZoneBypassers de ZONE_CONTROL',
    find: '.filter(({ bypass }) => bypass.hasBlinks || bypass.hasSustainedCCImmunity);',
    replace: '.filter(({ bypass }) => bypass.hasSustainedCCImmunity);',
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

console.log(`\n--- Running ${MUTANTS.length} Isolated M4 Production Mutations (os.tmpdir) ---`);
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-m4-mut-'));
try {
  copyDirRecursive(path.resolve('src'), path.join(tmpRoot, 'src'));
  copyDirRecursive(path.resolve('scripts'), path.join(tmpRoot, 'scripts'));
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
        [path.resolve('node_modules/tsx/dist/cli.mjs'), 'scripts/test_composition_win_conditions_m4.ts', '--run-assertions-only'],
        { cwd: tmpRoot, stdio: 'pipe', timeout: 25000 }
      );
      throw new Error(`Mutant SURVIVED: ${m.id} (${m.description})`);
    } catch (err: any) {
      if (err?.message?.startsWith('Mutant SURVIVED:')) throw err;
      killed++;
      const dt = Math.round(performance.now() - t0);
      const errLine = String(err?.stderr ?? '')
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
// 7. AFTER Performance & Search Cache Benchmarks (idénticos a BEFORE)
// ---------------------------------------------------------------------------
console.log('\n--- AFTER Benchmarks M4 ---');
clearCanonicalCache();
const benchAlly = teamFromPairs([
  ['Ornn', 'TOP'], ['Vi', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Lulu', 'SUPPORT'],
]);
const benchEnemy = teamFromPairs([
  ['KSante', 'TOP'], ['Viego', 'JUNGLE'], ['Veigar', 'MID'], ['Sivir', 'ADC'], ['Poppy', 'SUPPORT'],
]);

const tWcCold = performance.now();
identifyTeamWinConditions(benchAlly, benchEnemy);
const wcColdMs = +(performance.now() - tWcCold).toFixed(3);

const tWcWarm = performance.now();
identifyTeamWinConditions(benchAlly, benchEnemy);
const wcWarmMs = +(performance.now() - tWcWarm).toFixed(3);

const tWc100 = performance.now();
for (let i = 0; i < 100; i++) identifyTeamWinConditions(benchAlly, benchEnemy);
const wc100Ms = +(performance.now() - tWc100).toFixed(3);

const tWcs100 = performance.now();
for (let i = 0; i < 100; i++) evaluateWinConditionSystem(benchAlly, benchEnemy);
const wcs100Ms = +(performance.now() - tWcs100).toFixed(3);

const tComp20 = performance.now();
for (let i = 0; i < 20; i++) evaluateCompositionValue({ allyTeam: benchAlly, enemyTeam: benchEnemy, lightweight: false });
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
let sSeed = 20261203;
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

assert.equal(statsAfter.compilations, statsBefore.compilations, 'Cero recompilaciones por nodo durante recommendDecision');
console.log(
  'AFTER Benchmarks:',
  JSON.stringify({
    wcCold: wcColdMs,
    wcWarm: wcWarmMs,
    wc100: wc100Ms,
    wcs100: wcs100Ms,
    comp20: comp20Ms,
    recMs,
    compilationsDelta: statsAfter.compilations - statsBefore.compilations,
    cacheHitsDelta: statsAfter.hits - statsBefore.hits,
    coveredChampions: OFFICIAL_173_CHAMPIONS.length,
  })
);
console.log('Milestone 4 compositionWinConditions verification suite OK.');
