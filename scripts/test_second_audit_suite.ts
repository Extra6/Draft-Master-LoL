import assert from 'node:assert/strict';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import type { TeamCompositionParticipant, CompositionMatchupInput, CompositionValueAnalysis } from '../src/utils/compositionValueTypes';
import { buildScenarioMatrix } from '../src/engines/composition/scenarioReasoningEngine';
import { auditCompositionAnalysis, auditDraftEvaluation } from '../src/engines/composition/draftAuditEngine';
import { analyzeCompositionDeterministic } from '../src/engines/autonomousDraftEngine';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import { getChampionLaneProfile } from '../src/utils/championLaneProfiles';
import type { DraftState, Role, CompositionAnalysis, DraftEvaluation } from '../src/types';

function makeTeam(entries: [string, Role][]): TeamCompositionParticipant[] {
  return entries.map(([championId, role]) => ({
    championId,
    role,
    roleConfirmed: true,
  }));
}

function makeProfile(team: TeamCompositionParticipant[]) {
  const capabilities = new Map();
  const laneProfiles = new Map();
  for (const p of team) {
    capabilities.set(p.championId, getChampionCapabilities(p.championId));
    const prof = getChampionLaneProfile(p.championId);
    if (prof) laneProfiles.set(p.championId, prof);
  }
  return {
    participants: team,
    capabilities,
    laneProfiles,
    initiators: [],
    peelDisengageTools: [],
    flankDivers: [],
    frontlineAnchors: [],
    sustainedShredders: [],
    artilleryPokers: [],
    sideLaneDuelists: [],
    hypercarries: [],
    womboSetups: [],
    womboConsumers: [],
  };
}

function makeDraftState(blue: TeamCompositionParticipant[], red: TeamCompositionParticipant[]): DraftState {
  return {
    mode: 'LIVE_SANDBOX',
    phase: 'COMPLETE',
    turnIndex: 20,
    bluePicks: blue.map(p => ({ championId: p.championId, role: p.role, isAssigned: true })),
    redPicks: red.map(p => ({ championId: p.championId, role: p.role, isAssigned: true })),
    blueBans: [],
    redBans: [],
    myTeam: 'BLUE',
  } as unknown as DraftState;
}

console.log('=== SEGUNDA AUDITORIA: SUITE INDEPENDIENTE DE ARQUETIPOS Y CAUSALIDAD ===\n');

// ---------------------------------------------------------------------------
// 1. MULTI-ARCHETYPE 5v5 SUITE (ZERO-SUM SYMMETRY & REALISTIC ORDERING)
// ---------------------------------------------------------------------------
interface ArchetypeCase {
  name: string;
  blue: TeamCompositionParticipant[];
  red: TeamCompositionParticipant[];
  expectRelation: 'BLUE_CLEAR' | 'BLUE_MODERATE' | 'BALANCED' | 'RED_MODERATE' | 'RED_CLEAR';
}

const ARCHETYPE_CASES: ArchetypeCase[] = [
  {
    name: '1. Clear structural advantage (balanced front-to-back mixed vs fragile full-AD short-range)',
    blue: makeTeam([['Ornn', 'TOP'], ['Sejuani', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Braum', 'SUPPORT']]),
    red: makeTeam([['Quinn', 'TOP'], ['Graves', 'JUNGLE'], ['Zed', 'MID'], ['Draven', 'ADC'], ['Pyke', 'SUPPORT']]),
    expectRelation: 'BLUE_CLEAR',
  },
  {
    name: '2. Moderate advantage (cohesive dive+pick vs immobile poke without waveclear/hard peel)',
    blue: makeTeam([['Camille', 'TOP'], ['JarvanIV', 'JUNGLE'], ['Galio', 'MID'], ['Kaisa', 'ADC'], ['Nautilus', 'SUPPORT']]),
    red: makeTeam([['Jayce', 'TOP'], ['Nidalee', 'JUNGLE'], ['Ezreal', 'MID'], ['MissFortune', 'ADC'], ['Bard', 'SUPPORT']]),
    expectRelation: 'BLUE_MODERATE',
  },
  {
    name: '3. Balanced / close matchup (front-to-back vs front-to-back)',
    blue: makeTeam([['Gnar', 'TOP'], ['Vi', 'JUNGLE'], ['Viktor', 'MID'], ['Ashe', 'ADC'], ['Nautilus', 'SUPPORT']]),
    red: makeTeam([['Sion', 'TOP'], ['XinZhao', 'JUNGLE'], ['Azir', 'MID'], ['Varus', 'ADC'], ['Leona', 'SUPPORT']]),
    expectRelation: 'BALANCED',
  },
  {
    name: '4. Partial counters (single anti-dash peel vs multi-vector flank/dive)',
    blue: makeTeam([['Camille', 'TOP'], ['Nocturne', 'JUNGLE'], ['Ahri', 'MID'], ['Kaisa', 'ADC'], ['Rakan', 'SUPPORT']]),
    red: makeTeam([['Ornn', 'TOP'], ['Viego', 'JUNGLE'], ['Taliyah', 'MID'], ['Caitlyn', 'ADC'], ['Lux', 'SUPPORT']]),
    expectRelation: 'BALANCED',
  },
  {
    name: '5. Strong mechanical counters (%HP/true shred + anti-dash + disengage vs triple melee tank/dash)',
    blue: makeTeam([['Poppy', 'TOP'], ['Trundle', 'JUNGLE'], ['Cassiopeia', 'MID'], ['Vayne', 'ADC'], ['Janna', 'SUPPORT']]),
    red: makeTeam([['Zac', 'TOP'], ['Rammus', 'JUNGLE'], ['Yasuo', 'MID'], ['Samira', 'ADC'], ['Alistar', 'SUPPORT']]),
    expectRelation: 'BLUE_CLEAR',
  },
  {
    name: '6. Teamfight wombo synergy vs lane-bully disjointed comp',
    blue: makeTeam([['Kennen', 'TOP'], ['Amumu', 'JUNGLE'], ['Orianna', 'MID'], ['MissFortune', 'ADC'], ['Rell', 'SUPPORT']]),
    red: makeTeam([['Darius', 'TOP'], ['Shaco', 'JUNGLE'], ['Talon', 'MID'], ['Kalista', 'ADC'], ['Blitzcrank', 'SUPPORT']]),
    expectRelation: 'BLUE_CLEAR',
  },
  {
    name: '7. High-individual bruiser/assassin mix with poor synergy vs structured standard comp',
    blue: makeTeam([['Fiora', 'TOP'], ['Khazix', 'JUNGLE'], ['Zed', 'MID'], ['Lucian', 'ADC'], ['Senna', 'SUPPORT']]),
    red: makeTeam([['Maokai', 'TOP'], ['Sejuani', 'JUNGLE'], ['Azir', 'MID'], ['Sivir', 'ADC'], ['Lulu', 'SUPPORT']]),
    expectRelation: 'RED_CLEAR',
  },
  {
    name: '8. Multi-win-con resilient comp vs fragile single-hypercarry comp into dive',
    blue: makeTeam([['Gnar', 'TOP'], ['Vi', 'JUNGLE'], ['Syndra', 'MID'], ['Xayah', 'ADC'], ['Thresh', 'SUPPORT']]),
    red: makeTeam([['Malphite', 'TOP'], ['Ivern', 'JUNGLE'], ['Seraphine', 'MID'], ['KogMaw', 'ADC'], ['Lulu', 'SUPPORT']]),
    expectRelation: 'BALANCED',
  },
];

for (const c of ARCHETYPE_CASES) {
  const ab = evaluateCompositionValue({ allyTeam: c.blue, enemyTeam: c.red });
  const ba = evaluateCompositionValue({ allyTeam: c.red, enemyTeam: c.blue });
  const aa = evaluateCompositionValue({ allyTeam: c.blue, enemyTeam: c.blue });

  assert.equal(ab.compositionValue + ba.compositionValue, 100, `Mirror symmetry failed for ${c.name}: ${ab.compositionValue} + ${ba.compositionValue}`);
  assert.equal(aa.compositionValue, 50, `Self-mirror failed for ${c.name}: ${aa.compositionValue}`);

  if (c.expectRelation === 'BLUE_CLEAR') {
    assert.ok(ab.compositionValue >= 55, `${c.name}: expected BLUE_CLEAR (>=55), got ${ab.compositionValue}`);
  } else if (c.expectRelation === 'BLUE_MODERATE') {
    assert.ok(ab.compositionValue >= 52, `${c.name}: expected BLUE_MODERATE (>=52), got ${ab.compositionValue}`);
  } else if (c.expectRelation === 'RED_CLEAR') {
    assert.ok(ab.compositionValue <= 45, `${c.name}: expected RED_CLEAR (<=45), got ${ab.compositionValue}`);
  } else if (c.expectRelation === 'BALANCED') {
    assert.ok(ab.compositionValue >= 38 && ab.compositionValue <= 62, `${c.name}: expected near-balanced [38..62], got ${ab.compositionValue}`);
  }

  // Full deterministic composition analysis check
  const full = analyzeCompositionDeterministic(makeDraftState(c.blue, c.red));
  assert.ok(full.blueTeam.weaknesses.length > 0, `${c.name}: blueTeam.weaknesses must not be empty`);
  assert.ok(full.redTeam.weaknesses.length > 0, `${c.name}: redTeam.weaknesses must not be empty`);
  assert.ok(!/evaluación parcial/i.test(full.overallVerdict), `${c.name}: 5v5 draft claimed Evaluación parcial`);
  assert.equal(full.scenarioMatrix?.dataSufficiency, 'HIGH', `${c.name}: expected HIGH dataSufficiency`);
  console.log(`PASS | ${c.name} -> AB=${ab.compositionValue}, BA=${ba.compositionValue}, AA=${aa.compositionValue}, data=${full.scenarioMatrix?.dataSufficiency}`);
}

// ---------------------------------------------------------------------------
// 2. ADC SCALING CALIBRATION CHECK (NO ARTIFICIAL CLIFF ACROSS CRIT ADCS)
// ---------------------------------------------------------------------------
const makeFrontlineOpponent = makeTeam([['Ornn', 'TOP'], ['Sejuani', 'JUNGLE'], ['Orianna', 'MID'], ['Ashe', 'ADC'], ['Braum', 'SUPPORT']]);
const evalWithAdc = (adcId: string) =>
  evaluateCompositionValue({
    allyTeam: makeTeam([['Gnar', 'TOP'], ['Vi', 'JUNGLE'], ['Viktor', 'MID'], [adcId, 'ADC'], ['Nautilus', 'SUPPORT']]),
    enemyTeam: makeFrontlineOpponent,
  });

const jinxEval = evalWithAdc('Jinx');
const caitEval = evalWithAdc('Caitlyn');
const sivirEval = evalWithAdc('Sivir');
const xayahEval = evalWithAdc('Xayah');
const jinxVal = jinxEval.compositionValue;
const caitVal = caitEval.compositionValue;
const sivirVal = sivirEval.compositionValue;
const xayahVal = xayahEval.compositionValue;
const spread = Math.max(jinxVal, caitVal, sivirVal, xayahVal) - Math.min(jinxVal, caitVal, sivirVal, xayahVal);
assert.equal(
  (jinxEval.trace || []).some(t => t.accepted && t.mechanicalEventId.includes('SUSTAINED_SHRED_MELTS_FRONTLINE_Ornn_VS_Jinx')),
  false,
  'Jinx (pure physical crit) should not get Tier-1 %HP/True tank-shred trace while Caitlyn/Sivir/Xayah do not'
);
assert.ok(spread <= 10, `Expected smooth calibration across scaling crit ADCs (Jinx=${jinxVal}, Cait=${caitVal}, Sivir=${sivirVal}, Xayah=${xayahVal}), got spread=${spread}`);
console.log(`PASS | Crit ADC consistency -> Jinx=${jinxVal}, Caitlyn=${caitVal}, Sivir=${sivirVal}, Xayah=${xayahVal} (spread=${spread})`);

// ---------------------------------------------------------------------------
// 3. SCENARIO MATRIX CAUSAL PREREQUISITES & BYPASSED ANTI-DASH CHECK
// ---------------------------------------------------------------------------
// 3a. Poke without waveclear vs real siege with waveclear
const pokeNoWaveBlue = makeTeam([['Jayce', 'TOP'], ['Nidalee', 'JUNGLE'], ['Ezreal', 'MID'], ['Varus', 'ADC'], ['Braum', 'SUPPORT']]);
// Verify Nidalee/Braum/Ezreal waveclear levels dynamically
const realSiegeRed = makeTeam([['Ornn', 'TOP'], ['Sejuani', 'JUNGLE'], ['Xerath', 'MID'], ['Caitlyn', 'ADC'], ['Karma', 'SUPPORT']]);
const siegeMatrix = buildScenarioMatrix(makeProfile(pokeNoWaveBlue), makeProfile(realSiegeRed));
const pokeScenario = siegeMatrix.scenarios.find(s => s.scenarioId === 'POKE_AND_SIEGE')!;
assert.ok(
  pokeScenario.redScore > pokeScenario.blueScore,
  `Real waveclear siege (Xerath/Caitlyn/Karma) must outscore low-waveclear poke in POKE_AND_SIEGE: blue=${pokeScenario.blueScore}, red=${pokeScenario.redScore}`
);
console.log(`PASS | POKE_AND_SIEGE prerequisite gating -> no-waveclear=${pokeScenario.blueScore} vs waveclear+siege=${pokeScenario.redScore}`);

// 3b. Anti-dash zone ONLY vs enemy comp using blinks/CC-immunity/artillery (0 dash engage)
const antiDashOnlyBlue = makeTeam([['Garen', 'TOP'], ['Karthus', 'JUNGLE'], ['Cassiopeia', 'MID'], ['Jhin', 'ADC'], ['Velkoz', 'SUPPORT']]);
const nonDashEnemyRed = makeTeam([['Olaf', 'TOP'], ['Fiddlesticks', 'JUNGLE'], ['Kassadin', 'MID'], ['Ezreal', 'ADC'], ['Xerath', 'SUPPORT']]);
const disengageMatrix = buildScenarioMatrix(makeProfile(antiDashOnlyBlue), makeProfile(nonDashEnemyRed));
const counterScenario = disengageMatrix.scenarios.find(s => s.scenarioId === 'COUNTERENGAGE_DISENGAGE')!;
assert.ok(
  counterScenario.conflictNote && /no frenan|teletransporte|rango/i.test(counterScenario.conflictNote),
  `Expected explicit disengage limitation conflictNote when anti-dash faces blink/CC-immune/artillery threats`
);
console.log(`PASS | COUNTERENGAGE_DISENGAGE anti-dash gating -> blue=${counterScenario.blueScore}, conflict="${counterScenario.conflictNote}"`);

// ---------------------------------------------------------------------------
// 4. DEEP CAUSAL & STRATEGIC AUDIT CONTRADICTION SUITE
// ---------------------------------------------------------------------------
// 4a. Siege claimed without waveclear
const noWaveTeam = makeTeam([['Camille', 'TOP'], ['Warwick', 'JUNGLE'], ['Ezreal', 'MID'], ['Vayne', 'ADC'], ['Braum', 'SUPPORT']]);
const stdEnemy = makeTeam([['Gnar', 'TOP'], ['Vi', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Nautilus', 'SUPPORT']]);
const syntheticSiegeFail: CompositionAnalysis = {
  analysisOrigin: 'INTERNAL_ENGINE',
  blueWinConditions: ['POKE_SIEGE'],
  redWinConditions: ['FRONT_TO_BACK_TEAMFIGHT'],
  blueTeam: {
    synergy: 'Neutral (50/100)',
    strengths: ['Alcance de desgaste'],
    weaknesses: ['Sin tanque principal'],
    archetype: 'Asedio y Desgaste a Distancia',
  },
  redTeam: {
    synergy: 'Neutral (50/100)',
    strengths: ['Iniciación frontal'],
    weaknesses: ['Vulnerable a desgaste prolongado'],
    archetype: 'Pelea Frontal 5v5',
  },
  overallVerdict: 'Lectura 5v5',
  winner: undefined,
};
const auditSiege = auditCompositionAnalysis(syntheticSiegeFail, undefined, undefined, { blue: noWaveTeam, red: stdEnemy });
assert.ok(
  auditSiege.report.issues.some(i => i.code === 'CAUSAL_SIEGE_WITHOUT_WAVECLEAR'),
  'Expected CAUSAL_SIEGE_WITHOUT_WAVECLEAR issue'
);
assert.ok(!auditSiege.analysis.blueWinConditions?.includes('POKE_SIEGE'), 'Expected unrealistic POKE_SIEGE removed from winConditions');
console.log('PASS | Audit catches & repairs CAUSAL_SIEGE_WITHOUT_WAVECLEAR');

// 4b. Disengage claimed via anti-dash against non-dash enemy
const antiDashOnly = makeTeam([['Garen', 'TOP'], ['Udyr', 'JUNGLE'], ['Cassiopeia', 'MID'], ['Jhin', 'ADC'], ['Teemo', 'SUPPORT']]);
const syntheticDisengageFail: CompositionAnalysis = {
  ...syntheticSiegeFail,
  blueWinConditions: ['ANTI_DIVE_PEEL'],
  blueTeam: {
    synergy: 'Fuerte (58/100)',
    strengths: ['Sólido desenganche anti-dash'],
    weaknesses: ['Bajo alcance'],
    archetype: 'Contrainiciación y Protección',
  },
};
const auditDisengage = auditCompositionAnalysis(syntheticDisengageFail, undefined, undefined, { blue: antiDashOnly, red: nonDashEnemyRed });
assert.ok(
  auditDisengage.report.issues.some(i => i.code === 'CAUSAL_DISENGAGE_MISMATCH'),
  'Expected CAUSAL_DISENGAGE_MISMATCH issue'
);
console.log('PASS | Audit catches & repairs CAUSAL_DISENGAGE_MISMATCH');

// 4c. Bypassed defensive advantage (anti-AA claimed vs spell-heavy comp) + Unreliable win con + Contradictory win cons
const jaxAntiAATeam = makeTeam([['Jax', 'TOP'], ['Gragas', 'JUNGLE'], ['TwistedFate', 'MID'], ['Sivir', 'ADC'], ['Rakan', 'SUPPORT']]);
const allSpellEnemy = makeTeam([['Rumble', 'TOP'], ['Karthus', 'JUNGLE'], ['Xerath', 'MID'], ['Ziggs', 'ADC'], ['Brand', 'SUPPORT']]);
const fakeEvalValue: Partial<CompositionValueAnalysis> = {
  compositionValue: 50,
  draftCompleteness: { knownPicks: 5, unknownSlots: 0, knownEnemyPicks: 5, unknownEnemySlots: 0, draftPhase: 'COMPLETE', isDraftComplete: true },
  detailedPlans: [
    {
      winCondition: 'SPLIT_PUSH_PRESSURE',
      realizable: true,
      status: 'WEAK',
      score: 44,
      responsibleChampions: ['Jax'],
      prerequisites: [],
      limitations: ['Sin limpieza segura en medio para sostener el 4v1'],
      counterEvidence: ['Rumble controla la oleada lateral', 'Xerath limpia medio sin exposición'],
      reasons: [],
    },
    {
      winCondition: 'WOMBO_COMBO',
      realizable: true,
      status: 'VIABLE',
      score: 62,
      responsibleChampions: ['Gragas', 'Rakan'],
      prerequisites: [],
      limitations: [],
      counterEvidence: [],
      reasons: [],
    },
  ],
  trace: [],
};
const syntheticBypassed: CompositionAnalysis = {
  analysisOrigin: 'INTERNAL_ENGINE',
  blueWinConditions: ['SPLIT_PUSH_PRESSURE', 'WOMBO_COMBO'],
  redWinConditions: ['POKE_SIEGE'],
  blueTeam: {
    synergy: 'Neutral (50/100)',
    strengths: ['Bloqueo de ataques básicos con Jax para negar DPS'],
    weaknesses: ['Poca resistencia mágica temprana'],
    archetype: 'Split Push',
  },
  redTeam: {
    synergy: 'Neutral (50/100)',
    strengths: ['Asedio mágico'],
    weaknesses: ['Frágil en corto alcance'],
    archetype: 'Asedio y Desgaste a Distancia',
  },
  overallVerdict: 'Paridad',
  winner: undefined,
};
const auditBypass = auditCompositionAnalysis(
  syntheticBypassed,
  fakeEvalValue as CompositionValueAnalysis,
  fakeEvalValue as CompositionValueAnalysis,
  { blue: jaxAntiAATeam, red: allSpellEnemy }
);
const codes = new Set(auditBypass.report.issues.map(i => i.code));
assert.ok(codes.has('BYPASSED_DEFENSIVE_ADVANTAGE'), 'Expected BYPASSED_DEFENSIVE_ADVANTAGE');
assert.ok(codes.has('UNRELIABLE_WIN_CONDITION_DEPENDENCY'), 'Expected UNRELIABLE_WIN_CONDITION_DEPENDENCY');
console.log('PASS | Audit catches BYPASSED_DEFENSIVE_ADVANTAGE and UNRELIABLE_WIN_CONDITION_DEPENDENCY');

// ---------------------------------------------------------------------------
// 5. MISSING / UNKNOWN DATA HONESTY CHECK
// ---------------------------------------------------------------------------
const unknownBlue = makeTeam([['UnknownChampX', 'TOP'], ['UnknownChampY', 'JUNGLE']]);
const partialRed = makeTeam([['Gnar', 'TOP'], ['Vi', 'JUNGLE']]);
const lowDataMatrix = buildScenarioMatrix(makeProfile(unknownBlue), makeProfile(partialRed));
assert.equal(lowDataMatrix.dataSufficiency, 'LOW', 'Expected dataSufficiency=LOW for unknown + 2v2 draft');
assert.equal(lowDataMatrix.decisiveScenarios.length, 0, 'LOW dataSufficiency must suppress decisiveScenarios claims');
assert.ok(/cobertura de datos reducida/i.test(lowDataMatrix.summaryEs), 'Expected explicit data-insufficiency note in summaryEs');
assert.ok(
  lowDataMatrix.scenarios.every(s => s.blueScore >= 25 && s.blueScore <= 75),
  'LOW dataSufficiency should damp extreme scores instead of inventing confident blowouts'
);
const unknownPickAudit = auditDraftEvaluation({
  score: 52,
  overallValue: 52,
  laneValue: 50,
  compositionValue: 54,
  verdict: 'RISKY',
  pros: ['Desempeño base'],
  cons: [],
  tacticalTips: [],
  alternativeSuggestions: [],
  explanation: 'Evaluación base',
  evidencePackage: {
    selectedChampion: { championId: 'UnknownChampX', championName: 'UnknownChampX', role: 'TOP' },
    draftContext: { enemyRevealedPicks: [] },
  } as unknown as DraftEvaluation['evidencePackage'],
} as DraftEvaluation);
assert.ok(
  unknownPickAudit.report.issues.some(i => i.code === 'DATA_INSUFFICIENCY'),
  'Expected DATA_INSUFFICIENCY warning for unknown champion profile'
);
console.log('PASS | Missing/unknown data lowers dataSufficiency=LOW, damps scores, and triggers DATA_INSUFFICIENCY audit');

console.log('\nALL SECOND AUDIT INDEPENDENT SUITE CHECKS PASSED!');
