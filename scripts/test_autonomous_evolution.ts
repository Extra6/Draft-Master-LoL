/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Suite de Verificación Integral — Evolución Autónoma de Draftmaster (Capas 1–4 + Labs)
 */

import { recommendDecision } from '../src/engines/decision';
import assert from 'node:assert/strict';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES } from '../src/utils/championRoles';
import { computeOverallValue } from '../src/types/draftEvidence';
import {
  DraftState,
  DraftSlot,
  Role,
  DRAFT_ORDER,
} from '../src/types';
import {
  getDataProvenanceReport,
  BUNDLED_PATCH_VERSION,
} from '../src/utils/patchKnowledgeService';
import {
  getAllChampions,
  getActivePatchVersionSync,
} from '../src/services/lolService';
import {
  calculateDeterministicBlindPickLaneValue,
} from '../src/utils/draftEvidenceBuilder';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import {
  evaluateDraftDeterministic,
  evaluateBanDeterministic,
  getBuilderRecommendationsDeterministic,
  analyzeCompositionDeterministic,
  simulateAiTurnDeterministic,
  generateScenarioDeterministic,
  handleDebateDeterministic,
  generateDraftLearningSummaryDeterministic,
  findCounterpicksDeterministic,
  WIN_CONDITION_CATALOG,
} from '../src/engines/autonomousDraftEngine';
import { buildBoardStateAtTurn } from '../src/utils/banEvaluationEngine';
import { ensureScenarioConsistency } from '../src/utils/scenarioValidationEngine';
import * as geminiClient from '../src/services/geminiService';

function createEmptyBoard(): DraftState {
  return {
    bluePicks: ALL_ROLES.map((r) => ({ championId: null, role: r, isAssigned: false })),
    redPicks: ALL_ROLES.map((r) => ({ championId: null, role: r, isAssigned: false })),
    blueBans: [],
    redBans: [],
    turnIndex: 6,
    playerSide: 'BLUE',
  };
}

function setSlot(
  slots: DraftSlot[],
  role: Role,
  champId: string,
  actor: 'USER' | 'AI' | 'OPPONENT' = 'USER'
): DraftSlot[] {
  return slots.map((s) =>
    s.role === role ? { ...s, championId: champId, isAssigned: true, actor } : s
  );
}

async function main() {
  let passed = 0;
  let total = 0;

  const runCheck = async (name: string, fn: () => Promise<void> | void) => {
    total++;
    try {
      await fn();
      passed++;
      console.log(`  [PASS] ${name}`);
    } catch (err: any) {
      console.error(`  [FAIL] ${name}: ${err?.message || err}`);
      if (err?.stack) console.error(err.stack);
    }
  };

  console.log('==================================================================');
  console.log('TEST SUITE: AUTONOMOUS COMPETITIVE INTELLIGENCE EVOLUTION');
  console.log('==================================================================');

  // 1. Capa 1: Patch Provenance & Zero Fake Stats
  await runCheck('Capa 1 — Proveniencia 16.23.1 y Cero WR/PR Inventados en 173 campeones', async () => {
    assert.equal(OFFICIAL_173_CHAMPIONS.length, 173, 'Debe existir el roster completo de 173 campeones');
    for (const champ of OFFICIAL_173_CHAMPIONS) {
      assert.equal(champ.winRate, undefined, `${champ.id} no debe tener winRate falso`);
      assert.equal(champ.pickRate, undefined, `${champ.id} no debe tener pickRate falso`);
    }
    const report = getDataProvenanceReport(getActivePatchVersionSync(), false);
    assert.equal(report.bundledPatchVersion, BUNDLED_PATCH_VERSION);
    assert.equal(report.layers.externalCompetitiveStats.winRateAvailable, false);
    assert.equal(report.layers.externalCompetitiveStats.pickRateAvailable, false);
    assert.ok(report.layers.officialData.rosterCount === 173);
    assert.equal(report.layers.mechanicalProfiles.coveredCount, 173);
    assert.equal(report.layers.strategicInferences.coveredCount, 173);

    // Ensure lolService fallback list also omits winRate/pickRate
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new Error('offline');
    };
    try {
      const loaded = await getAllChampions();
      assert.equal(loaded.length, 173);
      assert.ok(loaded.every((c) => c.winRate === undefined && c.pickRate === undefined));
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  // 2. Single Mathematical Authority & Malphite ADC Blind Pick Fix
  await runCheck('Capa 2 — Autoridad matemática única (40/60) y penalización coherente a Malphite ADC blind pick', () => {
    assert.equal(computeOverallValue(80, 60), Math.round(80 * 0.4 + 60 * 0.6));
    const malphBlind = calculateDeterministicBlindPickLaneValue(
      'Malphite',
      'ADC',
      getChampionCapabilities('Malphite')
    );
    const jinxBlind = calculateDeterministicBlindPickLaneValue(
      'Jinx',
      'ADC',
      getChampionCapabilities('Jinx')
    );
    const caitBlind = calculateDeterministicBlindPickLaneValue(
      'Caitlyn',
      'ADC',
      getChampionCapabilities('Caitlyn')
    );
    assert.ok(
      malphBlind.score <= 50,
      `Malphite ADC blind pick debería estar penalizado (<=50), obtenido: ${malphBlind.score}`
    );
    assert.equal(malphBlind.blindPickBreakdown.viabilityTier, 'STRUCTURALLY_COSTLY');
    assert.ok(
      jinxBlind.score >= malphBlind.score + 10 && caitBlind.score >= 60,
      `Jinx ADC (${jinxBlind.score}) y Caitlyn ADC (${caitBlind.score}) deben superar claramente a Malphite ADC (${malphBlind.score})`
    );
  });

  // 3. Exhaustive 173 x 5 = 865 Role Combinations Matrix Stability
  await runCheck('Cobertura 173 × 5 (865 combinaciones) sin errores ni valores fuera de rango', () => {
    let evaluated = 0;
    for (const champ of OFFICIAL_173_CHAMPIONS) {
      const caps = getChampionCapabilities(champ.id);
      for (const role of ALL_ROLES) {
        const res = calculateDeterministicBlindPickLaneValue(champ.id, role, caps);
        assert.ok(Number.isFinite(res.score) && res.score >= 0 && res.score <= 100);
        assert.ok(res.blindPickBreakdown.individualSafety >= 0 && res.blindPickBreakdown.individualSafety <= 100);
        assert.ok(res.blindPickBreakdown.roleViabilityScore >= 0 && res.blindPickBreakdown.roleViabilityScore <= 100);
        evaluated++;
      }
    }
    assert.equal(evaluated, 865);
  });

  // 4. All 8 Autonomous Engine Operations Offline
  await runCheck('Capa 2+3 — Todas las 8 operaciones de autonomousDraftEngine operan 100% offline', () => {
    const board = createEmptyBoard();
    board.bluePicks = setSlot(board.bluePicks, 'TOP', 'Ornn');
    board.redPicks = setSlot(board.redPicks, 'TOP', 'Aatrox', 'OPPONENT');
    board.blueBans = ['Vayne', 'Fiora'];
    board.redBans = ['Azir', 'Maokai'];

    // 4.1 evaluateDraftDeterministic
    const pickEval = evaluateDraftDeterministic(
      board,
      'Sejuani',
      'JUNGLE',
      'Asegurar frontline e iniciación para peleas 5v5',
      OFFICIAL_173_CHAMPIONS
    );
    assert.equal(pickEval.analysisOrigin, 'INTERNAL_ENGINE');
    assert.equal(pickEval.isUnavailable, false);
    assert.equal(
      pickEval.overallValue,
      computeOverallValue(pickEval.laneValue!, pickEval.compositionValue!)
    );
    assert.ok(pickEval.strategicReasoning && pickEval.strategicReasoning.teamNeeds.length > 0);
    assert.ok(pickEval.strategicReasoning?.problemSolved);
    assert.ok(pickEval.strategicReasoning?.problemCreated);
    assert.ok(pickEval.decisionTrace && pickEval.decisionTrace.dataSourcesUsed.length > 0);
    assert.ok(pickEval.decisionTrace!.appliedRules.length > 0);
    assert.ok(pickEval.decisionTrace!.whatWouldChangeConclusion.length > 0);

    // 4.2 evaluateBanDeterministic
    const banEval = evaluateBanDeterministic(
      { ...board, turnIndex: 13 },
      'Vayne',
      OFFICIAL_173_CHAMPIONS
    );
    assert.equal(banEval.analysisOrigin, 'INTERNAL_ENGINE');
    assert.ok(banEval.explanation.length > 10);

    // 4.3 getBuilderRecommendationsDeterministic
    const recRes = getBuilderRecommendationsDeterministic(
      board,
      'MID',
      OFFICIAL_173_CHAMPIONS,
      undefined,
      'BLUE'
    );
    assert.equal(recRes.analysisOrigin, 'INTERNAL_ENGINE');
    assert.ok(recRes.recommendations.length >= 3);
    const boardUsedIds = new Set(['ornn', 'aatrox', 'vayne', 'fiora', 'azir', 'maokai']);
    for (const r of recRes.recommendations) {
      assert.ok(!boardUsedIds.has(r.championId.toLowerCase()), `No debe sugerir campeón tomado: ${r.championId}`);
    }

    // 4.4 analyzeCompositionDeterministic
    const comp = analyzeCompositionDeterministic(board);
    assert.equal(comp.analysisOrigin, 'INTERNAL_ENGINE');
    assert.ok(comp.blueTeam.strengths.length > 0);
    assert.ok(comp.overallVerdict.length > 10);

    // 4.5 simulateAiTurnDeterministic (Pick & Ban)
    const aiPick = simulateAiTurnDeterministic({ ...board, turnIndex: 7 }, OFFICIAL_173_CHAMPIONS);
    assert.ok(aiPick.championId && !boardUsedIds.has(aiPick.championId.toLowerCase()));
    const aiBan = simulateAiTurnDeterministic({ ...board, turnIndex: 12 }, OFFICIAL_173_CHAMPIONS);
    assert.ok(aiBan.championId && !boardUsedIds.has(aiBan.championId.toLowerCase()));

    // 4.6 generateScenarioDeterministic + consistency
    const scen = ensureScenarioConsistency(
      generateScenarioDeterministic(OFFICIAL_173_CHAMPIONS, 'BLUE', 'PICK', 'MID'),
      OFFICIAL_173_CHAMPIONS
    );
    assert.ok(scen.title && scen.goal);

    // 4.7 handleDebateDeterministic
    const debate = handleDebateDeterministic(
      board,
      'Sejuani',
      'Aportamos frontline e iniciación para compensar el draft',
      pickEval
    );
    assert.ok(typeof debate.finalScore === 'number' && debate.aiVerdict.length > 10);

    // 4.8 generateDraftLearningSummaryDeterministic
    const completedBoard: DraftState = {
      ...board,
      turnIndex: DRAFT_ORDER.length,
      bluePicks: [
        { championId: 'Ornn', role: 'TOP', isAssigned: true, pickNumber: 1, actor: 'USER' },
        { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true, pickNumber: 2, actor: 'USER' },
        { championId: 'Orianna', role: 'MID', isAssigned: true, pickNumber: 3, actor: 'USER' },
        { championId: 'Jinx', role: 'ADC', isAssigned: true, pickNumber: 4, actor: 'USER' },
        { championId: 'Thresh', role: 'SUPPORT', isAssigned: true, pickNumber: 5, actor: 'USER' },
      ],
      redPicks: [
        { championId: 'Aatrox', role: 'TOP', isAssigned: true, pickNumber: 1, actor: 'OPPONENT' },
        { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true, pickNumber: 2, actor: 'OPPONENT' },
        { championId: 'Syndra', role: 'MID', isAssigned: true, pickNumber: 3, actor: 'OPPONENT' },
        { championId: 'Caitlyn', role: 'ADC', isAssigned: true, pickNumber: 4, actor: 'OPPONENT' },
        { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true, pickNumber: 5, actor: 'OPPONENT' },
      ],
    };
    const summary = generateDraftLearningSummaryDeterministic(
      [
        {
          turnIndex: 6,
          type: 'PICK',
          side: 'BLUE',
          championId: 'Ornn',
          role: 'TOP',
          score: 82,
          laneValue: 76,
          compositionValue: 86,
          actor: 'USER',
          insight: pickEval.insight,
        },
      ],
      completedBoard,
      OFFICIAL_173_CHAMPIONS
    );
    assert.ok(typeof summary.overallDraftValue === 'number');
    assert.ok((summary.whatYouDidWell?.length || 0) > 0);
  });

  // 5. Labs & Replay Chronological Zero-Hindsight Verification
  await runCheck('Laboratorios — Counterpick Lab, 14 Win Conditions y Replay sin sesgo futuro', () => {
    assert.equal(WIN_CONDITION_CATALOG.length, 14);
    const counters = findCounterpicksDeterministic({
      role: 'TOP',
      enemyChampionId: 'Aatrox',
      limit: 6,
    });
    assert.equal(counters.length, 6);
    // findCounterpicksDeterministic ordena deliberadamente por rankScore (laneValue atenuado + evidencia Diamante 4+ - penalización de rol),
    // no por laneValue crudo (ver test_counterpick_lab.ts).
    for (let i = 1; i < counters.length; i++) {
      assert.ok(
        counters[i - 1].rankScore >= counters[i].rankScore,
        `rankScore descendente en posición ${i}: ${counters[i - 1].champion.id} (${counters[i - 1].rankScore}) < ${counters[i].champion.id} (${counters[i].rankScore})`
      );
    }

    const fullBoard = createEmptyBoard();
    fullBoard.blueBans = ['A', 'B', 'C', 'D', 'E'];
    fullBoard.redBans = ['F', 'G', 'H', 'I', 'J'];
    fullBoard.bluePicks = [
      { championId: 'Ornn', role: 'TOP', isAssigned: true, pickNumber: 1 },
      { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true, pickNumber: 2 },
      { championId: 'Orianna', role: 'MID', isAssigned: true, pickNumber: 3 },
      { championId: 'Jinx', role: 'ADC', isAssigned: true, pickNumber: 4 },
      { championId: 'Thresh', role: 'SUPPORT', isAssigned: true, pickNumber: 5 },
    ];
    fullBoard.redPicks = [
      { championId: 'Aatrox', role: 'TOP', isAssigned: true, pickNumber: 1 },
      { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true, pickNumber: 2 },
      { championId: 'Syndra', role: 'MID', isAssigned: true, pickNumber: 3 },
      { championId: 'Caitlyn', role: 'ADC', isAssigned: true, pickNumber: 4 },
      { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true, pickNumber: 5 },
    ];
    fullBoard.turnIndex = DRAFT_ORDER.length;

    const atTurn7 = buildBoardStateAtTurn(fullBoard, 7);
    assert.equal(atTurn7.bluePicks.length, 1, 'Al turno 7 solo debe verse B1');
    assert.equal(atTurn7.redPicks.length, 0, 'Al turno 7 no debe filtrarse ningún pick rojo futuro');
    assert.equal(atTurn7.blueBans.length, 3);
    assert.equal(atTurn7.redBans.length, 3);
  });

  // 6. Capa 4 — Client Gemini Service Graceful Offline + Invalid AI Payload Fallback
  await runCheck('Capa 4 — Cliente geminiService cae limpiamente al motor determinista en fallo de red/timeout/offline', async () => {
    const board = createEmptyBoard();
    board.bluePicks = setSlot(board.bluePicks, 'TOP', 'Ornn');
    board.redPicks = setSlot(board.redPicks, 'TOP', 'Aatrox', 'OPPONENT');

    // A) Offline mode active
    geminiClient.setAutonomousOfflineMode(true);
    const evOffline = await geminiClient.evaluateDraft(
      board,
      'Sejuani',
      'JUNGLE',
      'Controlar peleas grupales',
      OFFICIAL_173_CHAMPIONS
    );
    assert.equal(evOffline.isUnavailable, false);
    assert.equal(evOffline.analysisOrigin, 'INTERNAL_ENGINE');

    // B) Online mode but backend returns HTTP 503
    geminiClient.setAutonomousOfflineMode(false);
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ error: 'Service down' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    try {
      const evFail = await geminiClient.evaluateDraft(
        board,
        'Sejuani',
        'JUNGLE',
        'Controlar peleas grupales',
        OFFICIAL_173_CHAMPIONS
      );
      assert.equal(evFail.isUnavailable, false);
      assert.equal(evFail.analysisOrigin, 'INTERNAL_ENGINE');

      // Las recomendaciones de picks las produce únicamente el Decision Engine local (sin red).
      const recsFail = recommendDecision(board, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO', forcedTurn: { side: 'BLUE', type: 'PICK' }, onlyRoles: ['MID'] });
      assert.ok(recsFail.best && recsFail.alternatives.length >= 1);

      const compFail = await geminiClient.analyzeComposition(board);
      assert.equal(compFail.analysisOrigin, 'INTERNAL_ENGINE');
    } finally {
      globalThis.fetch = origFetch;
      geminiClient.setAutonomousOfflineMode(false);
    }
  });

  console.log(`\nRESULTADO FINAL: ${passed}/${total} pruebas superadas.`);
  if (passed !== total) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
