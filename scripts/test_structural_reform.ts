/**
 * Structural Draft Engine Reform Regression Suite
 * Run: npx tsx scripts/test_structural_reform.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { evaluateAllMechanicalInteractions } from '../src/utils/mechanicalInteractions';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import { analyzeCompositionDeterministic, evaluateDraftDeterministic } from '../src/engines/autonomousDraftEngine';
import type { DraftState, Role } from '../src/types';

let failed = 0;
function check(condition: boolean, label: string) {
  if (condition) {
    console.log(`PASS  ${label}`);
  } else {
    console.error(`FAIL  ${label}`);
    failed++;
  }
}

const byId = (id: string) => {
  const c = OFFICIAL_173_CHAMPIONS.find(x => x.id.toLowerCase() === id.toLowerCase());
  assert.ok(c, `Champion ${id} must exist in OFFICIAL_173_CHAMPIONS`);
  return c!;
};

function makeValidationState(): DraftState {
  const blue: Array<[string, Role, number]> = [
    ['Ambessa', 'TOP', 1],
    ['Amumu', 'JUNGLE', 4],
    ['Akali', 'MID', 5],
    ['Caitlyn', 'ADC', 8],
    ['Lux', 'SUPPORT', 9],
  ];
  const red: Array<[string, Role, number]> = [
    ['TahmKench', 'TOP', 2],
    ['Poppy', 'JUNGLE', 3],
    ['Tristana', 'MID', 6],
    ['Ziggs', 'ADC', 7],
    ['Karma', 'SUPPORT', 10],
  ];
  return {
    bluePicks: blue.map(([championId, role, pickNumber]) => ({ championId, role, isAssigned: true, pickNumber })),
    redPicks: red.map(([championId, role, pickNumber]) => ({ championId, role, isAssigned: true, pickNumber })),
    blueBans: ['Aatrox', 'Viego', 'Sylas', 'Jinx', 'Nautilus'],
    redBans: ['Garen', 'LeeSin', 'Orianna', 'Ezreal', 'Thresh'],
    turnIndex: 19,
    playerSide: 'BLUE',
  } as DraftState;
}

const validationState = makeValidationState();

// 1. Validation draft composition symmetry, anti-collapse, non-empty weaknesses & 5v5 completeness
{
  const blueTeam = validationState.bluePicks.map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: true }));
  const redTeam = validationState.redPicks.map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: true }));

  const ab = evaluateCompositionValue({ allyTeam: blueTeam, enemyTeam: redTeam });
  const ba = evaluateCompositionValue({ allyTeam: redTeam, enemyTeam: blueTeam });
  const aa = evaluateCompositionValue({ allyTeam: blueTeam, enemyTeam: blueTeam });

  check(ab.compositionValue + ba.compositionValue === 100, `Exact mirror symmetry AB (${ab.compositionValue}) + BA (${ba.compositionValue}) === 100`);
  check(aa.compositionValue === 50, `Self-mirror symmetry AA (${aa.compositionValue}) === 50`);
  check(ab.compositionValue >= 34 && ab.compositionValue <= 66, `No extreme 27/73 collapse in balanced 5v5 draft (AB=${ab.compositionValue})`);

  const bogusEngage = ab.trace.filter(t => t.mechanicalEventId.includes('UNOBSTRUCTED_FORWARD_DASH_ENGAGE_TahmKench'));
  check(bogusEngage.length === 0, 'Low-dash defensive warden (TahmKench) does not emit false UNOBSTRUCTED_FORWARD_DASH_ENGAGE');

  const compAnalysis = analyzeCompositionDeterministic(validationState, OFFICIAL_173_CHAMPIONS);
  check(!/evaluaci[oó]n parcial/i.test(compAnalysis.overallVerdict), `5v5 verdict does not say "Evaluación parcial": ${compAnalysis.overallVerdict}`);
  check(compAnalysis.blueTeam.weaknesses.length >= 2, `Blue team has concrete weaknesses (${compAnalysis.blueTeam.weaknesses.length})`);
  check(compAnalysis.redTeam.weaknesses.length >= 2, `Red team has concrete weaknesses (${compAnalysis.redTeam.weaknesses.length})`);
  check(!compAnalysis.redTeam.pairSynergies?.some(s => (s.champA === 'TahmKench' && s.champB === 'Ziggs') || (s.champB === 'TahmKench' && s.champA === 'Ziggs')),
    'Red pairSynergies does not include false TahmKench + Ziggs synergy');
  check(Boolean(compAnalysis.scenarioMatrix && compAnalysis.scenarioMatrix.scenarios.length === 13), `Multi-scenario matrix evaluates 13 scenarios (${compAnalysis.scenarioMatrix?.scenarios.length})`);
  check(Boolean(compAnalysis.blueCoachingPlan && compAnalysis.redCoachingPlan), 'Both Blue and Red receive concrete coaching plans');
  check(compAnalysis.auditReport?.passed === true, 'Composition self-audit passes without unresolved critical issues');
}

// 2. Poppy W is treated as PARTIAL_COUNTERPLAY & attenuated across multiple dashers
{
  const ab = evaluateCompositionValue({
    allyTeam: validationState.bluePicks.map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: true })),
    enemyTeam: validationState.redPicks.map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: true })),
  });
  const poppyAntiDash = ab.trace.filter(t => t.accepted && t.mechanicalEventId.includes('ANTI_DASH') && t.sourceChampions.includes('Poppy'));
  const totalPoppyAntiDash = poppyAntiDash.reduce((s, t) => s + Math.abs(t.effectiveShift ?? t.netShift), 0);
  check(poppyAntiDash.length >= 2 && totalPoppyAntiDash <= 6.5,
    `Poppy W anti-dash across multiple divers is attenuated (${poppyAntiDash.length} events, total=${totalPoppyAntiDash.toFixed(2)})`);

  const inter = evaluateAllMechanicalInteractions(byId('Poppy'), byId('Akali'), 'ENEMY');
  const wInter = inter.find(i => i.interactionType === 'GROUNDING_ANTI_DASH');
  check(Boolean(wInter && wInter.strategicCategory === 'PARTIAL_COUNTERPLAY' && wInter.intensity <= 3),
    `Poppy vs Akali GROUNDING_ANTI_DASH is PARTIAL_COUNTERPLAY with intensity <= 3 (${wInter?.strategicCategory}, intensity=${wInter?.intensity})`);
}

// 3. TahmKench + Ziggs does NOT emit LOCK_AND_BURST_SYNERGY
{
  const inter = evaluateAllMechanicalInteractions(byId('TahmKench'), byId('Ziggs'), 'ALLY');
  const lockBurst = inter.filter(i => i.interactionType === 'LOCK_AND_BURST_SYNERGY');
  check(lockBurst.length === 0, 'TahmKench + Ziggs emits 0 LOCK_AND_BURST_SYNERGY events');
}

// 4. Caitlyn W (STATE_REACTION) is strictly conditional and never claims "garantizado"
{
  const luxCait = evaluateAllMechanicalInteractions(byId('Lux'), byId('Caitlyn'), 'ALLY');
  const stateReact = luxCait.find(i => i.interactionType === 'STATE_REACTION');
  check(Boolean(stateReact && stateReact.isConditional === true && stateReact.intensity <= 3 && !/garantizad[oa]/i.test(stateReact.description)),
    `Lux + Caitlyn trap reaction is conditional (intensity=${stateReact?.intensity}) without "garantizado"`);
}

// 5. Olaf R (CC immunity) never confused with Reckless Swing (E)
{
  const olafAlistar = evaluateAllMechanicalInteractions(byId('Olaf'), byId('Alistar'), 'ENEMY');
  const ccImm = olafAlistar.find(i => i.interactionType === 'CC_IMMUNITY_COUNTER');
  check(Boolean(ccImm && /Ragnarok/i.test(ccImm.description) && !/Reckless Swing/i.test(ccImm.description)),
    `Olaf vs Alistar CC immunity cites Ragnarok (R), never Reckless Swing (E)`);
}

// 6. Akali MID pick evaluation: zero internal contradictions, dive/flank recognition, and fair comparative trade-offs
{
  const evalAkali = evaluateDraftDeterministic(validationState, 'Akali', 'MID', 'Presionar backline frágil y flanquear peleas de objetivos', OFFICIAL_173_CHAMPIONS);
  const hasNoFrictionCon = evalAkali.cons.some(c => /sin fricciones estructurales/i.test(c));
  check(!hasNoFrictionCon, 'Akali.cons never states "Sin fricciones estructurales" alongside active threats');
  check(evalAkali.auditReport?.passed === true, 'Akali draft evaluation auditReport passes');

  const evAlts = evalAkali.evidencePackage?.evaluatedAlternatives || [];
  const immobMages = evAlts.filter(a => ['Malzahar', 'Syndra', 'Annie', 'Hwei'].includes(a.championId));
  check(immobMages.length === 0 || immobMages.every(a => !a.isClearlySuperior),
    `Immobile mage alternatives vs Akali are not marked isClearlySuperior without accounting for dive/flank trade-off (${immobMages.map(a => `${a.championId}:${a.isClearlySuperior}`).join(', ')})`);
  check(immobMages.every(a => a.sacrifices.some(s => /flanqueo|inmersi|movilidad|inm[oó]vil/i.test(s))),
    'Immobile mage alternatives explicitly state lost dive/flank pressure or immobile backline stacking in sacrifices');
}

// 7. Zero champion-name hardcodes in the new structural reasoning and audit engines
{
  const filesToScan = [
    'src/engines/composition/scenarioReasoningEngine.ts',
    'src/engines/composition/draftAuditEngine.ts',
  ];
  const sampleNames = ['Poppy', 'Akali', 'TahmKench', 'Ziggs', 'Caitlyn', 'Olaf', 'Malzahar', 'Taliyah', 'Ambessa', 'Karma'];
  for (const rel of filesToScan) {
    const content = fs.readFileSync(rel, 'utf8');
    const found = sampleNames.filter(n => new RegExp(`\\b${n}\\b`, 'i').test(content));
    check(found.length === 0, `${rel} contains zero champion-specific hardcodes (${found.join(', ') || 'clean'})`);
  }
}

console.log(failed ? `\n${failed} structural reform check(s) failed` : '\nAll structural reform checks passed');
process.exit(failed ? 1 : 0);
