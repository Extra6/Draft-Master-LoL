/**
 * Pruebas unitarias e integración para el Modo Guiado / vs IA del Draft Sandbox:
 *   1. Ambigüedad dinámica de roles flex (Diana, Jayce, Quinn) y estrechamiento con reconcileGuidedAiRoles.
 *   2. Biyección estricta de roles (assignSlotRoleSafely / ensureUniqueSlotRoles sin duplicados).
 *   3. Maestría activa vs inactiva (Team Prep + userSettingsFallback) acotada al sentido estratégico.
 *   4. Variedad calibrada y contextualidad de la IA (simulateAiTurnDeterministic: no siempre TOP ni alfabético, bans contextuales).
 *   5. Flujo completo de Modo Guiado: recommendDecision PROFUNDO + onlyRoles, puntuación sincrónica de turnos,
 *      resolución 5v5 al completar el draft y coherencia de analyzeCompositionDeterministic / generateDraftLearningSummaryDeterministic..
 *
 * Ejecutar: npx tsx scripts/test_guided_mode.ts
 */

import { DRAFT_ORDER, DraftDecisionHistoryItem, DraftSlot, DraftState, Role } from '../src/types';
import {
  ALL_ROLES,
  getChampionRoleProfile,
} from '../src/utils/championRoles';
import {
  assignSlotRoleSafely,
  ensureUniqueSlotRoles,
  getViableRolesForChampion,
  reconcileGuidedAiRoles,
  resolveOptimalTeamRoles,
} from '../src/utils/dynamicRoleResolver';
import {
  analyzeCompositionDeterministic,
  evaluateBanDeterministic,
  evaluateDraftDeterministic,
  generateDraftLearningSummaryDeterministic,
  simulateAiTurnDeterministic,
} from '../src/engines/autonomousDraftEngine';
import { recommendDecision, compareCandidates, resolveSideRoleConstraints } from '../src/engines/decision';
import { buildSandboxDecisionContext } from '../src/teamPrep/sandboxBridge';
import { TeamPrepWorkspaceState, TeamProfile } from '../src/teamPrep/types';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';

let failed = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failed++;
};

function emptySlots(): DraftSlot[] {
  return ALL_ROLES.map((role) => ({
    championId: null,
    role,
    isAssigned: false,
  }));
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

// 1. Expanded flex profiles & dynamic narrowing with reconcileGuidedAiRoles
{
  const dianaRoles = getViableRolesForChampion('Diana');
  ok(
    dianaRoles.includes('TOP') && dianaRoles.includes('MID') && dianaRoles.includes('JUNGLE'),
    `Diana mantiene viables TOP/MID/JUNGLE (${dianaRoles.join('/')})`,
  );

  const jayceRoles = getViableRolesForChampion('Jayce');
  ok(
    jayceRoles.includes('TOP') && jayceRoles.includes('MID') && jayceRoles.includes('JUNGLE'),
    `Jayce mantiene viables TOP/MID/JUNGLE (${jayceRoles.join('/')})`,
  );

  const quinnRoles = getViableRolesForChampion('Quinn');
  ok(
    quinnRoles.includes('TOP') && quinnRoles.includes('ADC'),
    `Quinn mantiene viables TOP/ADC (${quinnRoles.join('/')})`,
  );

  // Pick 1 enemy AI: Diana -> stays ambiguous (isAssigned === false)
  let redSlots = emptySlots();
  redSlots[0].championId = 'Diana';
  redSlots[0].pickNumber = 7;
  redSlots[0].actor = 'OPPONENT';
  assignSlotRoleSafely(redSlots, 0, { id: 'Diana', name: 'Diana', tags: ['Fighter', 'Mage'] }, 'JUNGLE', {
    allowAmbiguous: true,
  });

  const rec1 = reconcileGuidedAiRoles(redSlots, emptySlots(), false);
  const dianaSlot1 = rec1.slots.find((s) => s.championId === 'Diana')!;
  ok(
    dianaSlot1.isAssigned === false,
    `Diana temprana conserva ambigüedad (isAssigned=false, rol provisional=${dianaSlot1.role})`,
  );

  // Add LeeSin (pure JUNGLE) and Orianna (pure MID) -> Diana collapses deterministically to TOP!
  redSlots = rec1.slots.map((s) => ({ ...s }));
  const jgIdx = redSlots.findIndex((s) => !s.championId && s.role === 'JUNGLE');
  const openIdx1 = jgIdx !== -1 ? jgIdx : redSlots.findIndex((s) => !s.championId);
  redSlots[openIdx1].championId = 'LeeSin';
  redSlots[openIdx1].pickNumber = 8;
  redSlots[openIdx1].actor = 'OPPONENT';
  assignSlotRoleSafely(redSlots, openIdx1, { id: 'LeeSin', name: 'Lee Sin', tags: ['Fighter'] }, 'JUNGLE', {
    allowAmbiguous: true,
  });

  const openIdx2 = redSlots.findIndex((s) => !s.championId);
  redSlots[openIdx2].championId = 'Orianna';
  redSlots[openIdx2].pickNumber = 11;
  redSlots[openIdx2].actor = 'OPPONENT';
  assignSlotRoleSafely(redSlots, openIdx2, { id: 'Orianna', name: 'Orianna', tags: ['Mage'] }, 'MID', {
    allowAmbiguous: true,
  });

  const rec2 = reconcileGuidedAiRoles(redSlots, emptySlots(), false);
  const dianaSlot2 = rec2.slots.find((s) => s.championId === 'Diana')!;
  const leeSlot2 = rec2.slots.find((s) => s.championId === 'LeeSin')!;
  const oriSlot2 = rec2.slots.find((s) => s.championId === 'Orianna')!;
  ok(
    leeSlot2.role === 'JUNGLE' && oriSlot2.role === 'MID' && dianaSlot2.role === 'TOP' && dianaSlot2.isAssigned === true,
    `Tras LeeSin (JUNGLE) y Orianna (MID), Diana colapsa a TOP (${dianaSlot2.role}, assigned=${dianaSlot2.isAssigned})`,
  );

  // Check Quinn + Jayce + Maokai + Nautilus + Viego full 5-slot optimal resolution at draft completion
  const ai5: DraftSlot[] = [
    { championId: 'Quinn', role: 'TOP', isAssigned: false, pickNumber: 7, actor: 'OPPONENT' },
    { championId: 'Jayce', role: 'MID', isAssigned: false, pickNumber: 8, actor: 'OPPONENT' },
    { championId: 'Viego', role: 'JUNGLE', isAssigned: false, pickNumber: 11, actor: 'OPPONENT' },
    { championId: 'Ashe', role: 'ADC', isAssigned: false, pickNumber: 16, actor: 'OPPONENT' },
    { championId: 'Nautilus', role: 'SUPPORT', isAssigned: false, pickNumber: 19, actor: 'OPPONENT' },
  ];
  const blue5: DraftSlot[] = [
    { championId: 'Ornn', role: 'TOP', isAssigned: true, pickNumber: 6, actor: 'USER' },
    { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true, pickNumber: 9, actor: 'USER' },
    { championId: 'Orianna', role: 'MID', isAssigned: true, pickNumber: 10, actor: 'USER' },
    { championId: 'Jinx', role: 'ADC', isAssigned: true, pickNumber: 17, actor: 'USER' },
    { championId: 'Lulu', role: 'SUPPORT', isAssigned: true, pickNumber: 18, actor: 'USER' },
  ];
  const completedAi = reconcileGuidedAiRoles(ai5, blue5, true);
  const finalRoles = completedAi.slots.map((s) => s.role);
  ok(
    new Set(finalRoles).size === 5 && completedAi.slots.every((s) => s.isAssigned === true && s.championId),
    `Al finalizar el draft, la IA resuelve 5 roles únicos confirmados (${completedAi.slots.map((s) => `${s.championId}:${s.role}`).join(', ')})`,
  );
  const optCheck = resolveOptimalTeamRoles(ai5, blue5, { includeConfirmed: true });
  ok(
    (['TOP','MID'] as string[]).includes(optCheck.assignmentByChamp['quinn']) && (['TOP','MID'] as string[]).includes(optCheck.assignmentByChamp['jayce']) && optCheck.assignmentByChamp['quinn'] !== optCheck.assignmentByChamp['jayce'] && optCheck.assignmentByChamp['ashe'] === 'ADC',
    `Optimizador 5v5 reparte Quinn/Jayce entre TOP y MID (según ladder vigente) cuando Ashe ya está en ADC (${JSON.stringify(optCheck.assignmentByChamp)})`,
  );
}

// 2. Strict slot role uniqueness invariant (0 duplicate .role even under conflicting assignments)
{
  const brokenSlots: DraftSlot[] = [
    { championId: 'Jayce', role: 'TOP', isAssigned: true, pickNumber: 1 },
    { championId: 'Quinn', role: 'TOP', isAssigned: false, pickNumber: 2 },
    { championId: null, role: 'TOP', isAssigned: false },
    { championId: null, role: 'MID', isAssigned: false },
    { championId: null, role: 'ADC', isAssigned: false },
  ];
  const fixed = ensureUniqueSlotRoles(brokenSlots);
  const uniqueCount = new Set(fixed.map((s) => s.role)).size;
  ok(
    uniqueCount === 5 && ALL_ROLES.every((r) => fixed.some((s) => s.role === r)),
    `ensureUniqueSlotRoles repara roles duplicados dejando biyección exacta (${fixed.map((s) => s.role).join(',')})`,
  );

  const sequentialSlots = emptySlots();
  const champs = [
    { id: 'Jayce', name: 'Jayce', tags: ['Fighter', 'Marksman'] },
    { id: 'Quinn', name: 'Quinn', tags: ['Marksman', 'Assassin'] },
    { id: 'Diana', name: 'Diana', tags: ['Fighter', 'Mage'] },
    { id: 'Jinx', name: 'Jinx', tags: ['Marksman'] },
    { id: 'Thresh', name: 'Thresh', tags: ['Support'] },
  ];
  champs.forEach((c, idx) => {
    sequentialSlots[idx].championId = c.id;
    assignSlotRoleSafely(sequentialSlots, idx, c, 'TOP', { allowAmbiguous: true });
  });
  ok(
    new Set(sequentialSlots.map((s) => s.role)).size === 5,
    `assignSlotRoleSafely nunca genera .role duplicado al pedir mismo rol preferido (${sequentialSlots.map((s) => `${s.championId}:${s.role}`).join(',')})`,
  );
}

// 3. masteryAware ON vs OFF + userSettingsFallback + bounded strategic gate
{
  const nowIso = new Date().toISOString();
  const bluePicks = emptySlots();
  bluePicks[0] = { championId: 'Ornn', role: 'TOP', isAssigned: true, pickNumber: 6, actor: 'USER' };
  const redPicks = emptySlots();
  redPicks[0] = { championId: 'Ahri', role: 'MID', isAssigned: false, pickNumber: 7, actor: 'OPPONENT', typicalRoles: ['MID'] };

  const draft: DraftState = {
    bluePicks,
    redPicks,
    blueBans: ['Aatrox', 'Zed', 'Yone'],
    redBans: ['Varus', 'Maokai', 'Sejuani'],
    turnIndex: 9,
    playerSide: 'BLUE',
  };

  // 3a. userSettingsFallback creates own context when masteryAware is true, omitted when false
  const emptyWs = makeEmptyWorkspace(null);
  const ctxOff = buildSandboxDecisionContext(emptyWs, draft, Date.now(), {
    masteryAware: false,
    userSettingsFallback: { preferredRoles: ['MID'], comfortChampions: ['Orianna'] },
  });
  const ctxOn = buildSandboxDecisionContext(emptyWs, draft, Date.now(), {
    masteryAware: true,
    userSettingsFallback: { preferredRoles: ['MID'], comfortChampions: ['Orianna'] },
  });
  ok(
    ctxOff === undefined && Boolean(ctxOn?.masteryAware && ctxOn.ownRoleProfiles.MID['orianna']),
    'userSettingsFallback se respeta en Modo Guiado solo cuando masteryAware=true',
  );

  // 3b. Team Prep mastery boosts strategically competitive champion (Syndra) when masteryAware=true, off when false
  // El campeón de maestría se elige dinámicamente: el mejor MID del motor en este draft (el bono de maestría solo se aplica a
  // jugadas estructuralmente competitivas, a ≤ MASTERY_GATE de la mejor). Así la prueba no depende de valores que cambian con los datos.
  const midPool = ['Syndra', 'Viktor', 'Azir', 'Ahri', 'Orianna', 'Taliyah', 'Aurora', 'Hwei', 'Sylas', 'Galio'];
  const midRank = compareCandidates(draft, midPool, undefined, { preset: 'RAPIDO', competitiveMode: false, onlyRoles: ['MID'] }).compared
    .slice().sort((a, b) => b.searchValue - a.searchValue);
  const MASTERY_CHAMP = midRank[0].championName;
  const OTHER_CHAMP = midRank[1].championName;
  const team: TeamProfile = {
    id: 'team_guided_test',
    name: 'Guided Squad',
    tag: 'GD',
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
        displayName: 'MidMain',
        position: 'MID',
        isStarter: true,
        riotAccount: null,
        pool: [
          {
            id: 'e_syn',
            championId: MASTERY_CHAMP,
            primaryRole: 'MID',
            plausibleRoles: ['MID'],
            tier: 'SIGNATURE',
            isFlex: false,
            updatedAt: nowIso,
            riotStats: {
              source: 'RIOT_API',
              syncedAt: nowIso,
              games: 28,
              wins: 18,
              losses: 10,
              masteryLevel: 7,
              masteryPoints: 260000,
              lastPlayedAt: nowIso,
              byRole: { MID: { games: 28, wins: 18 } },
            },
          },
        ],
      },
    ],
  };
  const ws = makeEmptyWorkspace(team);
  const ctxGuidedOff = buildSandboxDecisionContext(ws, draft, Date.now(), { masteryAware: false })!;
  const ctxGuidedOn = buildSandboxDecisionContext(ws, draft, Date.now(), { masteryAware: true })!;

  const cmpOff = compareCandidates(draft, [MASTERY_CHAMP, OTHER_CHAMP], undefined, {
    preset: 'RAPIDO',
    competitiveMode: false,
    teamPrep: ctxGuidedOff,
    onlyRoles: ['MID'],
  });
  const cmpOn = compareCandidates(draft, [MASTERY_CHAMP, OTHER_CHAMP], undefined, {
    preset: 'RAPIDO',
    competitiveMode: false,
    teamPrep: ctxGuidedOn,
    onlyRoles: ['MID'],
  });
  const synOff = cmpOff.compared.find((c) => c.championName === MASTERY_CHAMP)!;
  const synOn = cmpOn.compared.find((c) => c.championName === MASTERY_CHAMP)!;
  ok(
    !ctxGuidedOff.masteryAware &&
      !synOff.playerPrep?.mastery?.applied &&
      Boolean(synOn.playerPrep?.mastery?.applied) &&
      (synOn.effectiveValue ?? synOn.searchValue) > (synOff.effectiveValue ?? synOff.searchValue),
    `Activar maestría eleva ${MASTERY_CHAMP} competitiva (${(synOff.effectiveValue ?? synOff.searchValue).toFixed(2)} -> ${(synOn.effectiveValue ?? synOn.searchValue).toFixed(2)}, applied=${Boolean(synOn.playerPrep?.mastery?.applied)}) y desactivarla respeta off`,
  );

  // Strategic gate check: 500k mastery Talon into full armor wall (Malphite + Rammus + Braum + full AD team) stays below AP Orianna
  const adBlue = emptySlots();
  adBlue[0] = { championId: 'Renekton', role: 'TOP', isAssigned: true, pickNumber: 6 };
  adBlue[1] = { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true, pickNumber: 9 };
  adBlue[3] = { championId: 'Jinx', role: 'ADC', isAssigned: true, pickNumber: 10 };
  adBlue[4] = { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true, pickNumber: 13 };
  const armorRed = emptySlots();
  armorRed[0] = { championId: 'Malphite', role: 'TOP', isAssigned: false, pickNumber: 7, typicalRoles: ['TOP'] };
  armorRed[1] = { championId: 'Rammus', role: 'JUNGLE', isAssigned: false, pickNumber: 8, typicalRoles: ['JUNGLE'] };
  armorRed[4] = { championId: 'Braum', role: 'SUPPORT', isAssigned: false, pickNumber: 11, typicalRoles: ['SUPPORT'] };
  const adDraft: DraftState = {
    bluePicks: adBlue,
    redPicks: armorRed,
    blueBans: ['Zed', 'Ahri', 'Syndra'],
    redBans: ['Viktor', 'Azir', 'Varus'],
    turnIndex: 14,
    playerSide: 'BLUE',
  };
  const otpTeam: TeamProfile = {
    ...team,
    id: 'team_otp_guided',
    roster: [
      {
        id: 'p_otp',
        displayName: 'OtpMid',
        position: 'MID',
        isStarter: true,
        riotAccount: null,
        pool: [
          {
            id: 'e_talon',
            championId: 'Talon',
            primaryRole: 'MID',
            plausibleRoles: ['MID'],
            tier: 'SIGNATURE',
            isFlex: false,
            updatedAt: nowIso,
            riotStats: {
              source: 'RIOT_API',
              syncedAt: nowIso,
              games: 150,
              wins: 82,
              losses: 68,
              masteryLevel: 7,
              masteryPoints: 500000,
              byRole: { MID: { games: 150, wins: 82 } },
            },
          },
        ],
      },
    ],
  };
  const otpCtx = buildSandboxDecisionContext(makeEmptyWorkspace(otpTeam), adDraft, Date.now(), { masteryAware: true })!;
  const cmpGate = compareCandidates(adDraft, ['Orianna', 'Talon'], undefined, {
    preset: 'RAPIDO',
    competitiveMode: false,
    teamPrep: otpCtx,
    onlyRoles: ['MID'],
    forcedTurn: { side: 'BLUE', type: 'PICK' },
  });
  const oriG = cmpGate.compared.find((c) => c.championName === 'Orianna')!;
  const talonG = cmpGate.compared.find((c) => c.championName === 'Talon')!;
  ok(
    (oriG.effectiveValue ?? oriG.searchValue) > (talonG.effectiveValue ?? talonG.searchValue),
    `Compuerta estratégica en Modo Guiado: Orianna AP (${(oriG.effectiveValue ?? oriG.searchValue).toFixed(2)}) supera a Talon 500k (${(talonG.effectiveValue ?? talonG.searchValue).toFixed(2)}) contra pared de armadura`,
  );
}

// 4. AI variety, non-sequential role selection, and contextual bans
{
  const blankDraft: DraftState = {
    bluePicks: emptySlots(),
    redPicks: emptySlots(),
    blueBans: ['Aatrox'],
    redBans: [],
    turnIndex: 1, // RED ban 1
    playerSide: 'BLUE',
  };
  const banSamples = new Set<string>();
  for (let i = 0; i < 16; i++) {
    const res = simulateAiTurnDeterministic(blankDraft, OFFICIAL_173_CHAMPIONS);
    banSamples.add(res.championId);
  }
  ok(
    banSamples.size >= 2,
    `Bans iniciales de la IA muestran variedad real (${banSamples.size} campeones distintos en 16 corridas: ${[...banSamples].slice(0, 4).join(', ')})`,
  );

  // Pick Turn 7 (RED first pick after BLUE picked Renekton TOP) -> IA evaluates all open roles, not locked to TOP
  const blueFirst = emptySlots();
  blueFirst[0] = { championId: 'Renekton', role: 'TOP', isAssigned: true, pickNumber: 6, actor: 'USER' };
  const pickDraft: DraftState = {
    bluePicks: blueFirst,
    redPicks: emptySlots(),
    blueBans: ['Maokai', 'Orianna', 'Rumble'],
    redBans: ['Azir', 'Kalista', 'Sejuani'],
    turnIndex: 7,
    playerSide: 'BLUE',
  };
  const pickChamps = new Set<string>();
  const pickRoles = new Set<string>();
  for (let i = 0; i < 18; i++) {
    const res = simulateAiTurnDeterministic(pickDraft, OFFICIAL_173_CHAMPIONS);
    pickChamps.add(res.championId);
    if (res.intendedRole) pickRoles.add(res.intendedRole);
  }
  ok(
    pickChamps.size >= 2,
    `Picks de la IA varían entre candidatos fuertes cercanos (${pickChamps.size} campeones: ${[...pickChamps].slice(0, 4).join(', ')})`,
  );
  ok(
    [...pickRoles].some((r) => r !== 'TOP') || pickRoles.size >= 2,
    `La IA evalúa otros roles además de TOP al abrir draft (${[...pickRoles].join(', ')})`,
  );

  // Contextual Phase 2 ban: Player locked KogMaw ADC, AI lacks support ban, only SUPPORT/MID open -> AI should react to user picks/open roles instead of picking random A-Z
  const blueProtect = emptySlots();
  blueProtect[0] = { championId: 'Ornn', role: 'TOP', isAssigned: true, pickNumber: 6, actor: 'USER' };
  blueProtect[1] = { championId: 'Viego', role: 'JUNGLE', isAssigned: true, pickNumber: 9, actor: 'USER' };
  blueProtect[3] = { championId: 'KogMaw', role: 'ADC', isAssigned: true, pickNumber: 10, actor: 'USER' };
  const redMid = emptySlots();
  redMid[0] = { championId: 'Ahri', role: 'MID', isAssigned: false, pickNumber: 7, actor: 'OPPONENT', typicalRoles: ['MID'] };
  redMid[1] = { championId: 'LeeSin', role: 'JUNGLE', isAssigned: false, pickNumber: 8, actor: 'OPPONENT', typicalRoles: ['JUNGLE'] };
  redMid[3] = { championId: 'Jhin', role: 'ADC', isAssigned: false, pickNumber: 11, actor: 'OPPONENT', typicalRoles: ['ADC'] };
  const p2BanDraft: DraftState = {
    bluePicks: blueProtect,
    redPicks: redMid,
    blueBans: ['Zed', 'Yone', 'Aatrox'],
    redBans: ['Varus', 'Orianna', 'Nautilus'],
    turnIndex: 13, // RED Phase 2 ban 1
    playerSide: 'BLUE',
  };
  const p2Ban = simulateAiTurnDeterministic(p2BanDraft, OFFICIAL_173_CHAMPIONS);
  const p2Role = getChampionRoleProfile(p2Ban.championId).primaryRole;
  ok(
    Boolean(p2Ban.championId && (p2Role === 'MID' || p2Role === 'SUPPORT' || p2Role === 'TOP' || p2Role === 'JUNGLE')),
    `Ban fase 2 de la IA (${p2Ban.championId}, rol principal ${p2Role}) evita desperdiciar bans en ADC ya ocupado`,
  );
}

// 5. Full Guided simulated 20-turn draft with synchronous scoring & final 5v5 consistency
{
  let bluePicks = emptySlots();
  let redPicks = emptySlots();
  const blueBans: string[] = [];
  const redBans: string[] = [];
  const logs: DraftDecisionHistoryItem[] = [];

  for (let turnIndex = 0; turnIndex < DRAFT_ORDER.length; turnIndex++) {
    const turn = DRAFT_ORDER[turnIndex];
    const currentState: DraftState = {
      bluePicks,
      redPicks,
      blueBans: [...blueBans],
      redBans: [...redBans],
      turnIndex,
      playerSide: 'BLUE',
    };

    const isUser = turn.side === 'BLUE';
    if (isUser) {
      // Guided recommendation in PROFUNDO mode with forcedTurn (or direct turn)
      const rec = recommendDecision(currentState, undefined, {
        preset: 'PROFUNDO',
        competitiveMode: false,
        overrides: { maxDepth: 2, rootCandidates: 12, timeLimitMs: 2500 },
      });
      const chosen = rec.best!;
      const champObj = OFFICIAL_173_CHAMPIONS.find(
        (c) => c.id.toLowerCase() === chosen.action.championId.toLowerCase(),
      )!;
      if (turn.type === 'BAN') {
        const evalRes = evaluateBanDeterministic(currentState, champObj.id, OFFICIAL_173_CHAMPIONS);
        logs.push({
          turnIndex,
          type: 'BAN',
          side: 'BLUE',
          championId: champObj.id,
          actor: 'USER',
          score: evalRes.score,
          overallValue: evalRes.score,
        });
        blueBans.push(champObj.id);
      } else {
        const role = chosen.action.role || ALL_ROLES.find((r) => !bluePicks.find((s) => s.role === r)?.championId)!;
        const evalRes = evaluateDraftDeterministic(currentState, champObj.id, role, 'Balanceado', OFFICIAL_173_CHAMPIONS);
        logs.push({
          turnIndex,
          type: 'PICK',
          side: 'BLUE',
          championId: champObj.id,
          role,
          actor: 'USER',
          score: evalRes.score,
          laneValue: evalRes.laneValue,
          compositionValue: evalRes.compositionValue,
          overallValue: evalRes.overallValue ?? evalRes.score,
          insight: evalRes.insight ?? null,
        });
        const idx = bluePicks.findIndex((s) => s.role === role);
        bluePicks[idx] = {
          ...bluePicks[idx],
          championId: champObj.id,
          isAssigned: true,
          pickNumber: turnIndex,
          actor: 'USER',
          typicalRoles: [...getChampionRoleProfile(champObj.id).plausibleRoles],
        };
      }
    } else {
      const aiChoice = simulateAiTurnDeterministic(currentState, OFFICIAL_173_CHAMPIONS);
      const champObj = OFFICIAL_173_CHAMPIONS.find(
        (c) => c.id.toLowerCase() === aiChoice.championId.toLowerCase(),
      )!;
      if (turn.type === 'BAN') {
        redBans.push(champObj.id);
      } else {
        const emptyIdx = redPicks.findIndex((s) => !s.championId);
        redPicks[emptyIdx] = {
          ...redPicks[emptyIdx],
          championId: champObj.id,
          pickNumber: turnIndex,
          actor: 'OPPONENT',
        };
        assignSlotRoleSafely(redPicks, emptyIdx, champObj, aiChoice.intendedRole, { allowAmbiguous: true });
        const rec = reconcileGuidedAiRoles(redPicks, bluePicks, turnIndex + 1 >= DRAFT_ORDER.length);
        redPicks = rec.slots;
      }
    }
  }

  // Final reconciliation at completion
  const finalAi = reconcileGuidedAiRoles(redPicks, bluePicks, true);
  redPicks = finalAi.slots;
  const finalState: DraftState = {
    bluePicks,
    redPicks,
    blueBans,
    redBans,
    turnIndex: DRAFT_ORDER.length,
    playerSide: 'BLUE',
  };

  ok(
    new Set(bluePicks.map((s) => s.role)).size === 5 && bluePicks.every((s) => Boolean(s.championId)),
    `Draft guiado completo BLUE (5 picks, 5 roles únicos: ${bluePicks.map((s) => `${s.championId}:${s.role}`).join(', ')})`,
  );
  ok(
    new Set(redPicks.map((s) => s.role)).size === 5 &&
      redPicks.every((s) => Boolean(s.championId) && s.isAssigned === true),
    `Draft guiado completo RED IA (5 picks, 5 roles únicos confirmados: ${redPicks.map((s) => `${s.championId}:${s.role}`).join(', ')})`,
  );

  // Verify mid-draft constraint map check vs final comp & summary
  const summary = generateDraftLearningSummaryDeterministic(logs, finalState, OFFICIAL_173_CHAMPIONS);
  const comp = analyzeCompositionDeterministic(finalState, OFFICIAL_173_CHAMPIONS);
  ok(
    Boolean(summary.overallDraftValue && summary.overallDraftValue >= 1 && summary.overallDraftValue <= 100 && (summary.whatYouDidWell?.length || 0) > 0),
    `Resumen de aprendizaje guiado coherente (overall=${summary.overallDraftValue}/100, logs=${logs.length})`,
  );
  ok(
    Boolean(comp.blueTeam?.archetype && comp.blueTeam.strengths.length > 0 && comp.redTeam?.archetype && comp.redTeam.strengths.length > 0 && comp.overallVerdict),
    `Análisis de composición final 5v5 coherente (Blue="${comp.blueTeam?.archetype}", Red="${comp.redTeam?.archetype}", crossCounters=${comp.crossCounters?.length || 0})`,
  );
  void resolveSideRoleConstraints;
}

console.log(failed ? `\n${failed} prueba(s) fallaron` : '\nTodas las pruebas de Modo Guiado pasaron');
process.exit(failed ? 1 : 0);
