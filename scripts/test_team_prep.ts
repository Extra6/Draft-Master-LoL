/**
 * Pruebas unitarias de Team Prep (RBAC, almacenamiento, Fearless Draft, ingesta .rofl honesta, stats sin inventar).
 */
import {
  applyAction,
  buildCompetitiveState,
  buildTacticalView,
  compareCandidates,
  recommendDecision,
  validateDraft,
} from '../src/engines/decision';
import { takenSet } from '../src/engines/decision/draftModel';
import { createEvalContext } from '../src/engines/decision/evaluator';
import { modelRivalReplies } from '../src/engines/decision/rivalModel';
import { createSandboxIntelligenceBundle } from '../src/teamPrep/contracts';
import {
  buildRivalScoutingSignals,
  buildTeamRoleProfiles,
  evaluatePlayerChampionProfile,
} from '../src/teamPrep/poolIntelligence';
import { ROLE_PERMISSIONS, TEAM_ROLES, getPermissionsForRole } from '../src/teamPrep/permissions';
import { createMatchRecordFromRoflMetadata, inspectRoflFile } from '../src/teamPrep/roflIntake';
import {
  buildSandboxDecisionContext,
  buildSandboxTeamPrepContext,
  createEmptyDraftForSide,
  draftStateToMatchRecord,
  getFearlessLockedChampions,
  promoteSavedDraftToPlayedMatch,
  seriesGameToDraftState,
  syncDraftSnapshotToWorkspace,
  upsertSandboxDraftToHistory,
} from '../src/teamPrep/sandboxBridge';
import {
  aggregateMatchHistoryStats,
  aggregateTeamPoolStats,
  buildScoutingComparison,
} from '../src/teamPrep/statsAggregator';
import {
  createBlankTeamProfile,
  createId,
  createInitialWorkspaceState,
  normalizeMatchRecord,
  normalizeTeamProfile,
  loadTeamPrepWorkspaceWithStatus,
  saveTeamPrepWorkspace,
  stashPreImportBackup,
  loadPreImportBackup,
  TEAM_PREP_STORAGE_KEY,
  parseImportedWorkspaceJson,
} from '../src/teamPrep/storage';
import { MatchRecord, SeriesPrep } from '../src/teamPrep/types';
import { OFFICIAL_173_CHAMPIONS as C } from '../src/utils/officialChampionsData';

let failed = 0;
const ROLES5 = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
import { compareRecords } from '../src/teamPrep/compareRecords';
const assert = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failed++;
};

// 1. Taxonomía de 7 roles y matriz de permisos
assert(TEAM_ROLES.length === 7, 'Existen exactamente 7 roles de equipo definidos');
assert(getPermissionsForRole('Owner').canManageTeamSettings === true, 'Owner puede gestionar configuración del equipo');
assert(getPermissionsForRole('Coach').canEditDraftPrep === true, 'Coach puede editar Draft Prep');
assert(getPermissionsForRole('View Only').canEditRoster === false && getPermissionsForRole('View Only').canEditChampionPools === false, 'View Only no tiene permisos de edición');
assert(Object.keys(ROLE_PERMISSIONS).length === 7, 'Matriz RBAC cubre los 7 roles');

// 2. Estado inicial honesto sin estadísticas inventadas
const ws = createInitialWorkspaceState();
assert(ws.teams.length === 1 && ws.teams[0].sideType === 'OWN', 'Estado inicial tiene equipo propio base');
assert(ws.matches.length === 0, 'Estado inicial tiene 0 partidas (sin historial inventado)');
assert(ws.teams[0].roster.length === 5, 'Roster inicial tiene las 5 posiciones');
assert(
  ws.teams[0].roster.every((p) => p.riotAccount === null && p.pool.length === 0),
  'Jugadores iniciales sin cuentas Riot falsas ni pools inventados'
);

// 3. Stats con datos vacíos no inventa winrate ni partidas
const emptyMatchStats = aggregateMatchHistoryStats(ws);
assert(emptyMatchStats.totalMatches === 0 && emptyMatchStats.winRatePct === null, 'Stats de partidas vacías devuelven winRatePct = null');

// 4. Fearless Draft acumulativo entre juegos de una serie
const rival = createBlankTeamProfile({ name: 'Rival Alpha', tag: 'RIV', sideType: 'RIVAL' });
rival.roster[0].displayName = 'RivalTop';
rival.roster[0].pool.push({
  id: createId('pool'),
  championId: 'Aatrox',
  primaryRole: 'TOP',
  plausibleRoles: ['TOP'],
  tier: 'SIGNATURE',
  isFlex: false,
  updatedAt: new Date().toISOString(),
  riotStats: null,
});
ws.teams.push(rival);
ws.activeRivalTeamId = rival.id;

const g1Draft = createEmptyDraftForSide('BLUE');
g1Draft.bluePicks[0].championId = 'Garen';
g1Draft.redPicks[0].championId = 'Aatrox';

const series: SeriesPrep = {
  id: createId('series'),
  title: 'Bo3 Test Fearless',
  ownTeamId: ws.teams[0].id,
  rivalTeamId: rival.id,
  bestOf: 3,
  mode: 'FEARLESS',
  scoutingSummary: '',
  games: [
    {
      id: 'g1',
      gameNumber: 1,
      ourSide: 'BLUE',
      plannedBansBlue: [],
      plannedBansRed: ['Jayce'],
      targetEnemyChampions: ['Aatrox'],
      keyMatchupNotes: '',
      sandboxSnapshot: {
        bluePicks: g1Draft.bluePicks,
        redPicks: g1Draft.redPicks,
        blueBans: [],
        redBans: ['Jayce'],
      },
    },
    {
      id: 'g2',
      gameNumber: 2,
      ourSide: 'RED',
      plannedBansBlue: [],
      plannedBansRed: [],
      targetEnemyChampions: [],
      keyMatchupNotes: '',
      sandboxSnapshot: null,
    },
  ],
  updatedAt: new Date().toISOString(),
};
ws.series.push(series);
ws.activeSeriesId = series.id;
ws.activeGameNumber = 2;

const locksGame2 = getFearlessLockedChampions(series, 2, ws.matches);
assert(locksGame2.some((l) => l.championId === 'Garen') && locksGame2.some((l) => l.championId === 'Aatrox'), 'Fearless bloquea picks del Juego 1 en el Juego 2');
assert(getFearlessLockedChampions(series, 1, ws.matches).length === 0, 'Juego 1 no tiene bloqueos Fearless previos');

const sbCtx = buildSandboxTeamPrepContext(ws);
assert(sbCtx.fearlessLockedSet.has('Aatrox'), 'SandboxTeamPrepContext expone conjunto Fearless activo');
assert(
  sbCtx.rivalRoleAdvisories.find((r) => r.role === 'TOP')?.entries[0]?.championId === 'Aatrox',
  'SandboxTeamPrepContext separa scouting rival por rol'
);

// 5. Puente Sandbox <-> Draft Prep & Match History
const loadedG2 = seriesGameToDraftState(series.games[1]);
assert(loadedG2.playerSide === 'RED' && loadedG2.blueBans.length === 5, 'seriesGameToDraftState preserva lado y estructura builder');
const savedMatch = draftStateToMatchRecord(g1Draft, {
  ownTeam: ws.teams[0],
  rivalTeam: rival,
  series,
  gameNumber: 1,
  tag: 'Scrim',
  result: 'WIN',
});
assert(savedMatch.source === 'SANDBOX_DRAFT' && savedMatch.participants.length === 2, 'draftStateToMatchRecord convierte picks del Sandbox en MatchRecord');
ws.matches.push(savedMatch);

const poolStats = aggregateTeamPoolStats(rival, ws.matches);
assert(poolStats.length === 1 && poolStats[0].loggedGames === 1, 'aggregateTeamPoolStats cruza pool con historial sin inventar');
const scouting = buildScoutingComparison(ws.teams[0], rival);
assert(scouting.find((s) => s.role === 'TOP')?.rivalPriorityChampions.includes('Aatrox') === true, 'Scouting detecta prioridad SIGNATURE del rival');

// 6. Backup JSON round-trip
const reparsed = parseImportedWorkspaceJson(JSON.stringify(ws));
assert(reparsed !== null && reparsed.teams.length === 2 && reparsed.series.length === 1, 'parseImportedWorkspaceJson valida y restaura workspace');

// 7. Ingesta honesta de .rofl sin inventar picks/KDA
async function testRofl() {
  const fakeRofl = new File([new Uint8Array([0x52, 0x49, 0x4f, 0x54, 0x00, 0x01])], 'scrim_game1.rofl');
  const res = await inspectRoflFile(fakeRofl);
  assert(res.accepted && res.metadata?.hasRiotHeaderMagic === true, 'inspectRoflFile detecta cabecera RIOT real');
  assert(res.metadata?.parserStatus === 'UNSUPPORTED_BINARY_PARSER', 'inspectRoflFile declara parser binario no implementado');
  if (res.metadata) {
    const rec = createMatchRecordFromRoflMetadata(res.metadata);
    assert(rec.source === 'ROFL_METADATA_ONLY' && rec.participants.length === 0 && rec.result === 'UNKNOWN', 'ROFL no inventa participantes ni resultado');
  }

  const badExt = new File(['hello'], 'notas.txt');
  const badRes = await inspectRoflFile(badExt);
  assert(!badRes.accepted, 'inspectRoflFile rechaza archivos que no son .rofl');
}

testRofl().then(() => {
  // 8. Pool Intelligence: maestría sin partidas, muestra pequeña, recencia y separación estructural vs prep
  const nowMs = Date.UTC(2026, 10, 24);
  const ws8 = createInitialWorkspaceState();
  const own = ws8.teams[0];
  own.roster[0].displayName = 'TopStarter';

  // Maestría alta (250k) pero 0 partidas jugadas -> INSUFFICIENT, masteryOnlyWarning = true, prepDelta = 0
  own.roster[0].pool.push({
    id: createId('p'),
    championId: 'Garen',
    primaryRole: 'TOP',
    plausibleRoles: ['TOP'],
    tier: 'COMFORT',
    isFlex: false,
    updatedAt: new Date(nowMs).toISOString(),
    riotStats: {
      source: 'RIOT_API',
      syncedAt: new Date(nowMs).toISOString(),
      lastPlayedAt: null,
      games: 0,
      wins: 0,
      losses: 0,
      masteryPoints: 250000,
      byRole: {},
    },
  });

  // Muestra pequeña (n=2, 100% WR vs 0% WR) -> smallSampleWinRate = true, WR ignorado en prepDelta
  own.roster[0].pool.push({
    id: createId('p'),
    championId: 'Renekton',
    primaryRole: 'TOP',
    plausibleRoles: ['TOP'],
    tier: 'COMFORT',
    isFlex: false,
    updatedAt: new Date(nowMs).toISOString(),
    riotStats: {
      source: 'RIOT_API',
      syncedAt: new Date(nowMs).toISOString(),
      lastPlayedAt: new Date(nowMs - 2 * 86400000).toISOString(),
      games: 2,
      wins: 2,
      losses: 0,
      masteryPoints: 40000,
      byRole: { TOP: { games: 2, wins: 2 } },
    },
  });

  // Uso frecuente (40 partidas de 55 totales, 60% WR, reciente) -> FREQUENT y prepDelta > 0
  own.roster[0].pool.push({
    id: createId('p'),
    championId: 'Ornn',
    primaryRole: 'TOP',
    plausibleRoles: ['TOP'],
    tier: 'SIGNATURE',
    isFlex: false,
    updatedAt: new Date(nowMs).toISOString(),
    riotStats: {
      source: 'RIOT_API',
      syncedAt: new Date(nowMs).toISOString(),
      lastPlayedAt: new Date(nowMs - 3 * 86400000).toISOString(),
      games: 40,
      wins: 24,
      losses: 16,
      masteryPoints: 180000,
      byRole: { TOP: { games: 40, wins: 24 } },
    },
  });

  // Campeón antiguo (180 días sin jugar) vs reciente
  own.roster[0].pool.push({
    id: createId('p'),
    championId: 'Sett',
    primaryRole: 'TOP',
    plausibleRoles: ['TOP'],
    tier: 'COMFORT',
    isFlex: false,
    updatedAt: new Date(nowMs - 180 * 86400000).toISOString(),
    riotStats: {
      source: 'RIOT_API',
      syncedAt: new Date(nowMs).toISOString(),
      lastPlayedAt: new Date(nowMs - 180 * 86400000).toISOString(),
      games: 13,
      wins: 8,
      losses: 5,
      masteryPoints: 90000,
      byRole: { TOP: { games: 13, wins: 8 } },
    },
  });

  const builtTeam8 = buildTeamRoleProfiles(own, [], nowMs);
  const garenProfile = builtTeam8.byRole.TOP['garen'];
  const renekProfile = builtTeam8.byRole.TOP['renekton'];
  const renekZeroWr = evaluatePlayerChampionProfile({
    championId: 'Renekton',
    role: 'TOP',
    player: own.roster[0],
    entry: {
      ...own.roster[0].pool[1],
      riotStats: {
        ...own.roster[0].pool[1].riotStats!,
        wins: 0,
        losses: 2,
      },
    },
    localStats: null,
    totalPoolGames: 55,
    nowMs,
  });
  const ornnProfile = builtTeam8.byRole.TOP['ornn'];
  const settProfile = builtTeam8.byRole.TOP['sett'];
  const noDataProfile = evaluatePlayerChampionProfile({
    championId: 'Jax',
    role: 'TOP',
    player: own.roster[0],
    entry: null,
    localStats: null,
    totalPoolGames: 55,
    nowMs,
  });

  assert(
    garenProfile.experienceBand === 'INSUFFICIENT' && garenProfile.masteryOnlyWarning === true && garenProfile.prepDelta === 0,
    'Maestría alta sin partidas (0J) NO cuenta como competencia real (prepDelta = 0)'
  );
  assert(
    renekProfile.smallSampleWinRate === true && Math.abs(renekProfile.prepDelta - renekZeroWr.prepDelta) < 1e-6,
    'Winrate con muestra pequeña (n < 5) se señala y no altera el ajuste'
  );
  assert(
    ornnProfile.experienceBand === 'FREQUENT' && ornnProfile.prepDelta > 0 && ornnProfile.prepDelta <= 2.4,
    'Campeón frecuente reciente y sólido recibe band FREQUENT con prepDelta acotado'
  );
  assert(
    ornnProfile.recencyFactor > settProfile.recencyFactor && settProfile.recencyFactor < 0.7,
    'Recencia pondera más partidas recientes que historial de hace 180 días'
  );
  assert(
    noDataProfile.experienceBand === 'NO_DATA' && noDataProfile.prepDelta === 0,
    'Campeón fuera del pool no recibe penalización (NO_DATA, prepDelta = 0)'
  );

  // 9. Integración en Decision Engine: searchValue estructural intacto + compare/recommend coherentes
  const draft9 = createEmptyDraftForSide('BLUE');
  draft9.bluePicks[1] = { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true };
  draft9.redPicks[0] = { championId: 'Renekton', role: 'TOP', isAssigned: true };
  const teamPrepCtx = buildSandboxDecisionContext(ws8, draft9, nowMs);
  assert(Boolean(teamPrepCtx && teamPrepCtx.hasOwnData), 'buildSandboxDecisionContext detecta pool propio real');

  const cmpNoPrep = compareCandidates(draft9, ['Ornn', 'Garen'], C, {
    preset: 'RAPIDO',
    forcedTurn: { side: 'BLUE', type: 'PICK' },
    onlyRoles: ['TOP'],
  });
  const cmpWithPrep = compareCandidates(draft9, ['Ornn', 'Garen'], C, {
    preset: 'RAPIDO',
    forcedTurn: { side: 'BLUE', type: 'PICK' },
    onlyRoles: ['TOP'],
    teamPrep: teamPrepCtx,
  });
  const ornnNo = cmpNoPrep.compared.find((o) => o.action.championId === 'Ornn')!;
  const ornnWith = cmpWithPrep.compared.find((o) => o.action.championId === 'Ornn')!;
  const garenWith = cmpWithPrep.compared.find((o) => o.action.championId === 'Garen')!;
  assert(
    Math.abs(ornnNo.searchValue - ornnWith.searchValue) < 1e-6 &&
      (ornnWith.effectiveValue ?? ornnWith.searchValue) > ornnWith.searchValue &&
      ornnWith.playerPrep?.band === 'FREQUENT',
    'Team Prep separa searchValue estructural de effectiveValue y adjunta playerPrep'
  );
  assert(
    Math.abs((garenWith.effectiveValue ?? garenWith.searchValue) - garenWith.searchValue) < 1e-6,
    'Campeón con solo maestría (Garen) no altera effectiveValue frente al estructural'
  );

  // 10. Scouting rival ponderado sin certezas rígidas
  const rivalSc = createBlankTeamProfile({ name: 'Rival Scout', tag: 'RSC', sideType: 'RIVAL' });
  rivalSc.roster[2].displayName = 'EnemyMid';
  rivalSc.roster[2].pool.push({
    id: createId('rp'),
    championId: 'Azir',
    primaryRole: 'MID',
    plausibleRoles: ['MID'],
    tier: 'SIGNATURE',
    isFlex: false,
    updatedAt: new Date(nowMs).toISOString(),
    riotStats: {
      source: 'RIOT_API',
      syncedAt: new Date(nowMs).toISOString(),
      lastPlayedAt: new Date(nowMs - 2 * 86400000).toISOString(),
      games: 28,
      wins: 18,
      losses: 10,
      masteryPoints: 160000,
      byRole: { MID: { games: 28, wins: 18 } },
    },
  });
  ws8.teams.push(rivalSc);
  ws8.activeRivalTeamId = rivalSc.id;

  const scSignals = buildRivalScoutingSignals(rivalSc, [], nowMs);
  assert(
    scSignals.topByRole.MID.some((s) => s.championId === 'Azir' && s.weightDelta > 0),
    'Scouting rival calcula señal ponderada para MID'
  );
  const draftRival = createEmptyDraftForSide('BLUE');
  draftRival.bluePicks[0] = { championId: 'Ornn', role: 'TOP', isAssigned: true };
  draftRival.bluePicks[1] = { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true };
  draftRival.bluePicks[2] = { championId: 'Orianna', role: 'MID', isAssigned: true };
  draftRival.bluePicks[3] = { championId: 'Jinx', role: 'ADC', isAssigned: true };
  draftRival.redPicks[0] = { championId: 'Aatrox', role: 'TOP', isAssigned: true };
  draftRival.redPicks[1] = { championId: 'Vi', role: 'JUNGLE', isAssigned: true };
  draftRival.redPicks[3] = { championId: 'Kaisa', role: 'ADC', isAssigned: true };
  draftRival.redPicks[4] = { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true };
  const ctxWithRival = buildSandboxDecisionContext(ws8, draftRival, nowMs);
  const repliesNoSc = modelRivalReplies(createEvalContext(C), draftRival, 'RED', 'BLUE', 'PICK', 6, undefined);
  const repliesWithSc = modelRivalReplies(createEvalContext(C), draftRival, 'RED', 'BLUE', 'PICK', 6, ctxWithRival);
  const azirNoSc = repliesNoSc.find((r) => r.action.championId === 'Azir');
  const azirWithSc = repliesWithSc.find((r) => r.action.championId === 'Azir');
  assert(
    Boolean(azirWithSc) &&
      azirWithSc!.probability > (azirNoSc?.probability ?? 0) &&
      azirWithSc!.probability < 0.85 &&
      repliesWithSc.length >= 3,
    'Scouting rival eleva probabilidad de Azir sin volverla determinista (100%) y preserva otras respuestas'
  );

  // 11. Fearless Draft exhaustivo en motor (PICK y BAN), Bo1 vs Bo3, sync y reset
  const bo3 = { ...series, bestOf: 3 as const, mode: 'FEARLESS' as const };
  const bo1 = { ...series, bestOf: 1 as const, mode: 'FEARLESS' as const };
  const stdBo3 = { ...series, bestOf: 3 as const, mode: 'STANDARD' as const };
  assert(getFearlessLockedChampions(bo1, 2).length === 0, 'Fearless no aplica bloqueos en Bo1');
  assert(getFearlessLockedChampions(stdBo3, 2).length === 0, 'Modo STANDARD no aplica bloqueos Fearless');

  // Juego 3 acumula G1 + G2 de ambos lados
  const bo3Accum: SeriesPrep = {
    ...bo3,
    games: [
      bo3.games[0],
      {
        ...bo3.games[1],
        sandboxSnapshot: {
          bluePicks: [{ championId: 'LeeSin', role: 'JUNGLE', isAssigned: true }],
          redPicks: [{ championId: 'Vi', role: 'JUNGLE', isAssigned: true }],
          blueBans: [],
          redBans: [],
        },
      },
      {
        id: 'g3',
        gameNumber: 3,
        ourSide: 'BLUE',
        plannedBansBlue: ['Garen'],
        plannedBansRed: ['Vi'],
        targetEnemyChampions: [],
        keyMatchupNotes: '',
        sandboxSnapshot: null,
      },
    ],
  };
  const locksG3 = getFearlessLockedChampions(bo3Accum, 3, []);
  const lockIdsG3 = locksG3.map((l) => l.championId);
  assert(
    ['Garen', 'Aatrox', 'LeeSin', 'Vi'].every((id) => lockIdsG3.includes(id)),
    'Fearless Juego 3 acumula picks Azules y Rojos de Juegos 1 y 2'
  );

  const g3Draft = seriesGameToDraftState(bo3Accum.games[2], lockIdsG3);
  assert(
    g3Draft.blueBans.every((b) => b !== 'Garen') &&
      g3Draft.redBans.every((b) => b !== 'Vi') &&
      (g3Draft.fearlessLockedIds?.length || 0) === 4,
    'seriesGameToDraftState filtra bans planeados bloqueados por Fearless y adjunta fearlessLockedIds'
  );

  const takenG3 = takenSet(g3Draft);
  assert(takenG3.has('aatrox') && takenG3.has('leesin'), 'takenSet del motor incluye bloqueos Fearless');
  assert(
    applyAction(g3Draft, { kind: 'PICK', side: 'BLUE', championId: 'Aatrox', role: 'TOP' }) === null &&
      applyAction(g3Draft, { kind: 'BAN', side: 'BLUE', championId: 'Garen' }) === null,
    'applyAction rechaza tanto PICK como BAN de campeones bloqueados por Fearless'
  );

  const illegalG3 = { ...g3Draft, blueBans: ['Garen', '', '', '', ''] };
  assert(
    validateDraft(illegalG3).some((issue) => /Fearless/i.test(issue)),
    'validateDraft detecta violación de bloqueo Fearless en bans o picks'
  );

  const recG3 = recommendDecision(g3Draft, C, {
    preset: 'RAPIDO',
    forcedTurn: { side: 'BLUE', type: 'PICK' },
    onlyRoles: ['TOP'],
  });
  const lockedLowerG3 = new Set(lockIdsG3.map((x) => x.toLowerCase()));
  assert(
    recG3.all.every((o) => !lockedLowerG3.has(o.action.championId.toLowerCase())),
    'recommendDecision jamás recomienda campeones bloqueados por Fearless'
  );

  const wsSync = syncDraftSnapshotToWorkspace(
    { ...ws, series: [bo3Accum], activeSeriesId: bo3Accum.id, activeGameNumber: 3 },
    {
      ...g3Draft,
      bluePicks: [
        { championId: 'Ornn', role: 'TOP', isAssigned: true },
        ...g3Draft.bluePicks.slice(1),
      ],
    }
  );
  assert(
    wsSync.series[0].games[2].sandboxSnapshot?.bluePicks[0].championId === 'Ornn',
    'syncDraftSnapshotToWorkspace sincroniza cambios del Sandbox al juego activo de la serie'
  );

  // 12. Match History: sin duplicados, SAVED_DRAFT separado de PLAYED_MATCH, promoción explícita y contratos
  let wsHist = createInitialWorkspaceState();
  const sbxDraft = createEmptyDraftForSide('BLUE');
  sbxDraft.bluePicks[0] = { championId: 'Ornn', role: 'TOP', isAssigned: true };
  sbxDraft.redPicks[0] = { championId: 'Aatrox', role: 'TOP', isAssigned: true };

  const save1 = upsertSandboxDraftToHistory(wsHist, sbxDraft, { sandboxSessionId: 'sess_1' });
  wsHist = save1.workspace;
  sbxDraft.bluePicks[1] = { championId: 'Vi', role: 'JUNGLE', isAssigned: true };
  const save2 = upsertSandboxDraftToHistory(wsHist, sbxDraft, { sandboxSessionId: 'sess_1' });
  wsHist = save2.workspace;
  assert(
    !save1.updatedExisting && save2.updatedExisting && wsHist.matches.length === 1,
    'Guardar el mismo draft del Sandbox dos veces actualiza el registro en vez de duplicarlo'
  );
  assert(
    wsHist.matches[0].recordKind === 'SAVED_DRAFT' && wsHist.matches[0].verificationStatus === 'DRAFT_ONLY',
    'Draft guardado del Sandbox se marca estrictamente como SAVED_DRAFT / DRAFT_ONLY'
  );

  const statsDraftOnly = aggregateMatchHistoryStats(wsHist);
  assert(
    statsDraftOnly.playedMatchesCount === 0 && statsDraftOnly.savedDraftsCount === 1,
    'aggregateMatchHistoryStats excluye SAVED_DRAFT de partidas disputadas y winrate'
  );

  wsHist = promoteSavedDraftToPlayedMatch(wsHist, save2.record.id, { result: 'WIN', durationSec: 1850 });
  const statsPromoted = aggregateMatchHistoryStats(wsHist);
  assert(
    wsHist.matches[0].recordKind === 'PLAYED_MATCH' &&
      statsPromoted.playedMatchesCount === 1 &&
      statsPromoted.wins === 1,
    'promoteSavedDraftToPlayedMatch promueve explícitamente a PLAYED_MATCH y actualiza métricas reales'
  );

  const legacyNorm = normalizeMatchRecord({
    id: 'legacy_1',
    source: 'SANDBOX_DRAFT',
    result: 'UNKNOWN',
    blueTeamName: 'A',
    redTeamName: 'B',
    participants: [],
    blueBans: [],
    redBans: [],
  });
  assert(
    legacyNorm.recordKind === 'SAVED_DRAFT' && legacyNorm.verificationStatus === 'DRAFT_ONLY',
    'normalizeMatchRecord migra registros heredados sin recordKind'
  );

  const bundle = createSandboxIntelligenceBundle(ctxWithRival!, null);
  assert(
    bundle.individualSource.neverMixWithProMeta &&
      bundle.separationGuarantees.structuralEngineUntouched &&
      bundle.separationGuarantees.proStatsKeptSeparateFromPlayerPools &&
      bundle.separationGuarantees.savedDraftsExcludedFromPlayedStats &&
      bundle.proEvidenceSource === null,
    'Contrato SandboxTeamIntelligenceBundle separa estrictamente pools individuales y evidencia pro'
  );


  // --- Auditoría: regresiones ---
  const noKda = normalizeMatchRecord({
    id: 'nokda', source: 'MANUAL_IMPORT', result: 'WIN', recordKind: 'PLAYED_MATCH',
    participants: Array.from({ length: 10 }, (_, i) => ({
      side: i < 5 ? 'BLUE' : 'RED', role: ROLES5[i % 5], playerName: 'x', championId: 'ahri', kills: null, deaths: null, assists: null,
    })) as MatchRecord['participants'],
  });
  assert(noKda.verificationStatus === 'PARTIAL_DATA', 'Partida con 10 participantes pero sin KDA ni duración NO es VERIFIED_STATS');

  const auditDraft = createEmptyDraftForSide('BLUE');
  auditDraft.bluePicks[0].championId = 'ahri'; auditDraft.bluePicks[0].isAssigned = false;
  const ownT = createBlankTeamProfile({ name: 'Own', tag: 'O', sideType: 'OWN' });
  ownT.roster[0].displayName = 'Jugador Top';
  const rec = draftStateToMatchRecord(auditDraft, { ownTeam: ownT, rivalTeam: null, series: null, result: 'WIN', durationSec: 1800 });
  assert(rec.participants[0].playerName === 'Azul TOP', 'Rol no confirmado no se atribuye a un jugador del roster');
  assert(rec.verificationStatus === 'PARTIAL_DATA', 'Registro creado desde sandbox nunca es VERIFIED_STATS (no tiene KDA)');

  const bad = normalizeTeamProfile({ id: 't1', sideType: 'RIVAL', roster: [{ position: 'MID', pool: [{ championId: 'ahri' }] }, null, { position: 'XXX' }] });
  assert(
    !!bad && bad.roster.length === 5 && bad.roster.find((p) => p.position === 'MID')!.pool[0].tier === 'SITUATIONAL' && Array.isArray(bad.members),
    'normalizeTeamProfile completa un equipo importado malformado sin romper'
  );
  assert(parseImportedWorkspaceJson(JSON.stringify({ version: 1, teams: [null, 3] })) === null, 'Importación sin equipos válidos se rechaza');

  const subTeam = createBlankTeamProfile({ name: 'Rival', tag: 'R', sideType: 'RIVAL' });
  subTeam.roster.find((p) => p.position === 'MID')!.displayName = 'Titular';
  const mkPart = (name: string, champ: string) => ({ side: 'RED', role: 'MID', playerName: name, championId: champ, kills: null, deaths: null, assists: null });
  const subMatch = normalizeMatchRecord({
    id: 'sub1', source: 'MANUAL_IMPORT', recordKind: 'PLAYED_MATCH', result: 'WIN', ownSide: 'BLUE',
    participants: [mkPart('Suplente', 'zed'), mkPart('Suplente', 'zed'), mkPart('Suplente', 'zed'), mkPart('Suplente', 'zed'), mkPart('Suplente', 'zed'), mkPart('Suplente', 'zed')] as MatchRecord['participants'],
  });
  const rp = buildTeamRoleProfiles(subTeam, [subMatch]);
  assert(!rp.byRole.MID['zed'] || rp.byRole.MID['zed'].gamesCount === 0, 'Historial de un suplente con nombre propio no se atribuye al titular');

  // 13. Priority 2: Fearless role pool squeeze (PICK urgency + BAN choke), TacticalView shift y prior pro en rivalModel
  const wsSq = createInitialWorkspaceState();
  const ownSq = wsSq.teams[0];
  ownSq.roster[0].displayName = 'OwnTop';
  ownSq.roster[0].pool = [
    {
      id: createId('p'),
      championId: 'Garen',
      primaryRole: 'TOP',
      plausibleRoles: ['TOP'],
      tier: 'SIGNATURE',
      isFlex: false,
      updatedAt: new Date(nowMs).toISOString(),
      riotStats: {
        source: 'RIOT_API',
        syncedAt: new Date(nowMs).toISOString(),
        lastPlayedAt: new Date(nowMs - 2 * 86400000).toISOString(),
        games: 18,
        wins: 11,
        losses: 7,
        masteryPoints: 120000,
        byRole: { TOP: { games: 18, wins: 11 } },
      },
    },
    {
      id: createId('p'),
      championId: 'Ornn',
      primaryRole: 'TOP',
      plausibleRoles: ['TOP'],
      tier: 'COMFORT',
      isFlex: false,
      updatedAt: new Date(nowMs).toISOString(),
      riotStats: {
        source: 'RIOT_API',
        syncedAt: new Date(nowMs).toISOString(),
        lastPlayedAt: new Date(nowMs - 4 * 86400000).toISOString(),
        games: 14,
        wins: 8,
        losses: 6,
        masteryPoints: 95000,
        byRole: { TOP: { games: 14, wins: 8 } },
      },
    },
    // Solo maestría con 0 partidas: NO debe inflar opciones restantes en Fearless
    {
      id: createId('p'),
      championId: 'Sion',
      primaryRole: 'TOP',
      plausibleRoles: ['TOP'],
      tier: 'COMFORT',
      isFlex: false,
      updatedAt: new Date(nowMs).toISOString(),
      riotStats: {
        source: 'RIOT_API',
        syncedAt: new Date(nowMs).toISOString(),
        lastPlayedAt: null,
        games: 0,
        wins: 0,
        losses: 0,
        masteryPoints: 280000,
        byRole: {},
      },
    },
  ];
  const rivSq = createBlankTeamProfile({ name: 'Rival Choke', tag: 'RCK', sideType: 'RIVAL' });
  rivSq.roster[2].displayName = 'EnemyMidSq';
  rivSq.roster[2].pool = [
    {
      id: createId('rp'),
      championId: 'Orianna',
      primaryRole: 'MID',
      plausibleRoles: ['MID'],
      tier: 'SIGNATURE',
      isFlex: false,
      updatedAt: new Date(nowMs).toISOString(),
      riotStats: {
        source: 'RIOT_API',
        syncedAt: new Date(nowMs).toISOString(),
        lastPlayedAt: new Date(nowMs - 2 * 86400000).toISOString(),
        games: 20,
        wins: 12,
        losses: 8,
        masteryPoints: 140000,
        byRole: { MID: { games: 20, wins: 12 } },
      },
    },
    {
      id: createId('rp'),
      championId: 'Azir',
      primaryRole: 'MID',
      plausibleRoles: ['MID'],
      tier: 'COMFORT',
      isFlex: false,
      updatedAt: new Date(nowMs).toISOString(),
      riotStats: {
        source: 'RIOT_API',
        syncedAt: new Date(nowMs).toISOString(),
        lastPlayedAt: new Date(nowMs - 3 * 86400000).toISOString(),
        games: 15,
        wins: 9,
        losses: 6,
        masteryPoints: 110000,
        byRole: { MID: { games: 15, wins: 9 } },
      },
    },
  ];
  wsSq.teams.push(rivSq);
  wsSq.activeRivalTeamId = rivSq.id;
  const g1Sq = createEmptyDraftForSide('BLUE');
  g1Sq.bluePicks[0] = { championId: 'Garen', role: 'TOP', isAssigned: true };
  g1Sq.redPicks[2] = { championId: 'Orianna', role: 'MID', isAssigned: true };
  const sSq: SeriesPrep = {
    id: createId('ser_sq'),
    title: 'Fearless Squeeze Bo3',
    ownTeamId: ownSq.id,
    rivalTeamId: rivSq.id,
    bestOf: 3,
    mode: 'FEARLESS',
    scoutingSummary: '',
    games: [
      {
        id: 'sq1',
        gameNumber: 1,
        ourSide: 'BLUE',
        plannedBansBlue: [],
        plannedBansRed: [],
        targetEnemyChampions: [],
        keyMatchupNotes: '',
        sandboxSnapshot: { bluePicks: g1Sq.bluePicks, redPicks: g1Sq.redPicks, blueBans: [], redBans: [] },
      },
      {
        id: 'sq2',
        gameNumber: 2,
        ourSide: 'BLUE',
        plannedBansBlue: [],
        plannedBansRed: [],
        targetEnemyChampions: [],
        keyMatchupNotes: '',
        sandboxSnapshot: null,
      },
    ],
    updatedAt: new Date(nowMs).toISOString(),
  };
  wsSq.series.push(sSq);
  wsSq.activeSeriesId = sSq.id;
  wsSq.activeGameNumber = 2;

  const sqDraft = seriesGameToDraftState(sSq.games[1], ['Garen', 'Orianna']);
  sqDraft.bluePicks[1] = { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true };
  sqDraft.redPicks[0] = { championId: 'Aatrox', role: 'TOP', isAssigned: true };

  const sqPrepCtx = buildSandboxDecisionContext(wsSq, sqDraft, nowMs)!;
  const ownTopSq = sqPrepCtx.ownSqueezedRoles?.find((s) => s.role === 'TOP');
  const rivMidSq = sqPrepCtx.rivalSqueezedRoles?.find((s) => s.role === 'MID');
  assert(
    Boolean(ownTopSq && ownTopSq.remainingProvenCount === 1 && ownTopSq.remainingProvenIds[0] === 'Ornn' && ownTopSq.severity === 'CRITICAL'),
    'Fearless detecta squeeze CRITICAL en TOP propio ignorando maestría sin partidas (Sion)'
  );
  assert(
    Boolean(rivMidSq && rivMidSq.remainingProvenCount === 1 && rivMidSq.remainingProvenIds[0] === 'Azir'),
    'Fearless detecta choke CRITICAL en MID rival con solo Azir restante en pool probado'
  );

  // En PICK propio, Ornn recibe bono de urgencia Fearless en effectiveValue sin mutar searchValue estructural
  const cmpSqPick = compareCandidates(sqDraft, ['Ornn'], C, {
    preset: 'RAPIDO',
    forcedTurn: { side: 'BLUE', type: 'PICK' },
    onlyRoles: ['TOP'],
    teamPrep: sqPrepCtx,
  });
  const cmpNoSqPick = compareCandidates(sqDraft, ['Ornn'], C, {
    preset: 'RAPIDO',
    forcedTurn: { side: 'BLUE', type: 'PICK' },
    onlyRoles: ['TOP'],
    teamPrep: { ...sqPrepCtx, ownSqueezedRoles: [] },
  });
  const ornnSq = cmpSqPick.compared[0];
  const ornnNoSq = cmpNoSqPick.compared[0];
  assert(
    Math.abs(ornnSq.searchValue - ornnNoSq.searchValue) < 1e-6 &&
      (ornnSq.effectiveValue ?? 0) > (ornnNoSq.effectiveValue ?? 0) &&
      Boolean(ornnSq.playerPrep?.reason.includes('Prioridad Fearless')),
    'Urgencia Fearless en PICK aumenta effectiveValue acotado sin alterar searchValue estructural'
  );

  // En BAN contra rival squeezed, Azir recibe bono de choke Fearless y trazabilidad en TacticalView
  const cmpSqBan = compareCandidates(sqDraft, ['Azir'], C, {
    preset: 'RAPIDO',
    forcedTurn: { side: 'BLUE', type: 'BAN' },
    teamPrep: sqPrepCtx,
  });
  const azirBanSq = cmpSqBan.compared[0];
  assert(
    (azirBanSq.effectiveValue ?? 0) > azirBanSq.searchValue &&
      Boolean(azirBanSq.rivalScoutingNote?.includes('Choke Fearless')),
    'Ban Fearless sobre último campeón probado del rival suma bono de choke y nota explícita'
  );
  const tvSq = buildTacticalView({ ...cmpSqBan.report, best: azirBanSq });
  assert(
    Boolean(
      tvSq?.teamPrepNote?.includes('Efectivo') &&
        tvSq.evidence.some((e) => e.title === 'Valores y búsqueda' && e.lines.some((l) => l.includes('Ajuste Team Prep:')))
    ),
    'TacticalView expone explícitamente estructural vs efectivo con Team Prep'
  );

  // rivalModel sin scouting usa prior competitivo pro suavizado y acotado
  const unknownRivalReplies = modelRivalReplies(createEvalContext(C), draftRival, 'RED', 'BLUE', 'PICK', 6, undefined);
  assert(
    unknownRivalReplies.length >= 3 && unknownRivalReplies[0].probability < 0.8,
    'rivalModel sin scouting aplica prior pro acotado sin volver determinista la predicción'
  );

  // --- Etapa 2: deduplicación Riot/local por matchId exacto ---
  const dupTeam = createBlankTeamProfile({ name: 'Dup', tag: 'D', sideType: 'OWN' });
  dupTeam.roster[2].displayName = 'MidDup';
  dupTeam.roster[2].pool.push({
    id: 'p1', championId: 'Ahri', primaryRole: 'MID', plausibleRoles: ['MID'], tier: 'COMFORT', isFlex: false,
    updatedAt: new Date(nowMs).toISOString(),
    riotStats: { source: 'RIOT_API', syncedAt: new Date(nowMs).toISOString(), lastPlayedAt: new Date(nowMs - 86400000).toISOString(),
      games: 3, wins: 2, losses: 1, byRole: { MID: { games: 3, wins: 2 } }, matchIds: ['LA2_111', 'LA2_222', 'LA2_333'] },
  });
  const mkLocal = (id: string, riotMatchId: string | null) => normalizeMatchRecord({
    id, source: 'MANUAL_IMPORT', recordKind: 'PLAYED_MATCH', result: 'WIN', ownSide: 'BLUE', riotMatchId,
    date: new Date(nowMs - 86400000).toISOString().slice(0, 10),
    participants: [{ side: 'BLUE', role: 'MID', playerName: 'MidDup', championId: 'Ahri', kills: null, deaths: null, assists: null }] as MatchRecord['participants'],
  });
  const dupProf = buildTeamRoleProfiles(dupTeam, [mkLocal('l1', 'LA2_111'), mkLocal('l2', null), mkLocal('l3', 'LA2_999')], nowMs).byRole.MID['ahri'];
  assert(dupProf.gamesCount === 3 + 2, 'Registro local con riotMatchId ya contado por Riot no se suma dos veces; registros sin ID o con otro ID se conservan (3 Riot + 2 locales)');
  assert(normalizeMatchRecord({ riotMatchId: 'basura/../' }).riotMatchId === null, 'riotMatchId inválido se descarta al normalizar');

  // --- Persistencia ---
  const store = new Map<string, string>();
  let failMode: 'none' | 'quota' = 'none';
  const gStorage = globalThis as { localStorage?: Storage };
  gStorage.localStorage = {
    get length() { return store.size; },
    clear: () => { store.clear(); },
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      if (failMode === 'quota') {
        const e = new Error('full');
        e.name = 'QuotaExceededError';
        throw e;
      }
      store.set(k, v);
    },
    removeItem: (k: string) => { store.delete(k); },
  };
  const wsP = createInitialWorkspaceState();
  assert(saveTeamPrepWorkspace(wsP).ok === true, 'saveTeamPrepWorkspace informa éxito');
  failMode = 'quota';
  const failed1 = saveTeamPrepWorkspace(wsP);
  assert(failed1.ok === false && 'reason' in failed1 && failed1.reason === 'QUOTA', 'saveTeamPrepWorkspace informa fallo por cuota (no es silencioso)');
  failMode = 'none';
  store.set(TEAM_PREP_STORAGE_KEY, '{no es json');
  const corruptLoad = loadTeamPrepWorkspaceWithStatus();
  assert(corruptLoad.status === 'RECOVERED_CORRUPT' && store.get('draftmaster.teamPrep.v1.corrupt') === '{no es json', 'Datos corruptos se reportan y se preservan aparte antes del autoguardado');
  store.delete(TEAM_PREP_STORAGE_KEY);
  assert(loadTeamPrepWorkspaceWithStatus().status === 'EMPTY', 'Sin datos previos el estado es EMPTY');
  assert(stashPreImportBackup(wsP) && loadPreImportBackup()?.teams.length === wsP.teams.length, 'Copia previa a importación se guarda y se recupera');
  delete gStorage.localStorage;

  // --- Confianza limitada por evidencia débil de Team Prep ---
  const wsC = createInitialWorkspaceState();
  const draftC = createEmptyDraftForSide('BLUE');
  draftC.bluePicks[0] = { championId: 'Ornn', role: 'TOP', isAssigned: true };
  draftC.redPicks[0] = { championId: 'Aatrox', role: 'TOP', isAssigned: true };
  const baseRec = recommendDecision(draftC, C, { preset: 'RAPIDO', forcedTurn: { side: 'BLUE', type: 'PICK' }, onlyRoles: ['MID'] });
  const topMid = baseRec.best?.action.championId;
  if (topMid) {
    wsC.teams[0].roster[2].displayName = 'MidDecl';
    wsC.teams[0].roster[2].pool.push({ id: 'pc', championId: topMid, primaryRole: 'MID', plausibleRoles: ['MID'], tier: 'SIGNATURE', isFlex: false, updatedAt: new Date(nowMs).toISOString() });
    const ctxC = buildSandboxDecisionContext(wsC, draftC, nowMs);
    const recC = recommendDecision(draftC, C, { preset: 'RAPIDO', forcedTurn: { side: 'BLUE', type: 'PICK' }, onlyRoles: ['MID'], teamPrep: ctxC });
    const b = recC.best;
    const infl = !!b && b.effectiveValue !== undefined && Math.abs(b.effectiveValue - b.searchValue) >= 0.3;
    assert(infl && b!.playerPrep?.quality === 'MANUAL_DECLARED', 'Preparación solo declarada influye en el valor efectivo (precondición del test)');
    assert(recC.confidence.label !== 'ALTA' && recC.confidence.value <= 69, 'Confianza no supera MEDIA si la opción depende de preparación solo declarada');
  }

  // --- Maestría consciente del draft ---
  if (topMid) {
    const wsM = createInitialWorkspaceState();
    wsM.teams[0].roster[2].displayName = 'MidMastery';
    const poolIds = ['Teemo', 'Yuumi', 'Garen'].filter((id) => id !== topMid);
    wsM.teams[0].roster[2].riotAccount = {
      gameName: 'MidMastery',
      tagLine: 'LAS',
      region: 'LA2',
      status: 'REGISTERED',
      masteries: [
        { championId: topMid, masteryLevel: 7, masteryPoints: 300000, lastPlayTime: new Date(nowMs - 5 * 86400000).toISOString() },
        ...poolIds.map((id) => ({ championId: id, masteryLevel: 7, masteryPoints: 400000, lastPlayTime: new Date(nowMs - 5 * 86400000).toISOString() })),
      ],
    };
    const opts = { preset: 'RAPIDO' as const, forcedTurn: { side: 'BLUE' as const, type: 'PICK' as const }, onlyRoles: ['MID' as const] };
    const ctxOff = buildSandboxDecisionContext(wsM, draftC, nowMs, { masteryAware: false });
    const ctxOn = buildSandboxDecisionContext(wsM, draftC, nowMs, { masteryAware: true });
    const ids = [topMid, ...poolIds];
    const cmpOff = compareCandidates(draftC, ids, C, { ...opts, teamPrep: ctxOff });
    const cmpOn = compareCandidates(draftC, ids, C, { ...opts, teamPrep: ctxOn });
    type ComparedCand = (typeof cmpOn.compared)[number];
    const eff = (o: ComparedCand) => o.effectiveValue ?? o.searchValue;
    assert(cmpOff.compared.every((o) => Math.abs(eff(o) - o.searchValue) < 1e-6), 'Con la opción de maestría desactivada no cambia ningún valor efectivo');
    const goodOn = cmpOn.compared.find((o) => o.action.championId === topMid)!;
    assert(!!goodOn.playerPrep?.mastery?.applied && eff(goodOn) - goodOn.searchValue <= 0.75 + 1e-6 && eff(goodOn) > goodOn.searchValue, 'Maestría suma un bono acotado a un pick estructuralmente competitivo');
    const bestBase = Math.max(...cmpOn.compared.map((o) => o.searchValue));
    const bad = cmpOn.compared.filter((o) => o.action.championId !== topMid && o.searchValue < bestBase - 1.0);
    assert(bad.length > 0 && bad.every((o) => !o.playerPrep?.mastery?.applied && Math.abs(eff(o) - o.searchValue) < 1e-6), 'Pick con mucha maestría pero mala jugada (counter/estructura) no recibe bono');
    const recOn = recommendDecision(draftC, C, { ...opts, teamPrep: ctxOn });
    assert(!bad.some((o) => o.action.championId === recOn.best?.action.championId), 'La recomendación no sugiere un pick malo solo por su maestría');
  }

// Comparación de drafts guardados
{
  const mk = (b: string[], r: string[]) => normalizeMatchRecord({
    participants: (['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const).flatMap((role, i) => [
      { side: 'BLUE' as const, role, playerName: 'x', championId: b[i], kills: null, deaths: null, assists: null },
      { side: 'RED' as const, role, playerName: 'y', championId: r[i], kills: null, deaths: null, assists: null },
    ]),
    blueBans: [],
    redBans: [],
  });
  const A = mk(['Ornn', 'Vi', 'Ahri', 'Jinx', 'Lulu'], ['Gwen', 'Sejuani', 'Syndra', 'Ezreal', 'Nami']);
  const B = mk(['Ornn', 'Vi', 'Azir', 'Kaisa', 'Nautilus'], ['Gwen', 'Sejuani', 'Syndra', 'Ezreal', 'Nami']);
  const c = compareRecords(A, B)!;
  assert(c && c.a.complete && c.b.complete, 'comparación de drafts completos');
  assert(Math.abs(c.dOverall - (c.b.overall - c.a.overall)) < 1e-9 && c.shared.includes('Ornn'), 'delta y campeones en común');
  assert(compareRecords(normalizeMatchRecord({ participants: [], blueBans: [], redBans: [] }), B) === null, 'draft vacío no se compara');
  console.log('✓ comparar drafts guardados');
}

  console.log(failed ? `\n${failed} prueba(s) de Team Prep fallaron` : '\nTodas las pruebas de Team Prep pasaron');
  process.exit(failed ? 1 : 0);
});
