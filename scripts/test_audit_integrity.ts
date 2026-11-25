/**
 * Auditoría de integridad estratégica y estados incompletos (12 casos obligatorios).
 */
import {
  analyzeCounterfactual,
  applyAction,
  buildCompetitiveState,
  buildTacticalView,
  compareCandidates,
  openRolesOf,
  recommendDecision,
} from '../src/engines/decision';
import { createEvalContext } from '../src/engines/decision/evaluator';
import { modelRivalReplies } from '../src/engines/decision/rivalModel';
import {
  analyzeCompositionDeterministic,
  generateDraftLearningSummaryDeterministic,
} from '../src/engines/autonomousDraftEngine';
import { buildBoardStateAtTurn, evaluateContextualBan } from '../src/utils/banEvaluationEngine';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import {
  computeReplayTurnSnapshot,
  formatReplaySlotRole,
  resolveReplayActedChampion,
} from '../src/utils/replaySnapshot';
import { DRAFT_ORDER, DraftState, Role } from '../src/types';

let failed = 0;
const ok = (cond: boolean, msg: string) => {
  if (!cond) {
    failed++;
    console.error('✗', msg);
  } else {
    console.log('✓', msg);
  }
};

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const emptySlots = () => ROLES.map(role => ({ championId: null, role, isAssigned: false })) as any[];

function mk(
  blue: Array<[string, Role, boolean?]>,
  red: Array<[string, Role, boolean?]>,
  blueBans: string[],
  redBans: string[],
  turnIndex: number,
  extra?: Partial<DraftState>
): DraftState {
  const b = emptySlots();
  const r = emptySlots();
  blue.forEach(([id, role, conf], i) => {
    const s = b.find(x => x.role === role);
    s.championId = id;
    s.isAssigned = conf !== false;
    s.pickNumber = i + 1;
  });
  red.forEach(([id, role, conf], i) => {
    const s = r.find(x => x.role === role);
    s.championId = id;
    s.isAssigned = conf !== false;
    s.pickNumber = i + 1;
  });
  return {
    bluePicks: b,
    redPicks: r,
    blueBans,
    redBans,
    turnIndex,
    playerSide: 'BLUE',
    ...extra,
  } as DraftState;
}

const BB = ['Zed', 'Yone', 'Aatrox', 'Ahri', 'Leblanc'];
const RB = ['Syndra', 'Camille', 'Sion', 'Vi', 'Kaisa'];

// 1. Picks rivales con roles desconocidos (Taliyah / Zaahen, isAssigned: false)
{
  const d = mk(
    [['Nocturne', 'JUNGLE', true]],
    [
      ['Zaahen', 'TOP', false],
      ['Taliyah', 'JUNGLE', false],
    ],
    BB.slice(0, 3),
    RB.slice(0, 3),
    9
  );
  const st = buildCompetitiveState(d, OFFICIAL_173_CHAMPIONS);
  const zaahen = st.sides.RED.picks.find(p => p.championId === 'Zaahen');
  const taliyah = st.sides.RED.picks.find(p => p.championId === 'Taliyah');
  ok(zaahen?.role === 'UNKNOWN' && zaahen.roleConfirmed === false, 'Caso 1a: Zaahen sin confirmar expone role=UNKNOWN y roleConfirmed=false');
  ok(taliyah?.role === 'UNKNOWN' && taliyah.roleConfirmed === false, 'Caso 1b: Taliyah sin confirmar expone role=UNKNOWN y roleConfirmed=false');
  ok(openRolesOf(d, 'RED').length === 5, 'Caso 1c: openRolesOf mantiene los 5 roles abiertos mientras ninguno esté confirmado');
}

// 2. Roles inferidos jamás aparecen como confirmados en ningún resumen, motor ni vista táctica
{
  const d = mk(
    [['Nocturne', 'JUNGLE', true]],
    [
      ['Zaahen', 'TOP', false],
      ['Taliyah', 'JUNGLE', false],
    ],
    BB.slice(0, 3),
    RB.slice(0, 3),
    9
  );
  const rep = recommendDecision(d, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO' });
  const sum = JSON.stringify(rep.state.sides.RED.strategic.confirmedPicksSummary);
  ok(!/Zaahen \(TOP\)|Taliyah \(JUNGLE\)/.test(sum) && /rol sin confirmar/.test(sum), 'Caso 2a: confirmedPicksSummary no publica Zaahen (TOP) ni Taliyah (JUNGLE)');

  const compRes = analyzeCompositionDeterministic(d, OFFICIAL_173_CHAMPIONS);
  ok(Boolean(compRes.blueTeam && compRes.redTeam), 'Caso 2b: analyzeCompositionDeterministic opera usando capacidades sin exigir roles falsos');

  const banFb = evaluateContextualBan({
    bannedChampId: 'Maokai',
    turnIndex: 12,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: d,
    allChampions: OFFICIAL_173_CHAMPIONS,
  });
  ok(banFb.classification !== 'LOW_EFFICIENCY', 'Caso 2c: banEvaluationEngine no marca TOP/JUNGLE como bloqueados si Zaahen/Taliyah están sin confirmar');

  const tv = buildTacticalView(rep)!;
  const tvText = JSON.stringify([tv.reasons, tv.risk, tv.rivalThreat, tv.detail]);
  ok(!/Taliyah \(JUNGLE\)|Zaahen \(TOP\)/.test(tvText), 'Caso 2d: TacticalView no presenta roles sin confirmar como hechos');
}

// 3. Confirmación explícita de rol actualiza el cálculo
{
  const unconf = mk(
    [['Nocturne', 'JUNGLE', true]],
    [
      ['Zaahen', 'TOP', false],
      ['Taliyah', 'JUNGLE', false],
    ],
    BB.slice(0, 3),
    RB.slice(0, 3),
    9
  );
  const conf = mk(
    [['Nocturne', 'JUNGLE', true]],
    [
      ['Zaahen', 'TOP', true],
      ['Taliyah', 'JUNGLE', true],
    ],
    BB.slice(0, 3),
    RB.slice(0, 3),
    9
  );
  const repU = recommendDecision(unconf, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO' });
  const repC = recommendDecision(conf, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO' });
  ok(openRolesOf(conf, 'RED').length === 3 && !openRolesOf(conf, 'RED').includes('TOP') && !openRolesOf(conf, 'RED').includes('JUNGLE'), 'Caso 3a: confirmar Zaahen/Taliyah cierra TOP y JUNGLE');
  ok(
    repC.state.sides.RED.unknownRoleSlots.length === 0 &&
      repC.state.sides.RED.strategic.confirmedPicksSummary.some(s => /Zaahen \(TOP\)/.test(s)) &&
      repC.state.sides.RED.strategic.confirmedPicksSummary.some(s => /Taliyah \(JUNGLE\)/.test(s)),
    'Caso 3b: confirmar roles actualiza confirmedPicksSummary y vacía unknownRoleSlots'
  );
  ok(repC.confidence.value !== repU.confidence.value || repC.best?.searchValue !== repU.best?.searchValue, 'Caso 3c: confirmar roles recalcula confianza/valor respecto al estado oculto');
}

// 4. Replay con roles desconocidos nunca filtra el rol interno del slot
{
  const d = mk(
    [['Nocturne', 'JUNGLE', true], ['Jax', 'TOP', true]],
    [
      ['Zaahen', 'TOP', false],
      ['Taliyah', 'JUNGLE', false],
    ],
    BB.slice(0, 3),
    RB.slice(0, 3),
    10
  );
  // Turno 8 en DRAFT_ORDER es RED PICK (segundo pick rojo = Taliyah)
  const boardAt = buildBoardStateAtTurn(d, 9);
  const boardBefore = buildBoardStateAtTurn(d, 8);
  const acted = resolveReplayActedChampion({
    boardAtTurn: boardAt,
    turnMeta: DRAFT_ORDER[8],
    step: 8,
    logEntry: null,
  });
  ok(acted !== null && acted.role === null && acted.roleConfirmed === false, 'Caso 4a: resolveReplayActedChampion oculta el rol cuando isAssigned=false');
  ok(
    boardAt.redPicks.every(s => formatReplaySlotRole(s) === 'Rol sin confirmar'),
    'Caso 4b: snapshot de tablero en Replay etiqueta "Rol sin confirmar" para picks sin asignar'
  );
  const snap = computeReplayTurnSnapshot({
    boardAtTurn: boardAt,
    boardBeforeTurn: boardBefore,
    turnMeta: DRAFT_ORDER[8],
    actedChampion: acted,
    logEntry: null,
    allChampions: OFFICIAL_173_CHAMPIONS,
  });
  const snapTxt = JSON.stringify(snap);
  ok(!/\(TOP\)|\(JUNGLE\)|cerrando TOP|cerrando JUNGLE|Fija TOP|Fija JUNGLE/i.test(snapTxt), 'Caso 4c: computeReplayTurnSnapshot no filtra TOP/JUNGLE como hecho en ningún delta ni identidad');

  const cf = analyzeCounterfactual(d, 8, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO' });
  ok(cf.verdict === 'NO_EVALUABLE', 'Caso 4d: analyzeCounterfactual no fabrica enfrentamiento de línea si el rol del turno sigue sin confirmar');
}

// 5. rivalModel con roles desconocidos considera carriles abiertos/flexibles y no bloquea movimientos legales
{
  const d = mk(
    [['Nocturne', 'JUNGLE', true]],
    [
      ['Zaahen', 'TOP', false],
      ['Taliyah', 'JUNGLE', false],
    ],
    BB.slice(0, 3),
    RB.slice(0, 3),
    9
  );
  const ctx = createEvalContext(OFFICIAL_173_CHAMPIONS);
  const replies = modelRivalReplies(ctx, d, 'BLUE', 'RED', 'PICK', 5);
  ok(replies.length > 0, 'Caso 5a: modelRivalReplies genera respuestas rivales con 2 picks enemigos sin confirmar');
  const relocated = applyAction(d, { kind: 'PICK', side: 'RED', championId: 'Orianna', role: 'MID' });
  const relocatedOverPlaceholder = applyAction(d, { kind: 'PICK', side: 'RED', championId: 'LeeSin', role: 'JUNGLE' });
  ok(relocated !== null && relocatedOverPlaceholder !== null, 'Caso 5b: applyAction permite asignar picks rivales en roles ocupados solo por picks sin confirmar reubicando el placeholder');
}

// 6. Draft autocompletado sin decisiones reales del usuario (0 decisiones)
{
  const autoDraft = mk(
    [
      ['Aatrox', 'TOP', true],
      ['LeeSin', 'JUNGLE', true],
      ['Ahri', 'MID', true],
      ['Jinx', 'ADC', true],
      ['Nautilus', 'SUPPORT', true],
    ],
    [
      ['Sion', 'TOP', true],
      ['Vi', 'JUNGLE', true],
      ['Orianna', 'MID', true],
      ['KaiSa', 'ADC', true],
      ['Thresh', 'SUPPORT', true],
    ],
    BB,
    RB,
    DRAFT_ORDER.length,
    {
      bluePicks: [
        { championId: 'Aatrox', role: 'TOP', isAssigned: true, actor: 'AI' },
        { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true, actor: 'AI' },
        { championId: 'Ahri', role: 'MID', isAssigned: true, actor: 'AI' },
        { championId: 'Jinx', role: 'ADC', isAssigned: true, actor: 'AI' },
        { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true, actor: 'AI' },
      ],
    }
  );
  const sm = generateDraftLearningSummaryDeterministic([], autoDraft, OFFICIAL_173_CHAMPIONS);
  ok(sm.sessionMode === 'SIMULATION_ONLY', 'Caso 6a: autocompletado detectado como SIMULATION_ONLY');
  ok(sm.overallDraftValue === undefined, 'Caso 6b: no inventa puntaje 75/78/80 cuando hay 0 decisiones reales del usuario');
  ok((sm.whatYouDidWell?.length ?? 0) === 0 && (sm.keyMistakes?.length ?? 0) === 0 && sm.strongestDecision === null && sm.biggestMistake === null, 'Caso 6c: no atribuye aciertos ni errores propios al usuario en simulación');
  ok(
    Boolean(sm.sessionNotice && /simulación/i.test(sm.sessionNotice)) &&
      !/Ejecutar alrededor de objetivos neutrales/.test(sm.winConditions?.blue || ''),
    'Caso 6d: muestra aviso de simulación y win conditions reales del tablero sin texto genérico falso'
  );
}

// 7. Draft jugado parcialmente (PARTIAL_USER)
{
  const d = mk(
    [
      ['Jax', 'TOP', true],
      ['Nocturne', 'JUNGLE', true],
      ['Galio', 'MID', true],
      ['Ezreal', 'ADC', true],
      ['Lux', 'SUPPORT', true],
    ],
    [
      ['Zaahen', 'TOP', true],
      ['Taliyah', 'JUNGLE', true],
      ['TwistedFate', 'MID', true],
      ['Rumble', 'ADC', true],
      ['TahmKench', 'SUPPORT', true],
    ],
    BB,
    RB,
    DRAFT_ORDER.length
  );
  const partialHist: any[] = [
    { turnIndex: 6, type: 'PICK', side: 'BLUE', championId: 'Nocturne', role: 'JUNGLE', actor: 'USER', score: 82 },
    { turnIndex: 17, type: 'PICK', side: 'BLUE', championId: 'Ezreal', role: 'ADC', actor: 'USER', score: 68 },
  ];
  const smPartial = generateDraftLearningSummaryDeterministic(partialHist, d, OFFICIAL_173_CHAMPIONS);
  ok(smPartial.sessionMode === 'PARTIAL_USER' && smPartial.userActionCount === 2 && smPartial.expectedUserActionCount === 10, 'Caso 7a: identifica PARTIAL_USER con conteo exacto (2/10)');
  ok(smPartial.overallDraftValue === 75 && Boolean(smPartial.sessionNotice && /2 de 10/.test(smPartial.sessionNotice)), 'Caso 7b: calcula puntaje solo con los turnos reales del usuario y declara alcance parcial');

  const partialNoScore: any[] = [
    { turnIndex: 6, type: 'PICK', side: 'BLUE', championId: 'Nocturne', role: 'JUNGLE', actor: 'USER' },
    { turnIndex: 17, type: 'PICK', side: 'BLUE', championId: 'Ezreal', role: 'ADC', actor: 'USER' },
  ];
  const smPartialNoScore = generateDraftLearningSummaryDeterministic(partialNoScore, d, OFFICIAL_173_CHAMPIONS);
  ok(smPartialNoScore.overallDraftValue === undefined, 'Caso 7c: draft parcial sin scores de turno no fabrica nota usando la comp completa de la IA');
}

// 8. Draft completado con decisiones reales del usuario (COMPLETE_USER)
{
  const d = mk(
    [
      ['Ornn', 'TOP', true],
      ['Sejuani', 'JUNGLE', true],
      ['Orianna', 'MID', true],
      ['Jinx', 'ADC', true],
      ['Lulu', 'SUPPORT', true],
    ],
    [
      ['Garen', 'TOP', true],
      ['LeeSin', 'JUNGLE', true],
      ['Ahri', 'MID', true],
      ['Ezreal', 'ADC', true],
      ['Karma', 'SUPPORT', true],
    ],
    BB,
    RB,
    DRAFT_ORDER.length
  );
  const blueTurns = DRAFT_ORDER.map((t, turnIndex) => ({ ...t, turnIndex })).filter(t => t.side === 'BLUE');
  const blueFilledPicks = d.bluePicks.filter(p => p.championId);
  let banCursor = 0;
  let pickCursor = 0;
  const fullHist: any[] = blueTurns.map(t => {
    if (t.type === 'BAN') {
      const champId = BB[banCursor++];
      return {
        turnIndex: t.turnIndex,
        type: t.type,
        side: 'BLUE',
        championId: champId,
        actor: 'USER',
        score: 80,
      };
    }
    const slot = blueFilledPicks[pickCursor++];
    return {
      turnIndex: t.turnIndex,
      type: t.type,
      side: 'BLUE',
      championId: slot.championId!,
      role: slot.role,
      actor: 'USER',
      score: 80,
      insight: { keyReason: 'Aporta herramienta coherente para peleas 5v5.', verdict: 'SOLID' },
    };
  });
  const smFull = generateDraftLearningSummaryDeterministic(fullHist, d, OFFICIAL_173_CHAMPIONS);
  ok(smFull.sessionMode === 'COMPLETE_USER' && smFull.overallDraftValue === 80 && !smFull.sessionNotice, 'Caso 8: COMPLETE_USER evalúa la sesión completa con puntaje real y sin falso aviso parcial');
}

// 9. Ban preventivo sin amenaza ni sinergia confirmada (no CLARA/SUPERIOR, ni condicional inflado)
{
  const dEmpty = mk([], [], [], [], 0);
  const rep0 = recommendDecision(dEmpty, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO' });
  const tv0 = buildTacticalView(rep0)!;
  ok((rep0.best?.banKind === 'PREVENTIVA_INCIERTA' || rep0.best?.banKind === 'PRIORIDAD_COMPETITIVA') && rep0.best.classification !== 'SUPERIOR' && tv0.verdict !== 'CLARA' && (rep0.best.banKind !== 'PRIORIDAD_COMPETITIVA' || /no es una amenaza específica/i.test(tv0.banNote || '')), 'Caso 9a: ban sin amenaza (preventivo o de prioridad competitiva con datos reales) nunca se declara SUPERIOR ni CLARA ni amenaza específica');

  // Estado donde el enemigo tiene roles abiertos pero sin amenaza directa ni combo confirmado (ni condicional inflado)
  const dMidBan = mk(
    [['Garen', 'TOP', true], ['Graves', 'JUNGLE', true], ['Orianna', 'MID', true]],
    [['Renekton', 'TOP', true], ['LeeSin', 'JUNGLE', true], ['Ahri', 'MID', true]],
    BB.slice(0, 3),
    RB.slice(0, 3),
    12
  );
  const prevPhase2 = evaluateContextualBan({
    bannedChampId: 'Karma',
    turnIndex: 12,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: dMidBan,
    allChampions: OFFICIAL_173_CHAMPIONS,
  });
  const condOnlyPhase2 = evaluateContextualBan({
    bannedChampId: 'Sivir',
    turnIndex: 12,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: dMidBan,
    allChampions: OFFICIAL_173_CHAMPIONS,
  });
  ok(
    prevPhase2.classification === 'PREVENTIVE' &&
      prevPhase2.efficiency === 'NEUTRAL' &&
      prevPhase2.impactLevel !== 'HIGH' &&
      condOnlyPhase2.classification === 'PREVENTIVE' &&
      condOnlyPhase2.efficiency === 'NEUTRAL' &&
      condOnlyPhase2.impactLevel !== 'HIGH' &&
      /condicional\/situacional/.test(condOnlyPhase2.inferredMotivation),
    `Caso 9b: PREVENTIVE en fase 2 y relación condicional/situacional no se inflan a DIRECT_THREAT/EFFICIENT/HIGH (${prevPhase2.classification}/${prevPhase2.efficiency}, ${condOnlyPhase2.classification}/${condOnlyPhase2.efficiency})`
  );
}

// 10. Dos bans indistinguibles por falta de evidencia se declaran equivalentes sin orden falso
{
  const dB2 = mk([], [], [], [], 0);
  const cmpBans = compareCandidates(dB2, ['Orianna', 'Seraphine'], OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO' });
  ok(
    cmpBans.compared.length === 2 &&
      /no distingue|no permite distinguir/i.test(cmpBans.verdict) &&
      !/supera a/.test(cmpBans.verdict),
    'Caso 10a: compareCandidates declara bans preventivos sin evidencia diferenciadora como indistinguibles'
  );
  const repB0 = recommendDecision(dB2, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO' });
  const tvB0 = buildTacticalView(repB0)!;
  ok(
    repB0.best?.classification === 'EQUIVALENTE' && (repB0.best.banKind === 'PRIORIDAD_COMPETITIVA' ? tvB0.verdict === 'LEVE' && Boolean(repB0.best.proData) : tvB0.verdict === 'SIN_DIFERENCIA' && Boolean(tvB0.equivalenceNote)),
    'Caso 10b: recommendDecision + buildTacticalView emiten EQUIVALENTE, SIN_DIFERENCIA y equivalenceNote en bans indistinguibles'
  );
}

// 11. Win condition inviable no se presenta como viable
{
  const blueBroken: any = [
    ['Jax', 'TOP'],
    ['Nocturne', 'JUNGLE'],
    ['Galio', 'MID'],
    ['Ezreal', 'ADC'],
    ['Lux', 'SUPPORT'],
  ].map(([championId, role]) => ({ championId, role, roleConfirmed: true }));
  const redBroken: any = [
    ['Zaahen', 'TOP'],
    ['Taliyah', 'JUNGLE'],
    ['TwistedFate', 'MID'],
    ['Rumble', 'ADC'],
    ['TahmKench', 'SUPPORT'],
  ].map(([championId, role]) => ({ championId, role, roleConfirmed: true }));
  const evalBroken: any = evaluateCompositionValue({ allyTeam: blueBroken, enemyTeam: redBroken });
  const protectPlan = (evalBroken.detailedPlans || []).find((p: any) => p.winCondition === 'PROTECT_THE_HYPERCARRY');
  ok(
    Boolean(protectPlan && !protectPlan.realizable && protectPlan.limitations.length > 0),
    'Caso 11: condición de victoria PROTECT_THE_HYPERCARRY sin herramientas se marca no realizable con limitaciones explícitas'
  );
}

// 12. Coherencia entre recomendación principal, alternativas, comparador y vista táctica
{
  const d = mk(
    [
      ['Nocturne', 'JUNGLE', true],
      ['Jax', 'TOP', true],
      ['Galio', 'MID', true],
    ],
    [
      ['Zaahen', 'TOP', false],
      ['Taliyah', 'JUNGLE', false],
      ['Rumble', 'TOP', false],
      ['TwistedFate', 'MID', false],
    ].map(([id, r, c], idx) => [id, ['TOP', 'JUNGLE', 'MID', 'ADC'][idx] as Role, c] as [string, Role, boolean]),
    BB,
    RB,
    17
  );
  const rep = recommendDecision(d, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO' });
  const tv = buildTacticalView(rep)!;
  ok(Boolean(rep.best && tv.championId === rep.best.action.championId && tv.role === rep.best.action.role), 'Caso 12a: TacticalView coincide exactamente con rep.best');
  const openBlue = openRolesOf(d, 'BLUE');
  ok(
    tv.alternatives.every(a => a.championId !== tv.championId && (!a.role || openBlue.includes(a.role as Role))),
    'Caso 12b: alternativas de TacticalView son legales, distintas a la principal y en roles abiertos'
  );
  if (tv.alternatives[0]) {
    const cmp = compareCandidates(d, [tv.championId, tv.alternatives[0].championId], OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO' });
    const matchMain = cmp.compared.find(c => c.action.championId === tv.championId);
    ok(Boolean(matchMain && Math.abs(matchMain.searchValue - rep.best!.searchValue) < 0.05), 'Caso 12c: comparador coincide en searchValue con la recomendación principal');
  }
}

if (failed > 0) {
  console.error(`\n${failed} caso(s) de auditoría fallido(s)`);
  process.exit(1);
}
console.log('\nAuditoría de integridad: los 12 casos pasaron correctamente.');
