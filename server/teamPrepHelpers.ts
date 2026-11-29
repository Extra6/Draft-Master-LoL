/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Helpers puros server-side para saneamiento, normalización y deduplicación
 * de TeamPrepWorkspaceState, historial táctico, composiciones guardadas y colas de Riot.
 */

import { SUPPORTED_RIOT_REGIONS } from '../src/teamPrep/riotRegions';
import { MATCH_LOG_CAP, IGNORED_IDS_CAP } from '../src/teamPrep/riotLog';
import type {
  CalendarEvent,
  ChampionPoolEntry,
  MatchRecord,
  RiotMasteryEntry,
  RiotMatchLogEntry,
  RiotQueueGroup,
  RiotRegion,
  RosterPlayer,
  SeriesPrep,
  TeamPrepWorkspaceState,
  TeamProfile,
} from '../src/teamPrep/types';
import type { Role, SavedComposition, TacticalDecisionRecord } from '../src/types';

export const RIOT_REGIONS: RiotRegion[] = SUPPORTED_RIOT_REGIONS;
const VALID_ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export function categorizeRiotQueueId(queueId: number | undefined | null): RiotQueueGroup | 'OTHER' {
  if (queueId === 420) return 'SOLO';
  if (queueId === 440) return 'FLEX';
  if (queueId === 400 || queueId === 430 || queueId === 490) return 'NORMAL';
  if (queueId === 700) return 'CLASH';
  return 'OTHER';
}

function createServerId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeServerMatchRecord(raw: Partial<MatchRecord>): MatchRecord {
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
    id: typeof raw.id === 'string' && raw.id ? raw.id : createServerId('match'),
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
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    riotMatchId: typeof raw.riotMatchId === 'string' ? raw.riotMatchId : null,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    roflMeta: raw.roflMeta ?? null,
  };
}

export function normalizeServerTeamProfile(
  raw: any,
  verifiedRsoByPuuid?: Map<string, { ownerUserId: string; verifiedAt: string | null }>
): TeamProfile | null {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !raw.id) return null;
  const sideType = raw.sideType === 'RIVAL' ? 'RIVAL' : 'OWN';
  const roleOk = (r: unknown): r is Role => VALID_ROLES.includes(r as Role);
  const rosterRaw: any[] = Array.isArray(raw.roster) ? raw.roster : [];

  const roster: RosterPlayer[] = rosterRaw
    .filter((p) => p && typeof p === 'object' && roleOk(p.position))
    .map((p) => {
      let riotAccount = p.riotAccount && typeof p.riotAccount === 'object' ? { ...p.riotAccount } : null;
      if (riotAccount) {
        const puuid = typeof riotAccount.puuid === 'string' ? riotAccount.puuid : null;
        const verifiedRecord = puuid ? verifiedRsoByPuuid?.get(puuid) : undefined;
        // Seguridad estricta: el cliente nunca puede falsificar ownershipVerified = true
        riotAccount = {
          ...riotAccount,
          puuid,
          ownershipVerified: Boolean(verifiedRecord),
          verificationMethod: verifiedRecord
            ? 'RIOT_RSO'
            : puuid
              ? 'PUBLIC_PUUID_LINK'
              : null,
          verifiedAt: verifiedRecord ? verifiedRecord.verifiedAt : null,
          claimedByUserId: verifiedRecord ? verifiedRecord.ownerUserId : null,
          status: verifiedRecord ? 'CLAIMED' : puuid ? 'LINKED' : riotAccount.status || 'UNLINKED',
          matchLog: Array.isArray(riotAccount.matchLog)
            ? (riotAccount.matchLog as RiotMatchLogEntry[]).slice(0, MATCH_LOG_CAP)
            : undefined,
          ignoredMatchIds: Array.isArray(riotAccount.ignoredMatchIds)
            ? riotAccount.ignoredMatchIds.filter((id: unknown): id is string => typeof id === 'string').slice(0, IGNORED_IDS_CAP)
            : undefined,
          masteries: Array.isArray(riotAccount.masteries)
            ? (riotAccount.masteries as RiotMasteryEntry[]).slice(0, 120)
            : undefined,
          masteryHighlights: Array.isArray(riotAccount.masteryHighlights)
            ? riotAccount.masteryHighlights
            : undefined,
        };
      }

      return {
        ...p,
        id: typeof p.id === 'string' && p.id ? p.id : createServerId('plr'),
        displayName: typeof p.displayName === 'string' ? p.displayName : '',
        isStarter: p.isStarter !== false,
        flexPositions: Array.from(new Set<string>((Array.isArray(p.flexPositions) ? p.flexPositions : []).filter((r: any) => roleOk(r) && r !== p.position))),
        riotAccount,
        claimedByMemberId: p.claimedByMemberId ?? null,
        notes: typeof p.notes === 'string' ? p.notes : '',
        pool: (Array.isArray(p.pool) ? p.pool : [])
          .filter((e: any) => e && typeof e.championId === 'string' && e.championId)
          .map((e: any) => ({
            ...e,
            id: typeof e.id === 'string' && e.id ? e.id : createServerId('pool'),
            primaryRole: roleOk(e.primaryRole) ? e.primaryRole : p.position,
            plausibleRoles: (Array.isArray(e.plausibleRoles) ? e.plausibleRoles : []).filter(roleOk),
            tier: ['SIGNATURE', 'COMFORT', 'FLEX', 'SITUATIONAL', 'LEARNING'].includes(e.tier)
              ? e.tier
              : 'SITUATIONAL',
          })),
      };
    });

  for (const position of VALID_ROLES) {
    if (!roster.some((p) => p.position === position)) {
      roster.push({
        id: createServerId(`plr_${position.toLowerCase()}`),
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
    name:
      typeof raw.name === 'string' && raw.name.trim()
        ? raw.name
        : sideType === 'OWN'
          ? 'Mi Equipo'
          : 'Equipo Rival',
    tag: typeof raw.tag === 'string' ? raw.tag : '',
    region: RIOT_REGIONS.includes(raw.region) ? raw.region : 'LA1',
    members: Array.isArray(raw.members) ? raw.members : [],
    invitations: Array.isArray(raw.invitations) ? raw.invitations : [],
    staff: Array.isArray(raw.staff) ? raw.staff : [],
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    roster,
  } as TeamProfile;
}

export function createBlankServerWorkspace(): TeamPrepWorkspaceState {
  const now = new Date().toISOString();
  const teamId = createServerId('team_own');
  const ownerMemId = createServerId('mem');
  return {
    version: 1,
    activeOwnTeamId: teamId,
    activeRivalTeamId: null,
    activeSeriesId: null,
    activeGameNumber: 1,
    teams: [
      {
        id: teamId,
        name: 'Equipo Principal',
        tag: 'MAIN',
        sideType: 'OWN',
        region: 'LA1',
        ownerMemberId: ownerMemId,
        members: [
          {
            id: ownerMemId,
            displayName: 'Propietario',
            role: 'Owner',
            authProvider: 'LOCAL_WORKSPACE',
            claimedPlayerId: null,
            joinedAt: now,
          },
        ],
        invitations: [],
        roster: VALID_ROLES.map((position) => ({
          id: createServerId(`plr_${position.toLowerCase()}`),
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
      },
    ],
    series: [],
    matches: [],
    calendar: [],
  };
}

export function normalizeServerWorkspace(
  raw: unknown,
  verifiedRsoByPuuid?: Map<string, { ownerUserId: string; verifiedAt: string | null }>
): TeamPrepWorkspaceState {
  const fallback = createBlankServerWorkspace();
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<TeamPrepWorkspaceState>;
  if (parsed.version !== 1 || !Array.isArray(parsed.teams)) return fallback;

  const cleanedTeams = parsed.teams
    .map((t) => normalizeServerTeamProfile(t, verifiedRsoByPuuid))
    .filter((t): t is TeamProfile => t !== null);
  const teams = cleanedTeams.length > 0 ? cleanedTeams : fallback.teams;

  return {
    version: 1,
    activeOwnTeamId: teams.some((t) => t.id === parsed.activeOwnTeamId)
      ? (parsed.activeOwnTeamId as string)
      : teams.find((t) => t.sideType === 'OWN')?.id ?? null,
    activeRivalTeamId: teams.some((t) => t.id === parsed.activeRivalTeamId)
      ? (parsed.activeRivalTeamId as string)
      : teams.find((t) => t.sideType === 'RIVAL')?.id ?? null,
    activeSeriesId: typeof parsed.activeSeriesId === 'string' ? parsed.activeSeriesId : null,
    activeGameNumber:
      typeof parsed.activeGameNumber === 'number' && parsed.activeGameNumber >= 1
        ? parsed.activeGameNumber
        : 1,
    teams,
    series: Array.isArray(parsed.series) ? (parsed.series as SeriesPrep[]) : [],
    matches: Array.isArray(parsed.matches)
      ? parsed.matches.map((m) => normalizeServerMatchRecord(m))
      : [],
    calendar: Array.isArray(parsed.calendar) ? (parsed.calendar as CalendarEvent[]) : [],
  };
}

function mergePlayerPools(basePool: ChampionPoolEntry[], incomingPool: ChampionPoolEntry[]): ChampionPoolEntry[] {
  const byChamp = new Map<string, ChampionPoolEntry>();
  for (const e of basePool) {
    byChamp.set(e.championId.toLowerCase(), e);
  }
  for (const e of incomingPool) {
    const key = e.championId.toLowerCase();
    const existing = byChamp.get(key);
    if (!existing) {
      byChamp.set(key, e);
    } else {
      const existingTs = Date.parse(existing.updatedAt || '') || 0;
      const incomingTs = Date.parse(e.updatedAt || '') || 0;
      byChamp.set(key, incomingTs > existingTs ? e : existing);
    }
  }
  return Array.from(byChamp.values());
}

function mergePlayers(base: RosterPlayer, incoming: RosterPlayer): RosterPlayer {
  const riotAccount =
    incoming.riotAccount && (!base.riotAccount || !base.riotAccount.puuid)
      ? incoming.riotAccount
      : base.riotAccount || incoming.riotAccount || null;

  return {
    ...base,
    displayName: base.displayName.trim() ? base.displayName : incoming.displayName,
    notes: base.notes?.trim() ? base.notes : incoming.notes,
    riotAccount,
    pool: mergePlayerPools(base.pool, incoming.pool),
  };
}

function isBlankDefaultOwnTeam(team: TeamProfile): boolean {
  const hasAnyPlayerData = team.roster.some(
    (p) => p.displayName.trim() !== '' || p.riotAccount !== null || p.pool.length > 0
  );
  return (
    team.sideType === 'OWN' &&
    team.name === 'Equipo Principal' &&
    !hasAnyPlayerData &&
    team.notes.trim() === ''
  );
}

/**
 * Fusión determinística sin duplicación entre nube (`cloud`) y navegador (`local`):
 * - Teams por `id` (si ambos traen solo el equipo en blanco inicial distinto id, colapsa al real).
 * - Matches deduplicados por `id`, `riotMatchId` y `draftSignature`.
 * - Series y Calendar deduplicados por `id`.
 */
export function mergeWorkspaces(
  cloud: TeamPrepWorkspaceState,
  local: TeamPrepWorkspaceState
): TeamPrepWorkspaceState {
  const cloudOnlyBlank = cloud.teams.length === 1 && isBlankDefaultOwnTeam(cloud.teams[0]);
  const localHasMeaningfulTeams = local.teams.some((t) => !isBlankDefaultOwnTeam(t));

  let teams: TeamProfile[];
  if (cloudOnlyBlank && localHasMeaningfulTeams && local.series.length + local.matches.length >= 0) {
    teams = [...local.teams];
  } else {
    const byId = new Map<string, TeamProfile>(cloud.teams.map((t) => [t.id, t]));
    for (const lt of local.teams) {
      if (isBlankDefaultOwnTeam(lt) && cloud.teams.length > 0) continue;
      const existing = byId.get(lt.id);
      if (!existing) {
        byId.set(lt.id, lt);
      } else {
        const mergedRoster = existing.roster.map((ep) => {
          const match = lt.roster.find((lp) => lp.id === ep.id || lp.position === ep.position);
          return match ? mergePlayers(ep, match) : ep;
        });
        byId.set(lt.id, {
          ...existing,
          roster: mergedRoster,
          notes: existing.notes?.trim() ? existing.notes : lt.notes,
          updatedAt:
            Date.parse(lt.updatedAt || '') > Date.parse(existing.updatedAt || '')
              ? lt.updatedAt
              : existing.updatedAt,
        });
      }
    }
    teams = Array.from(byId.values());
  }

  // Matches con deduplicación estricta por id, riotMatchId y draftSignature
  const matchesByKey = new Map<string, MatchRecord>();
  const seenRiotIds = new Set<string>();
  const seenSigs = new Set<string>();

  const addMatchIfNew = (m: MatchRecord) => {
    if (matchesByKey.has(m.id)) return;
    if (m.riotMatchId && seenRiotIds.has(m.riotMatchId)) return;
    if (m.draftSignature && seenSigs.has(m.draftSignature)) return;
    matchesByKey.set(m.id, m);
    if (m.riotMatchId) seenRiotIds.add(m.riotMatchId);
    if (m.draftSignature) seenSigs.add(m.draftSignature);
  };

  for (const m of cloud.matches) addMatchIfNew(m);
  for (const m of local.matches) addMatchIfNew(m);

  // Series por id
  const seriesMap = new Map<string, SeriesPrep>(cloud.series.map((s) => [s.id, s]));
  for (const s of local.series) {
    if (!seriesMap.has(s.id)) seriesMap.set(s.id, s);
  }

  // Calendar por id
  const calMap = new Map<string, CalendarEvent>(cloud.calendar.map((c) => [c.id, c]));
  for (const c of local.calendar) {
    if (!calMap.has(c.id)) calMap.set(c.id, c);
  }

  return {
    version: 1,
    activeOwnTeamId:
      (cloud.activeOwnTeamId && teams.some((t) => t.id === cloud.activeOwnTeamId)
        ? cloud.activeOwnTeamId
        : null) ||
      (local.activeOwnTeamId && teams.some((t) => t.id === local.activeOwnTeamId)
        ? local.activeOwnTeamId
        : null) ||
      teams.find((t) => t.sideType === 'OWN')?.id ||
      null,
    activeRivalTeamId:
      (cloud.activeRivalTeamId && teams.some((t) => t.id === cloud.activeRivalTeamId)
        ? cloud.activeRivalTeamId
        : null) ||
      (local.activeRivalTeamId && teams.some((t) => t.id === local.activeRivalTeamId)
        ? local.activeRivalTeamId
        : null) ||
      null,
    activeSeriesId: cloud.activeSeriesId || local.activeSeriesId || null,
    activeGameNumber: cloud.activeGameNumber || local.activeGameNumber || 1,
    teams,
    series: Array.from(seriesMap.values()),
    matches: Array.from(matchesByKey.values()),
    calendar: Array.from(calMap.values()),
  };
}

export function mergeTacticalHistory(
  cloud: TacticalDecisionRecord[],
  local: TacticalDecisionRecord[]
): TacticalDecisionRecord[] {
  const byId = new Map<string, TacticalDecisionRecord>();
  for (const item of [...cloud, ...local]) {
    if (!item || typeof item.id !== 'string' || !item.id) continue;
    const prev = byId.get(item.id);
    if (!prev || Date.parse(item.timestamp || '') > Date.parse(prev.timestamp || '')) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => Date.parse(b.timestamp || '') - Date.parse(a.timestamp || ''))
    .slice(0, 200);
}

export function mergeSavedCompositions(
  cloud: SavedComposition[],
  local: SavedComposition[]
): SavedComposition[] {
  const byId = new Map<string, SavedComposition>();
  for (const item of [...cloud, ...local]) {
    if (!item || typeof item.id !== 'string' || !item.id) continue;
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values()).slice(0, 30);
}
