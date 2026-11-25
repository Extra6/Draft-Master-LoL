/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Agregación determinista de estadísticas de Team Prep a partir de:
 *  - Champion pools cargados manualmente (con separación estricta de stats Riot si existen)
 *  - Partidas reales registradas en Match History
 *  - Comparación de scouting equipo vs equipo
 * Nunca inventa datos ni rellena winrates sintéticos cuando n = 0.
 */

import { Role } from '../types';
import { ROLES_ORDER } from './storage';
import {
  ChampionPoolEntry,
  MatchRecord,
  PoolTier,
  TeamPrepWorkspaceState,
  TeamProfile,
} from './types';

export interface PoolChampionStatRow {
  championId: string;
  playersCount: number;
  playerNames: string[];
  roles: Role[];
  highestTier: PoolTier;
  isFlexInTeam: boolean;
  loggedGames: number;
  loggedWins: number;
  loggedLosses: number;
  winRatePct: number | null;
  riotGamesTotal: number | null;
}

export interface ScoutingRoleComparison {
  role: Role;
  ownPlayerName: string | null;
  rivalPlayerName: string | null;
  ownPool: ChampionPoolEntry[];
  rivalPool: ChampionPoolEntry[];
  contestedChampions: string[];
  rivalPriorityChampions: string[];
}

export interface MatchChampionSummary {
  championId: string;
  picks: number;
  bans: number;
  wins: number;
  losses: number;
  unknownResult: number;
  winRatePct: number | null;
}

export interface WorkspaceMatchSummary {
  totalMatches: number;
  playedMatchesCount: number;
  savedDraftsCount: number;
  importedReplaysCount: number;
  verifiedMatchesCount: number;
  partialMatchesCount: number;
  decidedMatches: number;
  wins: number;
  losses: number;
  winRatePct: number | null;
  scrimCount: number;
  officialCount: number;
  untaggedCount: number;
  roflUnparsedCount: number;
  byChampion: MatchChampionSummary[];
}

const TIER_RANK: Record<PoolTier, number> = {
  SIGNATURE: 0,
  COMFORT: 1,
  FLEX: 2,
  SITUATIONAL: 3,
  LEARNING: 4,
};

export function aggregateTeamPoolStats(
  team: TeamProfile | null,
  matches: MatchRecord[]
): PoolChampionStatRow[] {
  if (!team) return [];

  const map = new Map<
    string,
    {
      playerNames: Set<string>;
      roles: Set<Role>;
      highestTier: PoolTier;
      isFlex: boolean;
      riotGames: number;
      hasAnyRiotStats: boolean;
    }
  >();

  team.roster.forEach((player) => {
    const label = player.displayName.trim() || player.position;
    player.pool.forEach((entry) => {
      const curr = map.get(entry.championId) || {
        playerNames: new Set<string>(),
        roles: new Set<Role>(),
        highestTier: entry.tier,
        isFlex: entry.isFlex || entry.plausibleRoles.length > 1,
        riotGames: 0,
        hasAnyRiotStats: false,
      };
      curr.playerNames.add(label);
      entry.plausibleRoles.forEach((r) => curr.roles.add(r));
      curr.roles.add(entry.primaryRole);
      if (TIER_RANK[entry.tier] < TIER_RANK[curr.highestTier]) {
        curr.highestTier = entry.tier;
      }
      if (entry.isFlex || entry.plausibleRoles.length > 1 || curr.roles.size > 1) {
        curr.isFlex = true;
      }
      if (entry.riotStats) {
        curr.hasAnyRiotStats = true;
        curr.riotGames += entry.riotStats.games;
      }
      map.set(entry.championId, curr);
    });
  });

  // Solo contar partidas realmente jugadas (nunca borradores de planificación ni .rofl sin parsear)
  const playedMatches = matches.filter((m) => m.recordKind === 'PLAYED_MATCH');
  const loggedMap = new Map<string, { games: number; wins: number; losses: number }>();
  playedMatches.forEach((m) => {
    const relevantParticipants = m.participants.filter((p) => {
      if (m.ownSide) return team.sideType === 'OWN' ? p.side === m.ownSide : p.side !== m.ownSide;
      const targetName = p.side === 'BLUE' ? m.blueTeamName : m.redTeamName;
      return targetName.toLowerCase() === team.name.toLowerCase();
    });

    relevantParticipants.forEach((p) => {
      const curr = loggedMap.get(p.championId) || { games: 0, wins: 0, losses: 0 };
      curr.games += 1;
      if (m.result === 'WIN') curr.wins += 1;
      else if (m.result === 'LOSS') curr.losses += 1;
      loggedMap.set(p.championId, curr);
    });
  });

  return Array.from(map.entries())
    .map(([championId, info]) => {
      const logged = loggedMap.get(championId) || { games: 0, wins: 0, losses: 0 };
      const decided = logged.wins + logged.losses;
      return {
        championId,
        playersCount: info.playerNames.size,
        playerNames: Array.from(info.playerNames),
        roles: Array.from(info.roles),
        highestTier: info.highestTier,
        isFlexInTeam: info.isFlex,
        loggedGames: logged.games,
        loggedWins: logged.wins,
        loggedLosses: logged.losses,
        winRatePct: decided > 0 ? Math.round((logged.wins / decided) * 100) : null,
        riotGamesTotal: info.hasAnyRiotStats ? info.riotGames : null,
      };
    })
    .sort((a, b) => {
      const tierDiff = TIER_RANK[a.highestTier] - TIER_RANK[b.highestTier];
      if (tierDiff !== 0) return tierDiff;
      return b.loggedGames - a.loggedGames;
    });
}

export function buildScoutingComparison(
  ownTeam: TeamProfile | null,
  rivalTeam: TeamProfile | null
): ScoutingRoleComparison[] {
  return ROLES_ORDER.map((role) => {
    const ownPlayer = ownTeam?.roster.find((p) => p.position === role && p.isStarter) || null;
    const rivalPlayer = rivalTeam?.roster.find((p) => p.position === role && p.isStarter) || null;
    const ownPool = (ownPlayer?.pool || []).slice().sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier]);
    const rivalPool = (rivalPlayer?.pool || []).slice().sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier]);

    const ownSet = new Set(ownPool.map((e) => e.championId));
    const contestedChampions = rivalPool
      .filter((e) => ownSet.has(e.championId))
      .map((e) => e.championId);
    const rivalPriorityChampions = rivalPool
      .filter((e) => e.tier === 'SIGNATURE' || e.tier === 'COMFORT')
      .map((e) => e.championId);

    return {
      role,
      ownPlayerName: ownPlayer?.displayName?.trim() || null,
      rivalPlayerName: rivalPlayer?.displayName?.trim() || null,
      ownPool,
      rivalPool,
      contestedChampions,
      rivalPriorityChampions,
    };
  });
}

export function aggregateMatchHistoryStats(
  workspace: TeamPrepWorkspaceState
): WorkspaceMatchSummary {
  const matches = workspace.matches;
  let wins = 0;
  let losses = 0;
  let scrimCount = 0;
  let officialCount = 0;
  let untaggedCount = 0;
  let roflUnparsedCount = 0;
  let playedMatchesCount = 0;
  let savedDraftsCount = 0;
  let importedReplaysCount = 0;
  let verifiedMatchesCount = 0;
  let partialMatchesCount = 0;

  const champMap = new Map<
    string,
    { picks: number; bans: number; wins: number; losses: number; unknownResult: number }
  >();

  const ensureChamp = (id: string) => {
    let row = champMap.get(id);
    if (!row) {
      row = { picks: 0, bans: 0, wins: 0, losses: 0, unknownResult: 0 };
      champMap.set(id, row);
    }
    return row;
  };

  matches.forEach((m) => {
    if (m.recordKind === 'SAVED_DRAFT') {
      savedDraftsCount++;
      return;
    }
    if (m.recordKind === 'IMPORTED_REPLAY' || m.source === 'ROFL_METADATA_ONLY') {
      importedReplaysCount++;
      roflUnparsedCount++;
      return;
    }

    // Solo PLAYED_MATCH entra en estadísticas competitivas
    playedMatchesCount++;
    if (m.verificationStatus === 'VERIFIED_STATS') verifiedMatchesCount++;
    else partialMatchesCount++;

    if (m.result === 'WIN') wins++;
    else if (m.result === 'LOSS') losses++;

    if (m.tag === 'Scrim') scrimCount++;
    else if (m.tag === 'Official') officialCount++;
    else untaggedCount++;

    m.participants.forEach((p) => {
      if (!p.championId) return;
      const row = ensureChamp(p.championId);
      row.picks += 1;
      const participantWon =
        m.result === 'UNKNOWN'
          ? null
          : m.ownSide
            ? (p.side === m.ownSide && m.result === 'WIN') ||
              (p.side !== m.ownSide && m.result === 'LOSS')
            : m.result === 'WIN';
      if (participantWon === true) row.wins += 1;
      else if (participantWon === false) row.losses += 1;
      else row.unknownResult += 1;
    });

    [...m.blueBans, ...m.redBans].forEach((b) => {
      if (!b) return;
      ensureChamp(b).bans += 1;
    });
  });

  const decidedMatches = wins + losses;
  const byChampion: MatchChampionSummary[] = Array.from(champMap.entries())
    .map(([championId, row]) => {
      const decided = row.wins + row.losses;
      return {
        championId,
        picks: row.picks,
        bans: row.bans,
        wins: row.wins,
        losses: row.losses,
        unknownResult: row.unknownResult,
        winRatePct: decided > 0 ? Math.round((row.wins / decided) * 100) : null,
      };
    })
    .sort((a, b) => b.picks + b.bans - (a.picks + a.bans));

  return {
    totalMatches: playedMatchesCount,
    playedMatchesCount,
    savedDraftsCount,
    importedReplaysCount,
    verifiedMatchesCount,
    partialMatchesCount,
    decidedMatches,
    wins,
    losses,
    winRatePct: decidedMatches > 0 ? Math.round((wins / decidedMatches) * 100) : null,
    scrimCount,
    officialCount,
    untaggedCount,
    roflUnparsedCount,
    byChampion,
  };
}
