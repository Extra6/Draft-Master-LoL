/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Persistencia local de Team Prep (localStorage) y capacidades de infraestructura.
 * No inventa estadísticas de Riot, logins de Google ni historial falso.
 */

import { Role } from '../types';
import {
  ChampionPoolEntry,
  IntegrationCapabilities,
  MatchRecord,
  RiotRegion,
  RiotResolveAccountResult,
  RiotSyncPlayerResult,
  RosterPlayer,
  TeamProfile,
  TeamPrepWorkspaceState,
} from './types';

export const TEAM_PREP_STORAGE_KEY = 'draftmaster.teamPrep.v1';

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
        : result !== 'UNKNOWN' && (hasVerifiedMetrics || participants.length >= 6)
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
    draftSignature: raw.draftSignature ?? null,
    updatedAt: raw.updatedAt,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    roflMeta: raw.roflMeta ?? null,
  };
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
    if (typeof globalThis !== 'undefined' && (globalThis as any).localStorage) {
      return (globalThis as any).localStorage as Storage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadTeamPrepWorkspace(): TeamPrepWorkspaceState {
  const storage = getSafeStorage();
  if (!storage) return createInitialWorkspaceState();
  try {
    const raw = storage.getItem(TEAM_PREP_STORAGE_KEY);
    if (!raw) return createInitialWorkspaceState();
    const parsed = JSON.parse(raw) as Partial<TeamPrepWorkspaceState>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.teams)) {
      return createInitialWorkspaceState();
    }
    const fallback = createInitialWorkspaceState();
    const teams = parsed.teams.length > 0 ? parsed.teams : fallback.teams;
    return {
      version: 1,
      activeOwnTeamId: parsed.activeOwnTeamId ?? teams.find((t) => t.sideType === 'OWN')?.id ?? null,
      activeRivalTeamId: parsed.activeRivalTeamId ?? teams.find((t) => t.sideType === 'RIVAL')?.id ?? null,
      activeSeriesId: parsed.activeSeriesId ?? null,
      activeGameNumber: typeof parsed.activeGameNumber === 'number' && parsed.activeGameNumber >= 1 ? parsed.activeGameNumber : 1,
      teams,
      series: Array.isArray(parsed.series) ? parsed.series : [],
      matches: Array.isArray(parsed.matches) ? parsed.matches.map(normalizeMatchRecord) : [],
      calendar: Array.isArray(parsed.calendar) ? parsed.calendar : [],
    };
  } catch {
    return createInitialWorkspaceState();
  }
}

export function saveTeamPrepWorkspace(state: TeamPrepWorkspaceState): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(TEAM_PREP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function parseImportedWorkspaceJson(raw: string): TeamPrepWorkspaceState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<TeamPrepWorkspaceState>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.teams)) {
      return null;
    }
    return {
      version: 1,
      activeOwnTeamId: parsed.activeOwnTeamId ?? null,
      activeRivalTeamId: parsed.activeRivalTeamId ?? null,
      activeSeriesId: parsed.activeSeriesId ?? null,
      activeGameNumber: typeof parsed.activeGameNumber === 'number' ? parsed.activeGameNumber : 1,
      teams: parsed.teams,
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
  const summaryByChampLower = new Map(
    sync.championSummaries.map((s) => [s.championId.toLowerCase(), s])
  );

  // 1. Actualizar entradas existentes preservando tier/notes/roles manuales
  const updatedExisting: ChampionPoolEntry[] = player.pool.map((entry) => {
    const matched = summaryByChampLower.get(entry.championId.toLowerCase());
    if (!matched) return entry;
    return {
      ...entry,
      riotStats: matched.riotStats,
      updatedAt: sync.syncedAt,
    };
  });

  const existingLower = new Set(updatedExisting.map((e) => e.championId.toLowerCase()));

  // 2. Agregar automáticamente solo campeones con partidas reales recientes (games > 0).
  //    Los de maestría pura (games === 0) NO se agregan automáticamente como picks activos.
  const newlyDiscovered: ChampionPoolEntry[] = [];
  for (const item of sync.championSummaries) {
    if (item.riotStats.games <= 0) continue;
    if (existingLower.has(item.championId.toLowerCase())) continue;

    const observed = item.observedRoles.length > 0 ? item.observedRoles : [player.position];
    const primaryRole = observed.includes(player.position) ? player.position : observed[0];
    const isFlex = observed.length > 1;

    newlyDiscovered.push({
      id: createId('pool_riot'),
      championId: item.championId,
      primaryRole,
      plausibleRoles: observed,
      tier: item.riotStats.games >= 5 ? 'COMFORT' : 'SITUATIONAL',
      isFlex,
      notes: 'Sincronizado desde partidas recientes de Riot API',
      updatedAt: sync.syncedAt,
      riotStats: item.riotStats,
    });
  }

  return {
    ...resolvedPlayer,
    riotAccount: resolvedPlayer.riotAccount
      ? {
          ...resolvedPlayer.riotAccount,
          lastSyncedAt: sync.syncedAt,
          syncState: 'UPDATED',
          syncError: null,
          analyzedMatchesCount: sync.analyzedMatchesCount,
        }
      : null,
    pool: [...updatedExisting, ...newlyDiscovered],
  };
}
