/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Puente limpio entre Team Prep y el Sandbox de Draftmaster.
 * Mantiene separadas las capas de información:
 *  1. Capacidad general del campeón (motor propio)
 *  2. Viabilidad estratégica en el draft (motor propio)
 *  3. Preferencia / experiencia personal y scouting de Team Prep (este módulo)
 *  4. Evidencia competitiva pro (capa independiente)
 *  5. Incertidumbre de información
 */

import { DraftSlot, DraftState, Role, Side } from '../types';
import { getChampionRoleProfile } from '../utils/championRoles';
import { buildRivalScoutingSignals, buildTeamRoleProfiles } from './poolIntelligence';
import { ROLES_ORDER, createId } from './storage';
import {
  ChampionPoolEntry,
  FearlessRoleSqueeze,
  MatchParticipant,
  MatchRecord,
  MatchRecordKind,
  MatchTag,
  MatchVerificationStatus,
  PlayerChampionProfile,
  PoolTier,
  RivalScoutingSignal,
  RosterPlayer,
  SandboxDecisionContext,
  SeriesGamePrep,
  SeriesPrep,
  TeamPrepWorkspaceState,
  TeamProfile,
} from './types';

export interface RolePoolAdvisory {
  role: Role;
  playerName: string | null;
  riotLinked: boolean;
  entries: ChampionPoolEntry[];
  hasUncertainty: boolean;
  uncertaintyReason?: string;
}

export interface FearlessLockRecord {
  championId: string;
  usedInGame: number;
  side: Side | 'BOTH';
}

export interface SandboxTeamPrepContext {
  ownTeam: TeamProfile | null;
  rivalTeam: TeamProfile | null;
  activeSeries: SeriesPrep | null;
  activeGame: SeriesGamePrep | null;
  fearlessLocked: FearlessLockRecord[];
  fearlessLockedSet: Set<string>;
  fearlessLockedLowerSet: Set<string>;
  ownRoleAdvisories: RolePoolAdvisory[];
  rivalRoleAdvisories: RolePoolAdvisory[];
  ownSqueezedRoles: FearlessRoleSqueeze[];
  rivalSqueezedRoles: FearlessRoleSqueeze[];
  evidenceBoundaryNote: string;
}

const TIER_PRIORITY: Record<PoolTier, number> = {
  SIGNATURE: 0,
  COMFORT: 1,
  FLEX: 2,
  SITUATIONAL: 3,
  LEARNING: 4,
};

function buildRoleAdvisories(team: TeamProfile | null): RolePoolAdvisory[] {
  return ROLES_ORDER.map((role) => {
    const players = team
      ? team.roster.filter((p) => p.position === role).sort((a, b) => Number(b.isStarter) - Number(a.isStarter))
      : [];
    const primary = players[0] || null;
    const entries = players
      .flatMap((p) => p.pool)
      .slice()
      .sort((a, b) => TIER_PRIORITY[a.tier] - TIER_PRIORITY[b.tier]);

    const riotLinked = Boolean(
      primary?.riotAccount &&
        (primary.riotAccount.status === 'LINKED' || primary.riotAccount.status === 'CLAIMED') &&
        primary.riotAccount.puuid
    );
    const hasSyncedRiotGames = entries.some((e) => Boolean(e.riotStats && e.riotStats.games > 0));
    const displayOrRiotName =
      primary?.displayName?.trim() ||
      (primary?.riotAccount?.gameName
        ? `${primary.riotAccount.gameName}${primary.riotAccount.tagLine ? `#${primary.riotAccount.tagLine}` : ''}`
        : null);

    let uncertaintyReason: string | undefined;
    if (!team) {
      uncertaintyReason = 'Sin equipo asignado en Team Prep.';
    } else if (!primary || !displayOrRiotName) {
      uncertaintyReason = `Sin jugador registrado para ${role}.`;
    } else if (entries.length === 0) {
      uncertaintyReason = `Pool vacío para ${displayOrRiotName}.`;
    } else if (!riotLinked) {
      uncertaintyReason = 'Solo registro manual (sin vínculo Riot PUUID).';
    } else if (!hasSyncedRiotGames) {
      uncertaintyReason = 'PUUID vinculado sin partidas recientes sincronizadas aún.';
    }

    return {
      role,
      playerName: displayOrRiotName,
      riotLinked,
      entries,
      hasUncertainty: Boolean(uncertaintyReason),
      uncertaintyReason,
    };
  });
}

export function getFearlessLockedChampions(
  series: SeriesPrep | null,
  currentGameNumber: number,
  matches: MatchRecord[] = []
): FearlessLockRecord[] {
  if (!series || series.mode !== 'FEARLESS' || series.bestOf <= 1 || currentGameNumber <= 1) {
    return [];
  }
  const byChamp = new Map<string, FearlessLockRecord>();

  const register = (champId: string, usedInGame: number, side: Side) => {
    const trimmed = (champId || '').trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    const existing = byChamp.get(key);
    if (!existing) {
      byChamp.set(key, { championId: trimmed, usedInGame, side });
    } else if (existing.side !== side) {
      existing.side = 'BOTH';
    }
  };

  series.games
    .filter((g) => g.gameNumber < currentGameNumber)
    .sort((a, b) => a.gameNumber - b.gameNumber)
    .forEach((g) => {
      if (g.sandboxSnapshot) {
        g.sandboxSnapshot.bluePicks.forEach((p) => {
          if (p.championId) register(p.championId, g.gameNumber, 'BLUE');
        });
        g.sandboxSnapshot.redPicks.forEach((p) => {
          if (p.championId) register(p.championId, g.gameNumber, 'RED');
        });
      }
      if (g.linkedMatchId) {
        const match = matches.find((m) => m.id === g.linkedMatchId);
        match?.participants.forEach((pt) => {
          if (pt.championId) register(pt.championId, g.gameNumber, pt.side);
        });
      }
    });

  return Array.from(byChamp.values());
}

function collectBoardTakenLowerSet(draft?: DraftState | null): Set<string> {
  const taken = new Set<string>();
  if (!draft) return taken;
  for (const id of draft.blueBans || []) if (id) taken.add(id.trim().toLowerCase());
  for (const id of draft.redBans || []) if (id) taken.add(id.trim().toLowerCase());
  for (const s of draft.bluePicks || []) if (s.championId) taken.add(s.championId.trim().toLowerCase());
  for (const s of draft.redPicks || []) if (s.championId) taken.add(s.championId.trim().toLowerCase());
  for (const id of draft.fearlessLockedIds || []) if (id) taken.add(id.trim().toLowerCase());
  return taken;
}

function collectOpenRolesForSide(draft: DraftState | null | undefined, side: Side): Set<Role> {
  if (!draft) return new Set(ROLES_ORDER);
  const picks = side === 'BLUE' ? draft.bluePicks : draft.redPicks;
  const filledConfirmed = new Set(
    picks.filter((p) => p.championId && p.isAssigned !== false && p.role).map((p) => p.role as Role)
  );
  const filledCount = picks.filter((p) => Boolean(p.championId)).length;
  if (filledCount >= 5) return new Set();
  return new Set(ROLES_ORDER.filter((r) => !filledConfirmed.has(r)));
}

export function computeFearlessRoleSqueezes(opts: {
  mode: SeriesPrep['mode'] | null;
  fearlessLockedLowerSet: Set<string>;
  boardTakenLowerSet?: Set<string>;
  openRoles?: Set<Role>;
  ownTopByRole?: Record<Role, PlayerChampionProfile[]>;
  rivalTopByRole?: Record<Role, RivalScoutingSignal[]>;
  team?: TeamProfile | null;
}): FearlessRoleSqueeze[] {
  if (opts.mode !== 'FEARLESS' || opts.fearlessLockedLowerSet.size === 0) return [];
  const boardTaken = opts.boardTakenLowerSet || new Set<string>();
  const squeezes: FearlessRoleSqueeze[] = [];

  for (const role of ROLES_ORDER) {
    if (opts.openRoles && !opts.openRoles.has(role)) continue;
    const starter = opts.team?.roster
      .filter((p) => p.position === role)
      .sort((a, b) => Number(b.isStarter) - Number(a.isStarter))[0];
    const playerName = starter?.displayName?.trim() || null;

    let provenIds: string[] = [];
    if (opts.ownTopByRole) {
      provenIds = (opts.ownTopByRole[role] || [])
        .filter(
          (p) =>
            (p.experienceBand === 'FREQUENT' || p.experienceBand === 'OCCASIONAL') &&
            !p.masteryOnlyWarning &&
            p.evidenceQuality !== 'MASTERY_ONLY_CAVEAT'
        )
        .map((p) => p.championId);
    } else if (opts.rivalTopByRole) {
      provenIds = (opts.rivalTopByRole[role] || [])
        .filter(
          (p) =>
            (p.experienceBand === 'FREQUENT' || p.experienceBand === 'OCCASIONAL') &&
            p.evidenceQuality !== 'MASTERY_ONLY_CAVEAT'
        )
        .map((p) => p.championId);
    }

    if (provenIds.length === 0) continue;
    const lockedProvenIds = provenIds.filter((id) => opts.fearlessLockedLowerSet.has(id.trim().toLowerCase()));
    if (lockedProvenIds.length === 0) continue;

    const remainingProvenIds = provenIds.filter((id) => {
      const low = id.trim().toLowerCase();
      return !opts.fearlessLockedLowerSet.has(low) && !boardTaken.has(low);
    });
    if (remainingProvenIds.length > 2) continue;

    const severity: FearlessRoleSqueeze['severity'] = remainingProvenIds.length <= 1 ? 'CRITICAL' : 'TIGHT';
    const label = playerName ? `${role} (${playerName})` : role;
    const remText =
      remainingProvenIds.length === 0
        ? 'sin opciones probadas disponibles'
        : remainingProvenIds.length === 1
        ? `solo queda ${remainingProvenIds[0]} en el pool probado`
        : `solo quedan ${remainingProvenIds.join(' y ')} en el pool probado`;
    squeezes.push({
      role,
      playerName,
      remainingProvenCount: remainingProvenIds.length,
      remainingProvenIds,
      lockedProvenIds,
      severity,
      note: `Fearless en ${label}: perdió ${lockedProvenIds.join(', ')} y ${remText}.`,
    });
  }

  return squeezes;
}

export function buildSandboxTeamPrepContext(
  workspace: TeamPrepWorkspaceState,
  draft?: DraftState | null,
  nowMs?: number
): SandboxTeamPrepContext {
  const activeSeries =
    workspace.series.find((s) => s.id === workspace.activeSeriesId) || null;

  const ownTeamId = activeSeries?.ownTeamId ?? workspace.activeOwnTeamId;
  const rivalTeamId = activeSeries?.rivalTeamId ?? workspace.activeRivalTeamId;

  const ownTeam = workspace.teams.find((t) => t.id === ownTeamId) || null;
  const rivalTeam = workspace.teams.find((t) => t.id === rivalTeamId) || null;

  const activeGame =
    activeSeries?.games.find((g) => g.gameNumber === workspace.activeGameNumber) ||
    activeSeries?.games[0] ||
    null;

  const fearlessLocked =
    activeSeries && activeGame
      ? getFearlessLockedChampions(activeSeries, activeGame.gameNumber, workspace.matches)
      : [];

  const fearlessLockedSet = new Set(fearlessLocked.map((f) => f.championId));
  const fearlessLockedLowerSet = new Set(fearlessLocked.map((f) => f.championId.toLowerCase()));
  for (const id of draft?.fearlessLockedIds || []) {
    if (id) {
      fearlessLockedSet.add(id);
      fearlessLockedLowerSet.add(id.toLowerCase());
    }
  }

  let ownSqueezedRoles: FearlessRoleSqueeze[] = [];
  let rivalSqueezedRoles: FearlessRoleSqueeze[] = [];
  if (activeSeries?.mode === 'FEARLESS' && fearlessLockedLowerSet.size > 0) {
    const ownBuilt = buildTeamRoleProfiles(ownTeam, workspace.matches, nowMs);
    const rivalBuilt = buildRivalScoutingSignals(rivalTeam, workspace.matches, nowMs);
    const boardTaken = collectBoardTakenLowerSet(draft);
    const ownSide: Side = draft?.playerSide || activeGame?.ourSide || 'BLUE';
    const rivalSide: Side = ownSide === 'BLUE' ? 'RED' : 'BLUE';
    ownSqueezedRoles = computeFearlessRoleSqueezes({
      mode: activeSeries.mode,
      fearlessLockedLowerSet,
      boardTakenLowerSet: boardTaken,
      openRoles: draft ? collectOpenRolesForSide(draft, ownSide) : undefined,
      ownTopByRole: ownBuilt.topByRole,
      team: ownTeam,
    });
    rivalSqueezedRoles = computeFearlessRoleSqueezes({
      mode: activeSeries.mode,
      fearlessLockedLowerSet,
      boardTakenLowerSet: boardTaken,
      openRoles: draft ? collectOpenRolesForSide(draft, rivalSide) : undefined,
      rivalTopByRole: rivalBuilt.topByRole,
      team: rivalTeam,
    });
  }

  return {
    ownTeam,
    rivalTeam,
    activeSeries,
    activeGame,
    fearlessLocked,
    fearlessLockedSet,
    fearlessLockedLowerSet,
    ownRoleAdvisories: buildRoleAdvisories(ownTeam),
    rivalRoleAdvisories: buildRoleAdvisories(rivalTeam),
    ownSqueezedRoles,
    rivalSqueezedRoles,
    evidenceBoundaryNote:
      'Preferencia personal y scouting local (separado de capacidad general del campeón y estadística pro).',
  };
}

function buildVirtualTeamFromSettings(fallback?: {
  preferredRoles?: Role[];
  comfortChampions?: string[];
}): TeamProfile | null {
  const comfort = (fallback?.comfortChampions || []).map((c) => c.trim()).filter(Boolean);
  if (comfort.length === 0) return null;
  const prefRoles = new Set<Role>(fallback?.preferredRoles || []);

  const roster: RosterPlayer[] = ROLES_ORDER.map((role) => {
    const pool: ChampionPoolEntry[] = [];
    for (const champId of comfort) {
      const prof = getChampionRoleProfile(champId);
      const covers =
        prof.plausibleRoles.includes(role) ||
        (prefRoles.has(role) && prof.primaryRole === role);
      if (!covers) continue;
      pool.push({
        id: `virt_${role}_${champId}`,
        championId: champId,
        primaryRole: prof.primaryRole,
        plausibleRoles: [...prof.plausibleRoles],
        tier: 'COMFORT',
        isFlex: prof.isFlex,
        updatedAt: '2026-01-01T00:00:00.000Z',
      });
    }
    return {
      id: `virtual_${role}`,
      displayName: `Preferencia ${role}`,
      position: role,
      isStarter: true,
      riotAccount: null,
      pool,
    };
  });

  if (!roster.some((p) => p.pool.length > 0)) return null;

  return {
    id: 'virtual_settings_team',
    name: 'Preferencias del Jugador',
    tag: 'PROP',
    sideType: 'OWN',
    region: 'LA2',
    members: [],
    invitations: [],
    roster,
    staff: [],
    notes: 'Respaldo automático desde Preferencias Tácticas (sin equipo activo en Team Prep).',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

export function buildSandboxDecisionContext(
  workspace: TeamPrepWorkspaceState,
  draft?: DraftState | null,
  nowMs?: number,
  opts: {
    masteryAware?: boolean;
    userSettingsFallback?: { preferredRoles?: Role[]; comfortChampions?: string[] };
  } = {}
): SandboxDecisionContext | undefined {
  const ctx = buildSandboxTeamPrepContext(workspace, draft, nowMs);
  const { ownTeam: rawOwnTeam, rivalTeam, activeSeries, activeGame, fearlessLocked } = ctx;
  const ownTeam = rawOwnTeam || (opts.masteryAware ? buildVirtualTeamFromSettings(opts.userSettingsFallback) : null);

  if (!ownTeam && !rivalTeam && !activeSeries) return undefined;

  const ownSide: Side = draft?.playerSide || activeGame?.ourSide || 'BLUE';
  const rivalSide: Side = ownSide === 'BLUE' ? 'RED' : 'BLUE';
  const ownBuilt = buildTeamRoleProfiles(ownTeam, workspace.matches, nowMs, { masteryAware: opts.masteryAware });
  const rivalBuilt = buildRivalScoutingSignals(rivalTeam, workspace.matches, nowMs);

  const hasOwnData = ROLES_ORDER.some((r) => ownBuilt.topByRole[r].length > 0);
  const hasRivalData = ROLES_ORDER.some((r) => rivalBuilt.topByRole[r].length > 0);

  const fearlessLockedIds = Array.from(
    new Set([
      ...fearlessLocked.map((f) => f.championId),
      ...((draft?.fearlessLockedIds || []).filter(Boolean)),
    ])
  );
  const fearlessLowerSet = new Set(fearlessLockedIds.map((id) => id.trim().toLowerCase()));
  const boardTaken = collectBoardTakenLowerSet(draft);
  const ownSqueezedRoles = computeFearlessRoleSqueezes({
    mode: activeSeries?.mode || null,
    fearlessLockedLowerSet: fearlessLowerSet,
    boardTakenLowerSet: boardTaken,
    openRoles: collectOpenRolesForSide(draft, ownSide),
    ownTopByRole: ownBuilt.topByRole,
    team: ownTeam,
  });
  const rivalSqueezedRoles = computeFearlessRoleSqueezes({
    mode: activeSeries?.mode || null,
    fearlessLockedLowerSet: fearlessLowerSet,
    boardTakenLowerSet: boardTaken,
    openRoles: collectOpenRolesForSide(draft, rivalSide),
    rivalTopByRole: rivalBuilt.topByRole,
    team: rivalTeam,
  });

  const fallbackSig = !rawOwnTeam && opts.userSettingsFallback
    ? {
        preferredRoles: [...(opts.userSettingsFallback.preferredRoles || [])].sort(),
        comfortChampions: [...(opts.userSettingsFallback.comfortChampions || [])].sort(),
      }
    : null;

  const signature = JSON.stringify({
    ownSide,
    ownTeamId: ownTeam?.id || null,
    ownUpdated: ownTeam?.updatedAt || null,
    rivalTeamId: rivalTeam?.id || null,
    rivalUpdated: rivalTeam?.updatedAt || null,
    seriesId: activeSeries?.id || null,
    gameNumber: activeGame?.gameNumber || null,
    mode: activeSeries?.mode || null,
    fearlessLockedIds: [...fearlessLockedIds].sort(),
    masteryAware: Boolean(opts.masteryAware),
    fallbackSig,
    playedMatchesCount: workspace.matches.filter((m) => m.recordKind === 'PLAYED_MATCH').length,
  });

  return {
    ownSide,
    ownTeamName: ownTeam?.name || null,
    rivalTeamName: rivalTeam?.name || null,
    seriesTitle: activeSeries?.title || null,
    gameNumber: activeGame?.gameNumber || null,
    mode: activeSeries?.mode || null,
    fearlessLockedIds,
    masteryAware: Boolean(opts.masteryAware),
    hasOwnData,
    hasRivalData,
    ownPlayersKnownCount: ownBuilt.playersKnownCount,
    rivalPlayersKnownCount: rivalBuilt.playersKnownCount,
    rivalLineupUncertainty: rivalBuilt.lineupUncertainty,
    rivalUncertaintyNotes: rivalBuilt.uncertaintyNotes,
    ownRoleProfiles: ownBuilt.byRole,
    ownTopChampionsByRole: ownBuilt.topByRole,
    rivalScoutingByRole: rivalBuilt.byRole,
    rivalTopCandidatesByRole: rivalBuilt.topByRole,
    ownSqueezedRoles,
    rivalSqueezedRoles,
    signature,
  };
}

export function createEmptyDraftForSide(ourSide: Side = 'BLUE'): DraftState {
  return {
    bluePicks: ROLES_ORDER.map((role) => ({
      championId: null,
      role,
      isAssigned: false,
    })),
    redPicks: ROLES_ORDER.map((role) => ({
      championId: null,
      role,
      isAssigned: false,
    })),
    blueBans: ['', '', '', '', ''],
    redBans: ['', '', '', '', ''],
    turnIndex: 0,
    playerSide: ourSide,
  };
}

export function seriesGameToDraftState(
  game: SeriesGamePrep,
  fearlessLockedIds: string[] = []
): DraftState {
  if (game.sandboxSnapshot) {
    const padBans = (bans: string[]) => {
      const next = [...(bans || [])].slice(0, 5);
      while (next.length < 5) next.push('');
      return next;
    };
    const normalizePicks = (slots: DraftSlot[]): DraftSlot[] =>
      ROLES_ORDER.map((role) => {
        const match = slots.find((s) => s.role === role);
        return match
          ? { ...match, role }
          : { championId: null, role, isAssigned: false };
      });
    return {
      bluePicks: normalizePicks(game.sandboxSnapshot.bluePicks),
      redPicks: normalizePicks(game.sandboxSnapshot.redPicks),
      blueBans: padBans(game.sandboxSnapshot.blueBans),
      redBans: padBans(game.sandboxSnapshot.redBans),
      turnIndex: 0,
      playerSide: game.ourSide,
      ...(fearlessLockedIds.length ? { fearlessLockedIds } : {}),
    };
  }

  const base = createEmptyDraftForSide(game.ourSide);
  const lockedLower = new Set(fearlessLockedIds.map((id) => id.toLowerCase()));
  const padFromPlanned = (planned: string[]) => {
    const out = ['', '', '', '', ''];
    planned
      .filter((id) => id && !lockedLower.has(id.toLowerCase()))
      .slice(0, 5)
      .forEach((id, idx) => {
        out[idx] = id;
      });
    return out;
  };
  base.blueBans = padFromPlanned(game.plannedBansBlue);
  base.redBans = padFromPlanned(game.plannedBansRed);
  if (fearlessLockedIds.length) {
    base.fearlessLockedIds = [...fearlessLockedIds];
  }
  return base;
}

export function syncDraftSnapshotToWorkspace(
  workspace: TeamPrepWorkspaceState,
  draft: DraftState
): TeamPrepWorkspaceState {
  if (!workspace.activeSeriesId) return workspace;
  const seriesIdx = workspace.series.findIndex((s) => s.id === workspace.activeSeriesId);
  if (seriesIdx < 0) return workspace;
  const targetSeries = workspace.series[seriesIdx];
  const gameIdx = targetSeries.games.findIndex((g) => g.gameNumber === workspace.activeGameNumber);
  if (gameIdx < 0) return workspace;
  const game = targetSeries.games[gameIdx];

  const nextSnapshot = {
    bluePicks: draft.bluePicks.map((p) => ({ ...p })),
    redPicks: draft.redPicks.map((p) => ({ ...p })),
    blueBans: draft.blueBans.filter(Boolean),
    redBans: draft.redBans.filter(Boolean),
  };

  const prevSig = game.sandboxSnapshot ? JSON.stringify(game.sandboxSnapshot) : '';
  const nextSig = JSON.stringify(nextSnapshot);
  if (prevSig === nextSig && game.ourSide === draft.playerSide) {
    return workspace;
  }

  const nextGames = targetSeries.games.map((g, idx) =>
    idx === gameIdx
      ? {
          ...g,
          ourSide: draft.playerSide,
          sandboxSnapshot: nextSnapshot,
        }
      : g
  );
  const nextSeries = workspace.series.map((s, idx) =>
    idx === seriesIdx
      ? {
          ...s,
          games: nextGames,
          updatedAt: new Date().toISOString(),
        }
      : s
  );

  return {
    ...workspace,
    series: nextSeries,
  };
}

export function buildDraftSignature(draft: DraftState): string {
  const normList = (arr: (string | null | undefined)[]) =>
    arr.filter(Boolean).map((x) => x!.trim().toLowerCase());
  const normPicks = (slots: DraftSlot[]) =>
    slots
      .filter((s) => Boolean(s.championId))
      .map((s) => `${s.role || '?'}:${s.championId!.trim().toLowerCase()}`)
      .sort()
      .join(',');
  return [
    `side:${draft.playerSide}`,
    `bp:${normPicks(draft.bluePicks)}`,
    `rp:${normPicks(draft.redPicks)}`,
    `bb:${normList(draft.blueBans).join(',')}`,
    `rb:${normList(draft.redBans).join(',')}`,
  ].join('|');
}

export function draftStateToMatchRecord(
  draft: DraftState,
  opts: {
    ownTeam: TeamProfile | null;
    rivalTeam: TeamProfile | null;
    series: SeriesPrep | null;
    gameNumber?: number | null;
    result?: MatchRecord['result'];
    tag?: MatchTag;
    notes?: string;
    durationSec?: number | null;
    sandboxSessionId?: string | null;
    recordKind?: MatchRecordKind;
    verificationStatus?: MatchVerificationStatus;
    existingId?: string;
  }
): MatchRecord {
  const ownSide = draft.playerSide;
  const blueTeamName =
    ownSide === 'BLUE'
      ? opts.ownTeam?.name || 'Equipo Azul'
      : opts.rivalTeam?.name || 'Equipo Azul';
  const redTeamName =
    ownSide === 'RED'
      ? opts.ownTeam?.name || 'Equipo Rojo'
      : opts.rivalTeam?.name || 'Equipo Rojo';

  // Solo se atribuye un jugador del roster a un slot con rol confirmado; un rol hipotético no identifica al jugador.
  const resolvePlayerName = (side: Side, role: Role, confirmed: boolean): string => {
    if (!confirmed) return `${side === 'BLUE' ? 'Azul' : 'Rojo'} ${role}`;
    const team = side === ownSide ? opts.ownTeam : opts.rivalTeam;
    const starter = team?.roster.find((p) => p.position === role && p.isStarter);
    return starter?.displayName?.trim() || `${side === 'BLUE' ? 'Azul' : 'Rojo'} ${role}`;
  };

  const participants: MatchParticipant[] = [];
  draft.bluePicks.forEach((slot) => {
    if (slot.championId && slot.role) {
      participants.push({
        side: 'BLUE',
        role: slot.role,
        playerName: resolvePlayerName('BLUE', slot.role, Boolean(slot.isAssigned)),
        championId: slot.championId,
        kills: null,
        deaths: null,
        assists: null,
      });
    }
  });
  draft.redPicks.forEach((slot) => {
    if (slot.championId && slot.role) {
      participants.push({
        side: 'RED',
        role: slot.role,
        playerName: resolvePlayerName('RED', slot.role, Boolean(slot.isAssigned)),
        championId: slot.championId,
        kills: null,
        deaths: null,
        assists: null,
      });
    }
  });

  const resolvedResult = opts.result || 'UNKNOWN';
  const recordKind: MatchRecordKind =
    opts.recordKind || (resolvedResult === 'UNKNOWN' ? 'SAVED_DRAFT' : 'PLAYED_MATCH');
  const verificationStatus: MatchVerificationStatus =
    opts.verificationStatus ||
    (recordKind === 'SAVED_DRAFT' ? 'DRAFT_ONLY' : 'PARTIAL_DATA'); // el sandbox nunca aporta KDA: no puede ser 'VERIFIED_STATS'

  return {
    id: opts.existingId || createId('match_sbx'),
    date: new Date().toISOString().slice(0, 10),
    tag: opts.tag || 'Scrim',
    source: 'SANDBOX_DRAFT',
    recordKind,
    verificationStatus,
    result: resolvedResult,
    blueTeamName,
    redTeamName,
    ownSide,
    durationSec: opts.durationSec ?? null,
    participants,
    blueBans: draft.blueBans.filter(Boolean),
    redBans: draft.redBans.filter(Boolean),
    seriesId: opts.series?.id ?? null,
    gameNumber: opts.gameNumber ?? null,
    sandboxSessionId: opts.sandboxSessionId ?? null,
    draftSignature: buildDraftSignature(draft),
    updatedAt: new Date().toISOString(),
    notes: opts.notes?.trim() || undefined,
    roflMeta: null,
  };
}

export function upsertSandboxDraftToHistory(
  workspace: TeamPrepWorkspaceState,
  draft: DraftState,
  opts: {
    sandboxSessionId: string;
    tag?: MatchTag;
    notes?: string;
  }
): { workspace: TeamPrepWorkspaceState; record: MatchRecord; updatedExisting: boolean } {
  const ctx = buildSandboxTeamPrepContext(workspace);
  const sig = buildDraftSignature(draft);

  const existing = workspace.matches.find((m) => {
    if (m.recordKind !== 'SAVED_DRAFT') return false;
    if (opts.sandboxSessionId && m.sandboxSessionId === opts.sandboxSessionId) return true;
    if (ctx.activeSeries && ctx.activeGame) {
      return (
        m.seriesId === ctx.activeSeries.id &&
        m.gameNumber === ctx.activeGame.gameNumber
      );
    }
    return m.draftSignature === sig;
  });

  const record = draftStateToMatchRecord(draft, {
    ownTeam: ctx.ownTeam,
    rivalTeam: ctx.rivalTeam,
    series: ctx.activeSeries,
    gameNumber: ctx.activeGame?.gameNumber ?? null,
    tag: opts.tag || existing?.tag || 'Scrim',
    result: 'UNKNOWN',
    notes: opts.notes ?? existing?.notes,
    sandboxSessionId: opts.sandboxSessionId,
    recordKind: 'SAVED_DRAFT',
    verificationStatus: 'DRAFT_ONLY',
    existingId: existing?.id,
  });

  const nextMatches = existing
    ? workspace.matches.map((m) => (m.id === existing.id ? record : m))
    : [record, ...workspace.matches];

  return {
    workspace: {
      ...workspace,
      matches: nextMatches,
    },
    record,
    updatedExisting: Boolean(existing),
  };
}

export function promoteSavedDraftToPlayedMatch(
  workspace: TeamPrepWorkspaceState,
  matchId: string,
  opts: {
    result: 'WIN' | 'LOSS';
    tag?: MatchTag;
    durationSec?: number | null;
    notes?: string;
  }
): TeamPrepWorkspaceState {
  const nextMatches = workspace.matches.map((m) => {
    if (m.id !== matchId) return m;
    const durationSec = opts.durationSec ?? m.durationSec ?? null;
    const verificationStatus: MatchVerificationStatus =
      durationSec && m.participants.some((p) => p.kills !== null && p.kills !== undefined)
        ? 'VERIFIED_STATS'
        : 'PARTIAL_DATA';
    return {
      ...m,
      recordKind: 'PLAYED_MATCH' as const,
      verificationStatus,
      result: opts.result,
      tag: opts.tag || m.tag,
      durationSec,
      notes: opts.notes !== undefined ? opts.notes : m.notes,
      updatedAt: new Date().toISOString(),
    };
  });

  return {
    ...workspace,
    matches: nextMatches,
  };
}
