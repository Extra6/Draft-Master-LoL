import {
  TacticalDecisionRecord,
  DraftScenario,
  DraftState,
  Champion,
  Role,
  Side,
  DraftEvaluation,
  DRAFT_ORDER,
} from "../src/types";
import {
  loadTacticalHistory,
  saveTacticalHistory,
  clearTacticalHistory,
  buildTacticalDecisionRecord,
  validateTacticalDecisionRecord,
  TACTICAL_HISTORY_STORAGE_KEY,
} from "../src/services/tacticalHistoryService";
import {
  generateLongitudinalLearningSummary,
} from "../src/services/longitudinalLearningService";

// Mock localStorage for Node environment
class MockLocalStorage {
  private store: Record<string, string> = {};

  getItem(key: string): string | null {
    return this.store[key] ?? null;
  }

  setItem(key: string, value: string): void {
    this.store[key] = String(value);
  }

  removeItem(key: string): void {
    delete this.store[key];
  }

  clear(): void {
    this.store = {};
  }
}

const mockStorage = new MockLocalStorage();
(global as any).localStorage = mockStorage;

// Helper to construct sample champion
function createMockChampion(name: string): Champion {
  return {
    id: name.toLowerCase(),
    name,
    title: "The Champion",
    image: "",
    tags: ["Mage"],
  };
}

// Helper to construct mock draft state
function createMockDraft(turnIndex: number, bluePicks: string[] = [], redPicks: string[] = [], blueBans: string[] = [], redBans: string[] = []): DraftState {
  const ROLES: Role[] = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];
  return {
    turnIndex,
    blueBans: [...blueBans, ...Array(5 - blueBans.length).fill(null)],
    redBans: [...redBans, ...Array(5 - redBans.length).fill(null)],
    bluePicks: ROLES.map((r, i) => ({
      role: r,
      championId: bluePicks[i] || null,
      isAssigned: !!bluePicks[i],
    })),
    redPicks: ROLES.map((r, i) => ({
      role: r,
      championId: redPicks[i] || null,
      isAssigned: !!redPicks[i],
    })),
    playerSide: "BLUE",
  };
}

// Helper to construct mock evaluation
function createMockEvaluation(overrides?: Partial<DraftEvaluation>): DraftEvaluation {
  return {
    score: 85,
    laneValue: 80,
    compositionValue: 88,
    isUnavailable: false,
    explanation: "Solid tactical execution against enemy composition.",
    pros: ["Strong scaling", "Counter pick secured"],
    cons: ["Vulnerable to early dive"],
    alternativeSuggestions: [],
    tacticalTips: ["Play safe level 1-3"],
    insight: {
      verdict: "EXCELLENT",
      keyReason: "Directly counters primary threat",
      strategicConcept: "Flex Ambiguity & Counter Denial",
      whatYouSawRight: "Identified lane matchup advantage",
      whatYouMissed: "Did not account for jungle pathing at minute 3",
      betterAlternative: null,
    },
    ...overrides,
  };
}

async function runAudit() {
  console.log("=================================================");
  console.log("INDEPENDENT TECHNICAL AUDIT - PHASE 9B");
  console.log("=================================================\n");

  const results: { test: string; status: "PASS" | "FAIL" | "WARN"; details: string }[] = [];

  // -------------------------------------------------------------------------
  // TEST 1: Persistencia real
  // -------------------------------------------------------------------------
  console.log("--- 1. Testing Persistencia Real ---");
  mockStorage.clear();

  // 1. Complete Scenario A
  const scenarioA: DraftScenario = {
    id: "scenario-A-101",
    archetype: "anti-dive",
    title: "Surviving Dive Threat",
    description: "Enemy drafted heavy dive composition",
    draftComplexity: { decisionClarity: "HIGH_TRADE_OFFS", synergyProfile: "OBVIOUS_COMBO", tacticalDilemma: "Survive dive" },
    goal: "Pick anti-dive support",
    decisionType: "PICK",
    targetTurnIndex: 9,
    initialState: {
      bluePicks: [{ championId: "Sion", role: "TOP" }],
      redPicks: [{ championId: "Renekton", role: "TOP" }, { championId: "Elise", role: "JUNGLE" }],
      blueBans: ["Leblanc", "Zed", "Jayce"],
      redBans: ["Nautilus", "Thresh", "Lulu"],
      currentTurn: "BLUE",
    },
  };

  const draftA = createMockDraft(9, ["Sion"], ["Renekton", "Elise"], ["Leblanc", "Zed", "Jayce"], ["Nautilus", "Thresh", "Lulu"]);
  const champA = createMockChampion("Janna");
  const evalA = createMockEvaluation({ score: 92 });

  const recordA = buildTacticalDecisionRecord({
    scenario: scenarioA,
    draft: draftA,
    champ: champA,
    role: "SUPPORT",
    type: "PICK",
    side: "BLUE",
    evaluation: evalA,
  });

  let inMemoryHistory = [recordA];
  saveTacticalHistory(inMemoryHistory);

  // Check 1 record in memory & localStorage
  const loadedAfterA = loadTacticalHistory();
  const test1_step2 = inMemoryHistory.length === 1 && loadedAfterA.length === 1 && loadedAfterA[0].id === recordA.id;

  // Create Scenario B (simulate startNewDraft)
  // startNewDraft clears draft/scenario but preserves history!
  const scenarioB: DraftScenario = {
    id: "scenario-B-202",
    archetype: "split-push",
    title: "1-3-1 Tempo Execution",
    description: "Enemy lacks side-lane responses",
    draftComplexity: { decisionClarity: "HIGH_TRADE_OFFS", synergyProfile: "OBVIOUS_COMBO", tacticalDilemma: "Pressure sides" },
    goal: "Ban primary split counter",
    decisionType: "BAN",
    targetTurnIndex: 13,
    initialState: {
      bluePicks: [{ championId: "Camille", role: "TOP" }],
      redPicks: [{ championId: "Fiora", role: "TOP" }],
      blueBans: ["Jax", "Shen", "Malphite"],
      redBans: ["Poppy", "Ornn", "Kennen"],
      currentTurn: "RED",
    },
  };

  // Confirm Record A remains before B is completed
  const test1_step4 = loadTacticalHistory().length === 1 && loadTacticalHistory()[0].id === recordA.id;

  // Complete B
  const draftB = createMockDraft(13, ["Camille"], ["Fiora"], ["Jax", "Shen", "Malphite"], ["Poppy", "Ornn", "Kennen"]);
  const champB = createMockChampion("TwistedFate");
  const evalB = createMockEvaluation({ score: 88 });

  const recordB = buildTacticalDecisionRecord({
    scenario: scenarioB,
    draft: draftB,
    champ: champB,
    type: "BAN",
    side: "RED",
    evaluation: evalB,
  });

  inMemoryHistory = [...inMemoryHistory, recordB];
  saveTacticalHistory(inMemoryHistory);

  const loadedAfterB = loadTacticalHistory();
  const test1_step6 = inMemoryHistory.length === 2 && loadedAfterB.length === 2;

  // Simulate application reload (new fresh instance reading localStorage)
  const reloadedHistory = loadTacticalHistory();
  const test1_step8 = reloadedHistory.length === 2 &&
    reloadedHistory[0].scenarioId === "scenario-A-101" &&
    reloadedHistory[1].scenarioId === "scenario-B-202";

  const pass1 = test1_step2 && test1_step4 && test1_step6 && test1_step8;
  results.push({
    test: "1. Persistencia real (A -> B -> Reload)",
    status: pass1 ? "PASS" : "FAIL",
    details: `Step 2 (A saved): ${test1_step2}, Step 4 (A remains on B init): ${test1_step4}, Step 6 (2 records after B): ${test1_step6}, Step 8 (Reload contains 2): ${test1_step8}`,
  });

  // -------------------------------------------------------------------------
  // TEST 2: Identidad y duplicados
  // -------------------------------------------------------------------------
  console.log("--- 2. Testing Identidad y Duplicados ---");

  // 2a. Same turnIndex + same type in two different scenarios
  const sc1 = { ...scenarioA, id: "sc-alpha" };
  const sc2 = { ...scenarioA, id: "sc-beta" };
  const rec2a_1 = buildTacticalDecisionRecord({
    scenario: sc1,
    draft: draftA,
    champ: champA,
    type: "PICK",
    side: "BLUE",
    role: "SUPPORT",
    evaluation: evalA,
  });
  const rec2a_2 = buildTacticalDecisionRecord({
    scenario: sc2,
    draft: draftA,
    champ: champA,
    type: "PICK",
    side: "BLUE",
    role: "SUPPORT",
    evaluation: evalA,
  });
  const distinctScenarios = rec2a_1.id !== rec2a_2.id;

  // 2b. Same champion in two different scenarios
  const distinctChampsAcrossScenarios = rec2a_1.championId === rec2a_2.championId && rec2a_1.id !== rec2a_2.id;

  // 2c. Two legitimate consecutive decisions
  const distinctConsecutive = recordA.id !== recordB.id;

  // 2d & 2e. React re-render / repeated execution of recording effect
  // Let's test how duplicate detection behaves if the exact same record is passed
  const testHistoryWithDupes: TacticalDecisionRecord[] = [rec2a_1];
  const isDuplicateDetectedBySameId = testHistoryWithDupes.some(r => r.id === rec2a_1.id);

  // What if someone re-runs buildTacticalDecisionRecord for the exact same scenario and turn?
  const rec2_dupCall = buildTacticalDecisionRecord({
    scenario: sc1,
    draft: draftA,
    champ: champA,
    type: "PICK",
    side: "BLUE",
    role: "SUPPORT",
    evaluation: evalA,
  });
  const idIsDeterministicAndIdempotent = rec2a_1.id === rec2_dupCall.id;

  results.push({
    test: "2a. Same turnIndex + type across different scenarios",
    status: distinctScenarios ? "PASS" : "FAIL",
    details: `rec1.id = ${rec2a_1.id}, rec2.id = ${rec2a_2.id}`,
  });

  results.push({
    test: "2b. Same champion across different scenarios",
    status: distinctChampsAcrossScenarios ? "PASS" : "FAIL",
    details: `Both picked ${champA.name}, distinct IDs generated.`,
  });

  results.push({
    test: "2c. Consecutive legitimate decisions stored",
    status: distinctConsecutive ? "PASS" : "FAIL",
    details: `Consecutive records preserve individual identities.`,
  });

  results.push({
    test: "2d/e. Idempotency & Re-render duplication check",
    status: idIsDeterministicAndIdempotent ? "PASS" : "FAIL",
    details: idIsDeterministicAndIdempotent
      ? `ID is strictly deterministic per scenario turn: ${rec2a_1.id} === ${rec2_dupCall.id}`
      : "ID changed between identical calls.",
  });

  // -------------------------------------------------------------------------
  // TEST 3: Snapshot epistemológico (4 real examples)
  // -------------------------------------------------------------------------
  console.log("--- 3. Testing Snapshot Epistemológico ---");

  // 3a. Ban Phase 1 (Turn 2, Blue Ban 2)
  const draftEarlyBan = createMockDraft(2, [], [], ["Aatrox"], ["Ashe"]);
  const champEarlyBan = createMockChampion("Sejuani");
  const recordEarlyBan = buildTacticalDecisionRecord({
    scenario: { ...scenarioA, id: "sc-early-ban", archetype: "flex-ambiguity" },
    draft: draftEarlyBan,
    champ: champEarlyBan,
    type: "BAN",
    side: "BLUE",
    evaluation: createMockEvaluation({ score: 78 }),
  });

  // 3b. Early Pick (Turn 7, Blue Pick 1)
  const draftEarlyPick = createMockDraft(6, [], [], ["Aatrox", "Ahri", "Akali"], ["Ashe", "Azir", "Braum"]);
  const champEarlyPick = createMockChampion("Varus");
  const recordEarlyPick = buildTacticalDecisionRecord({
    scenario: { ...scenarioA, id: "sc-early-pick", archetype: "poke-siege" },
    draft: draftEarlyPick,
    champ: champEarlyPick,
    role: "ADC",
    type: "PICK",
    side: "BLUE",
    evaluation: createMockEvaluation({ score: 91 }),
  });

  // 3c. Ban Phase 2 (Turn 13, Red Ban 4)
  const draftLateBan = createMockDraft(
    13,
    ["Varus", "Rell", "Jayce"],
    ["Kalista", "Nautilus", "Maokai"],
    ["Aatrox", "Ahri", "Akali"],
    ["Ashe", "Azir", "Braum"]
  );
  const champLateBan = createMockChampion("Gnar");
  const recordLateBan = buildTacticalDecisionRecord({
    scenario: { ...scenarioA, id: "sc-late-ban", archetype: "split-push" },
    draft: draftLateBan,
    champ: champLateBan,
    type: "BAN",
    side: "RED",
    evaluation: createMockEvaluation({ score: 82 }),
  });

  // 3d. Late Pick (Turn 19, Red Pick 5 / Counterpick)
  const draftLatePick = createMockDraft(
    19,
    ["Varus", "Rell", "Jayce", "Sejuani"],
    ["Kalista", "Nautilus", "Maokai", "Tristana"],
    ["Aatrox", "Ahri", "Akali", "Renekton", "Jax"],
    ["Ashe", "Azir", "Braum", "Gnar", "Kennen"]
  );
  const champLatePick = createMockChampion("Fiora");
  const recordLatePick = buildTacticalDecisionRecord({
    scenario: { ...scenarioA, id: "sc-late-pick", archetype: "split-push" },
    draft: draftLatePick,
    champ: champLatePick,
    role: "TOP",
    type: "PICK",
    side: "RED",
    evaluation: createMockEvaluation({ score: 96 }),
  });

  // Verification:
  // 1. None of the snapshots contain the champion chosen/banned in that turn
  const earlyBanSnapValid = !recordEarlyBan.boardStateSnapshot.blueBans.includes("Sejuani") &&
    recordEarlyBan.boardStateSnapshot.blueBans.length === 1 &&
    recordEarlyBan.boardStateSnapshot.redBans.length === 1 &&
    recordEarlyBan.boardStateSnapshot.bluePicks.length === 0;

  const earlyPickSnapValid = !recordEarlyPick.boardStateSnapshot.bluePicks.includes("Varus") &&
    recordEarlyPick.boardStateSnapshot.blueBans.length === 3 &&
    recordEarlyPick.boardStateSnapshot.redBans.length === 3 &&
    recordEarlyPick.boardStateSnapshot.bluePicks.length === 0;

  const lateBanSnapValid = !recordLateBan.boardStateSnapshot.redBans.includes("Gnar") &&
    recordLateBan.boardStateSnapshot.bluePicks.length === 3 &&
    recordLateBan.boardStateSnapshot.redPicks.length === 3;

  const latePickSnapValid = !recordLatePick.boardStateSnapshot.redPicks.includes("Fiora") &&
    recordLatePick.boardStateSnapshot.bluePicks.length === 4 &&
    recordLatePick.boardStateSnapshot.redPicks.length === 4;

  const pass3 = earlyBanSnapValid && earlyPickSnapValid && lateBanSnapValid && latePickSnapValid;

  results.push({
    test: "3. Snapshot epistemológico (Pre-decision visibility only)",
    status: pass3 ? "PASS" : "FAIL",
    details: `Early Ban clean: ${earlyBanSnapValid}, Early Pick clean: ${earlyPickSnapValid}, Late Ban clean: ${lateBanSnapValid}, Late Pick clean: ${latePickSnapValid}`,
  });

  // -------------------------------------------------------------------------
  // TEST 4: scenarioId y archetype
  // -------------------------------------------------------------------------
  console.log("--- 4. Testing scenarioId y Archetype ---");

  const hasScenarioId = !!recordA.scenarioId && recordA.scenarioId === "scenario-A-101";
  const hasArchetype = !!recordA.archetype && recordA.archetype === "anti-dive";
  const consecutiveDiffIds = recordA.scenarioId !== recordB.scenarioId;

  // Check fallback extraction if scenario.archetype is missing across all 6 canonical archetypes
  const canonicalIds = [
    "anti-dive",
    "split-push",
    "wombo-combo",
    "poke-siege",
    "flex-ambiguity",
    "off-meta-counter",
  ];

  const fallbackTestsPassed = canonicalIds.every((canonicalId) => {
    const rec = buildTacticalDecisionRecord({
      scenario: { id: `fallback-${canonicalId}-seed123` } as any,
      draft: draftA,
      champ: champA,
      type: "PICK",
      side: "BLUE",
      evaluation: evalA,
    });
    return rec.archetype === canonicalId;
  });

  // Also verify that when scenario.archetype is explicitly provided, it takes direct priority
  const directArchetypeRecord = buildTacticalDecisionRecord({
    scenario: { id: "gemini-generated-999", archetype: "flex-ambiguity" } as any,
    draft: draftA,
    champ: champA,
    type: "PICK",
    side: "BLUE",
    evaluation: evalA,
  });
  const directArchetypePriority = directArchetypeRecord.archetype === "flex-ambiguity";

  const pass4 = hasScenarioId && hasArchetype && consecutiveDiffIds && fallbackTestsPassed && directArchetypePriority;
  results.push({
    test: "4. scenarioId y archetype population (Todos los 6 canónicos intactos y prioridad directa)",
    status: pass4 ? "PASS" : "FAIL",
    details: `ScenarioId present: ${hasScenarioId}, Archetype present: ${hasArchetype}, Distinct IDs across scenarios: ${consecutiveDiffIds}, All 6 canonical fallback archetypes parsed: ${fallbackTestsPassed}, Direct archetype priority: ${directArchetypePriority}`,
  });

  // -------------------------------------------------------------------------
  // TEST 5: Datos de evaluación (Fidelidad exacta)
  // -------------------------------------------------------------------------
  console.log("--- 5. Testing Fidelidad de Datos de Evaluación ---");

  const test5_score = recordA.score === evalA.score;
  const test5_lane = recordA.laneValue === evalA.laneValue;
  const test5_comp = recordA.compositionValue === evalA.compositionValue;
  const test5_verdict = recordA.verdict === evalA.insight?.verdict;
  const test5_concept = recordA.strategicConcept === evalA.insight?.strategicConcept;
  const test5_blindspot = recordA.missedBlindspot === evalA.insight?.whatYouMissed;

  const pass5 = test5_score && test5_lane && test5_comp && test5_verdict && test5_concept && test5_blindspot;
  results.push({
    test: "5. Fidelidad de datos de evaluación (Sin recálculo ni multiplicadores)",
    status: pass5 ? "PASS" : "FAIL",
    details: `Score: ${test5_score} (${recordA.score}), Lane: ${test5_lane} (${recordA.laneValue}), Comp: ${test5_comp} (${recordA.compositionValue}), Verdict: ${test5_verdict} (${recordA.verdict}), Concept: ${test5_concept}, Blindspot: ${test5_blindspot}`,
  });

  // -------------------------------------------------------------------------
  // TEST 6: Muestra mínima de 8
  // -------------------------------------------------------------------------
  console.log("--- 6. Testing Muestra Mínima de 8 (0, 3, 7, 8, 9) ---");

  function makeRecordsForCategory(count: number, archetype: string, concept: string): TacticalDecisionRecord[] {
    const list: TacticalDecisionRecord[] = [];
    for (let i = 0; i < count; i++) {
      list.push({
        id: `test-rec-${archetype}-${i}`,
        timestamp: new Date().toISOString(),
        scenarioId: `sc-${archetype}-${i}`,
        archetype,
        turnIndex: 8,
        turnLabel: "T8 - Pick",
        decisionType: "PICK",
        side: "BLUE",
        championId: `Champ_${i}`,
        role: "MID",
        boardStateSnapshot: { bluePicks: [], redPicks: [], blueBans: [], redBans: [], turnIndex: 8 },
        score: 75 + (i % 15),
        laneValue: 70,
        compositionValue: 80,
        verdict: (i % 2 === 0 ? "EXCELLENT" : "SOLID"),
        strategicConcept: concept,
        missedBlindspot: `Blindspot example ${i}`,
      });
    }
    return list;
  }

  // 0 observations
  const sum0 = generateLongitudinalLearningSummary([]);
  const test6_0 = !sum0.sufficientSampleAvailable && sum0.qualifiedDimensions.length === 0;

  // 3 observations
  const hist3 = makeRecordsForCategory(3, "anti-dive", "Dive Denial");
  const sum3 = generateLongitudinalLearningSummary(hist3);
  const test6_3 = !sum3.sufficientSampleAvailable && sum3.qualifiedDimensions.length === 0 &&
    sum3.globalNotice.includes("Todavía no hay suficientes decisiones");

  // 7 observations
  const hist7 = makeRecordsForCategory(7, "anti-dive", "Dive Denial");
  const sum7 = generateLongitudinalLearningSummary(hist7);
  const test6_7 = !sum7.sufficientSampleAvailable && sum7.qualifiedDimensions.length === 0 &&
    sum7.globalNotice.includes("Todavía no hay suficientes decisiones");

  // 8 observations
  const hist8 = makeRecordsForCategory(8, "anti-dive", "Dive Denial");
  const sum8 = generateLongitudinalLearningSummary(hist8);
  const test6_8 = sum8.sufficientSampleAvailable && sum8.qualifiedDimensions.length > 0 &&
    sum8.qualifiedDimensions.some(d => d.sampleSufficient && d.totalDecisions === 8);

  // 9 observations
  const hist9 = makeRecordsForCategory(9, "anti-dive", "Dive Denial");
  const sum9 = generateLongitudinalLearningSummary(hist9);
  const test6_9 = sum9.sufficientSampleAvailable &&
    sum9.qualifiedDimensions.some(d => d.sampleSufficient && d.totalDecisions === 9);

  // Cross-category test: 20 total, 5 anti-dive, 15 split-push
  const histMixed = [
    ...makeRecordsForCategory(5, "anti-dive", "Anti Dive Concept"),
    ...makeRecordsForCategory(15, "split-push", "Split Push Concept"),
  ];
  const sumMixed = generateLongitudinalLearningSummary(histMixed);

  // In mixed: archetype 'split-push' has 15 (qualified), archetype 'anti-dive' has 5 (UNQUALIFIED!)
  const antiDiveQualified = sumMixed.qualifiedDimensions.some(d => d.key === "archetype-anti-dive");
  const splitPushQualified = sumMixed.qualifiedDimensions.some(d => d.key === "archetype-split-push");
  const test6_mixed = !antiDiveQualified && splitPushQualified;

  const pass6 = test6_0 && test6_3 && test6_7 && test6_8 && test6_9 && test6_mixed;
  results.push({
    test: "6. Muestra mínima de 8 estricta (0, 3, 7, 8, 9 y no-contaminación entre categorías)",
    status: pass6 ? "PASS" : "FAIL",
    details: `0 obs: ${test6_0}, 3 obs: ${test6_3}, 7 obs: ${test6_7}, 8 obs: ${test6_8}, 9 obs: ${test6_9}, Category isolation (5 Anti-Dive unqualified vs 15 Split qualified): ${test6_mixed}`,
  });

  // -------------------------------------------------------------------------
  // TEST 7: Calidad del análisis longitudinal (Aislamiento por dimensión)
  // -------------------------------------------------------------------------
  console.log("--- 7. Testing Aislamiento por Dimensión ---");

  const splitDim = sumMixed.qualifiedDimensions.find(d => d.key === "archetype-split-push");
  const test7_splitCount = splitDim?.totalDecisions === 15;
  // Verify splitDim average only averages the 15 split push decisions
  const splitRecordsOnly = histMixed.filter(r => r.archetype === "split-push");
  const expectedSplitAvg = Math.round(splitRecordsOnly.reduce((s, r) => s + r.score, 0) / 15);
  const test7_splitAvg = splitDim?.averageScore === expectedSplitAvg;

  const pass7 = test7_splitCount && test7_splitAvg;
  results.push({
    test: "7. Aislamiento estricto de métricas por categoría/dimensión",
    status: pass7 ? "PASS" : "FAIL",
    details: `Split-push decisions counted exactly: ${test7_splitCount} (15), Score average calculated strictly from split records: ${test7_splitAvg} (${splitDim?.averageScore} vs expected ${expectedSplitAvg})`,
  });

  // -------------------------------------------------------------------------
  // TEST 8: Evidencia de conclusiones
  // -------------------------------------------------------------------------
  console.log("--- 8. Testing Trazabilidad a Datos Reales ---");

  const test8_blindspots = splitDim && splitDim.blindspotExamples.length > 0 &&
    splitDim.blindspotExamples.every(b => b.startsWith("Blindspot example"));
  const test8_trend = splitDim && ["IMPROVING", "STABLE", "DECLINING"].includes(splitDim.temporalTrend || "");
  const test8_verdicts = splitDim &&
    (splitDim.verdictDistribution.EXCELLENT + splitDim.verdictDistribution.SOLID +
     splitDim.verdictDistribution.RISKY + splitDim.verdictDistribution.BLUNDER) === 15;

  const pass8 = !!test8_blindspots && !!test8_trend && !!test8_verdicts;
  results.push({
    test: "8. Trazabilidad de conclusiones a datos almacenados reales",
    status: pass8 ? "PASS" : "FAIL",
    details: `Blindspot quotes directly extracted: ${test8_blindspots}, Temporal trend present: ${test8_trend}, Verdict distribution sums to 15: ${test8_verdicts}`,
  });

  // -------------------------------------------------------------------------
  // TEST 9: Lenguaje (Sin sesgos psicológicos ni absolutos)
  // -------------------------------------------------------------------------
  console.log("--- 9. Testing Lenguaje Factual y Sin Psicologismos ---");

  const forbiddenWords = ["siempre", "nunca", "no sabés jugar", "tu personalidad", "sos malo", "tu mayor defecto"];
  const allTextsToCheck = [
    sum0.globalNotice,
    sum3.globalNotice,
    sum8.globalNotice,
    ...(sum8.qualifiedDimensions.map(d => d.observationText)),
    ...(sumMixed.qualifiedDimensions.map(d => d.observationText)),
  ];

  let foundForbidden: string[] = [];
  for (const text of allTextsToCheck) {
    for (const f of forbiddenWords) {
      if (text.toLowerCase().includes(f)) {
        foundForbidden.push(f);
      }
    }
  }

  const pass9 = foundForbidden.length === 0;
  results.push({
    test: "9. Lenguaje objetivo y conductual (Sin absolutos ni juicios de personalidad)",
    status: pass9 ? "PASS" : "FAIL",
    details: pass9 ? "Zero forbidden terms detected across all observations." : `Forbidden terms detected: ${foundForbidden.join(", ")}`,
  });

  // -------------------------------------------------------------------------
  // TEST 10: Radar de progreso (Distinción entre acumulado y respaldado)
  // -------------------------------------------------------------------------
  console.log("--- 10. Testing Radar de Progreso ---");

  // In sumMixed:
  // - qualifiedDimensions has dimensions with >=8 (e.g. split-push 15/8)
  // - unqualifiedDimensions has dimensions with <8 (e.g. anti-dive 5/8)
  const antiDiveInUnqualified = sumMixed.unqualifiedDimensions.find(u => u.key === "archetype-anti-dive");
  const test10_distinction = !!antiDiveInUnqualified && antiDiveInUnqualified.currentCount === 5 && antiDiveInUnqualified.neededCount === 8;

  const pass10 = test10_distinction;
  results.push({
    test: "10. Radar de progreso (Distinción explícita de categorías en acumulación <8)",
    status: pass10 ? "PASS" : "FAIL",
    details: `Anti-dive (5/8) correctly classified in unqualifiedDimensions without declaring premature patterns: ${test10_distinction}`,
  });

  // -------------------------------------------------------------------------
  // TEST 11: Reset
  // -------------------------------------------------------------------------
  console.log("--- 11. Testing Reset y Eliminación de Historial ---");

  // Save items
  saveTacticalHistory(histMixed);
  const beforeResetCount = loadTacticalHistory().length;

  // Clear history
  clearTacticalHistory();
  const afterResetCount = loadTacticalHistory().length;

  const pass11 = beforeResetCount === 20 && afterResetCount === 0;
  results.push({
    test: "11. Reset seguro del historial",
    status: pass11 ? "PASS" : "FAIL",
    details: `Before clear: ${beforeResetCount} records, After clear: ${afterResetCount} records in localStorage.`,
  });

  // -------------------------------------------------------------------------
  // Print Detailed Report
  // -------------------------------------------------------------------------
  console.log("\n=================================================");
  console.log("AUDIT RESULTS SUMMARY");
  console.log("=================================================");
  for (const r of results) {
    console.log(`[${r.status}] ${r.test}`);
    console.log(`       Details: ${r.details}`);
  }

  // -------------------------------------------------------------------------
  // JSON Evidence
  // -------------------------------------------------------------------------
  console.log("\n=================================================");
  console.log("D. EVIDENCIA - REAL TACTICAL DECISION RECORDS (JSON)");
  console.log("=================================================");
  console.log("\n--- Example 1: Phase 1 Ban ---");
  console.log(JSON.stringify(recordEarlyBan, null, 2));

  console.log("\n--- Example 2: Early Pick (Turn 7) ---");
  console.log(JSON.stringify(recordEarlyPick, null, 2));

  console.log("\n--- Example 3: Phase 2 Target Ban (Turn 13) ---");
  console.log(JSON.stringify(recordLateBan, null, 2));

  console.log("\n--- Example 4: Late Counterpick (Turn 19) ---");
  console.log(JSON.stringify(recordLatePick, null, 2));
}

runAudit().catch(console.error);
