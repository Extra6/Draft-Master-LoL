/**
 * Pruebas unitarias y de paridad para Etapa 0:
 *  1. EmpiricalDataPolicy (aislamiento de parche 26.23, rechazo de mezcla/obsoleto, propagación a ladderMeta/Relations/Timeline).
 *  2. Tier 'PRIMARY_STANDARD' para campeones no-flex en su rol principal (sin falso costSummary).
 *  3. Paridad exacta por subprocesos entre ejecución por defecto (evidencia mezclada rechazada) y DM_DISABLE_LADDER=1.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  EmpiricalDataPolicy,
  TARGET_PATCH,
  withEvidenceSnapshot,
  type LadderEvidenceSlice,
} from '../src/engines/evidence/empiricalPolicy';
import {
  getActiveEvidenceContextInfo,
  evaluateChampionDraftPriority,
  evaluateEmpiricalMatchup,
  evaluatePairSynergy,
} from '../src/engines/evidence/statisticalEvidenceEngine';
import {
  ladderAvailable,
  ladderRole,
  ladderMatchup,
  ladderRoleShare,
  ladderMatchupAdjustment,
  ladderBotDuo,
  ladderJungleMid,
  ladderTopJungle,
  ladderJungleSupport,
  ladderPriority,
  ladderPatches,
  ladderChampionEdge,
  ladderSummary,
  ladderChampionStats,
  ladderTopBotPartner,
  ladderRoleField,
  ladderRoleTier,
  ladderRolePickRate,
  ladderRolePopularity,
} from '../src/utils/ladderMeta';
import {
  setLadderRelationsForTest,
  ladderRelationsAvailable,
  ladderItemContextAvailable,
  ladderVs,
  ladderWith,
  ladderItemContext,
  ladderRoleBaseline,
} from '../src/utils/ladderRelations';
import {
  setLadderTimelineForTest,
  ladderTimelineAvailable,
  ladderLaneTimeline,
} from '../src/utils/ladderTimeline';
import { getRoleViabilityAssessment } from '../src/utils/championRoles';
import { roleStanding } from '../src/engines/decision/evaluatorFlex';
import { getViableRolesForChampion } from '../src/utils/dynamicRoleResolver';
import { buildDraftEvidencePackage } from '../src/utils/draftEvidenceBuilder';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import { calculateLaneValue } from '../src/utils/laneValueEngine';
import { evaluateContextualBan } from '../src/utils/banEvaluationEngine';
import {
  evaluateDraftDeterministic,
  analyzeCompositionDeterministic,
  findCounterpicksDeterministic,
} from '../src/engines/autonomousDraftEngine';
import { recommendDecision } from '../src/engines/decision';
import type { DraftSlot, DraftState, Role } from '../src/types';

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

function mkSlots(entries: [Role, string | null, boolean?][]): DraftSlot[] {
  const byR = new Map<Role, { champ: string | null; assigned: boolean }>();
  for (const [r, c, a = true] of entries) byR.set(r, { champ: c, assigned: a });
  return ROLES.map((r, idx) => {
    const hit = byR.get(r);
    return {
      role: r,
      championId: hit ? hit.champ : null,
      isAssigned: hit ? hit.assigned : false,
      pickNumber: hit?.champ ? idx + 1 : undefined,
    };
  });
}

function mkDraft(
  blue: [Role, string | null, boolean?][],
  red: [Role, string | null, boolean?][],
  blueBans: string[],
  redBans: string[],
  turnIndex: number,
  playerSide: 'BLUE' | 'RED' = 'BLUE'
): DraftState {
  return {
    bluePicks: mkSlots(blue),
    redPicks: mkSlots(red),
    blueBans,
    redBans,
    turnIndex,
    playerSide,
  } as unknown as DraftState;
}

function collectParitySnapshot() {
  const draftPartial = mkDraft(
    [['TOP', 'Aatrox', true], ['JUNGLE', 'LeeSin', true], ['MID', 'Orianna', true], ['ADC', 'Jhin', true]],
    [['TOP', 'Jayce', false], ['JUNGLE', 'Viego', true], ['MID', 'Syndra', true], ['ADC', 'Jinx', false]],
    ['Maokai', 'Rumble', 'Skarner', 'Ashe', 'Nautilus'],
    ['Kalista', 'Varus', 'Sejuani', 'Hwei', 'Thresh'],
    18,
    'BLUE'
  );

  const compFull = evaluateCompositionValue({
    allyTeam: [
      { championId: 'Aatrox', role: 'TOP', roleConfirmed: true },
      { championId: 'LeeSin', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Orianna', role: 'MID', roleConfirmed: true },
      { championId: 'Jhin', role: 'ADC', roleConfirmed: true },
      { championId: 'Thresh', role: 'SUPPORT', roleConfirmed: true },
    ],
    enemyTeam: [
      { championId: 'Ornn', role: 'TOP', roleConfirmed: true },
      { championId: 'Viego', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Syndra', role: 'MID', roleConfirmed: true },
      { championId: 'Jinx', role: 'ADC', roleConfirmed: true },
      { championId: 'Lulu', role: 'SUPPORT', roleConfirmed: true },
    ],
  });

  const compPartial = evaluateCompositionValue({
    allyTeam: [
      { championId: 'Gwen', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Jayce', role: 'TOP', roleConfirmed: false },
    ],
    enemyTeam: [
      { championId: 'Ornn', role: 'TOP', roleConfirmed: false },
    ],
  });

  const laneSolo = calculateLaneValue({
    ally: { championId: 'Aatrox', role: 'TOP' },
    opponent: { championId: 'Ornn', role: 'TOP' },
  });

  const laneBot = calculateLaneValue({
    ally: { championId: 'Jhin', role: 'ADC' },
    opponent: { championId: 'Jinx', role: 'ADC' },
    allySupport: { championId: 'Thresh', role: 'SUPPORT' },
    opponentSupport: { championId: 'Lulu', role: 'SUPPORT' },
  });

  const draftEval = evaluateDraftDeterministic(
    draftPartial,
    'Thresh',
    'SUPPORT',
    '',
    OFFICIAL_173_CHAMPIONS
  );

  const compAnalysis = analyzeCompositionDeterministic(
    draftPartial,
    OFFICIAL_173_CHAMPIONS
  );

  const recBlue = recommendDecision(draftPartial, undefined, { preset: 'RAPIDO' });
  const banEval = evaluateContextualBan({
    bannedChampId: 'Jinx',
    turnIndex: draftPartial.turnIndex,
    banningSide: 'BLUE',
    playerSide: 'BLUE',
    stateAtBanTime: draftPartial,
    allChampions: OFFICIAL_173_CHAMPIONS,
  });

  const counterAdc = findCounterpicksDeterministic({
    role: 'ADC',
    enemyChampionId: 'Caitlyn',
    limit: 8,
  }).map((c) => ({
    id: c.champion.id,
    rankScore: c.rankScore,
    laneValue: c.laneValue,
    rolePresence: c.rolePresence,
    roleFitPenalty: c.roleFitPenalty,
  }));

  const counterSup = findCounterpicksDeterministic({
    role: 'SUPPORT',
    enemyChampionId: 'Thresh',
    allyBotPartnerId: 'Jinx',
    limit: 8,
  }).map((c) => ({
    id: c.champion.id,
    rankScore: c.rankScore,
    laneValue: c.laneValue,
    rolePresence: c.rolePresence,
  }));

  const evCtx = getActiveEvidenceContextInfo();

  return {
    evidenceContext: {
      usable: evCtx.usable,
      patchVerified: evCtx.patchVerified,
      games: evCtx.games,
      hasPairs: evCtx.hasPairs,
      hasPresence: evCtx.hasPresence,
      hasLane: evCtx.hasLane,
    },
    ladderApis: {
      available: ladderAvailable(),
      role: ladderRole('Jhin', 'ADC'),
      matchup: ladderMatchup('TOP', 'Aatrox', 'Ornn'),
      roleShare: ladderRoleShare('Jhin', 'ADC'),
      matchupAdj: ladderMatchupAdjustment('TOP', 'Aatrox', 'Ornn'),
      botDuo: ladderBotDuo('Jinx', 'Lulu'),
      jgMid: ladderJungleMid('LeeSin', 'Orianna'),
      topJg: ladderTopJungle('Aatrox', 'LeeSin'),
      jgSup: ladderJungleSupport('LeeSin', 'Thresh'),
      priority: ladderPriority('Jinx'),
      patches: ladderPatches(),
      champEdge: ladderChampionEdge('Jhin', 'ADC'),
      summary: ladderSummary(1700000000000),
      champStats: ladderChampionStats('Jhin', 'ADC'),
      topBotPartner: ladderTopBotPartner('Jinx', 'ADC'),
    },
    popularityApis: {
      adcField: ladderRoleField('ADC', 5),
      jhinTier: ladderRoleTier('Jhin', 'ADC'),
      jinxPickRate: ladderRolePickRate('Jinx', 'ADC'),
      jhinPop: ladderRolePopularity('Jhin', 'ADC'),
    },
    roles: {
      jhinAdc: getRoleViabilityAssessment('Jhin', 'ADC'),
      jayceTop: getRoleViabilityAssessment('Jayce', 'TOP'),
      aatroxTop: getRoleViabilityAssessment('Aatrox', 'TOP'),
      standingJhin: roleStanding('Jhin', 'ADC'),
    },
    compFull: {
      compositionValue: compFull.compositionValue,
      primaryWinCondition: compFull.primaryWinCondition,
      verdict: compFull.verdict,
    },
    compPartial: {
      compositionValue: compPartial.compositionValue,
      primaryWinCondition: compPartial.primaryWinCondition,
      verdict: compPartial.verdict,
    },
    laneSolo: {
      laneValue: laneSolo.laneValue,
      verdict: laneSolo.laneVerdict,
    },
    laneBot: {
      laneValue: laneBot.laneValue,
      verdict: laneBot.laneVerdict,
    },
    draftEval: {
      overallValue: draftEval.overallValue,
      laneValue: draftEval.laneValue,
      compositionValue: draftEval.compositionValue,
      confidence: draftEval.confidence?.score ?? null,
      evaluatedTop: draftEval.evidencePackage?.evaluatedAlternatives.slice(0, 3).map((a) => ({
        id: a.championId,
        overall: a.overallScore,
      })),
    },
    compAnalysis: {
      blueArchetype: compAnalysis.blueTeam.archetype,
      redArchetype: compAnalysis.redTeam.archetype,
      blueWinCons: compAnalysis.blueWinConditions ?? [],
      winner: compAnalysis.winner ?? null,
    },
    recBlue: {
      bestId: recBlue.best?.action.championId ?? null,
      bestSearchValue: recBlue.best?.searchValue ?? null,
      top5: recBlue.all.slice(0, 5).map((o) => ({
        id: o.action.championId,
        role: o.action.role ?? null,
        searchValue: o.searchValue,
        overallValue: o.overallValue,
        standing: o.roleStanding ?? null,
      })),
    },
    banEval: {
      efficiency: banEval.efficiency,
      classification: banEval.classification ?? null,
      impactLevel: banEval.impactLevel,
    },
    counterAdc,
    counterSup,
  };
}

if (process.argv.includes('--parity-worker')) {
  process.stdout.write(JSON.stringify(collectParitySnapshot()));
  process.exit(0);
}

let passed = 0;
function ok(cond: unknown, msg: string) {
  assert.ok(cond, msg);
  passed++;
  console.log(`✓ ${msg}`);
}

// ── 1. Política por defecto ante ladderMeta.json mezclado ────────────────────────────────────────────────
{
  const ctx = getActiveEvidenceContextInfo();
  ok(ctx.patchStatus === 'MIXED_PATCH_REJECTED', `Bundled ladderMeta.json rechazado por defecto (${ctx.patchStatus})`);
  ok(!ctx.usable && !ctx.patchVerified, 'Evidencia mezclada no es usable ni verificada');
  ok(!ladderAvailable(), 'ladderAvailable() devuelve false cuando la política rechaza el conjunto mezclado');
  ok(ladderRole('Jhin', 'ADC') === null, 'ladderRole() bloqueado ante evidencia mezclada');
  ok(ladderMatchup('ADC', 'Jinx', 'Caitlyn') === null, 'ladderMatchup() bloqueado ante evidencia mezclada');
  ok(ladderRoleShare('Jhin', 'ADC') === null, 'ladderRoleShare() bloqueado ante evidencia mezclada');
  ok(ladderMatchupAdjustment('TOP', 'Aatrox', 'Ornn') === null, 'ladderMatchupAdjustment() bloqueado ante evidencia mezclada');
  ok(ladderBotDuo('Jinx', 'Lulu') === null, 'ladderBotDuo() bloqueado ante evidencia mezclada');
  ok(ladderPriority('Jinx') === null, 'ladderPriority() bloqueado ante evidencia mezclada');
  ok(Object.keys(ladderPatches()).length === 0, 'ladderPatches() vacío ante evidencia mezclada');
  ok(ladderChampionEdge('Jhin', 'ADC') === null, 'ladderChampionEdge() bloqueado ante evidencia mezclada');
  ok(ladderSummary() === null, 'ladderSummary() devuelve null ante evidencia mezclada');
  ok(ladderChampionStats('Jhin', 'ADC') === null, 'ladderChampionStats() bloqueado ante evidencia mezclada');
  ok(ladderTopBotPartner('Jinx', 'ADC') === null, 'ladderTopBotPartner() bloqueado ante evidencia mezclada');

  // Popularidad pura por rol sigue disponible sin exponer winrates
  ok(ladderRoleField('ADC', 5).length === 5, 'ladderRoleField conserva distribución pura de roles');
  ok(ladderRoleTier('Jhin', 'ADC') === 'CORE', 'ladderRoleTier conserva cobertura pura de rol');
}

// ── 2. Transiciones de EmpiricalDataPolicy (26.22, 26.23, 16.23, byPatch, estricta, disabled) ───────────
{
  const s2623: LadderEvidenceSlice = {
    meta: { games: 4000, weightedGames: 4000, patches: { '26.23': 4000 } },
    champions: {
      Jinx: { n: 500, w: 270, roles: { ADC: 500 }, roleWins: { ADC: 270 } },
      Lulu: { n: 450, w: 240, roles: { SUPPORT: 450 }, roleWins: { SUPPORT: 240 } },
    },
    pairs: { 'ADC+SUPPORT|Jinx|Lulu': [80, 52] },
    lane: { 'ADC|Jinx|Caitlyn': [70, 42], 'ADC|Caitlyn|Jinx': [70, 28] },
    presence: { Jinx: [500, 120], Lulu: [450, 90] },
  };
  const s1623Alias: LadderEvidenceSlice = {
    ...s2623,
    meta: { games: 4000, weightedGames: 4000, patches: { '16.23.1': 4000 } },
  };
  const s2622: LadderEvidenceSlice = {
    ...s2623,
    meta: { games: 4000, weightedGames: 4000, patches: { '26.22': 4000 } },
  };
  const sUnverified: LadderEvidenceSlice = {
    ...s2623,
    meta: { games: 4000, weightedGames: 4000 },
  };

  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, ladder: s2623 }, () => {
    const p = EmpiricalDataPolicy.resolve();
    ok(p.patchStatus === 'STRICT_PATCH_26_23' && p.usable && p.patchVerified, 'Snapshot limpio 26.23 → STRICT_PATCH_26_23');
    ok(ladderAvailable() && ladderBotDuo('Jinx', 'Lulu') !== null && ladderChampionStats('Jinx', 'ADC') !== null, 'ladderMeta se habilita con snapshot 26.23 válido');
  });

  // Alias Match-V5 16.23
  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, ladder: s1623Alias }, () => {
    const p = EmpiricalDataPolicy.resolve();
    ok(p.patchStatus === 'STRICT_PATCH_26_23' && p.usable && p.patchVerified, 'Snapshot alias 16.23.1 → STRICT_PATCH_26_23');
  });

  // Parche anterior rechazado
  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, ladder: s2622 }, () => {
    const p = EmpiricalDataPolicy.resolve();
    ok(p.patchStatus === 'STALE_PATCH_REJECTED' && !p.usable, 'Snapshot 26.22 → STALE_PATCH_REJECTED');
    ok(!ladderAvailable() && ladderRole('Jinx', 'ADC') === null, 'ladderMeta apagado con snapshot 26.22');
  });

  // Sin meta.patches en modo strict vs fallback
  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, strictPatchOnly: true, ladder: sUnverified }, () => {
    const p = EmpiricalDataPolicy.resolve();
    ok(p.patchStatus === 'UNVERIFIED_PATCH_FALLBACK' && !p.usable, 'strictPatchOnly bloquea dataset sin meta.patches');
  });
  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, strictPatchOnly: false, ladder: sUnverified }, () => {
    const p = EmpiricalDataPolicy.resolve();
    ok(p.patchStatus === 'UNVERIFIED_PATCH_FALLBACK' && p.usable && !p.patchVerified, 'Modo no estricto marca UNVERIFIED_PATCH_FALLBACK atenuado');
  });

  // Partición byPatch extrae solo 26.23
  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, byPatch: { '26.22': s2622, '26.23': s2623 } }, () => {
    const p = EmpiricalDataPolicy.resolve();
    const ctx = getActiveEvidenceContextInfo();
    ok(p.patchStatus === 'PARTITIONED_PATCH_26_23' && ctx.usable && ctx.patchVerified, 'byPatch extrae partición 26.23');
    const mu = evaluateEmpiricalMatchup('ADC', 'Jinx', 'Caitlyn');
    const syn = evaluatePairSynergy('ADC+SUPPORT', 'Jinx', 'Lulu');
    const prio = evaluateChampionDraftPriority('Jinx', 'ADC');
    ok(mu.patchStatus === 'PARTITIONED_PATCH_26_23' && syn.patchStatus === 'PARTITIONED_PATCH_26_23' && prio.patchStatus === 'PARTITIONED_PATCH_26_23', 'Todos los consumidores ven PARTITIONED_PATCH_26_23');
  });

  // Al salir del snapshot, vuelve automáticamente al rechazo por mezcla y limpia cachés
  ok(!ladderAvailable(), 'Al restaurar snapshot vuelve a rechazar ladderMeta mezclada');
}

// ── 3. ladderRelations y ladderTimeline obedecen EmpiricalDataPolicy ────────────────────────────────────
{
  const sampleRel: any = {
    meta: { entries: 1, patches: { '26.23': 1000, '26.22': 500 } },
    relations: {
      'Ahri|MID': {
        E: { MID: [['Syndra', 50, 30, 50, 6, 3, 5, 420, 480, 7.5, 650, 0.8, 120, 80, 5]] },
        A: {},
      },
    },
  };
  const sampleCtx: any = {
    meta: { entries: 1, patches: { '26.23': 1000, '26.22': 500 } },
    itemContext: {
      'Ahri|MID': { n: 50, base: [[3089, 25]], ctx: { 'ed:AP': [20, 12, 20, [[3089, 12, 8]]] } },
    },
  };
  setLadderRelationsForTest(sampleRel, sampleCtx);
  ok(!ladderRelationsAvailable() && !ladderItemContextAvailable(), 'ladderRelations y ladderItemContext rechazan mezcla de parches');
  ok(ladderVs('Ahri', 'MID', 'Syndra', 'MID') === null && ladderWith('Ahri', 'MID', 'LeeSin') === null, 'ladderVs/ladderWith devuelven null cuando relaciones son rechazadas');
  ok(ladderItemContext('Ahri', 'MID', 'ed:AP') === null && ladderRoleBaseline('MID') === null, 'ladderItemContext/ladderRoleBaseline devuelven null cuando son rechazados');

  const cleanRel = { ...sampleRel, meta: { entries: 1, patches: { '26.23': 1500 } } };
  const cleanCtx = { ...sampleCtx, meta: { entries: 1, patches: { '26.23': 1500 } } };
  setLadderRelationsForTest(cleanRel, cleanCtx);
  ok(ladderRelationsAvailable() && ladderVs('Ahri', 'MID', 'Syndra', 'MID') !== null, 'ladderRelations se habilita con parche 26.23 limpio');

  setLadderTimelineForTest({
    meta: { games: 100, marks: [5, 10, 15, 20, 25], patches: { '26.22': 80, '26.23': 20 } },
    lane: { 'Ahri|MID': { all: [100, 55, 60, 38, 100, 80, 4, 250, 180, 9, 400, 300, 14, 500, 350, 18, 600, 400, 20], vs: {} } },
  });
  ok(!ladderTimelineAvailable() && ladderLaneTimeline('Ahri', 'MID').general === null, 'ladderTimeline rechaza mezcla/parche obsoleto');

  setLadderTimelineForTest({
    meta: { games: 100, marks: [5, 10, 15, 20, 25], patches: { '26.23': 100 } },
    lane: { 'Ahri|MID': { all: [100, 55, 60, 38, 100, 80, 4, 250, 180, 9, 400, 300, 14, 500, 350, 18, 600, 400, 20], vs: {} } },
  });
  ok(ladderTimelineAvailable() && ladderLaneTimeline('Ahri', 'MID').general !== null, 'ladderTimeline se habilita con 26.23 limpio');

  setLadderRelationsForTest(null, null);
  setLadderTimelineForTest(null);
}

// ── 4. Tier PRIMARY_STANDARD para campeones estándar no-flex ────────────────────────────────────────────
{
  const nonFlexPrimaries: [string, Role][] = [
    ['Jhin', 'ADC'],
    ['Renekton', 'TOP'],
    ['LeeSin', 'JUNGLE'],
    ['Orianna', 'MID'],
    ['Thresh', 'SUPPORT'],
  ];

  for (const [champ, role] of nonFlexPrimaries) {
    const assess = getRoleViabilityAssessment(champ, role);
    ok(assess.tier === 'PRIMARY_STANDARD', `${champ} en ${role} clasificado como PRIMARY_STANDARD (actual=${assess.tier})`);
    ok(assess.costSummary === null, `${champ} en ${role} tiene costSummary === null`);
    ok(assess.isFlexAmbiguityRelevant === false, `${champ} en ${role} no declara ambigüedad flex artificial`);
    ok(roleStanding(champ, role) === 'ESTABLECIDO', `${champ} en ${role} mantiene roleStanding ESTABLECIDO`);
    ok(getViableRolesForChampion(champ).includes(role), `getViableRolesForChampion(${champ}) incluye ${role}`);
  }

  // Flex reales mantienen VIABLE_FLEX
  const dianaJgl = getRoleViabilityAssessment('Diana', 'JUNGLE');
  const dianaMid = getRoleViabilityAssessment('Diana', 'MID');
  const yoneMid = getRoleViabilityAssessment('Yone', 'MID');
  const yoneTop = getRoleViabilityAssessment('Yone', 'TOP');
  ok(dianaJgl.tier === 'VIABLE_FLEX' && dianaMid.tier === 'VIABLE_FLEX', 'Diana conserva VIABLE_FLEX en JUNGLE/MID');
  ok(yoneMid.tier === 'VIABLE_FLEX' && yoneTop.tier === 'VIABLE_FLEX', 'Yone conserva VIABLE_FLEX en MID/TOP');
  ok(roleStanding('Yone', 'MID') === 'ESTABLECIDO' && roleStanding('Yone', 'TOP') === 'FLEX_VIABLE', 'roleStanding distingue primario y secundario en flex');

  // Off-role de campeón no-flex no se promueve erróneamente a PRIMARY_STANDARD
  const jhinTop = getRoleViabilityAssessment('Jhin', 'TOP');
  ok(jhinTop.tier !== 'PRIMARY_STANDARD', `Jhin en TOP no es PRIMARY_STANDARD (${jhinTop.tier})`);

  // draftEvidenceBuilder incluye un rival primario sin confirmar como candidato real y evita costSummary en PRIMARY_STANDARD
  const pkg = buildDraftEvidencePackage(
    mkDraft(
      [['TOP', 'Aatrox', true], ['JUNGLE', 'LeeSin', true], ['MID', 'Orianna', true], ['ADC', 'Jinx', true]],
      [['TOP', 'Ornn', true], ['JUNGLE', 'Viego', true], ['MID', 'Syndra', true], ['ADC', 'Jhin', false]],
      ['Maokai', 'Rumble', 'Skarner', 'Ashe', 'Nautilus'],
      ['Kalista', 'Varus', 'Sejuani', 'Hwei', 'Thresh'],
      18,
      'BLUE'
    ),
    'Jinx',
    'ADC',
    OFFICIAL_173_CHAMPIONS
  );
  ok(
    pkg.laneEvidence.keyFactors.some((k) => k.includes('Jhin')) ||
      pkg.laneEvidence.matchupExplanation.includes('Jhin') ||
      pkg.evaluatedAlternatives.every((a) => !a.sacrifices?.some((s) => s.includes('No aporta ambigüedad de carril'))),
    'buildDraftEvidencePackage reconoce PRIMARY_STANDARD sin emitir falsos sacrificios de ambigüedad'
  );
  ok(
    !pkg.evaluatedAlternatives.some((a) => a.sacrifices?.some((s) => s.includes('No aporta ambigüedad de carril al quedar fijado su rol principal'))),
    'Ninguna alternativa evaluada recibe falso sacrificio por PRIMARY_STANDARD'
  );
}

// ── 5. Paridad exacta por subprocesos: Default (evidencia mezclada rechazada) === DM_DISABLE_LADDER=1 ──
{
  const tsxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const cleanEnv = { ...process.env };
  delete cleanEnv.DM_DISABLE_LADDER;
  const defaultOut = execFileSync(tsxBin, ['tsx', 'scripts/test_stage0_empirical_policy.ts', '--parity-worker'], {
    env: cleanEnv,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  const disabledOut = execFileSync(tsxBin, ['tsx', 'scripts/test_stage0_empirical_policy.ts', '--parity-worker'], {
    env: { ...process.env, DM_DISABLE_LADDER: '1' },
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });

  const defaultData = JSON.parse(defaultOut);
  const disabledData = JSON.parse(disabledOut);

  assert.deepEqual(
    defaultData,
    disabledData,
    'Paridad total violada entre modo por defecto (mezclado rechazado) y DM_DISABLE_LADDER=1'
  );
  ok(true, 'Paridad bit-a-bit confirmada entre modo por defecto (evidencia rechazada) y DM_DISABLE_LADDER=1 en todos los motores');
}

console.log(`\n${passed} pruebas de Etapa 0 pasaron correctamente.`);
