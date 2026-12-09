/**
 * Suite de auditoría transversal del motor global de Draftmaster (Categorías A–E):
 *
 *   A. Viabilidad posicional unificada y equilibrio global de 5 roles
 *   B. Modo Guiado / vs IA: ambigüedad flex temprana, estrechamiento, variedad, maestría acotada, cero hindsight
 *   C. Taxonomía mecánica (CLEANSE vs KNOCKUP vs CC_IMMUNITY vs DAMAGE_REDUCTION vs UNSTOPPABLE), trazabilidad/provenance, cero hardcodes
 *   D. Descomposición de sinergias (`synergyBreakdown`), `metrics` por candidato, cero doble conteo, invarianza espejo y determinismo
 *   E. Convergencia cross-mode, regresión UI "Pick 20" (`resolveTeamPickNumber`), trazabilidad `DraftTimelineEvent`, `buildBoardStateAtTurn`, `autoFillRandomDraft`
 *
 * Ejecutar: npx tsx scripts/test_audit_global_engine.ts
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  ALL_ROLES,
  getRoleViabilityAssessment,
  resolveTeamRoleAssignmentsWithSummary,
} from '../src/utils/championRoles';
import {
  getViableRolesForChampion,
  reconcileGuidedAiRoles,
  resolveOptimalTeamRoles,
} from '../src/utils/dynamicRoleResolver';
import {
  applyAction,
  buildCompetitiveState,
  getActiveTurn,
  resolveRoster,
  resolveSideRoleConstraints,
} from '../src/engines/decision/draftModel';
import { recommendDecision, buildTacticalView } from '../src/engines/decision';
import { realizedValue } from '../src/engines/decision/evaluator';
import {
  analyzeCompositionDeterministic,
  evaluateBanDeterministic,
  evaluateDraftDeterministic,
  generateDraftLearningSummaryDeterministic,
  getBuilderRecommendationsDeterministic,
  sanitizeCompetitiveProse,
  simulateAiTurnDeterministic,
} from '../src/engines/autonomousDraftEngine';
import { computeTeamStrategicState } from '../src/engines/strategicStateEngine';
import { evaluateAllMechanicalInteractions } from '../src/utils/mechanicalInteractions';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import { evaluateDuoLaneValue } from '../src/utils/laneValueEngine';
import { detectTeamWinConditions } from '../src/utils/relationshipEngine';
import { edgeLabel } from '../src/utils/edgeLabel';
import { getDirectionalRangeShift } from '../src/utils/laneDirectionalShifts';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import { getChampionLaneProfile } from '../src/utils/championLaneProfiles';
import {
  CANONICAL_SCENARIO_ARCHETYPES,
  createPristineTacticalScenario,
} from '../src/utils/scenarioValidationEngine';
import { autoFillRandomDraft } from '../src/utils/autoFillDraft';
import {
  appendTimelineEvent,
  computeSlotRoleConfidence,
  resolveTeamPickNumber,
  syncTimelineFinalRoles,
} from '../src/utils/draftTimeline';
import { buildBoardStateAtTurn, buildContextualBanAnalysis, evaluateContextualBan } from '../src/utils/banEvaluationEngine';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import type { DraftSlot, DraftState, DraftTimelineEvent, Role } from '../src/types';

let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`✓ ${name}`);
};

const champById = (id: string) => {
  const c = OFFICIAL_173_CHAMPIONS.find((x) => x.id.toLowerCase() === id.toLowerCase());
  assert.ok(c, `Champion not found: ${id}`);
  return c;
};

const emptySlots = (): DraftSlot[] =>
  ALL_ROLES.map((role) => ({ championId: null, role, isAssigned: false }));

const makeState = (
  blue: Partial<Record<Role, string | { id: string; assigned?: boolean }>> = {},
  red: Partial<Record<Role, string | { id: string; assigned?: boolean }>> = {},
  turnIndex = 0
): DraftState => {
  const buildSide = (spec: typeof blue): DraftSlot[] =>
    ALL_ROLES.map((role) => {
      const entry = spec[role];
      if (!entry) return { championId: null, role, isAssigned: false };
      if (typeof entry === 'string') return { championId: entry, role, isAssigned: true };
      return { championId: entry.id, role, isAssigned: entry.assigned !== false };
    });
  return {
    bluePicks: buildSide(blue),
    redPicks: buildSide(red),
    blueBans: [],
    redBans: [],
    turnIndex,
    playerSide: 'BLUE',
  };
};

// =========================================================================
// CATEGORÍA A: Viabilidad posicional unificada y equilibrio 5 roles
// =========================================================================
check('A1: Karma JUNGLE es no viable o estructuralmente costosa; Gragas conserva TOP/JUNGLE viables y Poppy/Diana son VIABLE_FLEX', () => {
  const karmaJg = getRoleViabilityAssessment('Karma', 'JUNGLE');
  assert.ok(
    karmaJg.tier === 'NON_VIABLE' || karmaJg.tier === 'STRUCTURALLY_COSTLY',
    `Karma JUNGLE debe ser NON_VIABLE/STRUCTURALLY_COSTLY, recibido ${karmaJg.tier}`
  );
  const gragasRoles = getViableRolesForChampion('Gragas');
  assert.ok(gragasRoles.includes('TOP') && gragasRoles.includes('JUNGLE'), `Gragas roles: ${gragasRoles.join('/')}`);
  assert.notEqual(getRoleViabilityAssessment('Gragas', 'TOP').tier, 'NON_VIABLE');
  assert.notEqual(getRoleViabilityAssessment('Gragas', 'JUNGLE').tier, 'NON_VIABLE');
  assert.equal(getRoleViabilityAssessment('Poppy', 'TOP').tier, 'VIABLE_FLEX');
  assert.equal(getRoleViabilityAssessment('Poppy', 'JUNGLE').tier, 'VIABLE_FLEX');
});

check('A2: Multi-flex (Diana, Jayce, Quinn, Ambessa, Sylas) y contrato off-meta (Varus MID, Karma MID, Syndra TOP)', () => {
  const diana = getViableRolesForChampion('Diana');
  assert.ok(diana.includes('TOP') && diana.includes('MID') && diana.includes('JUNGLE'), `Diana: ${diana.join('/')}`);

  const jayce = getViableRolesForChampion('Jayce');
  assert.ok(jayce.includes('TOP') && jayce.includes('MID') && jayce.includes('JUNGLE'), `Jayce: ${jayce.join('/')}`);

  const quinn = getViableRolesForChampion('Quinn');
  assert.ok(quinn.includes('TOP') && quinn.includes('ADC'), `Quinn: ${quinn.join('/')}`);

  assert.equal(getRoleViabilityAssessment('Varus', 'MID').tier, 'OFF_META_PLAYABLE');
  assert.equal(getRoleViabilityAssessment('Karma', 'MID').tier, 'OFF_META_PLAYABLE');
  assert.equal(getRoleViabilityAssessment('Syndra', 'TOP').tier, 'OFF_META_PLAYABLE');
});

check('A3: getRoleViabilityAssessment expone trazabilidad empírica (structuralScore, empiricalShare, empiricalSample, empiricalSource)', () => {
  const a = getRoleViabilityAssessment('Ahri', 'MID');
  assert.equal(typeof a.structuralScore, 'number');
  assert.ok(a.empiricalSource === 'PRO' || a.empiricalSource === 'LADDER_MASTER_PLUS' || a.empiricalSource === 'STRUCTURAL');
  assert.ok(typeof a.empiricalSample === 'number');
});

check('A4: Equilibrio global 5-roles en tablero vacío, incompleto, disputado (Diana+Quinn+Jayce) y resumen de conflicto', () => {
  const emptyRes = resolveOptimalTeamRoles(emptySlots(), emptySlots());
  assert.equal(Object.keys(emptyRes.assignmentByChamp).length, 0);
  assert.equal(emptyRes.confidence, 100);
  assert.equal(emptyRes.conflictType, 'NONE');

  const contestedSlots: DraftSlot[] = [
    { championId: 'Diana', role: 'MID', isAssigned: false, actor: 'OPPONENT' },
    { championId: 'Quinn', role: 'TOP', isAssigned: false, actor: 'OPPONENT' },
    { championId: 'Jayce', role: 'JUNGLE', isAssigned: false, actor: 'OPPONENT' },
    { championId: null, role: 'ADC', isAssigned: false },
    { championId: null, role: 'SUPPORT', isAssigned: false },
  ];
  const opt = resolveOptimalTeamRoles(contestedSlots, emptySlots());
  const assignedRoles = Object.values(opt.assignmentByChamp);
  assert.equal(assignedRoles.length, 3);
  assert.equal(new Set(assignedRoles).size, 3);
  assert.ok(typeof opt.confidence === 'number' && opt.confidence >= 0 && opt.confidence <= 100);
  assert.ok(['NONE', 'CONTESTED_ROLE', 'NO_VIABLE_ROLE', 'UNCONFIRMED_FLEX'].includes(opt.conflictType));
  assert.ok(Object.keys(opt.slotHypotheses).length === 3);

  const legacySummary = resolveTeamRoleAssignmentsWithSummary(contestedSlots, false);
  assert.equal(new Set(legacySummary.assignments.map((a) => a.assignedRole)).size, 5);
});

// =========================================================================
// CATEGORÍA B: Modo Guiado / vs IA y restricciones de rol sin hindsight
// =========================================================================
check('B1: Flex temprano preserva ambigüedad (isAssigned=false) y se estrecha determinísticamente al fijar otros roles', () => {
  const slots: DraftSlot[] = [
    { championId: 'Diana', role: 'JUNGLE', isAssigned: false, actor: 'OPPONENT' },
    { championId: null, role: 'TOP', isAssigned: false },
    { championId: null, role: 'MID', isAssigned: false },
    { championId: null, role: 'ADC', isAssigned: false },
    { championId: null, role: 'SUPPORT', isAssigned: false },
  ];
  const early = reconcileGuidedAiRoles(slots, emptySlots(), false);
  assert.equal(early.slots.find((s) => s.championId === 'Diana')!.isAssigned, false);

  const narrowedSlots: DraftSlot[] = [
    { championId: 'Diana', role: 'JUNGLE', isAssigned: false, actor: 'OPPONENT' },
    { championId: 'LeeSin', role: 'JUNGLE', isAssigned: false, actor: 'OPPONENT' },
    { championId: 'Orianna', role: 'MID', isAssigned: false, actor: 'OPPONENT' },
    { championId: null, role: 'ADC', isAssigned: false },
    { championId: null, role: 'SUPPORT', isAssigned: false },
  ];
  const late = reconcileGuidedAiRoles(narrowedSlots, emptySlots(), false);
  const dianaLate = late.slots.find((s) => s.championId === 'Diana')!;
  assert.equal(dianaLate.role, 'TOP');
  assert.equal(dianaLate.isAssigned, true);
});

check('B2: resolveSideRoleConstraints mantiene multi-candidato en picks sin confirmar y bloquea slots confirmados', () => {
  const slots: DraftSlot[] = [
    { championId: 'Quinn', role: 'TOP', isAssigned: false, actor: 'OPPONENT' },
    { championId: 'Jinx', role: 'ADC', isAssigned: true, actor: 'OPPONENT' },
    { championId: null, role: 'JUNGLE', isAssigned: false },
    { championId: null, role: 'MID', isAssigned: false },
    { championId: null, role: 'SUPPORT', isAssigned: false },
  ];
  const constraints = resolveSideRoleConstraints(slots);
  const quinnC = constraints.find((c) => c.championId === 'Quinn')!;
  assert.ok(!quinnC.possibleRoles.includes('ADC'), 'ADC confirmado para Jinx debe excluirse para Quinn');
  assert.ok(quinnC.possibleRoles.includes('TOP'));
});

check('B3: simulateAiTurnDeterministic produce picks estratégicos válidos con variedad calibrada (sin colapsar siempre al mismo campeón)', () => {
  const draftState = makeState({ TOP: 'Garen' }, {}, 7); // turno 7 = RED PICK 1
  const picks = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const res = simulateAiTurnDeterministic(draftState, OFFICIAL_173_CHAMPIONS, {
      preferredRoles: ['MID', 'TOP'],
      comfortChampions: ['Yasuo', 'Yone'],
      autoBanChampions: [],
    });
    assert.ok(res.championId, 'AI debe devolver championId válido');
    assert.ok(res.intendedRole && ALL_ROLES.includes(res.intendedRole), 'AI debe devolver intendedRole válido');
    picks.add(res.championId);
  }
  assert.ok(picks.size >= 2, `IA debe mostrar variedad calibrada entre picks competitivos, obtuvo: ${[...picks].join(', ')}`);
});

check('B4: Hindsight check — recommendDecision con rival ambiguo coincide en ignorar roles ocultos frente a permutar el rol oculto', () => {
  const roster = resolveRoster();
  const stA = makeState({}, { TOP: { id: 'Diana', assigned: false } }, 6);
  const stB = makeState({}, { MID: { id: 'Diana', assigned: false } }, 6);
  const rA = recommendDecision(stA, roster, { preset: 'RAPIDO', onlyRoles: ['MID'] });
  const rB = recommendDecision(stB, roster, { preset: 'RAPIDO', onlyRoles: ['MID'] });
  assert.equal(rA.best?.action.championId, rB.best?.action.championId);
  assert.equal(rA.best?.searchValue, rB.best?.searchValue);
});

// =========================================================================
// CATEGORÍA C: Taxonomía mecánica, CLEANSE vs KNOCKUP, Provenance, Cero hardcodes
// =========================================================================
check('C1: Alistar R (CLEANSE + DAMAGE_REDUCTION) NO genera CLEANSE_COUNTER ni CC_IMMUNITY_COUNTER contra knockups (XinZhao/Aatrox/Poppy)', () => {
  const alistar = champById('Alistar');
  for (const enemyId of ['XinZhao', 'Aatrox', 'Poppy']) {
    const enemy = champById(enemyId);
    const inters = evaluateAllMechanicalInteractions(alistar, enemy, 'ENEMY');
    assert.ok(
      !inters.some((i) => i.interactionType === 'CLEANSE_COUNTER' || i.interactionType === 'CC_IMMUNITY_COUNTER'),
      `Alistar vs ${enemyId} no debe afirmar inmunidad/cleanse contra KNOCKUP`
    );
  }
});

check('C2: Olaf R (TOTAL_IMMUNITY) sí genera CC_IMMUNITY_COUNTER contra knockups/CC con provenance Verified Mechanical', () => {
  const olaf = champById('Olaf');
  const alistar = champById('Alistar');
  const inters = evaluateAllMechanicalInteractions(olaf, alistar, 'ENEMY');
  const ccImm = inters.find((i) => i.interactionType === 'CC_IMMUNITY_COUNTER');
  assert.ok(ccImm, 'Olaf R debe generar CC_IMMUNITY_COUNTER frente a Alistar');
  assert.equal(ccImm.mechanicalClass, 'CC_IMMUNITY');
  assert.equal(ccImm.provenance, 'Verified Mechanical');
  assert.equal(ccImm.confidence, 'HIGH');
  assert.equal(ccImm.evidenceWeight, 1.0);
});

check('C3: Alistar R contra ráfaga/ejecución (Zed) separa DAMAGE_REDUCTION_MITIGATION con limitaciones explícitas', () => {
  const alistar = champById('Alistar');
  const zed = champById('Zed');
  const inters = evaluateAllMechanicalInteractions(alistar, zed, 'ENEMY');
  const dr = inters.find((i) => i.interactionType === 'DAMAGE_REDUCTION_MITIGATION');
  assert.ok(dr, 'Alistar R vs Zed debe reportar DAMAGE_REDUCTION_MITIGATION');
  assert.equal(dr.mechanicalClass, 'DAMAGE_REDUCTION');
  assert.ok(Array.isArray(dr.limitations) && dr.limitations.length >= 1);
  assert.ok(dr.limitations.some((l) => /KNOCKUP|derribos/i.test(l)));
});

check('C4: Reglas mecánicas libres de nombres de campeón en deriver.ts y textFacts.ts', () => {
  const bannedNames = ['alistar', 'xinzhao', 'aatrox', 'poppy', 'ornn', 'karma', 'gragas'];
  for (const file of ['src/engines/interactions/deriver.ts', 'src/engines/knowledge/textFacts.ts']) {
    const content = fs.readFileSync(file, 'utf8').toLowerCase();
    for (const name of bannedNames) {
      assert.ok(!content.includes(name), `${file} contiene referencia hardcodeada a ${name}`);
    }
  }
});

// =========================================================================
// CATEGORÍA D: Sinergias, CandidateMetricBreakdown, Mirror e Idempotencia
// =========================================================================
check('D1: evaluateCompositionValue devuelve synergyBreakdown consistente con sumas de shift, sin doble conteo', () => {
  const blueTeam = [
    { championId: 'Malphite', role: 'TOP' as const },
    { championId: 'LeeSin', role: 'JUNGLE' as const },
    { championId: 'Yasuo', role: 'MID' as const },
    { championId: 'Jinx', role: 'ADC' as const },
    { championId: 'Lulu', role: 'SUPPORT' as const },
  ];
  const redTeam = [
    { championId: 'Ornn', role: 'TOP' as const },
    { championId: 'Sejuani', role: 'JUNGLE' as const },
    { championId: 'Orianna', role: 'MID' as const },
    { championId: 'Ashe', role: 'ADC' as const },
    { championId: 'Braum', role: 'SUPPORT' as const },
  ];
  const comp = evaluateCompositionValue({ allyTeam: blueTeam, enemyTeam: redTeam });
  assert.ok(comp.synergyBreakdown, 'synergyBreakdown debe estar presente');
  const b = comp.synergyBreakdown!;
  for (const k of [
    'laneSynergy',
    'jungleLaneSynergy',
    'globalCompSynergy',
    'teamfightSynergy',
    'carryProtection',
    'engageFollowUp',
    'objectiveControl',
    'damageBalance',
    'antiSynergyPenalty',
    'winConditionSupport',
  ] as const) {
    assert.equal(typeof b[k], 'number', `synergyBreakdown.${k} debe ser numérico`);
  }
  assert.ok(b.engageFollowUp > 0 || b.teamfightSynergy > 0, 'Malphite+Yasuo debe activar engageFollowUp/teamfightSynergy');
  assert.ok(b.carryProtection > 0, 'Lulu+Jinx debe activar carryProtection');

  // Invarianza espejo y simetría suma 100
  const mirror = evaluateCompositionValue({ allyTeam: blueTeam, enemyTeam: blueTeam });
  assert.equal(mirror.compositionValue, 50);
  const rev = evaluateCompositionValue({ allyTeam: redTeam, enemyTeam: blueTeam });
  assert.equal(comp.compositionValue + rev.compositionValue, 100);
});

check('D2: recommendDecision adjunta CandidateMetricBreakdown (metrics) en best y alternatives y es determinista', () => {
  const roster = resolveRoster();
  const st = makeState({ TOP: 'Malphite' }, { MID: 'Ahri' }, 8);
  const r1 = recommendDecision(st, roster, { preset: 'RAPIDO', onlyRoles: ['MID'] });
  const r2 = recommendDecision(st, roster, { preset: 'RAPIDO', onlyRoles: ['MID'] });
  assert.ok(r1.best?.metrics, 'best debe incluir metrics');
  assert.equal(typeof r1.best!.metrics!.blindPickSafety, 'number');
  assert.equal(typeof r1.best!.metrics!.individualValue, 'number');
  assert.equal(typeof r1.best!.metrics!.contextualValue, 'number');
  assert.equal(typeof r1.best!.metrics!.compositionQuality, 'number');
  assert.equal(typeof r1.best!.metrics!.teamStructuralBalance, 'number');
  assert.ok(
    r1.best!.metrics!.confirmedMatchupAdvantage === null ||
      typeof r1.best!.metrics!.confirmedMatchupAdvantage === 'number'
  );
  assert.equal(r1.best!.action.championId, r2.best!.action.championId);
  assert.equal(r1.best!.searchValue, r2.best!.searchValue);
});

// =========================================================================
// CATEGORÍA E: Convergencia, Pick 20 fix, DraftTimelineEvent y Replay
// =========================================================================
check('E1: resolveTeamPickNumber nunca devuelve Pick > 5 (fix de "Pick 20") y DraftPanels lo utiliza', () => {
  for (let raw = 0; raw <= 25; raw++) {
    const resolvedBlue = resolveTeamPickNumber(raw, 'BLUE');
    const resolvedRed = resolveTeamPickNumber(raw, 'RED');
    assert.ok(resolvedBlue !== undefined && resolvedBlue >= 1 && resolvedBlue <= 5, `BLUE raw=${raw} -> ${resolvedBlue}`);
    assert.ok(resolvedRed !== undefined && resolvedRed >= 1 && resolvedRed <= 5, `RED raw=${raw} -> ${resolvedRed}`);
  }
  assert.equal(resolveTeamPickNumber(19, 'RED'), 5);
  assert.equal(resolveTeamPickNumber(18, 'BLUE'), 5);
  const panelsSrc = fs.readFileSync('src/components/draft/DraftPanels.tsx', 'utf8');
  assert.ok(panelsSrc.includes('resolveTeamPickNumber'), 'DraftPanels.tsx debe usar resolveTeamPickNumber');
});

check('E2: Trazabilidad completa DraftTimelineEvent (PICK, BAN, ROLE_SWAP) y reconstrucción sin hindsight en buildBoardStateAtTurn', () => {
  let timeline: DraftTimelineEvent[] = [];
  timeline = appendTimelineEvent(timeline, {
    turnNumber: 7, // tras turno 6 (BLUE PICK 1)
    side: 'BLUE',
    actionType: 'PICK',
    championId: 'Diana',
    provisionalRole: 'MID',
    finalRole: 'MID',
    confidence: 33,
    actor: 'USER',
  });
  timeline = appendTimelineEvent(timeline, {
    turnNumber: 9, // tras turno 8 (swap manual)
    side: 'BLUE',
    actionType: 'ROLE_SWAP',
    championId: 'Diana',
    provisionalRole: 'MID',
    finalRole: 'TOP',
    isManualSwap: true,
    confidence: 100,
    actor: 'USER',
  });

  // Antes del swap (turnNumber=7 -> tras turno 6), Diana aún debe aparecer en MID sin hindsight del swap en turnNumber=9
  const finalState: DraftState = {
    bluePicks: [
      { championId: 'Diana', role: 'TOP', isAssigned: true, pickNumber: 1, actor: 'USER' },
      { championId: null, role: 'JUNGLE', isAssigned: false },
      { championId: null, role: 'MID', isAssigned: false },
      { championId: null, role: 'ADC', isAssigned: false },
      { championId: null, role: 'SUPPORT', isAssigned: false },
    ],
    redPicks: emptySlots(),
    blueBans: ['Zed', 'Viego', 'Ahri', 'Ashe', 'Nautilus'],
    redBans: ['LeBlanc', 'LeeSin', 'Orianna', 'Jinx', 'Thresh'],
    turnIndex: 9,
    playerSide: 'BLUE',
    timeline,
  };

  const atTurn6 = buildBoardStateAtTurn(finalState, 7);
  const dianaAt6 = atTurn6.bluePicks.find((p) => p.championId === 'Diana');
  assert.ok(dianaAt6, 'Diana debe estar presente tras turno 6');
  assert.equal(dianaAt6.role, 'MID', 'Antes del swap debe conservar provisionalRole=MID sin hindsight');
  assert.equal(dianaAt6.isAssigned, false);

  const atTurn8 = buildBoardStateAtTurn(finalState, 9);
  const dianaAt8 = atTurn8.bluePicks.find((p) => p.championId === 'Diana');
  assert.equal(dianaAt8?.role, 'TOP', 'Tras el swap debe reflejar ROLE_SWAP -> TOP');
  assert.equal(dianaAt8?.isAssigned, true);

  // syncTimelineFinalRoles actualiza finalRole y confidence al confirmar slots
  const synced = syncTimelineFinalRoles(timeline, 'BLUE', finalState.bluePicks)!;
  assert.equal(synced[0].finalRole, 'TOP');
  assert.equal(synced[0].confidence, 100);
  assert.equal(computeSlotRoleConfidence({ championId: 'Diana', role: 'TOP', isAssigned: true }), 100);
});

check('E3: Convergencia de bans en Builder (getBuilderRecommendationsDeterministic) sin desperdiciar en roles ya cerrados', () => {
  const statePhase2 = makeState(
    { TOP: 'Ornn', JUNGLE: 'LeeSin', MID: 'Ahri' },
    { TOP: 'Garen', JUNGLE: 'Viego', MID: 'Orianna' },
    12 // Phase 2 BAN (RED ya tiene TOP/JUNGLE/MID ocupados)
  );
  const { recommendations: bans } = getBuilderRecommendationsDeterministic(statePhase2, 'BAN', OFFICIAL_173_CHAMPIONS);
  assert.ok(bans.length > 0, 'Builder debe recomendar bans válidos en Fase 2');
  const picked = new Set(['Ornn', 'LeeSin', 'Ahri', 'Garen', 'Viego', 'Orianna']);
  for (const b of bans) {
    assert.ok(!picked.has(b.championId), `Ban no debe repetir campeón en tablero: ${b.championId}`);
  }
});

check('E4: autoFillRandomDraft completa biyectivamente los 5 roles de ambos lados sin duplicados ni colisiones', () => {
  const filled = autoFillRandomDraft(
    {
      bluePicks: emptySlots(),
      redPicks: emptySlots(),
      blueBans: [],
      redBans: [],
      turnIndex: 0,
      playerSide: 'BLUE',
    },
    OFFICIAL_173_CHAMPIONS,
    {
      fearlessLockedIds: [],
      fearlessLockedLower: new Set<string>(),
      getRoles: (c) => getViableRolesForChampion(c.id),
    }
  );
  assert.equal(new Set(filled.bluePicks.map((s) => s.role)).size, 5);
  assert.equal(new Set(filled.redPicks.map((s) => s.role)).size, 5);
  assert.equal(filled.bluePicks.filter((s) => Boolean(s.championId)).length, 5);
  assert.equal(filled.redPicks.filter((s) => Boolean(s.championId)).length, 5);
  const allChamps = [...filled.bluePicks, ...filled.redPicks].map((s) => s.championId);
  assert.equal(new Set(allChamps).size, 10);
});

check('B5: Guided All vs JUNGLE difieren realmente y tablero vacío nunca inventa "castiga a <campeón>"', () => {
  const roster = resolveRoster();
  const emptyDraft = makeState({}, {}, 0);
  const repAll0 = recommendDecision(emptyDraft, roster, { preset: 'RAPIDO', competitiveMode: false });
  const repJg0 = recommendDecision(emptyDraft, roster, { preset: 'RAPIDO', competitiveMode: false, onlyRoles: ['JUNGLE'] });
  const listAll0 = [repAll0.best, ...repAll0.alternatives].filter(Boolean).map((o) => o!.action.championId);
  const listJg0 = [repJg0.best, ...repJg0.alternatives].filter(Boolean).map((o) => o!.action.championId);
  assert.notEqual(listAll0.join(','), listJg0.join(','), 'All y JUNGLE deben producir recomendaciones distintas en Turno 0');
  assert.ok(repJg0.best?.banKind !== 'CONCRETA', 'Con tablero vacío no puede emitir ban CONCRETA');
  assert.ok(!/castiga a/i.test(repJg0.best?.explanation.main || ''), 'Con tablero vacío no debe afirmar "castiga a <campeón>"');

  const tv0 = buildTacticalView(repAll0)!;
  if (repAll0.best?.classification === 'EQUIVALENTE') {
    assert.equal(tv0.verdict, 'SIN_DIFERENCIA', 'Bans EQUIVALENTE no deben mostrar verdict LEVE contradictorio');
    assert.ok(Boolean(tv0.equivalenceNote), 'Bans EQUIVALENTE deben incluir equivalenceNote');
  }

  const p2Draft = makeState(
    { TOP: 'Ornn', MID: 'Orianna', ADC: 'Jinx' },
    { TOP: 'Garen', MID: 'Ahri', ADC: 'Ashe' },
    12
  );
  const repAllP2 = recommendDecision(p2Draft, roster, { preset: 'RAPIDO', competitiveMode: false });
  const repJgP2 = recommendDecision(p2Draft, roster, { preset: 'RAPIDO', competitiveMode: false, onlyRoles: ['JUNGLE'] });
  const p2AllList = [repAllP2.best, ...repAllP2.alternatives].filter(Boolean).map((o) => o!.action.championId);
  const p2JgList = [repJgP2.best, ...repJgP2.alternatives].filter(Boolean).map((o) => o!.action.championId);
  assert.notEqual(p2AllList.join(','), p2JgList.join(','), 'Fase 2 All y JUNGLE deben diferir');
  assert.ok(getViableRolesForChampion(repJgP2.best!.action.championId).includes('JUNGLE'), 'Mejor ban bajo foco JUNGLE debe ser viable en JUNGLE');
});

check('D3: Draft parcial (<4 picks) nunca marca win condition como VIABLE e interactionBreakdown refleja déficits reales', () => {
  const partialState = computeTeamStrategicState({
    allyTeam: [
      { championId: 'Jinx', role: 'ADC', roleConfirmed: true },
      { championId: 'Lulu', role: 'SUPPORT', roleConfirmed: true },
    ],
    enemyTeam: [{ championId: 'LeeSin', role: 'JUNGLE', roleConfirmed: true }],
    side: 'BLUE',
  });
  assert.ok(
    partialState.winConditions.every((w) => w.status !== 'VIABLE'),
    `Draft parcial (2 picks) no debe marcar ninguna win condition como VIABLE (${partialState.winConditions.map((w) => `${w.winCondition}:${w.status}`).join(', ')})`
  );

  const monoAdSquishy = [
    { championId: 'Quinn', role: 'TOP' as const },
    { championId: 'KhaZix', role: 'JUNGLE' as const },
    { championId: 'Zed', role: 'MID' as const },
    { championId: 'Jinx', role: 'ADC' as const },
    { championId: 'Senna', role: 'SUPPORT' as const },
  ];
  const standardEnemy = [
    { championId: 'Ornn', role: 'TOP' as const },
    { championId: 'Sejuani', role: 'JUNGLE' as const },
    { championId: 'Orianna', role: 'MID' as const },
    { championId: 'Ashe', role: 'ADC' as const },
    { championId: 'Braum', role: 'SUPPORT' as const },
  ];
  const comp = evaluateCompositionValue({ allyTeam: monoAdSquishy, enemyTeam: standardEnemy });
  assert.ok(/Sin tanque|primera línea/i.test(comp.interactionBreakdown.frontline), `Frontline debe reportar déficit: ${comp.interactionBreakdown.frontline}`);
  assert.ok(/Sin iniciador|iniciación/i.test(comp.interactionBreakdown.engage), `Engage debe reportar déficit: ${comp.interactionBreakdown.engage}`);
  assert.ok(/físico|armadura/i.test(comp.interactionBreakdown.damageProfile), `DamageProfile debe reportar mono-AD: ${comp.interactionBreakdown.damageProfile}`);
  assert.equal(evaluateCompositionValue({ allyTeam: monoAdSquishy, enemyTeam: monoAdSquishy }).compositionValue, 50);
  const rev = evaluateCompositionValue({ allyTeam: standardEnemy, enemyTeam: monoAdSquishy });
  assert.equal(comp.compositionValue + rev.compositionValue, 100);
});

check('E5: evaluateBanDeterministic diferencia brecha de reemplazo y relevantAlternativeLeftOpen respeta rol objetivo', () => {
  const threatBoard = makeState(
    { TOP: 'Riven', JUNGLE: 'LeeSin', MID: 'Yasuo' },
    { MID: 'Orianna', ADC: 'Jinx', SUPPORT: 'Thresh' },
    13
  );
  const poppyEval = evaluateBanDeterministic(threatBoard, 'Poppy', OFFICIAL_173_CHAMPIONS);
  const banCtx = evaluateContextualBan({
    bannedChampId: 'Poppy',
    turnIndex: 13,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: threatBoard,
    allChampions: OFFICIAL_173_CHAMPIONS,
  });
  assert.ok(banCtx.relevantAlternativeLeftOpen.length > 0);
  const altChamp = OFFICIAL_173_CHAMPIONS.find(
    (c) => c.name === banCtx.relevantAlternativeLeftOpen || c.id === banCtx.relevantAlternativeLeftOpen
  );
  assert.ok(
    altChamp && getViableRolesForChampion(altChamp.id).some((r) => r === 'TOP' || r === 'JUNGLE'),
    `Alternativa relevante de Poppy debe compartir rol abierto TOP/JUNGLE (obtuvo ${banCtx.relevantAlternativeLeftOpen})`
  );

  // Ban en rol ya cerrado (ADC ocupado por Jinx) vs ban contextual abierto deben diferenciarse claramente
  const filledRoleBan = evaluateBanDeterministic(threatBoard, 'Caitlyn', OFFICIAL_173_CHAMPIONS);
  assert.ok(
    poppyEval.score > filledRoleBan.score + 15,
    `Ban de amenaza abierta (${poppyEval.score}) debe superar con claridad a ban de rol ya cerrado (${filledRoleBan.score})`
  );
  // Diferentes bans PREVENTIVE en apertura no deben colapsar todos al mismo puntaje fijo 66/78
  const emptyB = makeState({}, {}, 0);
  const scores = ['Orianna', 'Ashe', 'Poppy', 'Malphite'].map((id) => evaluateBanDeterministic(emptyB, id, OFFICIAL_173_CHAMPIONS).score);
  assert.ok(new Set(scores).size >= 2, `evaluateBanDeterministic debe graduar por impacto/brecha, no dar puntaje plano idéntico (${scores.join(',')})`);
});

check('E6: Ban con roles rivales ocultos no filtra posiciones secretas, no duplica textos y Vex/Lulu describen mecánicas reales', () => {
  const blindRedBoard: DraftState = {
    bluePicks: [
      { championId: 'Renekton', role: 'TOP', isAssigned: true },
      { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true },
      { championId: 'Sivir', role: 'ADC', isAssigned: true },
      { championId: null, role: 'MID', isAssigned: false },
      { championId: null, role: 'SUPPORT', isAssigned: false },
    ],
    redPicks: [
      { championId: 'Akshan', role: 'TOP', isAssigned: false },
      { championId: 'Vi', role: 'JUNGLE', isAssigned: false },
      { championId: 'Cassiopeia', role: 'MID', isAssigned: false },
      { championId: null, role: 'ADC', isAssigned: false },
      { championId: null, role: 'SUPPORT', isAssigned: false },
    ],
    blueBans: ['Vex', 'Darius', 'Fiora', 'Lulu'],
    redBans: ['Yasuo', 'Yone', 'Malphite', 'Alistar', 'Rell'],
    turnIndex: 15,
    playerSide: 'BLUE',
  };

  const galioEval = evaluateBanDeterministic(blindRedBoard, 'Galio', OFFICIAL_173_CHAMPIONS);
  const galioCtx = evaluateContextualBan({
    bannedChampId: 'Galio',
    turnIndex: 15,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: blindRedBoard,
    allChampions: OFFICIAL_173_CHAMPIONS,
  });

  const allText = JSON.stringify({ galioEval, galioCtx });
  assert.ok(!/ADC\/SUPPORT|posiciones aún abiertas del rival/i.test(allText), `No debe filtrar roles ocultos del rival: ${galioCtx.inferredMotivation}`);
  assert.ok(!galioCtx.temporalContext.inferableAtBanTime.includes('Basado estrictamente en los campeones enemigos ya revelados'), 'Sin relleno genérico en inferableAtBanTime');

  const keyReason = galioEval.insight?.keyReason || '';
  const sawRight = galioEval.insight?.whatYouSawRight || '';
  const missed = galioEval.insight?.whatYouMissed || '';
  assert.notEqual(keyReason, sawRight);
  assert.notEqual(galioEval.pros[0], sawRight);
  assert.notEqual(galioEval.cons[0], missed);
  assert.ok(galioEval.tacticalTips.every((tip) => tip !== keyReason && tip !== missed));
  assert.equal(galioEval.alternativeSuggestions.length, 3);
  assert.ok(galioEval.alternativeSuggestions.every((id) => !['Galio', 'Renekton', 'Sejuani', 'Sivir', 'Akshan', 'Vi', 'Cassiopeia', 'Vex', 'Lulu'].includes(id)));

  const vex = OFFICIAL_173_CHAMPIONS.find((c) => c.id === 'Vex')!;
  const renek = OFFICIAL_173_CHAMPIONS.find((c) => c.id === 'Renekton')!;
  const vexRels = evaluateAllMechanicalInteractions(vex, renek, 'ENEMY');
  assert.ok(vexRels.every((r) => !/rocas reactivas/i.test(r.description)), 'Vex no debe heredar texto de rocas reactivas de Taliyah');

  const lulu = OFFICIAL_173_CHAMPIONS.find((c) => c.id === 'Lulu')!;
  const vi = OFFICIAL_173_CHAMPIONS.find((c) => c.id === 'Vi')!;
  const luluViRels = evaluateAllMechanicalInteractions(lulu, vi, 'ALLY');
  assert.ok(!luluViRels.some((r) => r.interactionType === 'LOCK_AND_BURST_SYNERGY'), 'Lulu no debe etiquetarse como iniciadora de derribo punto por punto');
});

check('E7: Pick B5 Galio SUPPORT con rivales sin confirmar evita blind-pick leakage, falsos true-dmg y enums crudos', () => {
  const b5State: DraftState = {
    bluePicks: [
      { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true, actor: 'USER' },
      { championId: 'Anivia', role: 'MID', isAssigned: true, actor: 'USER' },
      { championId: 'Sivir', role: 'ADC', isAssigned: true, actor: 'USER' },
      { championId: 'Aatrox', role: 'TOP', isAssigned: true, actor: 'USER' },
      { championId: 'Galio', role: 'SUPPORT', isAssigned: true, actor: 'USER' },
    ],
    redPicks: [
      { championId: 'Malphite', role: 'TOP', isAssigned: false, actor: 'OPPONENT' },
      { championId: 'Amumu', role: 'JUNGLE', isAssigned: false, actor: 'OPPONENT' },
      { championId: 'Orianna', role: 'MID', isAssigned: false, actor: 'OPPONENT' },
      { championId: 'Ahri', role: 'ADC', isAssigned: false, actor: 'OPPONENT' },
      { championId: null, role: 'SUPPORT', isAssigned: false },
    ],
    blueBans: ['Jax', 'Darius', 'Cassiopeia', 'Poppy', 'Fiora'],
    redBans: ['Vex', 'Thresh', 'Nautilus', 'Leona', 'Rell'],
    turnIndex: 18,
    playerSide: 'BLUE',
  };

  const evalRes = evaluateDraftDeterministic(b5State, 'Galio', 'SUPPORT', '', OFFICIAL_173_CHAMPIONS);
  const fullText = JSON.stringify(evalRes);

  assert.ok(!/Oponente directo de SUPPORT aún no revelado/i.test(evalRes.laneAnalysis || ''), 'No debe afirmar que el oponente es ciego cuando hay rivales con rol sin confirmar');
  assert.ok(!/Selección a ciegas \(blind pick\)/i.test(evalRes.laneAnalysis || ''), 'No debe etiquetar como blind pick con rivales visibles sin confirmar');
  assert.ok(!/sujeto a completarse en los picks restantes/i.test(fullText), 'Con 5/5 aliados no debe decir que faltan picks aliados restantes');
  assert.ok(!/\bWOMBO_COMBO\b|\bUNRESOLVED\b|\bFRONT_TO_BACK_TEAMFIGHT\b|\bDISENGAGE_COUNTER_ENGAGE\b/.test(evalRes.compositionAnalysis || ''), 'compositionAnalysis no debe emitir enums crudos');
  assert.ok(!/a costa de [a-záéíóú]+\.\s*\./i.test(evalRes.overallAnalysis || ''), 'altCompare no debe tener doble punto ni puntuación rota');
  assert.ok(!/que [A-ZÁÉÍÓÚ][a-záéíóú]+/.test(evalRes.overallAnalysis || ''), 'altCompare debe unir la cláusula relativa en minúscula');

  const compCheck = evaluateCompositionValue({
    allyTeam: b5State.bluePicks.filter(p => p.championId).map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: true })),
    enemyTeam: b5State.redPicks.filter(p => p.championId).map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: false })),
  });
  assert.ok(
    !compCheck.conditionalRisks?.some(r => /Amumu.*daño verdadero|Ahri.*daño verdadero/i.test(r)),
    'Amumu/Ahri no deben disparar alerta de daño verdadero anti-tanque'
  );
  assert.ok(
    !evalRes.alternativeSuggestions.some(id => id === 'Kayn' || id === 'Shaco'),
    `Alternativas en SUPPORT no deben sugerir Kayn/Shaco: ${evalRes.alternativeSuggestions.join(', ')}`
  );
});

check('E8: Janna Monsoon (R) y global intervention no confunden daño continuo, ganchos ni Wish (R)', () => {
  const janna = champById('Janna');
  const anivia = champById('Anivia');
  const galio = champById('Galio');
  const karthus = champById('Karthus');
  const soraka = champById('Soraka');

  const galioJanna = evaluateAllMechanicalInteractions(galio, janna, 'ENEMY');
  const chInt = galioJanna.find(i => i.interactionType === 'CHANNEL_INTERRUPT');
  assert.ok(chInt, 'Galio vs Janna debe detectar interrupción de canalización sobre Monsoon (R)');
  assert.ok(!/daño continuo/i.test(chInt.description), `Monsoon (R) no es canalización de daño continuo: ${chInt.description}`);

  const aniviaJanna = evaluateAllMechanicalInteractions(anivia, janna, 'ENEMY');
  assert.ok(
    !aniviaJanna.some(i => i.interactionType === 'GLOBAL_INTERVENTION_COUNTER' || /Wish \(R\)/i.test(i.description)),
    'Anivia vs Janna no debe inventar Wish (R) ni ejecución global'
  );

  const karthusSoraka = evaluateAllMechanicalInteractions(karthus, soraka, 'ENEMY');
  assert.ok(
    karthusSoraka.some(i => i.interactionType === 'GLOBAL_INTERVENTION_COUNTER' && /Wish \(R\)/i.test(i.description) && /Requiem \(R\)/i.test(i.description)),
    'Karthus vs Soraka sí debe emitir GLOBAL_INTERVENTION_COUNTER con Requiem (R) vs Wish (R)'
  );

  const sivir = champById('Sivir');
  const sivirJanna = evaluateAllMechanicalInteractions(sivir, janna, 'ENEMY');
  const shieldJanna = sivirJanna.find(i => i.interactionType === 'SPELL_SHIELD_COUNTER');
  if (shieldJanna) {
    assert.ok(!/iniciaciones y ganchos|cazadas mortales/i.test(shieldJanna.description), `Janna Monsoon R es desenganche, no gancho/iniciación: ${shieldJanna.description}`);
  }
});

check('E9: analyzeCompositionDeterministic en empate exacto (50 vs 50) no atribuye ventaja a BLUE', () => {
  const mirroredState: DraftState = {
    bluePicks: [
      { championId: 'Garen', role: 'TOP', isAssigned: true },
      { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true },
      { championId: 'Orianna', role: 'MID', isAssigned: true },
      { championId: 'Jinx', role: 'ADC', isAssigned: true },
      { championId: 'Thresh', role: 'SUPPORT', isAssigned: true },
    ],
    redPicks: [
      { championId: 'Garen', role: 'TOP', isAssigned: true },
      { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true },
      { championId: 'Orianna', role: 'MID', isAssigned: true },
      { championId: 'Jinx', role: 'ADC', isAssigned: true },
      { championId: 'Thresh', role: 'SUPPORT', isAssigned: true },
    ],
    blueBans: [],
    redBans: [],
    turnIndex: 20,
    playerSide: 'BLUE',
  };
  const compAnalysis = analyzeCompositionDeterministic(mirroredState, OFFICIAL_173_CHAMPIONS);
  assert.equal(compAnalysis.winner, undefined, 'Empate 50 vs 50 no debe declarar winner = BLUE');
  assert.ok(/Paridad estructural/i.test(compAnalysis.winningReason || ''), 'Empate 50 vs 50 debe explicar paridad estructural');
  assert.ok(!/\bWOMBO_COMBO\b|\bFRONT_TO_BACK_TEAMFIGHT\b/.test(compAnalysis.overallVerdict), 'overallVerdict debe localizar win conditions');
});

check('E10: generateDraftLearningSummaryDeterministic registra ROLE_SWAP (Aatrox SUPPORT -> TOP) sin alterar promedio', () => {
  const stateWithSwap: DraftState = {
    bluePicks: [
      { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true, actor: 'USER' },
      { championId: 'Anivia', role: 'MID', isAssigned: true, actor: 'USER' },
      { championId: 'Sivir', role: 'ADC', isAssigned: true, actor: 'USER' },
      { championId: 'Aatrox', role: 'TOP', isAssigned: true, actor: 'USER' },
      { championId: 'Galio', role: 'SUPPORT', isAssigned: true, actor: 'USER' },
    ],
    redPicks: [
      { championId: 'Malphite', role: 'TOP', isAssigned: true, actor: 'OPPONENT' },
      { championId: 'Amumu', role: 'JUNGLE', isAssigned: true, actor: 'OPPONENT' },
      { championId: 'Orianna', role: 'MID', isAssigned: true, actor: 'OPPONENT' },
      { championId: 'Jhin', role: 'ADC', isAssigned: true, actor: 'OPPONENT' },
      { championId: 'Janna', role: 'SUPPORT', isAssigned: true, actor: 'OPPONENT' },
    ],
    blueBans: ['Jax', 'Darius', 'Cassiopeia', 'Poppy', 'Fiora'],
    redBans: ['Vex', 'Thresh', 'Nautilus', 'Leona', 'Rell'],
    turnIndex: 20,
    playerSide: 'BLUE',
    banAttributions: { Jax: 'USER', Darius: 'USER', Cassiopeia: 'USER', Poppy: 'USER', Fiora: 'USER' },
    timeline: [
      { turnNumber: 17, actionType: 'PICK', side: 'BLUE', championId: 'Aatrox', provisionalRole: 'SUPPORT', finalRole: 'TOP', actor: 'USER' },
      { turnNumber: 18, actionType: 'ROLE_SWAP', side: 'BLUE', championId: 'Aatrox', provisionalRole: 'SUPPORT', finalRole: 'TOP', isManualSwap: true, actor: 'USER' },
    ],
  };

  const history = [
    { turnIndex: 0, type: 'BAN' as const, side: 'BLUE' as const, championId: 'Jax', score: 78, actor: 'USER' as const },
    { turnIndex: 6, type: 'PICK' as const, side: 'BLUE' as const, championId: 'Sejuani', role: 'JUNGLE' as const, score: 80, actor: 'USER' as const },
    { turnIndex: 17, type: 'PICK' as const, side: 'BLUE' as const, championId: 'Aatrox', role: 'SUPPORT' as const, score: 62, actor: 'USER' as const },
    { turnIndex: 18, type: 'PICK' as const, side: 'BLUE' as const, championId: 'Galio', role: 'SUPPORT' as const, score: 76, actor: 'USER' as const },
  ];

  const summary = generateDraftLearningSummaryDeterministic(history, stateWithSwap, OFFICIAL_173_CHAMPIONS);
  assert.equal(summary.userActionCount, 4, 'userActionCount debe mantenerse en picks/bans evaluados');
  assert.equal(summary.overallDraftValue, 74, 'overallDraftValue promedio no debe alterarse por ROLE_SWAP');
  assert.ok(summary.draftEvolution?.includes('Aatrox (SUPPORT → TOP)'), `draftEvolution debe incluir el swap: ${summary.draftEvolution}`);
  assert.ok(summary.keyDecisions?.some(d => /Aatrox.*SUPPORT → TOP/i.test(d)), 'keyDecisions debe listar el swap cronológicamente');
  assert.ok(summary.whatYouDidWell?.some(w => /Aatrox.*SUPPORT → TOP/i.test(w)), 'whatYouDidWell debe reconocer pasar de SUPPORT a TOP');
});

check('E11: Escenarios tácticos asignan roles viables (cero Aatrox SUPPORT) y preservan multi-swap', () => {
  for (const arch of CANONICAL_SCENARIO_ARCHETYPES) {
    const scen = createPristineTacticalScenario(OFFICIAL_173_CHAMPIONS, 'BLUE', arch.id, 'PICK', 'LATE');
    for (const slot of scen.initialState.bluePicks) {
      const assess = getRoleViabilityAssessment(slot.championId, slot.role);
      assert.ok(
        assess.tier !== 'NON_VIABLE' && assess.tier !== 'STRUCTURALLY_COSTLY',
        `Escenario ${arch.id} asignó ${slot.championId} a rol inviable ${slot.role} (${assess.tier})`
      );
    }
    for (const slot of scen.initialState.redPicks) {
      const assess = getRoleViabilityAssessment(slot.championId, slot.role);
      assert.ok(
        assess.tier !== 'NON_VIABLE' && assess.tier !== 'STRUCTURALLY_COSTLY',
        `Escenario ${arch.id} (rival) asignó ${slot.championId} a rol inviable ${slot.role} (${assess.tier})`
      );
    }
  }
});

check('E12: buildCompetitiveState no filtra rol faltante (SUPPORT) en picks rivales ciegos', () => {
  const blindedState: DraftState = {
    playerSide: 'BLUE',
    turnIndex: 18,
    bluePicks: [
      { role: 'TOP', championId: 'Ornn', isAssigned: true },
      { role: 'JUNGLE', championId: 'Aatrox', isAssigned: true },
      { role: 'MID', championId: 'Azir', isAssigned: true },
      { role: 'ADC', championId: null, isAssigned: false },
      { role: 'SUPPORT', championId: 'Maokai', isAssigned: true },
    ],
    redPicks: [
      { role: 'TOP', championId: 'Renekton', isAssigned: false },
      { role: 'JUNGLE', championId: 'Elise', isAssigned: false },
      { role: 'MID', championId: 'Draven', isAssigned: false },
      { role: 'ADC', championId: 'Ahri', isAssigned: false },
      { role: 'SUPPORT', championId: null, isAssigned: false },
    ],
    blueBans: ['Caitlyn', 'Vex', 'Jax', 'LeeSin', 'Hwei'],
    redBans: ['Nautilus', 'Thresh', 'Lulu', 'Zed', 'Viktor'],
  };

  const compState = buildCompetitiveState(blindedState, OFFICIAL_173_CHAMPIONS, { side: 'BLUE', type: 'PICK' });
  const unknownBlob = compState.unknownInformation.join(' | ');
  assert.ok(/falta revelar 1 pick\(s\) futuro\(s\)/i.test(unknownBlob), `Debe indicar 1 pick futuro pendiente: ${unknownBlob}`);
  assert.ok(!/Rojo:.*SUPPORT/i.test(unknownBlob), `No debe filtrar rol oculto SUPPORT de Rojo: ${unknownBlob}`);
});

check('E13: B5 ADC en comp AP/tanque prioriza tiradores físicos sostenidos sobre mages y preserva simetría', () => {
  const state: DraftState = {
    playerSide: 'BLUE',
    turnIndex: 18,
    bluePicks: [
      { role: 'TOP', championId: 'Ornn', isAssigned: true },
      { role: 'JUNGLE', championId: 'Aatrox', isAssigned: true },
      { role: 'MID', championId: 'Azir', isAssigned: true },
      { role: 'ADC', championId: null, isAssigned: false },
      { role: 'SUPPORT', championId: 'Maokai', isAssigned: true },
    ],
    redPicks: [
      { role: 'TOP', championId: 'Renekton', isAssigned: false },
      { role: 'JUNGLE', championId: 'Elise', isAssigned: false },
      { role: 'MID', championId: 'Draven', isAssigned: false },
      { role: 'ADC', championId: 'Ahri', isAssigned: false },
      { role: 'SUPPORT', championId: null, isAssigned: false },
    ],
    blueBans: ['Caitlyn', 'Vex', 'Jax', 'LeeSin', 'Hwei'],
    redBans: ['Nautilus', 'Thresh', 'Lulu', 'Zed', 'Viktor'],
  };

  const report = recommendDecision(state, OFFICIAL_173_CHAMPIONS, { onlyRoles: ['ADC'] });
  const scoreMap = new Map(report.all.map(o => [o.action.championId, o.expectedValue]));
  for (const marksman of ['Varus', 'Ashe', 'Jhin']) {
    for (const mage of ['Seraphine', 'Brand']) {
      const mScore = scoreMap.get(marksman);
      const aScore = scoreMap.get(mage);
      assert.ok(mScore !== undefined && aScore !== undefined, `Faltan scores para ${marksman}/${mage}`);
      assert.ok(mScore > aScore, `${marksman} (${mScore}) debe superar a ${mage} (${aScore}) como B5 ADC`);
    }
  }

  const blueSide = [
    { championId: 'Ornn', role: 'TOP' as Role, roleConfirmed: true },
    { championId: 'Aatrox', role: 'JUNGLE' as Role, roleConfirmed: true },
    { championId: 'Azir', role: 'MID' as Role, roleConfirmed: true },
    { championId: 'Varus', role: 'ADC' as Role, roleConfirmed: true },
    { championId: 'Maokai', role: 'SUPPORT' as Role, roleConfirmed: true },
  ];
  const redSide = [
    { championId: 'Malphite', role: 'TOP' as Role, roleConfirmed: true },
    { championId: 'Sejuani', role: 'JUNGLE' as Role, roleConfirmed: true },
    { championId: 'Orianna', role: 'MID' as Role, roleConfirmed: true },
    { championId: 'Jinx', role: 'ADC' as Role, roleConfirmed: true },
    { championId: 'Thresh', role: 'SUPPORT' as Role, roleConfirmed: true },
  ];
  const cAB = evaluateCompositionValue({ allyTeam: blueSide, enemyTeam: redSide });
  const cBA = evaluateCompositionValue({ allyTeam: redSide, enemyTeam: blueSide });
  assert.equal(cAB.compositionValue + cBA.compositionValue, 100, 'Simetría comp(A,B)+comp(B,A)=100 debe mantenerse');
  const cAA = evaluateCompositionValue({ allyTeam: blueSide, enemyTeam: blueSide });
  assert.equal(cAA.compositionValue, 50, 'Auto-emparejamiento comp(A,A)=50 debe mantenerse');
});

check('E14: Ventaja de rango Jhin vs Draven es asimétrica y Elise/Ahri tienen amenazas precisas', () => {
  const jhinCap = getChampionCapabilities('Jhin');
  const dravenCap = getChampionCapabilities('Draven');
  const jhinProf = getChampionLaneProfile('Jhin');
  const dravenProf = getChampionLaneProfile('Draven');

  const jhinShift = getDirectionalRangeShift(jhinProf, jhinCap, dravenProf, dravenCap);
  const dravenShift = getDirectionalRangeShift(dravenProf, dravenCap, jhinProf, jhinCap);
  assert.ok(!(jhinShift.advantage && dravenShift.advantage), 'Dos campeones no pueden tener ambos ventaja de rango mutua');
  assert.ok(!dravenShift.advantage, 'Draven no debe recibir ventaja de rango frente a Jhin');

  const ss = computeTeamStrategicState({
    allyTeam: [
      { championId: 'Ornn', role: 'TOP', roleConfirmed: true },
      { championId: 'Aatrox', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Azir', role: 'MID', roleConfirmed: true },
      { championId: 'Varus', role: 'ADC', roleConfirmed: true },
      { championId: 'Maokai', role: 'SUPPORT', roleConfirmed: true },
    ],
    enemyTeam: [
      { championId: 'Renekton', role: 'TOP', roleConfirmed: false },
      { championId: 'Elise', role: 'JUNGLE', roleConfirmed: false },
      { championId: 'Draven', role: 'MID', roleConfirmed: false },
      { championId: 'Ahri', role: 'ADC', roleConfirmed: false },
    ],
    side: 'BLUE',
    roster: OFFICIAL_173_CHAMPIONS,
  });
  assert.equal(ss.waitingRisk.level, 'LOW', 'Quinteto aliado 5/5 debe reportar waitingRisk LOW');
  assert.ok(
    !ss.urgentThreats.some(t => /Ahri.*daño porcentual\/verdadero/i.test(t)),
    'Ahri no debe disparar advertencia de daño porcentual/verdadero antitanque'
  );
});

check('E15: 5/5 vs 4/5 mantiene honestidad incompleta, decimales redondeados, restricciones válidas y prosa Rappel limpia', () => {
  const draft5v4: DraftState = {
    playerSide: 'BLUE',
    turnIndex: 18,
    bluePicks: [
      { role: 'TOP', championId: 'Ornn', isAssigned: true },
      { role: 'JUNGLE', championId: 'Aatrox', isAssigned: true },
      { role: 'MID', championId: 'Azir', isAssigned: true },
      { role: 'ADC', championId: null, isAssigned: false },
      { role: 'SUPPORT', championId: 'Maokai', isAssigned: true },
    ],
    redPicks: [
      { role: 'TOP', championId: 'Renekton', isAssigned: false },
      { role: 'JUNGLE', championId: 'Elise', isAssigned: false },
      { role: 'MID', championId: 'Draven', isAssigned: false },
      { role: 'ADC', championId: 'Ahri', isAssigned: false },
      { role: 'SUPPORT', championId: null, isAssigned: false },
    ],
    blueBans: ['Caitlyn', 'Vex', 'Jax', 'LeeSin', 'Hwei'],
    redBans: ['Nautilus', 'Thresh', 'Lulu', 'Zed', 'Viktor'],
  };

  const ev = evaluateDraftDeterministic(draft5v4, 'Varus', 'ADC', 'Front-to-back teamfight', OFFICIAL_173_CHAMPIONS);
  const compEvidence = ev.evidencePackage?.compositionEvidence;
  assert.equal(compEvidence?.draftCompleteness?.isDraftComplete, false, '5/5 vs 4/5 no es draft completo');
  assert.ok(
    (compEvidence?.unresolvedAspects?.length ?? 0) > 0,
    '5/5 vs 4/5 debe reportar aspectos pendientes del rival en unresolvedAspects'
  );
  assert.ok(
    !(compEvidence?.executionConstraints || []).some(c => /^Plan principal aliado definido/i.test(c)),
    'executionConstraints no debe incluir resumen neutro de plan completo como fricción/riesgo'
  );

  const delta = ev.pickEvolutionDelta;
  assert.ok(delta, 'Debe generar pickEvolutionDelta');
  for (const val of [delta!.deltaComp, delta!.deltaLane, delta!.deltaOverall]) {
    assert.ok(!/\.\d{2,}/.test(String(val)), `Delta ${val} no debe exponer artefactos de coma flotante`);
  }

  const mech = evaluateAllMechanicalInteractions(champById('Elise'), champById('Zed'), 'ENEMY');
  const rappel = mech.find(m => m.interactionType === 'INVULNERABILITY_BURST_COUNTER');
  if (rappel) {
    assert.ok(
      !/activa protección defensiva [A-ZÁÉÍÓÚ]/.test(rappel.description),
      `Rappel no debe concatenar oración en mayúscula sin paréntesis: ${rappel.description}`
    );
  }
});

check('E16: Regresión estructural Draft 1 (prosa limpia, invulnerabilidades por campeón, roles, win conditions y ban peer Rakan)', () => {
  const cleanProse = sanitizeCompetitiveProse('Iniciación con Unstoppable Force [R] y ventana crítica.');
  assert.ok(cleanProse.includes('Unstoppable Force [R]'), `sanitizeCompetitiveProse debe preservar nombres de habilidades: ${cleanProse}`);

  const draft1: DraftState = {
    playerSide: 'BLUE',
    turnIndex: 20,
    bluePicks: [
      { role: 'TOP', championId: 'Renekton', isAssigned: true },
      { role: 'JUNGLE', championId: 'Viego', isAssigned: true },
      { role: 'MID', championId: 'Vladimir', isAssigned: true },
      { role: 'ADC', championId: 'Ezreal', isAssigned: true },
      { role: 'SUPPORT', championId: 'Camille', isAssigned: true },
    ],
    redPicks: [
      { role: 'TOP', championId: 'Malphite', isAssigned: true },
      { role: 'JUNGLE', championId: 'Sejuani', isAssigned: true },
      { role: 'MID', championId: 'Yasuo', isAssigned: true },
      { role: 'ADC', championId: 'Tristana', isAssigned: true },
      { role: 'SUPPORT', championId: 'Janna', isAssigned: true },
    ],
    blueBans: ['Rammus', 'KSante', 'Ornn', 'Rakan', 'Ziggs'],
    redBans: ['Sylas', 'Ahri', 'Azir', 'TahmKench', 'Poppy'],
  };

  const strat = computeTeamStrategicState({
    allyTeam: draft1.bluePicks.map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: true })),
    enemyTeam: draft1.redPicks.map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: true })),
    side: 'BLUE',
    roster: OFFICIAL_173_CHAMPIONS,
  });
  const stratBlob = JSON.stringify(strat);
  assert.ok(!/Sejuani.*Hallucinate|Hallucinate.*Sejuani/i.test(stratBlob), 'Sejuani no debe heredar Hallucinate de Shaco');
  assert.ok(!/Última oportunidad|Solo queda ningún|requiere\(n\)|amenaza\(s\)/i.test(stratBlob), 'Estado 5/5 no debe emitir plurales rotos ni frases incoherentes');
  assert.ok(!/Sejuani: daño porcentual\/verdadero/i.test(strat.urgentThreats.join(' ')), 'Sejuani no debe disparar alerta falsa antitanque');

  const ezMech = evaluateAllMechanicalInteractions(champById('Malphite'), champById('Ezreal'), 'ENEMY');
  assert.ok(!ezMech.some(m => m.interactionType === 'BACKLINE_DIVE_THREAT'), 'Ezreal (movilidad alta) no debe clasificarse como carry inmóvil vulnerable a dive');

  const tahmMech = evaluateAllMechanicalInteractions(champById('TahmKench'), champById('Renekton'), 'ENEMY');
  const tongue = tahmMech.find(m => /Tongue Lash/i.test(m.description));
  if (tongue) {
    assert.ok(!/supresión directa.*Tongue Lash|Tongue Lash.*supresión directa/i.test(tongue.description), 'Tongue Lash (Q) es stun, no supresión');
  }

  for (const cid of ['Camille', 'Ekko', 'Evelynn', 'Gwen', 'Lissandra', 'Maokai', 'MasterYi', 'RekSai', 'Shaco', 'Viego', 'Xayah', 'Yuumi', 'Zed']) {
    const mechs = evaluateAllMechanicalInteractions(champById(cid), champById('Zed'), 'ENEMY');
    assert.ok(!mechs.some(m => /\(Kit\)/.test(m.description)), `${cid} debe resolver habilidad real en lugar de (Kit)`);
    assert.ok(!mechs.some(m => /queda expuesto/.test(m.description)), `${cid} debe usar neutro "queda vulnerable"`);
  }

  const trisYasuo = evaluateAllMechanicalInteractions(champById('Tristana'), champById('Yasuo'), 'ALLY');
  assert.ok(!trisYasuo.some(m => /requiere preparación o acumulación previa/i.test(m.description)), 'Buster Shot (R) desplazamiento no es preparación condicional');

  const wc = detectTeamWinConditions(
    draft1.bluePicks.map(p => ({ role: p.role, champ: champById(p.championId!) })),
    draft1.redPicks.map(p => ({ role: p.role, champ: champById(p.championId!) }))
  );
  assert.ok(!wc.some(w => w.side === 'BLUE' && /Split|Empuje Lateral/i.test(w.title) && w.keyChampions.includes('Camille')), 'Camille SUPPORT no debe generar win condition de split push');
  assert.ok(wc.some(w => w.side === 'RED' && w.keyChampions.includes('Tristana') && /Hipercarry/i.test(w.title)), 'RED debe priorizar Tristana sobre Yasuo en Protección de Hipercarry');

  const compVal = evaluateCompositionValue({
    allyTeam: draft1.bluePicks.map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: true })),
    enemyTeam: draft1.redPicks.map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: true })),
  });
  assert.ok(!compVal.confirmedAspects?.some(a => /Camille.*tanque|Camille.*iniciación/i.test(a)), 'Camille SUPPORT no debe contarse como tanque/iniciador 5v5');

  const banRakan = buildContextualBanAnalysis({
    bannedChampId: 'Rakan',
    turnIndex: 13,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: {
      ...draft1,
      bluePicks: [
        { role: 'TOP', championId: 'Renekton', isAssigned: true },
        { role: 'JUNGLE', championId: 'Viego', isAssigned: true },
        { role: 'MID', championId: 'Ezreal', isAssigned: true },
        { role: 'ADC', championId: null, isAssigned: false },
        { role: 'SUPPORT', championId: null, isAssigned: false },
      ],
      redPicks: [
        { role: 'TOP', championId: 'Malphite', isAssigned: false },
        { role: 'JUNGLE', championId: 'Sejuani', isAssigned: false },
        { role: 'MID', championId: 'Yasuo', isAssigned: false },
        { role: 'ADC', championId: null, isAssigned: false },
        { role: 'SUPPORT', championId: null, isAssigned: false },
      ],
    },
    allChampions: OFFICIAL_173_CHAMPIONS,
  });
  assert.notEqual(banRakan.details.sameRolePeer, 'Heimerdinger', 'Ban Rakan no debe sugerir Heimerdinger como par de rol');
});

check('E17: Regresión Scenario Challenge Draft 2 (Gwen JUNGLE, DPS mago sostenido, 2v2 español, perspectivas y ban peer Ashe)', () => {
  const gwenT9: DraftState = {
    playerSide: 'RED',
    turnIndex: 9,
    bluePicks: [
      { role: 'TOP', championId: 'Ornn', isAssigned: false },
      ...ALL_ROLES.slice(1).map(role => ({ role, championId: null, isAssigned: false })),
    ],
    redPicks: ALL_ROLES.map(role => ({
      role,
      championId: role === 'TOP' ? 'Jayce' : role === 'JUNGLE' ? 'Gwen' : null,
      isAssigned: role === 'TOP' || role === 'JUNGLE',
    })),
    blueBans: ['Hecarim', 'Rakan', 'Malphite'],
    redBans: ['Zoe', 'Ezreal', 'Xerath'],
  };

  const evGwen = evaluateDraftDeterministic(gwenT9, 'Gwen', 'JUNGLE', '', OFFICIAL_173_CHAMPIONS);
  const laneEv = evGwen.evidencePackage?.laneEvidence;
  assert.ok(laneEv, 'Debe incluir laneEvidence');
  if (laneEv!.score >= 58) {
    assert.equal(laneEv!.verdict, 'FAVORABLE', 'Verdict de lane >= 58 debe alinearse con edgeLabel ("Clara ventaja")');
    assert.equal(edgeLabel(58)?.labelKey, 'edge.clearAdv');
  }
  assert.ok(!laneEv!.matchupExplanation?.includes('posibles flex ya visibles: Ornn') && !evGwen.laneAnalysis?.includes('Ornn'), 'Ornn no debe listarse como posible flex ya visible en JUNGLE');
  assert.ok(!/perfil (MAGIC|PHYSICAL|MIXED)/.test(evGwen.strategicReasoning?.problemSolved || ''), 'strategicReasoning no debe exponer enum de daño crudo');
  assert.ok(!/^Condición de victoria en definición/i.test(evGwen.strategicReasoning?.problemCreated || ''), 'problemCreated no debe reciclar nota neutra de draft parcial');
  assert.ok(!evGwen.compositionAnalysis?.includes('Jayce (TOP) aporta herramientas de control, dispersión y desenganche'), 'Jayce TOP no debe figurar como peel/desenganche colectivo');
  const protectPlan = evGwen.evidencePackage?.compositionEvidence?.detectedWinConditions?.find(w => w.name === 'PROTECT_THE_HYPERCARRY');
  assert.ok(!protectPlan?.reasons.some(r => /\(Jayce\)/.test(r)), 'Jayce TOP no debe contarse como capa de pelado en PROTECT_THE_HYPERCARRY');
  assert.ok(!evGwen.evidencePackage?.compositionEvidence?.keyInteractions.some(k => /^Allied .*Ornn/i.test(k)), 'Ornn rival no debe etiquetarse como Allied');

  const gwenOrnnMech = evaluateAllMechanicalInteractions(champById('Gwen'), champById('Ornn'), 'ENEMY');
  assert.ok(!gwenOrnnMech.some(m => /\.\)/.test(m.description)), 'Mecánica Gwen vs Ornn no debe tener puntuaciones rotas como .)');

  const blue5: DraftState = {
    playerSide: 'BLUE',
    turnIndex: 20,
    bluePicks: [
      { role: 'TOP', championId: 'Ornn', isAssigned: true },
      { role: 'JUNGLE', championId: 'Karthus', isAssigned: true },
      { role: 'MID', championId: 'Azir', isAssigned: true },
      { role: 'ADC', championId: 'TwistedFate', isAssigned: true },
      { role: 'SUPPORT', championId: 'Zyra', isAssigned: true },
    ],
    redPicks: [
      { role: 'TOP', championId: 'Gwen', isAssigned: true },
      { role: 'JUNGLE', championId: 'Jayce', isAssigned: true },
      { role: 'MID', championId: 'Ekko', isAssigned: true },
      { role: 'ADC', championId: 'Kaisa', isAssigned: true },
      { role: 'SUPPORT', championId: 'Galio', isAssigned: true },
    ],
    blueBans: ['Hecarim', 'Rakan', 'Malphite', 'Seraphine', 'Kalista'],
    redBans: ['Zoe', 'Ezreal', 'Xerath', 'Ashe', 'Jhin'],
  };

  const compBlue = evaluateCompositionValue({
    allyTeam: blue5.bluePicks.map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: true })),
    enemyTeam: blue5.redPicks.map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: true })),
  });
  assert.ok(!compBlue.strategicDisadvantages.some(d => /sin daño continuo/i.test(d)), 'Karthus + Azir no deben marcarse como sin daño continuo');

  const duo = evaluateDuoLaneValue(
    { championId: 'Kaisa', role: 'ADC' },
    { championId: 'Galio', role: 'SUPPORT' },
    { championId: 'TwistedFate', role: 'ADC' },
    { championId: 'Zyra', role: 'SUPPORT' }
  );
  for (const s of [...duo.advantages, ...duo.disadvantages]) {
    assert.ok(!/command superior|deliver burst|absorbing harass|poke poke/i.test(s), `2v2 bot debe permanecer localizado en español: ${s}`);
  }

  const auto = analyzeCompositionDeterministic(blue5, OFFICIAL_173_CHAMPIONS);
  assert.ok(!/castigando La |aliada\b/.test(auto.winningReason || ''), `winningReason no debe filtrar mayúscula interna ni "aliada": ${auto.winningReason}`);

  const banAshe = buildContextualBanAnalysis({
    bannedChampId: 'Ashe',
    turnIndex: 14,
    banningSide: 'RED',
    playerSide: 'RED',
    stateAtBanTime: {
      ...blue5,
      bluePicks: [
        { role: 'TOP', championId: 'Ornn', isAssigned: false },
        { role: 'JUNGLE', championId: 'Karthus', isAssigned: false },
        { role: 'MID', championId: 'Azir', isAssigned: false },
        { role: 'ADC', championId: null, isAssigned: false },
        { role: 'SUPPORT', championId: null, isAssigned: false },
      ],
      redPicks: [
        { role: 'TOP', championId: 'Jayce', isAssigned: true },
        { role: 'JUNGLE', championId: 'Gwen', isAssigned: true },
        { role: 'MID', championId: 'Ekko', isAssigned: true },
        { role: 'ADC', championId: 'Kaisa', isAssigned: true },
        { role: 'SUPPORT', championId: null, isAssigned: false },
      ],
    },
    allChampions: OFFICIAL_173_CHAMPIONS,
  });
  assert.notEqual(banAshe.details.sameRolePeer, 'Mel', 'Ban Ashe con ADC disponible no debe sugerir Mel como par');
});

console.log(`\n🎉 AUDITORÍA TRANSVERSAL COMPLETADA: ${passed} checks OK`);
