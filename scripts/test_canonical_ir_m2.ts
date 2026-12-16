/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Stage 2, Milestone 2 Verification, Mutation & Performance Suite:
 * - DraftBoardIR (partial/complete, roles, empty slots, uncertainty, versionGuard)
 * - Migrated deriver.ts consumer on CanonicalChampionIR (all 7 mechanical domains)
 * - Downstream evaluator.ts mechanicalAssessment consistency
 * - 3 targeted Milestone 2 consumer mutations (isolated in os.tmpdir())
 * - Performance & cache-invalidation benchmarks
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';

import {
  clearCanonicalCache,
  compileDraftBoardIR,
  getCanonicalCacheStats,
  getCanonicalChampionIR,
  isChampionProvenAbsent,
  isRoleProvenAbsent,
  isThreatProvenAbsent,
  type CanonicalChampionIR,
} from '../src/engines/canonical';
import {
  assessCanonicalProtectionVsThreat,
  clearInteractionDeriverCache,
  evaluateCanonicalPair,
  evaluatePair,
  scanBoardInteractions,
  scanDraftBoardInteractions,
} from '../src/engines/interactions';
import { recommendDecision } from '../src/engines/decision';
import { mechanicalAssessment } from '../src/engines/decision/evaluator';
import type { DraftSlot, DraftState, Role, Side } from '../src/types';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`✓ ${name}`);
}

function makeDraft(opts: {
  bluePicks?: Array<Partial<DraftSlot>>;
  redPicks?: Array<Partial<DraftSlot>>;
  blueBans?: string[];
  redBans?: string[];
  turnIndex?: number;
  playerSide?: Side;
  fearlessLockedIds?: string[];
}): DraftState {
  const defaultRoles: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
  const fillSide = (arr: Array<Partial<DraftSlot>> = []): DraftSlot[] =>
    defaultRoles.map((r, idx) => {
      const item = arr[idx];
      return {
        championId: item?.championId ?? null,
        role: item?.role !== undefined ? item.role : item?.championId ? r : null,
        isAssigned: item?.isAssigned !== undefined ? item.isAssigned : Boolean(item?.championId),
        pickNumber: item?.pickNumber,
        typicalRoles: item?.typicalRoles,
        actor: item?.actor,
      };
    });
  return {
    bluePicks: fillSide(opts.bluePicks),
    redPicks: fillSide(opts.redPicks),
    blueBans: opts.blueBans ?? ['', '', '', '', ''],
    redBans: opts.redBans ?? ['', '', '', '', ''],
    turnIndex: opts.turnIndex ?? 0,
    playerSide: opts.playerSide ?? 'BLUE',
    fearlessLockedIds: opts.fearlessLockedIds,
  };
}

// 1. Source-of-Truth & Hygiene Assertions
check('deriver.ts no importa registros heredados ni hardcodea nombres de campeones', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src/engines/interactions/deriver.ts'), 'utf8');
  assert.ok(!src.includes("from './abilityModels'"), 'deriver.ts no debe importar ./abilityModels');
  assert.ok(!src.includes('getAbilityModels'), 'deriver.ts no debe usar getAbilityModels');
  assert.ok(!src.includes('factsOf('), 'deriver.ts no debe usar factsOf');
  assert.ok(!src.includes('CAPABILITY_REGISTRY'), 'deriver.ts no debe importar CAPABILITY_REGISTRY');
  assert.ok(!src.includes('ALL_173_ABILITY_PROFILES'), 'deriver.ts no debe importar ALL_173_ABILITY_PROFILES');
  assert.ok(src.includes("from '../canonical'"), 'deriver.ts debe consumir ../canonical');

  const lower = src.toLowerCase();
  const forbiddenIds = [
    'poppy', 'veigar', 'alistar', 'fiora', 'yasuo', 'malphite', 'briar', 'anivia',
    'ornn', 'warwick', 'olaf', 'kassadin', 'ezreal', 'morgana', 'sivir', 'malzahar', 'kayle', 'taric',
  ];
  for (const id of forbiddenIds) {
    assert.ok(!lower.includes(id), `deriver.ts contiene referencia prohibida a campeón: ${id}`);
  }
});

// 2. DraftBoardIR Verification
check('DraftBoardIR: tablero vacío nunca prueba ausencia de campeón, rol ni amenaza', () => {
  const empty = makeDraft({ turnIndex: 0 });
  const board = compileDraftBoardIR(empty);
  assert.equal(board.phase, 'BANS_1');
  assert.equal(board.isPartialDraft, true);
  assert.equal(board.isComplete, false);
  assert.equal(board.blue.filledCount, 0);
  assert.equal(board.blue.emptySlotCount, 5);
  assert.equal(board.red.emptySlotCount, 5);
  assert.equal(board.blue.emptySlotUncertainty.canProveChampionAbsent, false);
  assert.equal(board.blue.emptySlotUncertainty.canProveRoleAbsent, false);
  assert.equal(board.blue.emptySlotUncertainty.canProveThreatAbsent, false);
  assert.equal(board.red.emptySlotUncertainty.canProveThreatAbsent, false);

  assert.equal(isChampionProvenAbsent(board, 'RED', 'Malphite'), false);
  assert.equal(isRoleProvenAbsent(board, 'RED', 'TOP'), false);
  assert.equal(isThreatProvenAbsent(board, 'RED', c => c.crowdControlSummary.knockup.value === true), false);

  assert.equal(board.versionGuard.empiricalTargetPatch, '26.23');
  assert.equal(board.versionGuard.dataDragonVersion, '16.24.1');
  assert.equal(board.versionGuard.capabilityRegistryVersion, '16.19.1');
  assert.equal(board.versionGuard.patchDriftDetected, true);
  assert.equal(board.versionGuard.incompatibleVersionsSilentMergePrevented, true);
});

check('DraftBoardIR: distingue confirmados vs hipótesis flex/no confirmadas vs UNKNOWN y respeta bans/Fearless', () => {
  const partial = makeDraft({
    bluePicks: [
      { championId: 'Poppy', role: 'TOP', isAssigned: true, pickNumber: 1, actor: 'USER' },
      { championId: 'Orianna', role: 'MID', isAssigned: true, pickNumber: 2, actor: 'USER' },
    ],
    redPicks: [
      { championId: 'Karma', role: null, isAssigned: false, pickNumber: 1, actor: 'OPPONENT' },
      { championId: 'Maokai', role: null, isAssigned: false, pickNumber: 2, actor: 'OPPONENT' },
    ],
    blueBans: ['Olaf', 'Vi', ''],
    redBans: ['Azir', '', ''],
    fearlessLockedIds: ['Aatrox'],
    turnIndex: 10,
    playerSide: 'BLUE',
  });
  const board = compileDraftBoardIR(partial);
  assert.equal(board.phase, 'PICKS_1');
  assert.equal(board.isPartialDraft, true);
  assert.equal(board.blue.epistemicSummary.confirmedRoleCount, 2);
  assert.equal(board.blue.emptySlotCount, 3);
  assert.equal(board.red.epistemicSummary.confirmedRoleCount, 0);
  assert.equal(board.red.epistemicSummary.plausibleRoleHypothesisCount, 2);
  assert.equal(board.red.unconfirmedRolesCount, 2);
  assert.ok(board.red.flexHypotheses.length === 2);
  assert.equal(board.uncertainty.opponentSide, 'RED');
  assert.equal(board.uncertainty.opponentFuturePicksCount, 3);
  assert.equal(board.uncertainty.opponentUnresolvedRolesCount, 2);

  // Olaf (banned) and Aatrox (fearless) and Poppy (on Blue) ARE proven absent from Red
  assert.equal(isChampionProvenAbsent(board, 'RED', 'Olaf'), true);
  assert.equal(isChampionProvenAbsent(board, 'RED', 'Aatrox'), true);
  assert.equal(isChampionProvenAbsent(board, 'RED', 'Poppy'), true);
  // Available unpicked champion is NEVER proven absent while Red has 3 empty slots
  assert.equal(isChampionProvenAbsent(board, 'RED', 'Malphite'), false);
  assert.equal(isRoleProvenAbsent(board, 'RED', 'SUPPORT'), false);
  assert.equal(isThreatProvenAbsent(board, 'RED', c => c.abilityMobilitySummary.hasAnyStoppableDash.value === true), false);
});

check('DraftBoardIR: tablero 5v5 completo sí permite cerrar ausencia de campeón/amenaza sin ocultar flex no asignado', () => {
  const full = makeDraft({
    bluePicks: [
      { championId: 'Poppy', role: 'TOP', isAssigned: true },
      { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true },
      { championId: 'Orianna', role: 'MID', isAssigned: true },
      { championId: 'Jinx', role: 'ADC', isAssigned: true },
      { championId: 'Thresh', role: 'SUPPORT', isAssigned: true },
    ],
    redPicks: [
      { championId: 'Ornn', role: 'TOP', isAssigned: true },
      { championId: 'Vi', role: 'JUNGLE', isAssigned: true },
      { championId: 'Azir', role: 'MID', isAssigned: true },
      { championId: 'Ezreal', role: 'ADC', isAssigned: true },
      { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true },
    ],
    blueBans: ['Aatrox', 'Maokai', 'Rumble', 'Yone', 'Leona'],
    redBans: ['Ahri', 'Sejuani', 'Viktor', 'Caitlyn', 'Braum'],
    turnIndex: 20,
  });
  const board = compileDraftBoardIR(full);
  assert.equal(board.phase, 'COMPLETO');
  assert.equal(board.isComplete, true);
  assert.equal(board.isPartialDraft, false);
  assert.equal(board.red.emptySlotUncertainty.canProveChampionAbsent, true);
  assert.equal(board.red.emptySlotUncertainty.canProveThreatAbsent, true);
  assert.equal(isChampionProvenAbsent(board, 'RED', 'Kassadin'), true);
  assert.equal(isChampionProvenAbsent(board, 'RED', 'Ornn'), false);
  assert.equal(isThreatProvenAbsent(board, 'RED', c => c.abilityMobilitySummary.hasSustainedCCImmunity.value === true), true);
  assert.equal(isThreatProvenAbsent(board, 'RED', c => c.abilityMobilitySummary.stoppableDashKeys.value !== 'UNKNOWN' && c.abilityMobilitySummary.stoppableDashKeys.value.length > 0), false);
});

// 3. Migrated Consumer Mechanical Domain Verification
check('Ornn W (UNSTOPPABLE_DURING_CAST sin dash) vs Ornn E/R (DASH interceptable por Poppy W)', () => {
  const inter = evaluatePair('Poppy', 'Ornn', 'ENEMY').relevant.filter(
    i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO'
  );
  const abilitiesCaught = inter.map(i => i.abilityB);
  assert.ok(abilitiesCaught.some(a => a.includes('(E)')), 'Poppy W debe interceptar Ornn E');
  assert.ok(abilitiesCaught.some(a => a.includes('(R)')), 'Poppy W debe interceptar Ornn R');
  assert.ok(!abilitiesCaught.some(a => a.includes('(W)')), 'Poppy W NO debe marcar Ornn W como dash interceptado');

  const assess = assessCanonicalProtectionVsThreat(getCanonicalChampionIR('Ornn'), getCanonicalChampionIR('Poppy'));
  assert.equal(assess.hasSustainedCCImmunity, false);
  assert.deepEqual(assess.unstoppableCastKeys, ['W']);
  assert.deepEqual(assess.interceptedDashKeys, ['E', 'R']);
});

check('Vi R (UNSTOPPABLE_CHARGE) vs Vi Q (DASH interceptable por Poppy W)', () => {
  const inter = evaluatePair('Poppy', 'Vi', 'ENEMY').relevant.filter(
    i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO'
  );
  const abilitiesCaught = inter.map(i => i.abilityB);
  assert.ok(abilitiesCaught.some(a => a.includes('(Q)')), 'Poppy W debe interceptar Vi Q');
  assert.ok(!abilitiesCaught.some(a => a.includes('(R)')), 'Poppy W NO debe interceptar Vi R (UNSTOPPABLE_CHARGE)');

  const assess = assessCanonicalProtectionVsThreat(getCanonicalChampionIR('Vi'), getCanonicalChampionIR('Poppy'));
  assert.equal(assess.hasSustainedCCImmunity, false);
  assert.deepEqual(assess.immuneDashOrChargeKeys, ['R']);
  assert.deepEqual(assess.interceptedDashKeys, ['Q']);
});

check('Fiora W (SPELL_PARRY puntual) vs Fiora Q (DASH interceptable)', () => {
  const parries = evaluatePair('Fiora', 'Veigar', 'ENEMY').relevant.filter(i => i.kind === 'PARADA_DE_CONTROL');
  assert.ok(parries.length >= 1, 'Fiora W debe generar PARADA_DE_CONTROL contra Veigar');
  assert.ok(parries.every(i => i.abilityA.includes('(W)')), 'Solo Fiora W realiza parada de control, nunca Q');

  const poppyVsFiora = evaluatePair('Poppy', 'Fiora', 'ENEMY').relevant;
  assert.ok(poppyVsFiora.some(i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO' && i.abilityB.includes('(Q)')));
  assert.ok(poppyVsFiora.every(i => i.tier >= 3), 'Fiora Q (confianza baja) no puede producir tier <= 2');
});

check('Warwick R (UNSTOPPABLE_CHARGE) vs Warwick Q (DASH interceptable)', () => {
  const inter = evaluatePair('Poppy', 'Warwick', 'ENEMY').relevant.filter(
    i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO'
  );
  assert.ok(inter.some(i => i.abilityB.includes('(Q)')), 'Poppy W debe interceptar Warwick Q');
  assert.ok(!inter.some(i => i.abilityB.includes('(R)')), 'Poppy W NO debe interceptar Warwick R');

  // El tramo imparable de Warwick R protege durante el cast, mientras Q queda desprotegida
  const assess = assessCanonicalProtectionVsThreat(getCanonicalChampionIR('Warwick'), getCanonicalChampionIR('Poppy'));
  assert.deepEqual(assess.unstoppableChargeKeys, ['R']);
  assert.deepEqual(assess.interceptedDashKeys, ['Q']);
  assert.equal(assess.hasSustainedCCImmunity, false);
});

check('Olaf R (TOTAL_IMMUNITY sostenida) distinto de imparabilidad puntual (Ornn/Vi/Warwick)', () => {
  const olaf = getCanonicalChampionIR('Olaf');
  const ornn = getCanonicalChampionIR('Ornn');
  const vi = getCanonicalChampionIR('Vi');
  assert.equal(olaf.abilityMobilitySummary.hasSustainedCCImmunity.value, true);
  assert.deepEqual(olaf.abilityMobilitySummary.sustainedCCImmunityKeys.value, ['R']);
  assert.equal(ornn.abilityMobilitySummary.hasSustainedCCImmunity.value, false);
  assert.equal(vi.abilityMobilitySummary.hasSustainedCCImmunity.value, false);

  const assessOlaf = assessCanonicalProtectionVsThreat(olaf, getCanonicalChampionIR('Malzahar'));
  assert.equal(assessOlaf.hasSustainedCCImmunity, true);
  assert.deepEqual(assessOlaf.sustainedCCImmunityKeys, ['R']);
});

check('Separación estricta: spell shield (aliado vs propio vs pasivo), invulnerabilidad, intargetabilidad e inmunidad sostenida', () => {
  const morgana = assessCanonicalProtectionVsThreat(getCanonicalChampionIR('Morgana'), getCanonicalChampionIR('Malzahar'));
  assert.deepEqual(morgana.allySpellShieldKeys, ['E']);
  assert.deepEqual(morgana.selfOnlySpellShieldKeys, []);
  assert.equal(morgana.hasSustainedCCImmunity, false);

  const sivir = assessCanonicalProtectionVsThreat(getCanonicalChampionIR('Sivir'), getCanonicalChampionIR('Malzahar'));
  assert.deepEqual(sivir.selfOnlySpellShieldKeys, ['E']);
  assert.deepEqual(sivir.allySpellShieldKeys, []);
  assert.equal(sivir.hasSustainedCCImmunity, false);

  const malz = assessCanonicalProtectionVsThreat(getCanonicalChampionIR('Malzahar'), getCanonicalChampionIR('Kassadin'));
  assert.deepEqual(malz.passiveAbsorptionKeys, ['P']);
  assert.equal(malz.hasSustainedCCImmunity, false);

  const kayle = assessCanonicalProtectionVsThreat(getCanonicalChampionIR('Kayle'), getCanonicalChampionIR('Malzahar'));
  assert.deepEqual(kayle.invulnerabilityKeys, ['R']);
  assert.equal(kayle.hasSustainedCCImmunity, false);

  const fizz = assessCanonicalProtectionVsThreat(getCanonicalChampionIR('Fizz'), getCanonicalChampionIR('Poppy'));
  assert.deepEqual(fizz.untargetabilityKeys, ['E']);
  assert.deepEqual(fizz.interceptedDashKeys, ['Q']);
  assert.equal(fizz.hasSustainedCCImmunity, false);
});

check('Dash vs Blink: Poppy W intercepta Alistar W y Ekko E híbrido, pero NUNCA Kassadin R ni Ezreal E', () => {
  assert.ok(
    evaluatePair('Poppy', 'Alistar', 'ENEMY').relevant.some(
      i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO' && i.abilityB.includes('(W)')
    )
  );
  assert.ok(
    evaluatePair('Poppy', 'Ekko', 'ENEMY').relevant.some(
      i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO' && i.abilityB.includes('(E)')
    ),
    'Ekko E (BLINK+DASH) debe seguir siendo interceptable'
  );
  assert.equal(
    evaluatePair('Poppy', 'Kassadin', 'ENEMY').relevant.filter(i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO').length,
    0,
    'Kassadin R es BLINK puro'
  );
  assert.equal(
    evaluatePair('Poppy', 'Ezreal', 'ENEMY').relevant.filter(i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO').length,
    0,
    'Ezreal E es BLINK puro'
  );
});

check('Interrupción de canalizaciones vs SILENCE: Kassadin Q corta Malzahar R sin emitir SILENCE falso', () => {
  const kassVsMalz = evaluatePair('Kassadin', 'Malzahar', 'ENEMY').relevant;
  assert.ok(
    kassVsMalz.some(i => i.kind === 'INTERRUPCION_DE_CANALIZACION' && i.abilityA.includes('(Q)') && i.abilityB.includes('(R)'))
  );
  const kassQ = getCanonicalChampionIR('Kassadin').abilities.Q;
  assert.ok(kassQ.crowdControlApplied.states.value !== 'UNKNOWN' && !kassQ.crowdControlApplied.states.value.includes('SILENCE'));

  // Soraka E tiene SILENCE pero NO interruptsEnemyChannel dedicado -> no fabrica INTERRUPCION_DE_CANALIZACION dedicada
  const sorakaVsMalz = evaluatePair('Soraka', 'Malzahar', 'ENEMY').relevant;
  assert.equal(sorakaVsMalz.filter(i => i.kind === 'INTERRUPCION_DE_CANALIZACION').length, 0);
});

check('Preservación estricta de UNKNOWN y CONFLICTING sin coerción silenciosa a false ni tier 1/2', () => {
  // Caso real con discrepancia CONFLICTING (Orianna R + Yasuo R)
  const oriYas = evaluatePair('Orianna', 'Yasuo', 'ALLY').relevant.find(i => i.kind === 'HABILITACION_AEREA');
  assert.ok(oriYas && oriYas.tier >= 3 && oriYas.layer === 'INFERENCIA_MECANICA');

  // Caso sintético con displacement UNKNOWN y estado CONFLICTING sobre clones canónicos
  const baseA = structuredClone(getCanonicalChampionIR('Alistar'));
  const baseB = structuredClone(getCanonicalChampionIR('Veigar'));
  baseA.abilities.W.crowdControlApplied.displacement = {
    value: { kind: 'PUSH', direction: 'UNKNOWN', distance: 'UNKNOWN', sourceDashesToTarget: true },
    status: 'CONFLICTING',
    confidence: 'LOW',
    sources: baseA.abilities.W.crowdControlApplied.displacement.sources,
    conflicts: [{ fieldPath: 'abilities.W.crowdControlApplied.displacement', sources: [], resolutionRule: 'Dirección en disputa entre fuentes' }],
  };
  baseB.abilities.E.zone = {
    ...baseB.abilities.E.zone,
    status: 'CONFLICTING',
    conflicts: [{ fieldPath: 'abilities.E.zone', sources: [], resolutionRule: 'Duración pendiente de confirmación' }],
  };
  const res = evaluateCanonicalPair(baseA, baseB, 'ALLY').relevant.find(i => i.kind === 'DESPLAZAMIENTO_A_BORDE');
  assert.ok(res, 'Debe preservar interacción en forma de hipótesis');
  assert.ok(res!.tier >= 4, `Dirección UNKNOWN debe degradar a tier 4, recibido ${res!.tier}`);
  assert.equal(res!.layer, 'INFERENCIA_MECANICA');
  assert.ok(res!.limitations.some(l => /Conflicto de fuentes/i.test(l)));

  // Si un campo booleano clave pasa a UNKNOWN, no se afirma presencia ni ausencia falsa
  const unknownDasher = structuredClone(getCanonicalChampionIR('Ornn'));
  unknownDasher.abilities.E.mobility.interruptibleByAntiDash = {
    value: 'UNKNOWN',
    status: 'UNKNOWN',
    confidence: 'NONE',
    sources: [],
    notes: ['Sin datos confirmados'],
  };
  const assessUnk = assessCanonicalProtectionVsThreat(unknownDasher, getCanonicalChampionIR('Poppy'));
  assert.ok(assessUnk.interceptedDashKeys.includes('R') && !assessUnk.interceptedDashKeys.includes('E'));
});

check('Drafts parciales, inversión Azul/Rojo, permutación de orden y consumidor downstream mechanicalAssessment', () => {
  const partialBlue = makeDraft({
    bluePicks: [
      { championId: 'Poppy', role: 'TOP', isAssigned: true },
      { championId: 'Orianna', role: 'MID', isAssigned: true },
    ],
    redPicks: [
      { championId: 'Ornn', role: null, isAssigned: false },
      { championId: 'Yasuo', role: null, isAssigned: false },
    ],
    turnIndex: 10,
    playerSide: 'BLUE',
  });
  const partialRed = makeDraft({
    bluePicks: partialBlue.redPicks,
    redPicks: partialBlue.bluePicks,
    turnIndex: 10,
    playerSide: 'RED',
  });
  const permutedBlue = makeDraft({
    bluePicks: [partialBlue.bluePicks[1], partialBlue.bluePicks[0]],
    redPicks: [partialBlue.redPicks[1], partialBlue.redPicks[0]],
    turnIndex: 10,
    playerSide: 'BLUE',
  });

  const scanB = scanDraftBoardInteractions(compileDraftBoardIR(partialBlue), 'BLUE', { max: 20 });
  const scanR = scanDraftBoardInteractions(compileDraftBoardIR(partialRed), 'RED', { max: 20 });
  const scanP = scanDraftBoardInteractions(compileDraftBoardIR(permutedBlue), 'BLUE', { max: 20 });

  assert.equal(scanB.strategicImportance, scanR.strategicImportance);
  assert.equal(scanB.strategicImportance, scanP.strategicImportance);
  assert.deepEqual(scanB.relevant.map(x => x.id).sort(), scanP.relevant.map(x => x.id).sort());
  assert.equal(scanB.partialBoardUncertainty.canProveEnemyThreatAbsent, false);
  assert.equal(scanB.partialBoardUncertainty.enemyEmptySlots, 3);
  assert.equal(scanB.partialBoardUncertainty.enemyUnresolvedRoles, 2);

  // Downstream consumer: evaluator.mechanicalAssessment mantiene simetría exacta suma cero
  const mechBlue = mechanicalAssessment(partialBlue, 'BLUE');
  const mechRed = mechanicalAssessment(partialBlue, 'RED');
  assert.equal(+(mechBlue.net + mechRed.net).toFixed(6), 0);
});

// 4. Milestone 2 Consumer Mutation Tests (isolated os.tmpdir())
interface M2MutantSpec {
  id: string;
  description: string;
  apply: (src: string) => string;
}

const M2_MUTANTS: M2MutantSpec[] = [
  {
    id: 'M2_CONSUMER_GLOBAL_IMMUNITY',
    description: 'Trata cualquier UNSTOPPABLE_DURING_CAST o carga imparable en el kit como inmunidad global en canonicalEnemyRules.',
    apply: src => {
      const target = `  const bHasStoppableDash =\n    b.mobility.interruptibleByAntiDash.value === true &&`;
      assert.ok(src.includes(target), 'Target anchor missing for M2_CONSUMER_GLOBAL_IMMUNITY');
      return src.replace(
        target,
        `  const kitHasAnyUnstoppable = ALL_ABILITY_KEYS.some(k => isProtectedFromDirectStop(irB.abilities[k].ccProtection.kind.value));\n  const bHasStoppableDash =\n    !kitHasAnyUnstoppable && b.mobility.interruptibleByAntiDash.value === true &&`
      );
    },
  },
  {
    id: 'M2_CONSUMER_BLINK_AS_DASH',
    description: 'Trata BLINK puro como dash interceptable por zonas anti-dash en canonicalEnemyRules.',
    apply: src => {
      const target = `    b.mobility.interruptibleByAntiDash.value === true &&\n    bMobKinds.some(k => k === 'DASH' || k === 'TERRAIN_LEAP') &&`;
      assert.ok(src.includes(target), 'Target anchor missing for M2_CONSUMER_BLINK_AS_DASH');
      return src.replace(
        target,
        `    (b.mobility.interruptibleByAntiDash.value === true || bMobKinds.includes('BLINK')) &&\n    bMobKinds.some(k => k === 'DASH' || k === 'TERRAIN_LEAP' || k === 'BLINK') &&`
      );
    },
  },
  {
    id: 'M2_CONSUMER_ABILITY_SCOPE_LOSS',
    description: 'Pierde el alcance por habilidad en assessCanonicalProtectionVsThreat dejando que UNSTOPPABLE puntual proteja dashes no imparables.',
    apply: src => {
      const target = `  const interceptedDashKeys = atkAntiDashKeys.length > 0 ? stoppableDashKeys : [];`;
      assert.ok(src.includes(target), 'Target anchor missing for M2_CONSUMER_ABILITY_SCOPE_LOSS');
      return src.replace(
        target,
        `  const interceptedDashKeys = atkAntiDashKeys.length > 0 && unstoppableCastKeys.length === 0 ? stoppableDashKeys : [];`
      );
    },
  },
];

function runM2Mutations() {
  const repoRoot = process.cwd();
  const tsxBin = path.join(repoRoot, 'node_modules/.bin/tsx');
  for (const mut of M2_MUTANTS) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-m2-mutant-'));
    try {
      fs.cpSync(path.join(repoRoot, 'src'), path.join(tmpDir, 'src'), { recursive: true });
      fs.cpSync(path.join(repoRoot, 'scripts'), path.join(tmpDir, 'scripts'), { recursive: true });
      fs.copyFileSync(path.join(repoRoot, 'package.json'), path.join(tmpDir, 'package.json'));
      fs.copyFileSync(path.join(repoRoot, 'tsconfig.json'), path.join(tmpDir, 'tsconfig.json'));
      fs.symlinkSync(path.join(repoRoot, 'node_modules'), path.join(tmpDir, 'node_modules'), 'dir');
      fs.symlinkSync(path.join(repoRoot, 'public'), path.join(tmpDir, 'public'), 'dir');

      const deriverPath = path.join(tmpDir, 'src/engines/interactions/deriver.ts');
      const orig = fs.readFileSync(deriverPath, 'utf8');
      const mutated = mut.apply(orig);
      assert.notEqual(mutated, orig, `Mutant ${mut.id} did not modify deriver.ts`);
      fs.writeFileSync(deriverPath, mutated);

      let killed = false;
      let reason = '';
      try {
        execFileSync(tsxBin, ['scripts/test_canonical_ir_m2.ts', '--no-mutations'], {
          cwd: tmpDir,
          stdio: 'pipe',
          timeout: 30000,
        });
      } catch (err: unknown) {
        killed = true;
        const e = err as { stderr?: Buffer; stdout?: Buffer };
        reason = String(e.stderr || e.stdout || '').trim().split('\n').slice(0, 3).join(' | ');
      }
      assert.ok(killed, `Mutante ${mut.id} SOBREVIVIÓ a la suite M2`);
      passed++;
      console.log(`✓ KILLED ${mut.id}: ${reason.slice(0, 140)}`);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
}

// 5. Performance & Caching Benchmarks
check('Benchmarks de rendimiento y cero recompilación por nodo de búsqueda', () => {
  clearCanonicalCache();
  clearInteractionDeriverCache();

  const boardDraft = makeDraft({
    bluePicks: [
      { championId: 'Poppy', role: 'TOP', isAssigned: true },
      { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true },
      { championId: 'Orianna', role: 'MID', isAssigned: true },
    ],
    redPicks: [
      { championId: 'Ornn', role: 'TOP', isAssigned: true },
      { championId: 'Vi', role: 'JUNGLE', isAssigned: true },
      { championId: 'Azir', role: 'MID', isAssigned: true },
    ],
    blueBans: ['Aatrox', 'Maokai', 'Rumble'],
    redBans: ['Sejuani', 'Viktor', 'Nautilus'],
    turnIndex: 12,
    playerSide: 'BLUE',
  });

  const coldBoardStart = performance.now();
  const coldBoard = compileDraftBoardIR(boardDraft);
  const coldBoardMs = performance.now() - coldBoardStart;
  const coldStats = getCanonicalCacheStats();

  const warmBoardStart = performance.now();
  for (let i = 0; i < 100; i++) compileDraftBoardIR(boardDraft);
  const warmBoardMs = (performance.now() - warmBoardStart) / 100;
  const afterWarmBoardStats = getCanonicalCacheStats();
  assert.equal(afterWarmBoardStats.compilations, coldStats.compilations, 'compileDraftBoardIR en caliente debe tener 0 recompilaciones');

  // Lookup O(1) overhead
  const lookStart = performance.now();
  for (let i = 0; i < 1000; i++) getCanonicalChampionIR('Poppy');
  const lookupUs = ((performance.now() - lookStart) * 1000) / 1000;

  // Cold & warm deriver timings
  const pairs: Array<[string, string]> = [
    ['Poppy', 'Ornn'], ['Poppy', 'Vi'], ['Poppy', 'Alistar'], ['Poppy', 'Kassadin'], ['Poppy', 'Ekko'],
    ['Fiora', 'Morgana'], ['Malzahar', 'Kassadin'], ['Kayle', 'MasterYi'], ['Veigar', 'Tristana'], ['Anivia', 'Vayne'],
  ];
  const dCold0 = performance.now();
  for (const [a, b] of pairs) evaluatePair(a, b, 'ENEMY');
  scanDraftBoardInteractions(coldBoard, 'BLUE');
  const dColdMs = performance.now() - dCold0;

  const dWarm0 = performance.now();
  for (let i = 0; i < 100; i++) {
    for (const [a, b] of pairs) evaluatePair(a, b, 'ENEMY');
    scanBoardInteractions(['Poppy', 'Orianna', 'Jinx', 'Thresh', 'LeeSin'], ['Ornn', 'Vi', 'Yasuo', 'Ezreal', 'Nautilus']);
  }
  const dWarmMs = performance.now() - dWarm0;

  // Repeated minimax recommendDecision: 0 recompilations once relevant pool is cached
  const m0 = performance.now();
  recommendDecision(boardDraft);
  const mFirstMs = performance.now() - m0;
  const statsAfterFirstSearch = getCanonicalCacheStats();

  const m1 = performance.now();
  recommendDecision(boardDraft);
  const mSecondMs = performance.now() - m1;
  const statsAfterSecondSearch = getCanonicalCacheStats();

  assert.equal(
    statsAfterSecondSearch.compilations,
    statsAfterFirstSearch.compilations,
    'Segunda llamada repetida a recommendDecision debe tener 0 recompilations de CanonicalChampionIR'
  );
  assert.ok(statsAfterFirstSearch.compilations <= 173, 'Compilaciones totales nunca exceden el corpus');

  // Cache invalidation check
  clearCanonicalCache();
  assert.equal(getCanonicalCacheStats().size, 0);
  getCanonicalChampionIR('Poppy');
  assert.equal(getCanonicalCacheStats().compilations, 1);

  console.log(
    'Benchmark Summary:',
    JSON.stringify({
      coldBoardMs: +coldBoardMs.toFixed(3),
      warmBoardPerCallMs: +warmBoardMs.toFixed(4),
      warmLookupPerCallUs: +lookupUs.toFixed(3),
      coldDeriverMs: +dColdMs.toFixed(3),
      warmDeriver100xMs: +dWarmMs.toFixed(3),
      recommendDecisionColdMs: +mFirstMs.toFixed(2),
      recommendDecisionWarmMs: +mSecondMs.toFixed(2),
      compilationsAfterSearch1: statsAfterFirstSearch.compilations,
      compilationsAfterSearch2: statsAfterSecondSearch.compilations,
      cacheHitsAfterSearch2: statsAfterSecondSearch.hits,
    })
  );
});

if (!process.argv.includes('--no-mutations')) {
  runM2Mutations();
}

console.log(`\nMilestone 2 verification suite OK (${passed} checks passed).`);
