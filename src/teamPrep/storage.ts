/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Persistencia local de Team Prep (localStorage) y capacidades de infraestructura.
 * No inventa estadísticas de Riot, logins de Google ni historial falso.
 */

import { Role } from '../types';
import { aggregateRiotLogByChampion, mergeIgnoredIds, mergeMatchLogWithOverflow } from './riotLog';
import {
  ChampionPoolEntry,
  IntegrationCapabilities,
  MatchRecord,
  PoolTier,
  RiotRegion,
  RiotResolveAccountResult,
  RiotSyncPlayerResult,
  RosterPlayer,
  TeamProfile,
  TeamPrepWorkspaceState,
} from './types';

export const TEAM_PREP_STORAGE_KEY = 'draftmaster.teamPrep.v1';
/** Copia del último workspace reemplazado por una importación (permite deshacerla). */
export const TEAM_PREP_BACKUP_KEY = 'draftmaster.teamPrep.v1.preImportBackup';
/** Contenido ilegible rescatado antes de que el autoguardado lo sobrescriba. */
export const TEAM_PREP_CORRUPT_KEY = 'draftmaster.teamPrep.v1.corrupt';

export const ROLES_ORDER: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export const RIOT_REGIONS: RiotRegion[] = [
  'LA1',
  'LA2',
  'NA1',
  'EUW1',
  'EUN1',
  'KR',
  'BR1',
  'JP1',
  'OC1',
  'TR1',
  'RU',
  'PH2',
  'SG2',
  'TH2',
  'TW2',
  'VN2',
];

export function getIntegrationCapabilities(): IntegrationCapabilities {
  return {
    googleOAuthConfigured: false,
    riotApiConfigured: false,
    riotRsoConfigured: false,
    databaseConfigured: false,
    databaseMode: 'UNCONFIGURED',
    emailDeliveryConfigured: false,
    roflBinaryParserConfigured: false,
    workspaceStorageMode: 'LOCAL_BROWSER_STORAGE',
  };
}

export function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeMatchRecord(raw: Partial<MatchRecord>): MatchRecord {
  const source = raw.source || 'MANUAL_IMPORT';
  const result = raw.result === 'WIN' || raw.result === 'LOSS' ? raw.result : 'UNKNOWN';
  const participants = Array.isArray(raw.participants) ? raw.participants : [];

  const inferredKind =
    raw.recordKind ||
    (source === 'ROFL_METADATA_ONLY'
      ? 'IMPORTED_REPLAY'
      : source === 'SANDBOX_DRAFT' && result === 'UNKNOWN'
        ? 'SAVED_DRAFT'
        : 'PLAYED_MATCH');

  const hasVerifiedMetrics =
    Boolean(raw.durationSec && raw.durationSec > 0) &&
    participants.some((p) => p.kills !== null && p.kills !== undefined);

  const inferredVerification =
    raw.verificationStatus ||
    (inferredKind === 'IMPORTED_REPLAY'
      ? 'UNPARSED_REPLAY'
      : inferredKind === 'SAVED_DRAFT'
        ? 'DRAFT_ONLY'
        : result !== 'UNKNOWN' && hasVerifiedMetrics
          ? 'VERIFIED_STATS'
          : 'PARTIAL_DATA');

  return {
    id: raw.id || createId('match'),
    date: typeof raw.date === 'string' ? raw.date : new Date().toISOString().slice(0, 10),
    tag: raw.tag === 'Scrim' || raw.tag === 'Official' ? raw.tag : 'Untagged',
    source,
    recordKind: inferredKind,
    verificationStatus: inferredVerification,
    result,
    blueTeamName: String(raw.blueTeamName || 'Equipo Azul'),
    redTeamName: String(raw.redTeamName || 'Equipo Rojo'),
    ownSide: raw.ownSide === 'BLUE' || raw.ownSide === 'RED' ? raw.ownSide : null,
    durationSec: typeof raw.durationSec === 'number' ? raw.durationSec : null,
    participants,
    blueBans: Array.isArray(raw.blueBans) ? raw.blueBans : [],
    redBans: Array.isArray(raw.redBans) ? raw.redBans : [],
    seriesId: raw.seriesId ?? null,
    gameNumber: typeof raw.gameNumber === 'number' ? raw.gameNumber : null,
    sandboxSessionId: raw.sandboxSessionId ?? null,
    riotMatchId:
      typeof raw.riotMatchId === 'string' && /^[A-Z0-9]{2,8}_\d{1,20}$/.test(raw.riotMatchId.trim())
        ? raw.riotMatchId.trim()
        : null,
    draftSignature: raw.draftSignature ?? null,
    updatedAt: raw.updatedAt,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    roflMeta: raw.roflMeta ?? null,
  };
}

/** Sanea un equipo importado/persistido: garantiza estructuras iteradas por la UI y el motor (roster, pool, members...). */
export function normalizeTeamProfile(rawInput: unknown): TeamProfile | null {
  if (!rawInput || typeof rawInput !== 'object') return null;
  const raw = rawInput as Record<string, unknown>;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  const sideType = raw.sideType === 'RIVAL' ? 'RIVAL' : 'OWN';
  const roleOk = (r: unknown): r is Role => ROLES_ORDER.includes(r as Role);
  const poolTiers: readonly PoolTier[] = ['SIGNATURE', 'COMFORT', 'FLEX', 'SITUATIONAL', 'LEARNING'];
  const rosterRaw: unknown[] = Array.isArray(raw.roster) ? raw.roster : [];
  const roster: RosterPlayer[] = rosterRaw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && roleOk((item as Record<string, unknown>).position))
    .map((p) => {
      const position = p.position as Role;
      const rawRiot = p.riotAccount && typeof p.riotAccount === 'object' ? (p.riotAccount as Record<string, unknown>) : null;
      const rawPool = Array.isArray(p.pool) ? p.pool : [];
      return {
        ...(p as Partial<RosterPlayer>),
        position,
        id: typeof p.id === 'string' && p.id ? p.id : createId('plr'),
        displayName: typeof p.displayName === 'string' ? p.displayName : '',
        isStarter: p.isStarter !== false,
        flexPositions: Array.from(
          new Set<Role>((Array.isArray(p.flexPositions) ? p.flexPositions : []).filter((r): r is Role => roleOk(r) && r !== position))
        ),
        riotAccount: rawRiot
          ? {
              ...(rawRiot as unknown as NonNullable<RosterPlayer['riotAccount']>),
              masteryHighlights: Array.isArray(rawRiot.masteryHighlights)
                ? (rawRiot.masteryHighlights as NonNullable<RosterPlayer['riotAccount']>['masteryHighlights'])
                : undefined,
            }
          : null,
        claimedByMemberId: typeof p.claimedByMemberId === 'string' ? p.claimedByMemberId : null,
        notes: typeof p.notes === 'string' ? p.notes : '',
        pool: rawPool
          .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object' && typeof (entry as Record<string, unknown>).championId === 'string' && Boolean((entry as Record<string, unknown>).championId))
          .map((e) => ({
            ...(e as unknown as ChampionPoolEntry),
            id: typeof e.id === 'string' && e.id ? e.id : createId('pool'),
            primaryRole: roleOk(e.primaryRole) ? e.primaryRole : position,
            plausibleRoles: (Array.isArray(e.plausibleRoles) ? e.plausibleRoles : []).filter(roleOk),
            tier: poolTiers.includes(e.tier as PoolTier) ? (e.tier as PoolTier) : 'SITUATIONAL',
          })),
      };
    });
  for (const position of ROLES_ORDER) {
    if (!roster.some((p) => p.position === position)) {
      roster.push({
        id: createId(`plr_${position.toLowerCase()}`),
        displayName: '',
        position,
        isStarter: true,
        riotAccount: null,
        claimedByMemberId: null,
        pool: [],
        notes: '',
      });
    }
  }
  return {
    ...raw,
    sideType,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : sideType === 'OWN' ? 'Mi Equipo' : 'Equipo Rival',
    tag: typeof raw.tag === 'string' ? raw.tag : '',
    region: typeof raw.region === 'string' ? raw.region : 'LA1',
    members: Array.isArray(raw.members) ? raw.members : [],
    invitations: Array.isArray(raw.invitations) ? raw.invitations : [],
    staff: Array.isArray(raw.staff) ? raw.staff : [],
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    roster,
  } as TeamProfile;
}

export function createBlankTeamProfile(params: {
  name: string;
  tag: string;
  sideType: 'OWN' | 'RIVAL';
  region?: RiotRegion;
}): TeamProfile {
  const now = new Date().toISOString();
  const ownerId = params.sideType === 'OWN' ? createId('mem') : null;
  return {
    id: createId(params.sideType === 'OWN' ? 'team_own' : 'team_rival'),
    name: params.name.trim() || (params.sideType === 'OWN' ? 'Mi Equipo' : 'Equipo Rival'),
    tag: (params.tag.trim() || (params.sideType === 'OWN' ? 'OWN' : 'RIV')).toUpperCase().slice(0, 5),
    sideType: params.sideType,
    region: params.region || 'LA1',
    ownerMemberId: ownerId,
    members:
      params.sideType === 'OWN' && ownerId
        ? [
            {
              id: ownerId,
              displayName: 'Workspace Local',
              role: 'Owner',
              authProvider: 'LOCAL_WORKSPACE',
              claimedPlayerId: null,
              joinedAt: now,
            },
          ]
        : [],
    invitations: [],
    roster: ROLES_ORDER.map((position) => ({
      id: createId(`plr_${position.toLowerCase()}`),
      displayName: '',
      position,
      isStarter: true,
      riotAccount: null,
      claimedByMemberId: null,
      pool: [],
      notes: '',
    })),
    staff: [],
    notes: '',
    updatedAt: now,
  };
}

export function createInitialWorkspaceState(): TeamPrepWorkspaceState {
  const defaultOwn = createBlankTeamProfile({
    name: 'Equipo Principal',
    tag: 'MAIN',
    sideType: 'OWN',
    region: 'LA1',
  });
  return {
    version: 1,
    activeOwnTeamId: defaultOwn.id,
    activeRivalTeamId: null,
    activeSeriesId: null,
    activeGameNumber: 1,
    teams: [defaultOwn],
    series: [],
    matches: [],
    calendar: [],
  };
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    const globalStorage = (globalThis as { localStorage?: Storage }).localStorage;
    if (typeof globalThis !== 'undefined' && globalStorage) {
      return globalStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export type WorkspaceLoadStatus = 'OK' | 'EMPTY' | 'STORAGE_UNAVAILABLE' | 'RECOVERED_CORRUPT';

export function loadTeamPrepWorkspaceWithStatus(): { workspace: TeamPrepWorkspaceState; status: WorkspaceLoadStatus } {
  const storage = getSafeStorage();
  if (!storage) return { workspace: createInitialWorkspaceState(), status: 'STORAGE_UNAVAILABLE' };
  let raw: string | null = null;
  try {
    raw = storage.getItem(TEAM_PREP_STORAGE_KEY);
  } catch {
    return { workspace: createInitialWorkspaceState(), status: 'STORAGE_UNAVAILABLE' };
  }
  if (!raw) return { workspace: createInitialWorkspaceState(), status: 'EMPTY' };
  const parsed = parseStoredWorkspace(raw);
  if (parsed) return { workspace: parsed, status: 'OK' };
  // Datos presentes pero ilegibles: se preservan aparte para que el autoguardado no los destruya.
  try {
    storage.setItem(TEAM_PREP_CORRUPT_KEY, raw);
  } catch {
    /* sin espacio: se informa igualmente */
  }
  return { workspace: createInitialWorkspaceState(), status: 'RECOVERED_CORRUPT' };
}

export function loadTeamPrepWorkspace(): TeamPrepWorkspaceState {
  return loadTeamPrepWorkspaceWithStatus().workspace;
}

function parseStoredWorkspace(raw: string): TeamPrepWorkspaceState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<TeamPrepWorkspaceState>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.teams)) return null;
    const fallback = createInitialWorkspaceState();
    const cleaned = parsed.teams.map(normalizeTeamProfile).filter((t): t is TeamProfile => t !== null);
    const teams = cleaned.length > 0 ? cleaned : fallback.teams;
    return {
      version: 1,
      activeOwnTeamId: teams.some((t) => t.id === parsed.activeOwnTeamId)
        ? (parsed.activeOwnTeamId as string)
        : teams.find((t) => t.sideType === 'OWN')?.id ?? null,
      activeRivalTeamId: teams.some((t) => t.id === parsed.activeRivalTeamId)
        ? (parsed.activeRivalTeamId as string)
        : teams.find((t) => t.sideType === 'RIVAL')?.id ?? null,
      activeSeriesId: parsed.activeSeriesId ?? null,
      activeGameNumber: typeof parsed.activeGameNumber === 'number' && parsed.activeGameNumber >= 1 ? parsed.activeGameNumber : 1,
      teams,
      series: Array.isArray(parsed.series) ? parsed.series : [],
      matches: Array.isArray(parsed.matches) ? parsed.matches.map(normalizeMatchRecord) : [],
      calendar: Array.isArray(parsed.calendar) ? parsed.calendar : [],
    };
  } catch {
    return null;
  }
}

export type SaveFailureReason = 'NO_STORAGE' | 'QUOTA' | 'ERROR';
export type SaveResult = { ok: true } | { ok: false; reason: SaveFailureReason };

/** Persiste el workspace; informa el motivo del fallo para que la UI lo comunique (nunca falla en silencio). */
export function saveTeamPrepWorkspace(state: TeamPrepWorkspaceState): SaveResult {
  const storage = getSafeStorage();
  if (!storage) return { ok: false, reason: 'NO_STORAGE' };
  try {
    storage.setItem(TEAM_PREP_STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err: unknown) {
    const errObj = err && typeof err === 'object' ? (err as { name?: unknown; code?: unknown }) : null;
    const quota = errObj?.name === 'QuotaExceededError' || errObj?.name === 'NS_ERROR_DOM_QUOTA_REACHED' || errObj?.code === 22;
    return { ok: false, reason: quota ? 'QUOTA' : 'ERROR' };
  }
}

export function describeSaveFailure(reason: SaveFailureReason): string {
  switch (reason) {
    case 'NO_STORAGE':
      return 'El navegador no permite almacenamiento local: los cambios de Team Prep no se están guardando. Exportá un respaldo JSON.';
    case 'QUOTA':
      return 'Almacenamiento local lleno: los últimos cambios de Team Prep NO se guardaron. Exportá un respaldo JSON y liberá espacio.';
    default:
      return 'Error al guardar Team Prep en el navegador: los últimos cambios podrían perderse. Exportá un respaldo JSON.';
  }
}

/** Guarda el workspace actual como copia previa a una importación. */
export function stashPreImportBackup(state: TeamPrepWorkspaceState): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(TEAM_PREP_BACKUP_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadPreImportBackup(): TeamPrepWorkspaceState | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(TEAM_PREP_BACKUP_KEY);
    return raw ? parseStoredWorkspace(raw) : null;
  } catch {
    return null;
  }
}

export function parseImportedWorkspaceJson(raw: string): TeamPrepWorkspaceState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<TeamPrepWorkspaceState>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.teams)) {
      return null;
    }
    const importedTeams = parsed.teams.map(normalizeTeamProfile).filter((t): t is TeamProfile => t !== null);
    if (importedTeams.length === 0) return null;
    return {
      version: 1,
      activeOwnTeamId: importedTeams.some((t) => t.id === parsed.activeOwnTeamId) ? (parsed.activeOwnTeamId as string) : importedTeams.find((t) => t.sideType === 'OWN')?.id ?? null,
      activeRivalTeamId: importedTeams.some((t) => t.id === parsed.activeRivalTeamId) ? (parsed.activeRivalTeamId as string) : null,
      activeSeriesId: parsed.activeSeriesId ?? null,
      activeGameNumber: typeof parsed.activeGameNumber === 'number' && parsed.activeGameNumber >= 1 ? parsed.activeGameNumber : 1,
      teams: importedTeams,
      series: Array.isArray(parsed.series) ? parsed.series : [],
      matches: Array.isArray(parsed.matches) ? parsed.matches.map(normalizeMatchRecord) : [],
      calendar: Array.isArray(parsed.calendar) ? parsed.calendar : [],
    };
  } catch {
    return null;
  }
}

/**
 * Aplica resolución pública de Riot ID -> PUUID sin marcar propiedad verificada.
 */
export function applyRiotResolveToPlayer(
  player: RosterPlayer,
  resolved: RiotResolveAccountResult
): RosterPlayer {
  const prevPuuid = player.riotAccount?.puuid || null;
  const sameAccountClaimed =
    player.riotAccount?.status === 'CLAIMED' && prevPuuid === resolved.puuid;

  return {
    ...player,
    displayName: player.displayName?.trim() ? player.displayName : resolved.gameName || '',
    riotAccount: {
      gameName: resolved.gameName,
      tagLine: resolved.tagLine,
      region: resolved.region,
      status: sameAccountClaimed ? 'CLAIMED' : 'LINKED',
      puuid: resolved.puuid,
      linkedAt: player.riotAccount?.linkedAt || resolved.resolvedAt,
      ownershipVerified: false,
      summonerLevel: resolved.summonerLevel,
      profileIconId: resolved.profileIconId,
      rankedSolo: resolved.rankedSolo,
      rankedFlex: resolved.rankedFlex,
      lastSyncedAt: player.riotAccount?.lastSyncedAt || null,
      syncState: player.riotAccount?.lastSyncedAt ? 'UPDATED' : 'IDLE',
      syncError: null,
      syncNote: 'PUUID resuelto vía Riot API (consulta pública; propiedad no verificada).',
      // Datos acumulados: se conservan solo si la cuenta sigue siendo la misma (mismo PUUID).
      ...(prevPuuid && prevPuuid === resolved.puuid
        ? {
            masteryHighlights: player.riotAccount?.masteryHighlights,
            matchLog: player.riotAccount?.matchLog,
            ignoredMatchIds: player.riotAccount?.ignoredMatchIds,
            masteries: player.riotAccount?.masteries,
            totalMasteryCount: player.riotAccount?.totalMasteryCount,
            masteryProfile: player.riotAccount?.masteryProfile,
            backlogRemaining: player.riotAccount?.backlogRemaining,
            moreHistoryPossible: player.riotAccount?.moreHistoryPossible,
            analyzedMatchesCount: player.riotAccount?.analyzedMatchesCount,
          }
        : {}),
    },
  };
}

/**
 * Fusiona datos reales de Riot API en el pool del jugador sin destruir
 * entradas manuales, tiers, notas ni confundir maestría sin partidas con competencia.
 */
export function mergeRiotSyncIntoPlayer(
  player: RosterPlayer,
  sync: RiotSyncPlayerResult
): RosterPlayer {
  const resolvedPlayer = applyRiotResolveToPlayer(player, sync.account);
  const prevAcc = resolvedPlayer.riotAccount;

  // Registro acumulado (misma cuenta) + partidas nuevas; las estadísticas salen de TODO el registro, no de una muestra fija.
  const { log: matchLog, overflowIds } = mergeMatchLogWithOverflow(prevAcc?.matchLog, sync.newMatches || []);
  const ignoredMatchIds = mergeIgnoredIds(prevAcc?.ignoredMatchIds, [...(sync.ignoredMatchIds || []), ...overflowIds]);
  const aggregated = aggregateRiotLogByChampion(matchLog, sync.masteries, sync.syncedAt);

  // 1. Actualizar entradas existentes preservando tier/notes/roles manuales
  const updatedExisting: ChampionPoolEntry[] = player.pool.map((entry) => {
    const matched = aggregated.get(entry.championId) ||
      [...aggregated.entries()].find(([id]) => id.toLowerCase() === entry.championId.toLowerCase())?.[1];
    if (!matched) {
      // Sin partidas en el registro ni maestría: las estadísticas Riot previas ya no respaldan nada (p. ej. sus partidas salieron del tope del registro).
      if (entry.riotStats?.source === 'RIOT_API') {
        const { riotStats: _stale, ...rest } = entry;
        return { ...rest, updatedAt: sync.syncedAt };
      }
      return entry;
    }
    return { ...entry, riotStats: matched.stats, updatedAt: sync.syncedAt };
  });
  const existingLower = new Set(updatedExisting.map((e) => e.championId.toLowerCase()));

  // 2. Agregar automáticamente campeones con partidas reales. La maestría pura (games === 0) NO se agrega
  //    como pick activo: no equivale a práctica; queda disponible como dato de maestría de por vida.
  // Con historial corto todo cuenta; con historial largo se omiten los campeones de una sola partida (ruido).
  const minGamesForAutoEntry = 1; // todo campeón realmente jugado entra al pool (marcado como situacional si n<5)
  const newlyDiscovered: ChampionPoolEntry[] = [];
  for (const [championId, item] of aggregated.entries()) {
    if (item.stats.games < minGamesForAutoEntry) continue;
    if (existingLower.has(championId.toLowerCase())) continue;
    const observed = item.observedRoles.length > 0 ? item.observedRoles : [player.position];
    const primaryRole = observed.includes(player.position) ? player.position : observed[0];
    newlyDiscovered.push({
      id: createId('pool_riot'),
      championId,
      primaryRole,
      plausibleRoles: observed,
      tier: item.stats.games >= 5 ? 'COMFORT' : 'SITUATIONAL',
      isFlex: observed.length > 1,
      notes: 'Sincronizado desde el historial de partidas de Riot API',
      updatedAt: sync.syncedAt,
      riotStats: item.stats,
    });
  }
  newlyDiscovered.sort((a, b) => (b.riotStats?.games || 0) - (a.riotStats?.games || 0));

  return {
    ...resolvedPlayer,
    riotAccount: prevAcc
      ? {
          ...prevAcc,
          lastSyncedAt: sync.syncedAt,
          syncState: 'UPDATED',
          syncError: null,
          analyzedMatchesCount: matchLog.length,
          masteryHighlights: sync.masteryHighlights,
          masteries: sync.masteries,
          totalMasteryCount: sync.totalMasteryCount,
          masteryProfile: sync.masteryProfile ?? null,
          matchLog,
          ignoredMatchIds,
          backlogRemaining: sync.backlogRemaining,
          moreHistoryPossible: sync.moreHistoryPossible,
        }
      : null,
    pool: [...updatedExisting, ...newlyDiscovered],
  };
}


/**
 * Aplica el resultado de una sincronización de Riot (calculado sobre una copia vieja del jugador, a veces minutos antes)
 * sobre el jugador ACTUAL, sin pisar lo que el usuario editó mientras tanto (roles flex, nombre, tiers/notas/roles del pool).
 * Toma de la sincronización solo lo que ella produce: la cuenta Riot (registro, maestría, estado) y las estadísticas del pool.
 */
export function carrySyncOnto(current: RosterPlayer, synced: RosterPlayer): RosterPlayer {
  const syncedByChamp = new Map(synced.pool.map((e) => [e.championId.toLowerCase(), e]));
  const seen = new Set<string>();
  const pool = current.pool.map((e) => {
    const k = e.championId.toLowerCase();
    seen.add(k);
    const s = syncedByChamp.get(k);
    return s ? { ...e, riotStats: s.riotStats ?? e.riotStats, updatedAt: s.updatedAt ?? e.updatedAt } : e;
  });
  for (const e of synced.pool) if (!seen.has(e.championId.toLowerCase())) pool.push(e);
  return { ...current, riotAccount: synced.riotAccount ?? current.riotAccount, pool };
}
