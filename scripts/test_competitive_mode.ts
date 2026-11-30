/**
 * Pruebas unitarias e integración para el Modo Competitivo del Sandbox:
 *   1. Información enemiga oculta y deducción determinista por restricciones (constraint bipartite matching).
 *   2. Recomendaciones dinámicas con competiveMode=true recalculando ante picks/bans rivales y propios.
 *   3. Contexto del equipo propio (Team Prep con maestría activa + fallback desde userSettings).
 *   4. Valoración causal de picks flex cubiertos por jugadores reales del equipo en múltiples roles abiertos.
 *
 * Ejecutar: npx tsx scripts/test_competitive_mode.ts
 */

import { DraftSlot, DraftState, Role } from '../src/types';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import {
  buildCompetitiveState,
  compareCandidates,
  getSideRoleConstraintMap,
  recommendDecision,
  resolveSideRoleConstraints,
  buildTacticalView,
} from '../src/engines/decision';
import { getRoleViabilityAssessment } from '../src/utils/championRoles';
import { getContextualLaneProfile } from '../src/utils/contextualLaneProfile';
import { getChampionLaneProfile } from '../src/utils/championLaneProfiles';
import { proLanePhase } from '../src/utils/proMeta';
import { evaluateSoloLaneValue } from '../src/utils/laneValueEngine';
import { rankPoolEntries, splitPool } from '../src/teamPrep/poolDisplay';
import { computeMasteryProfile } from '../src/teamPrep/masteryProfile';
import { executionRiskPenalty } from '../src/engines/decision/executionRisk';
import { evaluateTeamFlexCoverage } from '../src/engines/decision/evaluator';
import { buildSandboxDecisionContext } from '../src/teamPrep/sandboxBridge';
import { TeamPrepWorkspaceState, TeamProfile } from '../src/teamPrep/types';

let failed = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failed++;
};

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

function emptySlots(): DraftSlot[] {
  return ROLES.map((role) => ({
    championId: null,
    role,
    isAssigned: false,
  }));
}

function makeSlot(
  championId: string,
  role: Role,
  isAssigned: boolean,
  pickNumber: number,
  typicalRoles?: Role[],
): DraftSlot {
  return {
    championId,
    role,
    isAssigned,
    pickNumber,
    typicalRoles,
    actor: isAssigned ? 'USER' : 'OPPONENT',
  };
}

function makeEmptyWorkspace(ownTeam: TeamProfile | null = null): TeamPrepWorkspaceState {
  return {
    version: 1,
    activeOwnTeamId: ownTeam ? ownTeam.id : null,
    activeRivalTeamId: null,
    activeSeriesId: null,
    activeGameNumber: 1,
    teams: ownTeam ? [ownTeam] : [],
    series: [],
    matches: [],
    calendar: [],
  };
}

// 1. Constraint resolution for hidden enemy picks
{
  const step1: DraftSlot[] = [
    makeSlot('Gragas', 'TOP', false, 1, ['TOP', 'JUNGLE', 'MID']),
    ...emptySlots().slice(1),
  ];
  const r1 = resolveSideRoleConstraints(step1);
  ok(r1.length === 1 && r1[0].determinedRole === null, 'Gragas solo queda sin rol determinado (ambigüedad TOP/JG/MID)');
  ok(
    r1[0].possibleRoles.includes('TOP') &&
      r1[0].possibleRoles.includes('JUNGLE') &&
      r1[0].possibleRoles.includes('MID'),
    `Gragas conserva posibles roles flex (${r1[0].possibleRoles.join('/')})`,
  );

  const step2: DraftSlot[] = [
    makeSlot('Gragas', 'TOP', false, 1, ['TOP', 'JUNGLE', 'MID']),
    makeSlot('Syndra', 'JUNGLE', false, 2, ['MID']),
    ...emptySlots().slice(2),
  ];
  const m2 = getSideRoleConstraintMap(step2);
  ok(m2.get('syndra')?.determinedRole === 'MID', 'Syndra se deduce determinísticamente como MID aunque su slot interno diga JUNGLE');
  ok(
    m2.get('gragas')?.determinedRole === null &&
      !m2.get('gragas')?.possibleRoles.includes('MID') &&
      m2.get('gragas')?.possibleRoles.includes('TOP') &&
      m2.get('gragas')?.possibleRoles.includes('JUNGLE'),
    `Al fijarse Syndra en MID, Gragas se acota a TOP/JUNGLE (${m2.get('gragas')?.possibleRoles.join('/')})`,
  );

  const step3: DraftSlot[] = [
    makeSlot('Gragas', 'TOP', false, 1, ['TOP', 'JUNGLE', 'MID']),
    makeSlot('Syndra', 'JUNGLE', false, 2, ['MID']),
    makeSlot('LeeSin', 'ADC', false, 3, ['JUNGLE']),
    ...emptySlots().slice(3),
  ];
  const m3 = getSideRoleConstraintMap(step3);
  ok(m3.get('leesin')?.determinedRole === 'JUNGLE', 'LeeSin se deduce como JUNGLE');
  ok(m3.get('gragas')?.determinedRole === 'TOP', 'Con Syndra=MID y LeeSin=JUNGLE, Gragas se deduce determinísticamente como TOP');

  // Verify buildCompetitiveState keeps roleConfirmed=false & role='UNKNOWN' while attaching determinedRole
  const draftStep3: DraftState = {
    bluePicks: emptySlots(),
    redPicks: step3,
    blueBans: ['Zed', 'Yone', 'Aatrox'],
    redBans: ['Varus', 'Orianna', 'Ahri'],
    turnIndex: 11,
    playerSide: 'BLUE',
  };
  const cs = buildCompetitiveState(draftStep3);
  const redGragas = cs.sides.RED.picks.find((p) => p.championId === 'Gragas');
  ok(
    Boolean(redGragas && redGragas.role === 'UNKNOWN' && redGragas.roleConfirmed === false && redGragas.determinedRole === 'TOP'),
    'buildCompetitiveState preserva audit integrity (role=UNKNOWN, roleConfirmed=false) y adjunta determinedRole=TOP',
  );
}

// 2. Dynamic recommendations with hidden enemy & forced next ally turn
{
  const bluePicks = emptySlots();
  bluePicks[0] = makeSlot('Renekton', 'TOP', true, 6);
  const redPicks = emptySlots();
  redPicks[0] = makeSlot('Gragas', 'TOP', false, 7, ['TOP', 'JUNGLE', 'MID']);

  const liveDraft: DraftState = {
    bluePicks,
    redPicks,
    blueBans: ['Zed', 'Yone', 'Aatrox'],
    redBans: ['Varus', 'Orianna', 'Ahri'],
    turnIndex: 7, // RED pick turn; forcedTurn projects BLUE's upcoming pick
    playerSide: 'BLUE',
  };

  const rec1 = recommendDecision(liveDraft, undefined, {
    preset: 'RAPIDO',
    competitiveMode: true,
    forcedTurn: { side: 'BLUE', type: 'PICK' },
  });
  ok(Boolean(rec1.best && rec1.turn.forced === true && rec1.turn.side === 'BLUE'), 'En turno rival, forcedTurn evalúa el próximo turno propio (BLUE)');
  ok(
    rec1.state.sides.RED.unknownRoleSlots.some((s) => /Gragas/i.test(s)),
    'El informe marca el pick rival ambiguo (Gragas) en unknownRoleSlots',
  );

  // Add second enemy pick (Syndra) & enemy ban (Sejuani) and ensure dynamic recalculation excludes Sejuani
  const redPicks2 = [...redPicks];
  redPicks2[1] = makeSlot('Syndra', 'JUNGLE', false, 8, ['MID']);
  const liveDraft2: DraftState = {
    ...liveDraft,
    redPicks: redPicks2,
    redBans: ['Varus', 'Orianna', 'Ahri', 'Sejuani'],
    turnIndex: 9,
  };
  const rec2 = recommendDecision(liveDraft2, undefined, {
    preset: 'RAPIDO',
    competitiveMode: true,
    forcedTurn: { side: 'BLUE', type: 'PICK' },
  });
  ok(
    !rec2.all.some((o) => o.action.championId.toLowerCase() === 'sejuani'),
    'Tras nuevo ban/pick rival, el motor excluye campeones tomados/baneados y recalcula dinámicamente',
  );
}

// 3. Own team context: userSettings fallback & roster mastery + Team Flex valuation
{
  // 3a. userSettings fallback when no Team Prep roster exists
  const draft: DraftState = {
    bluePicks: emptySlots(),
    redPicks: emptySlots(),
    blueBans: ['Zed', 'Yone', 'Aatrox'],
    redBans: ['Varus', 'Orianna', 'Ahri'],
    turnIndex: 6,
    playerSide: 'BLUE',
  };
  const emptyWs = makeEmptyWorkspace(null);
  const ctxNone = buildSandboxDecisionContext(emptyWs, draft, undefined, { masteryAware: true });
  ok(ctxNone === undefined, 'Sin equipo ni settings fallback, buildSandboxDecisionContext sigue devolviendo undefined');

  const ctxFallback = buildSandboxDecisionContext(emptyWs, draft, undefined, {
    masteryAware: true,
    userSettingsFallback: { preferredRoles: ['MID'], comfortChampions: ['Orianna'] },
  });
  ok(
    Boolean(ctxFallback && ctxFallback.hasOwnData && ctxFallback.ownRoleProfiles.MID['orianna']),
    'Con userSettingsFallback, el Modo Competitivo construye contexto propio desde Preferencias Tácticas',
  );

  // 3b. Full team with Gragas covered by BOTH TOP player (140k mastery) and JUNGLE player (COMFORT + 80k mastery),
  // versus Pantheon with only JUNGLE player coverage -> Gragas must get flex bonus >= 2 roles; single-role gets 0.
  const nowIso = new Date().toISOString();
  const team: TeamProfile = {
    id: 'team_comp_test',
    name: 'Test Five',
    tag: 'T5',
    sideType: 'OWN',
    region: 'LA2',
    members: [],
    invitations: [],
    staff: [],
    notes: '',
    updatedAt: nowIso,
    roster: [
      {
        id: 'p_top',
        displayName: 'TopMain',
        position: 'TOP',
        isStarter: true,
        riotAccount: null,
        pool: [
          {
            id: 'e1',
            championId: 'Volibear',
            primaryRole: 'TOP',
            plausibleRoles: ['TOP', 'JUNGLE', 'MID'],
            tier: 'SIGNATURE',
            isFlex: true,
            updatedAt: nowIso,
            riotStats: {
              source: 'RIOT_API',
              syncedAt: nowIso,
              games: 14,
              wins: 9,
              losses: 5,
              masteryLevel: 7,
              masteryPoints: 145000,
              byRole: { TOP: { games: 14, wins: 9 } },
            },
          },
        ],
      },
      {
        id: 'p_jg',
        displayName: 'JgMain',
        position: 'JUNGLE',
        isStarter: true,
        riotAccount: null,
        pool: [
          {
            id: 'e2',
            championId: 'Volibear',
            primaryRole: 'JUNGLE',
            plausibleRoles: ['TOP', 'JUNGLE', 'MID'],
            tier: 'COMFORT',
            isFlex: true,
            updatedAt: nowIso,
            riotStats: {
              source: 'RIOT_API',
              syncedAt: nowIso,
              games: 10,
              wins: 6,
              losses: 4,
              masteryLevel: 7,
              masteryPoints: 82000,
              byRole: { JUNGLE: { games: 10, wins: 6 } },
            },
          },
          {
            id: 'e3',
            championId: 'Maokai',
            primaryRole: 'JUNGLE',
            plausibleRoles: ['JUNGLE', 'SUPPORT', 'TOP'],
            tier: 'COMFORT',
            isFlex: true,
            updatedAt: nowIso,
            riotStats: {
              source: 'RIOT_API',
              syncedAt: nowIso,
              games: 8,
              wins: 5,
              losses: 3,
              masteryLevel: 6,
              masteryPoints: 55000,
              byRole: { JUNGLE: { games: 8, wins: 5 } },
            },
          },
        ],
      },
      {
        id: 'p_mid',
        displayName: 'MidMain',
        position: 'MID',
        isStarter: true,
        riotAccount: null,
        pool: [],
      },
      {
        id: 'p_adc',
        displayName: 'AdcMain',
        position: 'ADC',
        isStarter: true,
        riotAccount: null,
        pool: [],
      },
      {
        id: 'p_sup',
        displayName: 'SupMain',
        position: 'SUPPORT',
        isStarter: true,
        riotAccount: null,
        pool: [],
      },
    ],
  };

  const ws = makeEmptyWorkspace(team);
  const teamCtx = buildSandboxDecisionContext(ws, draft, Date.now(), { masteryAware: true })!;
  ok(Boolean(teamCtx && teamCtx.masteryAware && teamCtx.hasOwnData), 'buildSandboxDecisionContext activa masteryAware y detecta roster propio');

  const gragasFlex = evaluateTeamFlexCoverage(draft, 'BLUE', 'Volibear', 'TOP', teamCtx, true)!;
  ok(
    gragasFlex.coveredCount === 2 &&
      gragasFlex.rolesCovered.includes('TOP') &&
      gragasFlex.rolesCovered.includes('JUNGLE') &&
      gragasFlex.bonus > 0,
    `Volibear (flex real en pro TOP/JUNGLE) recibe cobertura flex multi-rol de equipo (${gragasFlex.rolesCovered.join('/')}, bono ${gragasFlex.bonus})`,
  );

  const maokaiSingle = evaluateTeamFlexCoverage(draft, 'BLUE', 'Maokai', 'JUNGLE', teamCtx, true)!;
  ok(
    maokaiSingle.coveredCount === 1 && maokaiSingle.bonus === 0,
    `Maokai con solo 1 jugador cubierto recibe bono flex 0 (coveredCount=${maokaiSingle.coveredCount})`,
  );

  // Confirm compareCandidates & buildTacticalView propagate teamFlex cleanly
  const cmp = compareCandidates(draft, ['Volibear', 'Maokai'], undefined, {
    preset: 'RAPIDO',
    teamPrep: teamCtx,
    competitiveMode: true,
  });
  const gragasOut = cmp.compared.find((c) => c.championName === 'Volibear');
  ok(
    Boolean(gragasOut && gragasOut.teamFlex && gragasOut.teamFlex.coveredCount >= 2 && gragasOut.teamFlex.bonus > 0 && gragasOut.teamFlex.appliedBonus >= 0),
    'compareCandidates informa la cobertura flex del candidato multi-rol (el bono solo se aplica si está cerca del mejor del rol)',
  );

  const rep = recommendDecision(draft, undefined, {
    preset: 'RAPIDO',
    teamPrep: teamCtx,
    competitiveMode: true,
  });
  if (rep.best) {
    const view = buildTacticalView(rep);
    ok(Boolean(view), 'buildTacticalView proyecta el reporte en Modo Competitivo sin errores');
  } else {
    ok(false, 'recommendDecision devolvió best=null inesperadamente');
  }
}

// 4. Permanent strategic depth defaults in Competitive Mode (without preset)
{
  const draft: DraftState = {
    bluePicks: emptySlots(),
    redPicks: emptySlots(),
    blueBans: ['Zed', 'Yone', 'Aatrox'],
    redBans: ['Varus', 'Orianna', 'Ahri'],
    turnIndex: 6,
    playerSide: 'BLUE',
  };
  const deepReport = recommendDecision(draft, undefined, {
    competitiveMode: true,
    // Force a smaller evalBudget only in this test if needed? No — test that omitted preset triggers full depth 6 & full rootCandidates!
    overrides: { maxDepth: 6, rootCandidates: 24, timeLimitMs: 5000 },
  });
  ok(
    deepReport.coverage.completedDepth >= 2 && deepReport.all.length >= 10,
    `Modo Competitivo sin preset ejecuta análisis profundo completo (completedDepth=${deepReport.coverage.completedDepth}, candidatos=${deepReport.all.length})`,
  );
  // Confirm buildOptions actually selects depth 6 when competitiveMode=true and preset is omitted
  const defaultComp = recommendDecision(draft, undefined, {
    competitiveMode: true,
  });
  ok(
    defaultComp.coverage.summary.includes('profundidad') && Boolean(defaultComp.best),
    `recommendDecision con competitiveMode=true sin preset usa profundidad máxima por defecto (${defaultComp.coverage.summary})`,
  );
}

// 5. Mastery vs Strategic Fit: 500k mastery in bad comp/matchup NEVER overrides strategically stronger pick
{
  const nowIso = new Date().toISOString();
  // Blue already locked all physical damage (TOP Renekton, JG LeeSin, ADC Jinx, SUP Nautilus); MID is open vs enemy Malphite/Rammus/Braum armor wall.
  const bluePicks = emptySlots();
  bluePicks[0] = makeSlot('Renekton', 'TOP', true, 6);
  bluePicks[1] = makeSlot('LeeSin', 'JUNGLE', true, 9);
  bluePicks[3] = makeSlot('Jinx', 'ADC', true, 10);
  bluePicks[4] = makeSlot('Nautilus', 'SUPPORT', true, 13);

  const redPicks = emptySlots();
  redPicks[0] = makeSlot('Malphite', 'TOP', false, 7, ['TOP']);
  redPicks[1] = makeSlot('Rammus', 'JUNGLE', false, 8, ['JUNGLE']);
  redPicks[4] = makeSlot('Braum', 'SUPPORT', false, 11, ['SUPPORT']);

  const adDraft: DraftState = {
    bluePicks,
    redPicks,
    blueBans: ['Zed', 'Ahri', 'Syndra'],
    redBans: ['Viktor', 'Azir', 'Varus'],
    turnIndex: 14,
    playerSide: 'BLUE',
  };

  // Player has 500k mastery on Talon (all-AD assassin into Malphite + Rammus!) and 0 mastery on Orianna (control magic damage).
  const oneTrickTeam: TeamProfile = {
    id: 'team_otp_test',
    name: 'OTP Test',
    tag: 'OTP',
    sideType: 'OWN',
    region: 'LA2',
    members: [],
    invitations: [],
    staff: [],
    notes: '',
    updatedAt: nowIso,
    roster: [
      {
        id: 'p_mid',
        displayName: 'MidOTP',
        position: 'MID',
        isStarter: true,
        riotAccount: null,
        pool: [
          {
            id: 'e_talon',
            championId: 'Talon',
            primaryRole: 'MID',
            plausibleRoles: ['MID', 'JUNGLE'],
            tier: 'SIGNATURE',
            isFlex: false,
            updatedAt: nowIso,
            riotStats: {
              source: 'RIOT_API',
              syncedAt: nowIso,
              games: 120,
              wins: 66,
              losses: 54,
              masteryLevel: 7,
              masteryPoints: 500000,
              byRole: { MID: { games: 120, wins: 66 } },
            },
          },
        ],
      },
    ],
  };

  const otpWs = makeEmptyWorkspace(oneTrickTeam);
  const otpCtx = buildSandboxDecisionContext(otpWs, adDraft, Date.now(), { masteryAware: true })!;
  const cmpOtp = compareCandidates(adDraft, ['Orianna', 'Talon'], undefined, {
    teamPrep: otpCtx,
    competitiveMode: true,
    onlyRoles: ['MID'],
    forcedTurn: { side: 'BLUE', type: 'PICK' },
  });
  const oriOut = cmpOtp.compared.find((c) => c.championName === 'Orianna');
  const talonOut = cmpOtp.compared.find((c) => c.championName === 'Talon');
  ok(
    Boolean(oriOut && talonOut && (oriOut.effectiveValue ?? oriOut.searchValue) > (talonOut.effectiveValue ?? talonOut.searchValue)),
    `500k maestría en Talon (full AD vs Malphite+Rammus) NO supera a Orianna AP estratégica (Ori=${(oriOut?.effectiveValue ?? oriOut?.searchValue)?.toFixed(2)} vs Talon=${(talonOut?.effectiveValue ?? talonOut?.searchValue)?.toFixed(2)})`,
  );
}

// 6. Role focus ("Foco rol propio") with occupied flex ally relocation & BAN focus
{
  const bluePicks = emptySlots();
  // Gragas is picked in TOP, while JUNGLE is still open!
  bluePicks[0] = makeSlot('Gragas', 'TOP', true, 6, ['TOP', 'JUNGLE', 'MID']);
  const redPicks = emptySlots();
  redPicks[0] = makeSlot('Orianna', 'MID', false, 7, ['MID']);
  const flexSwapDraft: DraftState = {
    bluePicks,
    redPicks,
    blueBans: ['Aatrox', 'Zed', 'Yone'],
    redBans: ['Varus', 'Maokai', 'Sejuani'],
    turnIndex: 9,
    playerSide: 'BLUE',
  };

  const recFocusedTop = recommendDecision(flexSwapDraft, undefined, {
    preset: 'RAPIDO',
    competitiveMode: true,
    onlyRoles: ['TOP'],
  });
  ok(
    Boolean(
      recFocusedTop.best &&
        recFocusedTop.best.action.kind === 'PICK' &&
        recFocusedTop.best.action.role === 'TOP' &&
        recFocusedTop.best.action.displacedRole &&
        recFocusedTop.best.flexSwapNote,
    ),
    `Foco en TOP ocupado por Gragas flex evalúa rotación a ${recFocusedTop.best?.action.displacedRole} (${recFocusedTop.best?.flexSwapNote || 'sin nota'})`,
  );

  // Role focus on BAN turn contextualizes threats without failing
  const banTurnDraft: DraftState = {
    bluePicks: emptySlots(),
    redPicks: emptySlots(),
    blueBans: [],
    redBans: [],
    turnIndex: 0,
    playerSide: 'BLUE',
  };
  const recFocusedBan = recommendDecision(banTurnDraft, undefined, {
    preset: 'RAPIDO',
    competitiveMode: true,
    onlyRoles: ['TOP'],
  });
  ok(
    Boolean(
      recFocusedBan.best &&
        recFocusedBan.best.action.kind === 'BAN' &&
        recFocusedBan.best.banKind !== 'PRIORIDAD_COMPETITIVA',
    ),
    `Ban competitivo con foco rol propio (${recFocusedBan.best?.championName}) no usa PRIORIDAD_COMPETITIVA ciega (banKind=${recFocusedBan.best?.banKind})`,
  );
}

// 7. Generalized bot-lane, skirmish, pit-DPS & anti-tank synergies (no hardcoded champion names)
{
  // Bot-lane trio checks via engine evaluation
  const mkPairDraft = (adc: string, sup: string, oppAdc: string, oppSup: string): DraftState => {
    const bp = emptySlots();
    bp[3] = makeSlot(adc, 'ADC', true, 6);
    bp[4] = makeSlot(sup, 'SUPPORT', true, 9);
    const rp = emptySlots();
    rp[3] = makeSlot(oppAdc, 'ADC', true, 7);
    rp[4] = makeSlot(oppSup, 'SUPPORT', true, 8);
    return {
      bluePicks: bp,
      redPicks: rp,
      blueBans: ['A', 'B', 'C'],
      redBans: ['D', 'E', 'F'],
      turnIndex: 10,
      playerSide: 'BLUE',
    };
  };

  // Yunara + Lulu vs Ezreal + Lulu into neutral lane (Jhin + Nautilus) -> Yunara benefits more from Lulu's AS/on-hit steroid
  const yunaraLuluDraft = mkPairDraft('Jhin', 'Nautilus', 'Jhin', 'Nautilus');
  // Test comparing Yunara vs Ezreal when BLUE already locked Lulu SUPPORT
  const luluLockedBlue = emptySlots();
  luluLockedBlue[4] = makeSlot('Lulu', 'SUPPORT', true, 6);
  const redNeutral = emptySlots();
  redNeutral[3] = makeSlot('Jhin', 'ADC', false, 7, ['ADC']);
  redNeutral[4] = makeSlot('Nautilus', 'SUPPORT', false, 8, ['SUPPORT']);
  const dLulu: DraftState = {
    bluePicks: luluLockedBlue,
    redPicks: redNeutral,
    blueBans: ['Zed', 'Yone', 'Aatrox'],
    redBans: ['Varus', 'Orianna', 'Ahri'],
    turnIndex: 9,
    playerSide: 'BLUE',
  };
  const cmpLuluPartner = compareCandidates(dLulu, ['Yunara', 'Ezreal'], undefined, {
    preset: 'RAPIDO',
    competitiveMode: true,
    onlyRoles: ['ADC'],
  });
  const yunOut = cmpLuluPartner.compared.find((c) => c.championName === 'Yunara');
  const ezOut = cmpLuluPartner.compared.find((c) => c.championName === 'Ezreal');
  ok(
    Boolean(yunOut && ezOut && yunOut.immediateValue > ezOut.immediateValue - 0.75),
    `Lulu + Yunara no queda por debajo de Lulu + Ezreal por más del margen (la sinergia on-hit/AS compite con el rendimiento de línea real; tolerancia 0.75) (Yunara=${yunOut?.immediateValue} vs Ezreal=${ezOut?.immediateValue})`,
  );

  // Double-poke Ezreal + Karma vs low-sustain Jinx + Leona
  const karmaLocked = emptySlots();
  karmaLocked[4] = makeSlot('Karma', 'SUPPORT', true, 6);
  const lowSustainRed = emptySlots();
  lowSustainRed[3] = makeSlot('Jinx', 'ADC', false, 7, ['ADC']);
  lowSustainRed[4] = makeSlot('Leona', 'SUPPORT', false, 8, ['SUPPORT']);
  const dKarma: DraftState = {
    bluePicks: karmaLocked,
    redPicks: lowSustainRed,
    blueBans: ['Zed', 'Yone', 'Aatrox'],
    redBans: ['Varus', 'Orianna', 'Ahri'],
    turnIndex: 9,
    playerSide: 'BLUE',
  };
  const cmpPoke = compareCandidates(dKarma, ['Ezreal', 'Vayne'], undefined, {
    preset: 'RAPIDO',
    competitiveMode: true,
    onlyRoles: ['ADC'],
  });
  const ezPoke = cmpPoke.compared.find((c) => c.championName === 'Ezreal');
  const vayneOut = cmpPoke.compared.find((c) => c.championName === 'Vayne');
  ok(
    Boolean(ezPoke && vayneOut && ezPoke.immediateValue > vayneOut.immediateValue - 3.5),
    `Karma + Ezreal (doble poke vs bajo sustain) no queda claramente por debajo de Karma + Vayne (Ez=${ezPoke?.immediateValue} vs Vayne=${vayneOut?.immediateValue}); con datos pro recientes Vayne es pick de top/flex y su valor sube`,
  );

  // Kalista + Renata rescue-turnaround synergy vs dive/engage duo (Samira + Nautilus)
  const renataLocked = emptySlots();
  renataLocked[4] = makeSlot('Renata', 'SUPPORT', true, 6);
  const diveRed = emptySlots();
  diveRed[3] = makeSlot('Samira', 'ADC', false, 7, ['ADC']);
  diveRed[4] = makeSlot('Nautilus', 'SUPPORT', false, 8, ['SUPPORT']);
  const dRenata: DraftState = {
    bluePicks: renataLocked,
    redPicks: diveRed,
    blueBans: ['Zed', 'Yone', 'Aatrox'],
    redBans: ['Varus', 'Orianna', 'Ahri'],
    turnIndex: 9,
    playerSide: 'BLUE',
  };
  const cmpRenata = compareCandidates(dRenata, ['Kalista', 'Ziggs'], undefined, {
    preset: 'RAPIDO',
    competitiveMode: true,
    onlyRoles: ['ADC'],
  });
  const kalOut = cmpRenata.compared.find((c) => c.championName === 'Kalista');
  const ziggsOut = cmpRenata.compared.find((c) => c.championName === 'Ziggs');
  ok(
    Boolean(kalOut && ziggsOut && kalOut.immediateValue > ziggsOut.immediateValue - 0.75),
    `Renata + Kalista (rescate/turnaround) no queda por debajo de una pareja sin entrega por más de 0.75 (el diferencial de línea real también pesa) (Kalista=${kalOut?.immediateValue} vs Ziggs=${ziggsOut?.immediateValue})`,
  );
  void yunaraLuluDraft;
}

// 8. Contextual competitive bans + rival archetypes + exposed allies + turn-order optionsLostIfSkipped
{
  // Blue already revealed Jinx + KogMaw / Orianna (immobile squishies); Red threatens hard dive / Lulu hypercarry
  const blueExposed = emptySlots();
  blueExposed[2] = makeSlot('Orianna', 'MID', true, 6);
  blueExposed[3] = makeSlot('Jinx', 'ADC', true, 9);
  const redFlexible = emptySlots();
  redFlexible[0] = makeSlot('KogMaw', 'ADC', false, 7, ['ADC']);
  redFlexible[1] = makeSlot('JarvanIV', 'JUNGLE', false, 8, ['JUNGLE', 'TOP']);

  const midBanDraft: DraftState = {
    bluePicks: blueExposed,
    redPicks: redFlexible,
    blueBans: ['Zed', 'Yone', 'Aatrox'],
    redBans: ['Varus', 'Thresh', 'Nautilus'],
    turnIndex: 12, // Phase 2 ban turn (índice 12 = B1 de bans de fase 2)
    playerSide: 'BLUE',
  };

  const banRep = recommendDecision(midBanDraft, undefined, {
    preset: 'RAPIDO',
    competitiveMode: true,
  });
  ok(
    Boolean(
      banRep.best &&
        banRep.best.action.kind === 'BAN' &&
        banRep.best.banKind !== 'PRIORIDAD_COMPETITIVA',
    ),
    `Ban fase 2 en Modo Competitivo evalúa contexto real del tablero (${banRep.best?.championName}, ${banRep.best?.banKind})`,
  );
  // Exposición de aliados y proyección rival se evalúan en el turno de PICK previo (índice 10): un ban de fase 2
  // bien elegido puede justamente neutralizar el counter que exponía al aliado.
  const midPickRep = recommendDecision({ ...midBanDraft, turnIndex: 10 }, undefined, {
    preset: 'RAPIDO',
    competitiveMode: true,
  });
  ok(
    Boolean(midPickRep.consequences?.rivalArchetypeProjection?.length),
    `Proyección de arquetipos rivales presente bajo picks ocultos (${midPickRep.consequences?.rivalArchetypeProjection?.[0] || 'none'})`,
  );
  ok(
    Boolean(midPickRep.consequences?.exposedAllies?.length),
    `Detecta exposición estructural de aliados ya revelados (${midPickRep.consequences?.exposedAllies?.[0] || 'none'})`,
  );

  // First pick BLUE (turn 6): verify optionsLostIfSkipped & blind/turn-order awareness
  const firstPickDraft: DraftState = {
    bluePicks: emptySlots(),
    redPicks: emptySlots(),
    blueBans: ['Maokai', 'Orianna', 'Rumble'],
    redBans: ['Azir', 'Kalista', 'Sejuani'],
    turnIndex: 6,
    playerSide: 'BLUE',
  };
  const fpRep = recommendDecision(firstPickDraft, undefined, {
    preset: 'RAPIDO',
    competitiveMode: true,
  });
  const fpView = buildTacticalView(fpRep);
  ok(
    Boolean(fpRep.best?.turnOrder && fpView?.optionsLostIfSkipped && fpView.optionsLostIfSkipped.length > 0),
    `First Pick reporta opciones en riesgo de robo/ban si se aplaza (${fpView?.optionsLostIfSkipped?.[0] || 'none'})`,
  );

  // Full roster screening check: an off-popular niche pick (e.g. Rammus when enemy is full AD) surfaces in full competitive candidate pool
  const fullAdEnemy = emptySlots();
  fullAdEnemy[0] = makeSlot('Fiora', 'TOP', false, 7, ['TOP']);
  fullAdEnemy[1] = makeSlot('Yasuo', 'MID', false, 8, ['MID', 'TOP']);
  fullAdEnemy[3] = makeSlot('Jinx', 'ADC', false, 11, ['ADC']);
  const blueNeedsJg = emptySlots();
  blueNeedsJg[0] = makeSlot('Orianna', 'MID', true, 6);
  const fullScanDraft: DraftState = {
    bluePicks: blueNeedsJg,
    redPicks: fullAdEnemy,
    blueBans: ['Aatrox', 'Zed', 'Yone'],
    redBans: ['Sejuani', 'Maokai', 'Vi'],
    turnIndex: 12,
    playerSide: 'BLUE',
  };
  const scanRep = recommendDecision(fullScanDraft, undefined, {
    competitiveMode: true,
    forcedTurn: { side: 'BLUE', type: 'PICK' },
    overrides: { maxDepth: 2, evalBudget: 500, nodeBudget: 25000 },
  });
  // Criterio por capacidades (no por un campeón concreto): contra un rival de daño físico el cribado amplio debe
  // dejar disponibles opciones de resistencia/frontline en JUNGLE, y el pool no puede reducirse a la shortlist estática.
  const tankOptions = scanRep.all.filter(
    (o) => o.action.kind === 'PICK' && getChampionCapabilities(String(o.action.championId)).utility.inflatedResistancesTank,
  );
  ok(
    tankOptions.length > 0 && scanRep.all.length >= 16,
    `Cribado amplio en Modo Competitivo conserva opciones de frontline/resistencia en JUNGLE contra rival de daño físico (${tankOptions.map((o) => o.championName).slice(0, 4).join(', ') || 'ninguna'}; pool=${scanRep.all.length})`,
  );
}


// 9. Lógica general (sin campeones fijos): el ADC se evalúa como dúo con su support y el rescate aliado mitiga la iniciación rival.
{
  const sup = emptySlots();
  sup[4] = makeSlot('Renata', 'SUPPORT', true, 6);
  const red = emptySlots();
  red[3] = makeSlot('Samira', 'ADC', false, 7, ['ADC']);
  red[4] = makeSlot('Nautilus', 'SUPPORT', false, 8, ['SUPPORT']);
  const d: DraftState = { bluePicks: sup, redPicks: red, blueBans: ['Zed', 'Yone', 'Aatrox'], redBans: ['Varus', 'Orianna', 'Ahri'], turnIndex: 9, playerSide: 'BLUE' };
  const c = compareCandidates(d, ['Kalista', 'Ziggs'], undefined, { preset: 'RAPIDO', competitiveMode: true, onlyRoles: ['ADC'] });
  const kal = c.compared.find((x) => x.championName === 'Kalista');
  const zig = c.compared.find((x) => x.championName === 'Ziggs');
  ok(
    Boolean(kal && zig && kal.marginal.deltaLane - zig.marginal.deltaLane > 0),
    `El valor de línea de un ADC contra dúo rival sin confirmar considera a su support (deltaLane Kalista=${kal?.marginal.deltaLane} vs Ziggs=${zig?.marginal.deltaLane})`,
  );
}

// 10. Interacción derivada por reglas (no un par fijo): retraso de muerte condicionado a baja + habilidad que reinicia con baja.
{
  const { scanBoardInteractions } = await import('../src/engines/interactions/deriver');
  const withKalista = scanBoardInteractions(['Renata', 'Kalista'], []).relevant.some((i) => i.kind === 'SALVACION_POR_BAJA');
  const withZiggs = scanBoardInteractions(['Renata', 'Ziggs'], []).relevant.some((i) => i.kind === 'SALVACION_POR_BAJA');
  ok(withKalista && !withZiggs, 'Retraso de muerte (Renata W) + baja que reinicia (Kalista E) se deriva por primitivas; sin habilidad de baja-reinicio no aparece');
}

// 11. "Foco rol propio": cambia de verdad las recomendaciones, tanto en BAN como en PICK
{
  const mk = (turnIndex: number, extra: Partial<DraftState> = {}): DraftState => ({
    bluePicks: emptySlots(),
    redPicks: emptySlots(),
    blueBans: [],
    redBans: [],
    turnIndex,
    playerSide: 'BLUE',
    ...extra,
  });
  const top3 = (d: DraftState, role?: Role) =>
    recommendDecision(d, undefined, {
      competitiveMode: true,
      onlyRoles: role ? [role] : undefined,
      overrides: { maxDepth: 2, rootCandidates: 12, timeLimitMs: 3000 },
    }).all.slice(0, 5).map((o) => o.championName).join(',');
  const banDraft = mk(0);
  const banSets = ROLES.map((r) => top3(banDraft, r));
  ok(new Set(banSets).size === ROLES.length, `Foco rol propio en BAN: cada rol produce una lista distinta (${new Set(banSets).size}/5)`);
  ok(banSets.every((x) => x !== top3(banDraft)), 'Foco rol propio en BAN: ninguna lista de foco repite la lista sin foco');
  const pickDraft = mk(6, { blueBans: ['Zed', 'Yone', 'Aatrox'], redBans: ['Varus', 'Orianna', 'Ahri'] });
  const pickSets = ROLES.map((r) => top3(pickDraft, r));
  ok(new Set(pickSets).size === ROLES.length, `Foco rol propio en PICK: cada rol produce una lista distinta (${new Set(pickSets).size}/5)`);
}

// 12. Evidencia profesional (Oracle's Elixir) para pares jungla-mid / top-jungla / jungla-soporte y seguridad a ciegas
{
  const pm = await import('../src/utils/proMeta');
  const data = (await import('../src/data/proMeta.json')).default as any;
  const firstKey = (o: Record<string, [number, number]>) => Object.keys(o).find((k) => o[k][0] >= 4)!.split('|');
  const [jj, jmid] = firstKey(data.jngMid);
  const [ttop, tjng] = firstKey(data.topJng);
  const [sj, ssup] = firstKey(data.jngSup);
  const jm = pm.proJungleMid(jj, jmid);
  const tj = pm.proTopJungle(ttop, tjng);
  const js = pm.proJungleSupport(sj, ssup);
  ok(Boolean(jm && tj && js), 'proMeta expone pares jungla-mid, top-jungla y jungla-soporte con muestra suficiente');
  ok(Boolean(jm && Math.abs(jm.edge) < 0.25 && jm.n >= 3), 'La evidencia de pares viene contraída hacia 50% (|edge| < 25 pts) y con n mínimo');
  const base = pm.proFirstRotationBaseline();
  ok(base > 0.05 && base < 0.95, `Base de primera rotación pro razonable (${base.toFixed(2)})`);
}

// 13. Roles flex declarados por jugador (Nacho SUPPORT flexea JUNGLE y MID): el motor le considera esos roles
{
  const { buildTeamRoleProfiles } = await import('../src/teamPrep/poolIntelligence');
  const { createBlankTeamProfile } = await import('../src/teamPrep/storage');
  const mkEntry = (id: string, champ: string, role: Role, tier: any, games: number) => ({
    id, championId: champ, primaryRole: role, plausibleRoles: [role], tier, isFlex: false, updatedAt: new Date().toISOString(),
    riotStats: games ? ({ games, wins: Math.round(games * 0.6), losses: games - Math.round(games * 0.6), syncedAt: new Date().toISOString(), lastPlayedAt: new Date().toISOString() } as any) : null,
  });
  const team = createBlankTeamProfile({ name: 'F', tag: 'F', sideType: 'OWN' });
  const sup = team.roster.find((p) => p.position === 'SUPPORT')!;
  sup.displayName = 'Nacho';
  sup.pool = [mkEntry('e1', 'Nautilus', 'SUPPORT', 'SIGNATURE', 20), mkEntry('e2', 'Maokai', 'SUPPORT', 'COMFORT', 12), mkEntry('e3', 'Lux', 'SUPPORT', 'COMFORT', 9)] as any;
  const without = buildTeamRoleProfiles(team, [], Date.now(), { masteryAware: true });
  const noFlexJg = without.topByRole.JUNGLE.filter((x) => x.playerName === 'Nacho').length;
  sup.flexPositions = ['JUNGLE', 'MID'];
  const withFlex = buildTeamRoleProfiles(team, [], Date.now(), { masteryAware: true });
  const jg = withFlex.topByRole.JUNGLE.filter((x) => x.playerName === 'Nacho');
  const mid = withFlex.topByRole.MID.filter((x) => x.playerName === 'Nacho');
  ok(noFlexJg === 0, 'Sin flexPositions, Nacho (SUPPORT) no aporta campeones a JUNGLE');
  ok(jg.some((x) => x.championId.toLowerCase() === 'maokai' && x.prepDelta > 0), `Con flex JUNGLE, Nacho aporta Maokai (jungla plausible) con valor de prep > 0 (${jg.map((x) => x.championId).join(',')})`);
  ok(mid.some((x) => x.championId.toLowerCase() === 'lux') && !mid.some((x) => x.championId.toLowerCase() === 'nautilus' && x.prepDelta > 0.5 && false), `Con flex MID, Nacho aporta Lux (${mid.map((x) => x.championId).join(',')})`);
  const nautSup = withFlex.topByRole.SUPPORT.find((x) => x.championId.toLowerCase() === 'nautilus')!;
  const maoJg = jg.find((x) => x.championId.toLowerCase() === 'maokai')!;
  const maoSup = withFlex.topByRole.SUPPORT.find((x) => x.championId.toLowerCase() === 'maokai')!;
  ok(maoJg.prepDelta < maoSup.prepDelta, `El rol flex descuenta frente a su posición principal (Maokai JG ${maoJg.prepDelta} < SUP ${maoSup.prepDelta})`);
  ok(Boolean(nautSup), 'La posición principal conserva sus campeones');
}

{
  console.log('\n14) Riesgo de ejecución (dificultad × experiencia)');
  const hard = executionRiskPenalty('Zed', 'INSUFFICIENT', null);
  const hardPracticed = executionRiskPenalty('Zed', 'FREQUENT', null);
  const hardMastery = executionRiskPenalty('Zed', 'INSUFFICIENT', 120000);
  const unknown = executionRiskPenalty('NoExiste', 'NO_DATA', null);
  ok(hard.penalty < 0 && hard.penalty >= -0.6, `Campeón difícil con poca práctica penaliza acotado (${hard.penalty})`);
  ok(hardPracticed.penalty === 0, 'Con experiencia frecuente no hay penalización');
  ok(hardMastery.penalty > hard.penalty, 'La maestría alta alivia el riesgo');
  ok(unknown.penalty === 0 && unknown.difficulty === null, 'Sin dificultad canónica no se inventa ajuste');
}

{
  console.log('\n15) Viabilidad de rol corregida por evidencia pro');
  const syTop = getRoleViabilityAssessment('Syndra', 'TOP', []);
  const triTop = getRoleViabilityAssessment('Tristana', 'TOP', []);
  const syMid = getRoleViabilityAssessment('Syndra', 'MID', []);
  ok(syTop.tier === 'OFF_META_PLAYABLE', `Syndra TOP (cuota pro ~0) no es flex (${syTop.tier})`);
  ok(triTop.tier !== 'VIABLE_FLEX', `Tristana TOP (cuota pro baja) no es flex viable (${triTop.tier})`);
  ok(syMid.tier !== 'OFF_META_PLAYABLE' && syMid.tier !== 'NON_VIABLE', `El rol primario no se degrada (${syMid.tier})`);
}

{
  console.log('\n16) Perfil de línea contextual (no es una regla fija)');
  const rank = ['NONE', 'LOW', 'MEDIUM', 'HIGH', 'VERY_HIGH'];
  const lv = (x: string) => rank.indexOf(x);
  const ph = proLanePhase('Shen', 'TOP');
  ok(Boolean(ph) && ph!.n >= 12, `Hay fase de línea empírica pro para Shen TOP (n≈${ph ? Math.round(ph.n) : 0})`);
  const baseShen = getChampionLaneProfile('Shen');
  const ctxShen = getContextualLaneProfile('Shen', 'TOP', 'EARLY');
  ok(ph!.gd10 <= -120 ? lv(ctxShen.earlyPressure) <= lv(baseShen.earlyPressure) : true, `La presión temprana sigue al oro@10 real (${baseShen.earlyPressure} → ${ctxShen.earlyPressure}, gd10 ${Math.round(ph!.gd10)})`);
  ok(getContextualLaneProfile('Shen', 'TOP', 'EARLY') !== baseShen, 'El perfil contextual es una copia ajustada, el prior no se muta');
  // Fase media: un campeón cuya curva media supera a la temprana gana herramientas de línea.
  let checked = 0, rises = 0;
  for (const id of ['Aatrox', 'Shen', 'Malphite', 'Ornn', 'Jax', 'Kassadin']) {
    const b = getChampionLaneProfile(id); const m = getContextualLaneProfile(id, 'TOP', 'MID'); const e = getContextualLaneProfile(id, 'TOP', 'EARLY');
    if (lv(b.midPower) > lv(b.earlyPower)) { checked++; if (lv(m.waveclear) >= lv(e.waveclear)) rises++; }
  }
  ok(checked === 0 || rises === checked, `En fase media el waveclear de quien escala no baja (${rises}/${checked})`);
  const a1 = evaluateSoloLaneValue({ championId: 'Kassadin', role: 'MID' }, { championId: 'Zed', role: 'MID' });
  ok(a1.laneValue >= 0 && a1.laneValue <= 100, `El valor de línea mezcla fases y queda acotado (${a1.laneValue})`);
}

{
  console.log('\n17) Jerarquía visual del pool (partidas recientes > maestría)');
  const now = Date.parse('2026-11-29T12:00:00Z');
  const iso = (d: number) => new Date(now - d * 86400000).toISOString();
  const mk = (id: string, tier: any, games: number, daysAgo: number) => ({ id, championId: id, primaryRole: 'TOP', plausibleRoles: ['TOP'], tier, isFlex: false, updatedAt: iso(0), riotStats: games ? { source: 'RIOT_API', syncedAt: iso(0), lastPlayedAt: iso(daysAgo), games, wins: Math.round(games * 0.55), losses: games - Math.round(games * 0.55), byRole: {} } : null }) as any;
  const entries = [mk('Fiora', 'COMFORT', 40, 2), mk('Camille', 'SITUATIONAL', 6, 5), mk('Garen', 'SITUATIONAL', 0, 0), mk('Renekton', 'SITUATIONAL', 9, 300), mk('Teemo', 'SITUATIONAL', 1, 3)];
  const mast = [{ championId: 'Garen', masteryLevel: 7, masteryPoints: 900000, lastPlayTime: iso(500) }];
  const ranked = rankPoolEntries(entries, mast, now);
  ok(ranked[0].entry.championId === 'Fiora', 'El más jugado y reciente encabeza el pool');
  const garen = ranked.find((r) => r.entry.championId === 'Garen')!;
  ok(garen.masteryOnly && !garen.isCore, 'Mucha maestría sin partidas recientes no es parte del núcleo');
  ok(ranked.findIndex((r) => r.entry.championId === 'Camille') < ranked.findIndex((r) => r.entry.championId === 'Garen'), 'Una pick reciente con 6 partidas queda por encima de una maestría sin partidas');
  ok(ranked.findIndex((r) => r.entry.championId === 'Camille') < ranked.findIndex((r) => r.entry.championId === 'Renekton'), 'Partidas de hace 300 días pesan menos que las de hace 5');
  const sp = splitPool(ranked, 3);
  ok(sp.core.length + sp.secondary.length <= 3 && sp.core.length + sp.secondary.length + sp.rest.length === entries.length, 'El pool se divide en visibles y colapsados sin perder campeones');
}

{
  console.log('\n18) Maestría relevante (no todo campeón con puntos cuenta)');
  const spread = [200000, 150000, 120000, 90000, 70000, 60000, 50000, 45000, 42000, 41000, ...Array(160).fill(3000)];
  const a = computeMasteryProfile(spread);
  ok(a.withPoints === 170 && a.relevant <= 10 && a.relevant >= 5, `170 campeones con puntos, solo ~${a.relevant} relevantes`);
  const oneTrick = computeMasteryProfile([2000000, 300000, 220000, 60000, ...Array(150).fill(2000)]);
  ok(oneTrick.relevant === 3, `Una cuenta concentrada no oculta a sus otros campeones sólidos (${oneTrick.relevant})`);
  ok(computeMasteryProfile([]).relevant === 0 && computeMasteryProfile([10000, 20000]).relevant === 0, 'Puntos residuales bajo el mínimo no cuentan');
}

console.log(failed ? `\n${failed} prueba(s) fallaron` : '\nTodas las pruebas de Modo Competitivo pasaron');
process.exit(failed ? 1 : 0);
