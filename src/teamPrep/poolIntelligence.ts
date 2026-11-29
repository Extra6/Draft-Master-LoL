/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Inteligencia real de Champion Pools y Scouting Rival para Draftmaster.
 *
 * Reglas estrictas:
 *  1. Solo cuenta partidas realmente jugadas (recordKind === 'PLAYED_MATCH') + Riot stats reales.
 *     Nunca mezcla drafts guardados (SAVED_DRAFT) ni archivos .rofl sin parsear (IMPORTED_REPLAY).
 *  2. Nunca equipara puntos de maestría por sí solos (games === 0) con competencia real.
 *  3. Nunca trata winrates de muestra pequeña (n < 5) como evidencia sólida.
 *  4. Clasifica explícitamente en: FREQUENT | OCCASIONAL | INSUFFICIENT | NO_DATA.
 *  5. Mantiene acotado el ajuste de preparación personal para que no anule la viabilidad
 *     estructural ni las dependencias reales del draft.
 *  6. Modela al rival como señales probabilísticas ponderadas con incertidumbre explícita,
 *     nunca como certezas deterministas.
 */

import { Role } from '../types';
import { ROLES_ORDER } from './storage';
import { getChampionRoleProfile } from '../utils/championRoles';
import {
  ChampionPoolEntry,
  MatchRecord,
  PlayerChampionProfile,
  PlayerExperienceBand,
  PoolEvidenceQuality,
  PoolTier,
  RivalScoutingSignal,
  RosterPlayer,
  TeamProfile,
} from './types';

const normId = (id: string) => id.trim().toLowerCase();

const MANUAL_TIER_BASE: Record<PoolTier, number> = {
  SIGNATURE: 1.15,
  COMFORT: 0.8,
  FLEX: 0.75,
  SITUATIONAL: 0.35,
  LEARNING: 0.0,
};

interface AggregatedLocalChampStats {
  games: number;
  wins: number;
  losses: number;
  byRole: Partial<Record<Role, number>>;
  latestDate: string | null;
}

function collectPlayedMatchStatsForTeam(
  team: TeamProfile | null,
  matches: MatchRecord[]
): Map<string, Map<string, AggregatedLocalChampStats>> {
  // Map<playerOrRoleKey, Map<normChampId, stats>>
  const out = new Map<string, Map<string, AggregatedLocalChampStats>>();
  if (!team) return out;

  const playedMatches = matches.filter((m) => m.recordKind === 'PLAYED_MATCH');
  // Deduplicación por procedencia: si Riot API ya contó una partida (matchIds) para ese jugador, el registro local
  // con el mismo riotMatchId no se suma otra vez a ese jugador. Clave exacta: sin heurísticas que descarten registros legítimos.
  const riotIdsByName = new Map<string, Set<string>>();
  const riotIdsByRole = new Map<Role, Set<string>>();
  for (const pl of team.roster) {
    const ids = new Set<string>();
    pl.pool.forEach((e) => e.riotStats?.matchIds?.forEach((id) => ids.add(id)));
    if (!ids.size) continue;
    if (pl.displayName.trim()) riotIdsByName.set(pl.displayName.trim().toLowerCase(), ids);
    if (pl.isStarter) riotIdsByRole.set(pl.position, ids);
  }
  const coveredByRiot = (m: MatchRecord, p: { role: Role; playerName?: string | null }): boolean => {
    if (!m.riotMatchId) return false;
    const n = p.playerName?.trim().toLowerCase();
    const namedInRoster = Boolean(n && team.roster.some((pl) => pl.displayName.trim().toLowerCase() === n));
    const ids = namedInRoster ? riotIdsByName.get(n as string) : riotIdsByRole.get(p.role);
    return Boolean(ids && ids.has(m.riotMatchId));
  };
  for (const m of playedMatches) {
    const relevant = m.participants.filter((p) => {
      if (m.ownSide) return team.sideType === 'OWN' ? p.side === m.ownSide : p.side !== m.ownSide;
      const teamName = p.side === 'BLUE' ? m.blueTeamName : m.redTeamName;
      return teamName.trim().toLowerCase() === team.name.trim().toLowerCase();
    });

    for (const p of relevant) {
      if (!p.championId) continue;
      if (coveredByRiot(m, p)) continue;
      const cid = normId(p.championId);
      const pName = p.playerName?.trim().toLowerCase() || '';
      const generic = !pName || /^(azul|rojo|blue|red)\b/.test(pName);
      const starterName = getStarterForRole(team, p.role)?.displayName?.trim().toLowerCase() || '';
      const keys: string[] = [];
      // Clave por rol solo si no se puede atribuir a otra persona: jugador anónimo/genérico, titular sin nombre,
      // o el propio titular. Un suplente con nombre propio no contamina el historial del titular.
      if (generic || !starterName || pName === starterName) keys.push(`role:${p.role}`);
      if (!generic) keys.push(`name:${pName}`);

      const won =
        m.result === 'UNKNOWN'
          ? null
          : m.ownSide
            ? (p.side === m.ownSide && m.result === 'WIN') ||
              (p.side !== m.ownSide && m.result === 'LOSS')
            : m.result === 'WIN';

      for (const k of keys) {
        let cmap = out.get(k);
        if (!cmap) {
          cmap = new Map();
          out.set(k, cmap);
        }
        const curr = cmap.get(cid) || {
          games: 0,
          wins: 0,
          losses: 0,
          byRole: {},
          latestDate: null,
        };
        curr.games += 1;
        if (won === true) curr.wins += 1;
        else if (won === false) curr.losses += 1;
        curr.byRole[p.role] = (curr.byRole[p.role] || 0) + 1;
        if (m.date && (!curr.latestDate || m.date > curr.latestDate)) {
          curr.latestDate = m.date;
        }
        cmap.set(cid, curr);
      }
    }
  }
  return out;
}

function daysBetween(isoOrDate: string | null | undefined, nowMs: number): number | null {
  if (!isoOrDate) return null;
  const parsed = Date.parse(isoOrDate);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, Math.floor((nowMs - parsed) / (1000 * 60 * 60 * 24)));
}

function recencyMultiplier(days: number | null): number {
  if (days === null) return 0.78; // Manual sin fecha reciente comprobable: neutral conservador
  if (days <= 21) return 1.0;
  if (days <= 60) return 0.88;
  if (days <= 120) return 0.68;
  return 0.45;
}

function getStarterForRole(team: TeamProfile | null, role: Role): RosterPlayer | null {
  if (!team) return null;
  const candidates = team.roster
    .filter((p) => p.position === role)
    .sort((a, b) => Number(b.isStarter) - Number(a.isStarter));
  return candidates[0] || null;
}

function playerTotalPoolGames(
  player: RosterPlayer | null,
  localRoleMap: Map<string, AggregatedLocalChampStats> | undefined
): number {
  let total = 0;
  const counted = new Set<string>();
  if (player) {
    for (const e of player.pool) {
      const cid = normId(e.championId);
      counted.add(cid);
      const local = localRoleMap?.get(cid)?.games || 0;
      const riot = e.riotStats?.games || 0;
      total += riot + local;
    }
  }
  if (localRoleMap) {
    for (const [cid, st] of localRoleMap.entries()) {
      if (!counted.has(cid)) total += st.games;
    }
  }
  return total;
}

export interface MasteryInput {
  points: number;
  level: number | null;
  lastPlayTime: string | null;
}

const MASTERY_MIN_POINTS = 40_000;
const MASTERY_MAX_DELTA = 0.75;

/**
 * Bono de maestría acotado [0, 0.75]. Escalonado por puntos (la maestría acumulada es un indicio de familiaridad, no de
 * rendimiento actual), atenuado por recencia de la última partida y a la mitad si ya hay partidas reales registradas
 * (la experiencia ya pesa en prepDelta: no se cuenta dos veces).
 */
export function masteryBonusFor(
  points: number,
  lastPlayTime: string | null,
  gamesCount: number,
  nowMs: number
): { delta: number; days: number | null } {
  const days = daysBetween(lastPlayTime, nowMs);
  if (!Number.isFinite(points) || points < MASTERY_MIN_POINTS) return { delta: 0, days };
  const tier = points >= 250_000 ? 0.75 : points >= 100_000 ? 0.5 : 0.25;
  // La maestría de por vida NO define el pool: las partidas recientes mandan. Sin práctica reciente, el bono se achica;
  // con partidas reales ya contadas en prepDelta, la maestría casi no suma (no se cuenta dos veces).
  const recency = days === null ? 0.5 : days <= 90 ? 1 : days <= 365 ? 0.6 : 0.35;
  const exp = gamesCount >= 5 ? 0.4 : gamesCount >= 2 ? 0.7 : 1;
  return { delta: Math.round(Math.min(MASTERY_MAX_DELTA, tier * recency * exp) * 100) / 100, days };
}

export function evaluatePlayerChampionProfile(opts: {
  championId: string;
  role: Role;
  player: RosterPlayer | null;
  entry: ChampionPoolEntry | null;
  localStats: AggregatedLocalChampStats | null;
  totalPoolGames: number;
  nowMs?: number;
  mastery?: MasteryInput | null;
  /** El jugador declaró este rol como flex de su posición: no se lo trata como "fuera de rol" por no ser su principal. */
  playerFlexesRole?: boolean;
}): PlayerChampionProfile {
  const { championId, role, player, entry, localStats, totalPoolGames } = opts;
  const nowMs = opts.nowMs ?? Date.now();
  const playerName = player?.displayName?.trim() || null;

  const riotGames = entry?.riotStats?.games ?? 0;
  const riotWins = entry?.riotStats?.wins ?? 0;
  const riotLosses = entry?.riotStats?.losses ?? 0;
  const masteryPoints = opts.mastery?.points ?? entry?.riotStats?.masteryPoints ?? 0;
  const masteryLevel = opts.mastery?.level ?? entry?.riotStats?.masteryLevel ?? null;
  const masteryLastPlay = opts.mastery?.lastPlayTime ?? entry?.riotStats?.lastPlayedAt ?? null;

  // Fuente externa (op.gg, etc.): no se suma a Riot (podrían ser las mismas partidas); solo aporta el excedente.
  const ext = entry?.externalStats;
  const extGames = Math.max(0, (ext?.games ?? 0) - riotGames);
  const extWins = Math.max(0, (ext?.wins ?? 0) - riotWins);
  const extLosses = Math.max(0, (ext?.losses ?? 0) - riotLosses);

  const localGames = (localStats?.games ?? 0) + extGames;
  const localWins = (localStats?.wins ?? 0) + extWins;
  const localLosses = (localStats?.losses ?? 0) + extLosses;

  const gamesCount = riotGames + localGames;
  const wins = riotWins + localWins;
  const losses = riotLosses + localLosses;
  const decided = wins + losses;
  const winRatePct = decided > 0 ? Math.round((wins / decided) * 100) : null;

  // Regla estricta: maestría alta sin partidas reales NUNCA equivale a competencia actual
  const masteryOnlyWarning = Boolean((entry?.riotStats || opts.mastery) && riotGames === 0 && localGames === 0 && masteryPoints > 0);
  // Regla estricta: n < 5 nunca se toma como evidencia sólida de rendimiento
  const smallSampleWinRate = gamesCount > 0 && gamesCount < 5;

  const relativePoolShare =
    totalPoolGames > 0 && gamesCount > 0 ? Math.min(1, gamesCount / totalPoolGames) : 0;

  const latestRef =
    entry?.riotStats?.lastPlayedAt ||
    (localStats?.latestDate && (!entry?.riotStats?.syncedAt || localStats.latestDate > entry.riotStats.syncedAt)
      ? localStats.latestDate
      : entry?.riotStats?.syncedAt) ||
    null;
  const daysSinceLastPlayed = daysBetween(latestRef, nowMs);
  const recencyFactor = recencyMultiplier(daysSinceLastPlayed);

  const isPrimaryRole = entry
    ? entry.primaryRole === role || (player?.position === role && entry.plausibleRoles.includes(role))
    : player?.position === role;
  const isFlex = Boolean(entry && (entry.isFlex || entry.plausibleRoles.length > 1));

  // Si no está en el pool ni tiene partidas jugadas en ese rol/jugador -> NO_DATA
  if (!entry && gamesCount === 0 && !(opts.mastery && opts.mastery.points > 0)) {
    return {
      championId,
      role,
      playerName,
      experienceBand: 'NO_DATA',
      evidenceQuality: 'NONE',
      gamesCount: 0,
      wins: 0,
      losses: 0,
      winRatePct: null,
      smallSampleWinRate: false,
      relativePoolShare: 0,
      recencyFactor: 0.78,
      daysSinceLastPlayed: null,
      masteryOnlyWarning: false,
      isPrimaryRole: false,
      isFlex: false,
      manualTier: null,
      prepDelta: 0,
      reason: playerName
        ? `Sin datos de ${championId} en el pool ni historial de ${playerName} (${role}).`
        : `Sin jugador ni historial registrado para ${role}.`,
    };
  }

  // Determinar calidad de evidencia y banda de experiencia
  let evidenceQuality: PoolEvidenceQuality = 'MANUAL_DECLARED';
  if (masteryOnlyWarning) {
    evidenceQuality = 'MASTERY_ONLY_CAVEAT';
  } else if (riotGames >= 5 || (riotGames > 0 && gamesCount >= 5)) {
    evidenceQuality = 'VERIFIED_HIGH';
  } else if (riotGames > 0) {
    evidenceQuality = 'VERIFIED_LOW_SAMPLE';
  } else if (localGames > 0) {
    evidenceQuality = 'LOCAL_MATCH_ONLY';
  } else if (entry) {
    evidenceQuality = 'MANUAL_DECLARED';
  }

  let experienceBand: PlayerExperienceBand = 'NO_DATA';
  const stale = daysSinceLastPlayed !== null && daysSinceLastPlayed > 120;

  if (masteryOnlyWarning) {
    experienceBand = 'INSUFFICIENT';
  } else if (gamesCount >= 12 || (gamesCount >= 8 && relativePoolShare >= 0.18 && !stale)) {
    experienceBand = stale ? 'OCCASIONAL' : 'FREQUENT';
  } else if (gamesCount >= 5) {
    experienceBand =
      entry?.tier === 'SIGNATURE' && !stale && relativePoolShare >= 0.15 ? 'FREQUENT' : 'OCCASIONAL';
  } else if (gamesCount >= 1) {
    // n < 5 con respaldo manual fuerte (SIGNATURE/COMFORT) queda como OCCASIONAL declarada pero advirtiendo muestra baja;
    // sin respaldo o LEARNING queda como INSUFFICIENT
    experienceBand =
      entry && (entry.tier === 'SIGNATURE' || entry.tier === 'COMFORT' || entry.tier === 'FLEX')
        ? 'OCCASIONAL'
        : 'INSUFFICIENT';
  } else if (entry) {
    // Solo registro manual (0 partidas jugadas reales)
    if (entry.tier === 'LEARNING') {
      experienceBand = 'INSUFFICIENT';
    } else {
      experienceBand = 'OCCASIONAL';
    }
  }

  // Calcular ajuste acotado (prepDelta) estrictamente dentro de [-1.2, +2.4]
  let prepDelta = 0;
  const reasons: string[] = [];

  if (masteryOnlyWarning) {
    prepDelta = 0;
    reasons.push(
      `Solo maestría acumulada (${Math.round(masteryPoints / 1000)}k pts) sin partidas recientes reales: no equivale a preparación actual`
    );
  } else if (experienceBand === 'FREQUENT') {
    const volBonus = 1.0 + Math.min(0.8, (gamesCount - 8) / 25) + Math.min(0.35, relativePoolShare * 1.2);
    let perfAdj = 0;
    if (!smallSampleWinRate && winRatePct !== null) {
      const sampleWeight = Math.min(1, decided / 20);
      perfAdj = Math.max(-0.55, Math.min(0.55, ((winRatePct - 50) / 25) * sampleWeight));
    }
    prepDelta = (volBonus + perfAdj) * recencyFactor;
    if (entry && entry.tier === 'SIGNATURE') prepDelta += 0.25;
    reasons.push(
      `Uso frecuente (${gamesCount}J${relativePoolShare >= 0.1 ? `, ${Math.round(relativePoolShare * 100)}% del pool` : ''})`
    );
    if (winRatePct !== null && !smallSampleWinRate) {
      reasons.push(`${winRatePct}% WR en ${decided}J`);
    }
  } else if (experienceBand === 'OCCASIONAL') {
    if (gamesCount >= 5) {
      const base = 0.65 + Math.min(0.45, (gamesCount - 5) / 15);
      let perfAdj = 0;
      if (winRatePct !== null) {
        const sampleWeight = Math.min(0.75, decided / 20);
        perfAdj = Math.max(-0.4, Math.min(0.35, ((winRatePct - 50) / 25) * sampleWeight));
      }
      prepDelta = (base + perfAdj) * recencyFactor;
      reasons.push(`Uso ocasional comprobado (${gamesCount}J)`);
    } else if (entry) {
      prepDelta = MANUAL_TIER_BASE[entry.tier] * (gamesCount > 0 ? 1.0 : 0.88);
      reasons.push(
        gamesCount > 0
          ? `Declarado ${entry.tier} con muestra pequeña (${gamesCount}J, n<5: WR no ponderado)`
          : `Declarado manualmente como ${entry.tier} (sin partidas registradas aún)`
      );
    }
  } else if (experienceBand === 'INSUFFICIENT') {
    prepDelta = entry?.tier === 'LEARNING' ? -0.3 : 0;
    reasons.push(
      gamesCount > 0
        ? `Experiencia insuficiente (${gamesCount}J, muestra < 5)`
        : 'En práctica / experiencia insuficiente'
    );
  }

  // Rol habitual vs secundario/off-role
  if (entry && !opts.playerFlexesRole && !entry.plausibleRoles.includes(role) && entry.primaryRole !== role) {
    prepDelta = Math.min(prepDelta, 0) * 0.5;
    reasons.push(`fuera de su rol habitual (${entry.primaryRole})`);
  } else if (!isPrimaryRole && prepDelta > 0) {
    prepDelta *= 0.72;
    reasons.push(opts.playerFlexesRole && player ? `flex declarado de ${player.displayName.trim() || 'el jugador'} (${player.position}→${role})` : `flex fuera de posición primaria`);
  }

  if (stale && gamesCount > 0) {
    reasons.push(`sin actividad reciente (${daysSinceLastPlayed}d)`);
  }

  const bounded = Math.round(Math.max(-1.2, Math.min(2.4, prepDelta)) * 100) / 100;

  return {
    championId,
    role,
    playerName,
    experienceBand,
    evidenceQuality,
    gamesCount,
    wins,
    losses,
    winRatePct,
    smallSampleWinRate,
    relativePoolShare: Math.round(relativePoolShare * 1000) / 1000,
    recencyFactor,
    daysSinceLastPlayed,
    masteryOnlyWarning,
    isPrimaryRole,
    isFlex,
    manualTier: entry?.tier || null,
    prepDelta: bounded,
    ...(masteryPoints > 0
      ? (() => {
          const mb = masteryBonusFor(masteryPoints, masteryLastPlay, gamesCount, nowMs);
          return { masteryPoints, masteryLevel, masteryDays: mb.days, masteryDelta: mb.delta };
        })()
      : { masteryPoints: null, masteryLevel: null, masteryDays: null, masteryDelta: 0 }),
    reason: reasons.join(' · ') || 'Sin evidencia suficiente.',
  };
}

export function buildTeamRoleProfiles(
  team: TeamProfile | null,
  matches: MatchRecord[],
  nowMs = Date.now(),
  opts: { masteryAware?: boolean } = {}
): {
  byRole: Record<Role, Record<string, PlayerChampionProfile>>;
  topByRole: Record<Role, PlayerChampionProfile[]>;
  playersKnownCount: number;
} {
  const byRole: Record<Role, Record<string, PlayerChampionProfile>> = {
    TOP: {},
    JUNGLE: {},
    MID: {},
    ADC: {},
    SUPPORT: {},
  };
  const topByRole: Record<Role, PlayerChampionProfile[]> = {
    TOP: [],
    JUNGLE: [],
    MID: [],
    ADC: [],
    SUPPORT: [],
  };

  if (!team) {
    return { byRole, topByRole, playersKnownCount: 0 };
  }

  const localStatsAll = collectPlayedMatchStatsForTeam(team, matches);
  let playersKnownCount = 0;

  for (const role of ROLES_ORDER) {
    const starter = getStarterForRole(team, role);
    if (starter && (starter.displayName.trim() || starter.pool.length > 0)) {
      playersKnownCount++;
    }
    const localRoleMap = localStatsAll.get(`role:${role}`);
    const localNameMap = starter?.displayName?.trim()
      ? localStatsAll.get(`name:${starter.displayName.trim().toLowerCase()}`)
      : undefined;

    // Combinar entradas explícitas del starter + otros jugadores con flex plausible en este rol + historial local del rol
    const candidateEntries = new Map<string, { player: RosterPlayer | null; entry: ChampionPoolEntry | null; viaFlex?: boolean }>();

    if (starter) {
      for (const e of starter.pool) {
        if (e.primaryRole === role || e.plausibleRoles.includes(role)) {
          candidateEntries.set(normId(e.championId), { player: starter, entry: e });
        }
      }
    }
    for (const p of team.roster) {
      if (p === starter) continue;
      for (const e of p.pool) {
        if (e.plausibleRoles.includes(role) && !candidateEntries.has(normId(e.championId))) {
          candidateEntries.set(normId(e.championId), { player: p, entry: e });
        }
      }
    }
    // Flex declarado por jugador: quien juega otra posición pero flexea esta, aporta sus campeones aptos para el rol
    // (según el perfil de rol del campeón, no solo lo que marcó el pool) y los de mayor maestría con rol plausible.
    for (const p of team.roster) {
      if (p === starter || !p.flexPositions?.includes(role)) continue;
      for (const e of p.pool) {
        const cid = normId(e.championId);
        if (candidateEntries.has(cid)) continue;
        if (e.plausibleRoles.includes(role) || getChampionRoleProfile(e.championId).plausibleRoles.includes(role)) {
          candidateEntries.set(cid, { player: p, entry: e, viaFlex: true });
        }
      }
      if (opts.masteryAware) {
        const top = [...(p.riotAccount?.masteries ?? [])].sort((a, b) => b.masteryPoints - a.masteryPoints).slice(0, 20);
        for (const m of top) {
          const cid = normId(m.championId);
          if (candidateEntries.has(cid) || m.masteryPoints < MASTERY_MIN_POINTS) continue;
          if (!getChampionRoleProfile(m.championId).plausibleRoles.includes(role)) continue;
          candidateEntries.set(cid, { player: p, entry: null, viaFlex: true });
        }
      }
    }
    if (localRoleMap) {
      for (const cid of localRoleMap.keys()) {
        if (!candidateEntries.has(cid)) {
          candidateEntries.set(cid, { player: starter, entry: null });
        }
      }
    }

    // Maestría de por vida (Champion-Mastery-V4) del titular: fuente independiente de las partidas descargadas.
    const masteryMap = new Map<string, MasteryInput>();
    for (const m of starter?.riotAccount?.masteries ?? []) {
      masteryMap.set(normId(m.championId), {
        points: m.masteryPoints,
        level: m.masteryLevel,
        lastPlayTime: m.lastPlayTime,
      });
    }
    if (opts.masteryAware && starter) {
      // Campeones con mucha maestría fuera del pool: candidatos solo si su rol plausible incluye este rol.
      const top = [...(starter.riotAccount?.masteries ?? [])]
        .sort((a, b) => b.masteryPoints - a.masteryPoints)
        .slice(0, 20);
      for (const m of top) {
        const cid = normId(m.championId);
        if (candidateEntries.has(cid) || m.masteryPoints < MASTERY_MIN_POINTS) continue;
        if (!getChampionRoleProfile(m.championId).plausibleRoles.includes(role)) continue;
        candidateEntries.set(cid, { player: starter, entry: null });
      }
    }

    const totalGamesCache = new Map<RosterPlayer | null, number>();
    const getTotalGamesForPlayer = (
      p: RosterPlayer | null,
      playerNameMap: Map<string, AggregatedLocalChampStats> | undefined
    ): number => {
      if (totalGamesCache.has(p)) return totalGamesCache.get(p)!;
      const mapToUse = p === starter ? localRoleMap : playerNameMap;
      const computed = playerTotalPoolGames(p, mapToUse);
      totalGamesCache.set(p, computed);
      return computed;
    };
    const profiles: PlayerChampionProfile[] = [];

    for (const [cid, { player, entry, viaFlex }] of candidateEntries.entries()) {
      const playerNameMap = player?.displayName?.trim()
        ? (player === starter
            ? localNameMap
            : localStatsAll.get(`name:${player.displayName.trim().toLowerCase()}`))
        : undefined;
      const local = playerNameMap?.get(cid) || localRoleMap?.get(cid) || null;
      const champId = entry?.championId || cid;

      let masteryForPlayer: MasteryInput | null = null;
      if (player) {
        if (player === starter) {
          masteryForPlayer = masteryMap.get(cid) ?? null;
        } else {
          const foundM = (player.riotAccount?.masteries ?? []).find(m => normId(m.championId) === cid);
          if (foundM) {
            masteryForPlayer = {
              points: foundM.masteryPoints,
              level: foundM.masteryLevel,
              lastPlayTime: foundM.lastPlayTime,
            };
          }
        }
      }

      const totalGamesForCandidate = getTotalGamesForPlayer(player, playerNameMap);
      const profile = evaluatePlayerChampionProfile({
        championId: champId,
        role,
        player,
        entry,
        localStats: local,
        totalPoolGames: totalGamesForCandidate,
        nowMs,
        mastery: masteryForPlayer,
        playerFlexesRole: Boolean(viaFlex || (player && player !== starter && player.flexPositions?.includes(role))),
      });
      byRole[role][cid] = profile;
      profiles.push(profile);
    }

    profiles.sort(
      (a, b) =>
        b.prepDelta + (opts.masteryAware ? b.masteryDelta ?? 0 : 0) - (a.prepDelta + (opts.masteryAware ? a.masteryDelta ?? 0 : 0)) ||
        b.gamesCount - a.gamesCount
    );
    topByRole[role] = profiles;
  }

  return { byRole, topByRole, playersKnownCount };
}

export function buildRivalScoutingSignals(
  rivalTeam: TeamProfile | null,
  matches: MatchRecord[],
  nowMs = Date.now()
): {
  byRole: Record<Role, Record<string, RivalScoutingSignal>>;
  topByRole: Record<Role, RivalScoutingSignal[]>;
  lineupUncertainty: number;
  uncertaintyNotes: string[];
  playersKnownCount: number;
} {
  const byRole: Record<Role, Record<string, RivalScoutingSignal>> = {
    TOP: {},
    JUNGLE: {},
    MID: {},
    ADC: {},
    SUPPORT: {},
  };
  const topByRole: Record<Role, RivalScoutingSignal[]> = {
    TOP: [],
    JUNGLE: [],
    MID: [],
    ADC: [],
    SUPPORT: [],
  };
  const uncertaintyNotes: string[] = [];

  if (!rivalTeam) {
    return {
      byRole,
      topByRole,
      lineupUncertainty: 1,
      uncertaintyNotes: ['Sin equipo rival asignado en Team Prep: se conserva el modelo estructural base.'],
      playersKnownCount: 0,
    };
  }

  const { byRole: rivalProfiles, playersKnownCount } = buildTeamRoleProfiles(rivalTeam, matches, nowMs);

  let missingPlayers = 0;
  let emptyPools = 0;
  let manualOnlyPools = 0;

  for (const role of ROLES_ORDER) {
    const starter = getStarterForRole(rivalTeam, role);
    const hasName = Boolean(starter?.displayName?.trim());
    const hasPool = Boolean(starter && starter.pool.length > 0);
    const roleMap = rivalProfiles[role];
    const hasLocal = Object.keys(roleMap).length > 0;

    if (!hasName) missingPlayers++;
    if (!hasPool && !hasLocal) emptyPools++;

    const hasVerified = Object.values(roleMap).some(
      (p) => p.evidenceQuality === 'VERIFIED_HIGH' || p.evidenceQuality === 'LOCAL_MATCH_ONLY'
    );
    if ((hasPool || hasLocal) && !hasVerified) manualOnlyPools++;

    const lineupCertainty = !hasName && !hasLocal ? 0.35 : !hasPool && !hasLocal ? 0.45 : hasVerified ? 0.9 : 0.7;

    const list: RivalScoutingSignal[] = [];
    for (const [cid, prof] of Object.entries(roleMap)) {
      if (prof.experienceBand === 'NO_DATA' || prof.masteryOnlyWarning) continue;

      // Peso acotado para softmax rival (temperature = 5): +2.0 eleva probabilidad sin volverla certeza 100%
      const evidenceAttenuation =
        prof.evidenceQuality === 'VERIFIED_HIGH'
          ? 1.0
          : prof.evidenceQuality === 'LOCAL_MATCH_ONLY'
            ? 0.9
            : prof.evidenceQuality === 'MANUAL_DECLARED'
              ? 0.72
              : 0.45;

      const rawWeight = Math.max(0, prof.prepDelta) * 0.9 * lineupCertainty * evidenceAttenuation;
      const weightDelta = Math.round(Math.min(2.2, rawWeight) * 100) / 100;
      const banThreatDelta = Math.round(Math.min(1.25, weightDelta * 0.55) * 100) / 100;

      const signal: RivalScoutingSignal = {
        championId: prof.championId,
        role,
        rivalPlayerName: prof.playerName,
        experienceBand: prof.experienceBand,
        evidenceQuality: prof.evidenceQuality,
        weightDelta,
        banThreatDelta,
        lineupCertainty,
        isFlexCandidate: prof.isFlex,
        reason: `${prof.playerName || `Rival ${role}`}: ${prof.reason}${lineupCertainty < 0.8 ? ' (incertidumbre de alineación/muestra)' : ''}`,
      };
      byRole[role][cid] = signal;
      list.push(signal);
    }

    list.sort((a, b) => b.weightDelta - a.weightDelta || b.banThreatDelta - a.banThreatDelta);
    topByRole[role] = list;
  }

  if (missingPlayers > 0) {
    uncertaintyNotes.push(`${missingPlayers} rol(es) rivales sin jugador confirmado.`);
  }
  if (emptyPools > 0) {
    uncertaintyNotes.push(`${emptyPools} rol(es) rivales sin datos de pool ni historial: se preserva el modelo estructural.`);
  }
  if (manualOnlyPools > 0) {
    uncertaintyNotes.push(`${manualOnlyPools} rol(es) con scouting manual sin partidas verificadas.`);
  }

  const lineupUncertainty = Math.min(
    1,
    Math.round(((missingPlayers * 0.12 + emptyPools * 0.14 + manualOnlyPools * 0.05) / 1.0) * 100) / 100
  );

  return {
    byRole,
    topByRole,
    lineupUncertainty,
    uncertaintyNotes,
    playersKnownCount,
  };
}
