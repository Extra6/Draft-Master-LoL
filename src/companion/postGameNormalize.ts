/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Normalizadores externos del post-partida: Riot Match-V5, LCU Match History y LCU End-of-Game → PostGameMatchInput.
 */
import type { Role } from '../types';
import { resolveDraftmasterChampionId } from '../utils/championNumericKeys';
import { laneToRole } from './playerProfile';
import { buildMatchDetail } from './matchDetail';
import type { GamePhaseId, PhaseVerdict, ImpactSeverity, DeathContext, PostGameSource, PostGameParticipant, PostGameTeamStats, PostGameFrameParticipant, PostGameTimelineFrame, EliteMonsterKind, PostGameTimelineEvent, PostGameMatchInput, PhasePerformance, DeathConsequence, AnalyzedDeath, DeathsAnalysis, GoldCheckpoint, GoldTrajectory, GoldAnalysis, ObjectivesAnalysis, LaningAnalysis, FundamentalsAnalysis, PostGameInsight, ActionablePriority, RecurringPattern, RecurringPatternsReport, PostGameAnalysis, RiotMatchV5ParticipantDto, RiotMatchV5TeamDto, RiotMatchV5Dto, RawTimelineParticipantFrame, RawTimelineEvent, RawTimelineDto } from './postGameTypes';

const RIOT_ROLE_MAP: Record<string, Role> = {
  TOP: 'TOP',
  JUNGLE: 'JUNGLE',
  MIDDLE: 'MID',
  MID: 'MID',
  BOTTOM: 'ADC',
  ADC: 'ADC',
  UTILITY: 'SUPPORT',
  SUPPORT: 'SUPPORT',
};

function normalizeRole(teamPos?: string, lane?: string, role?: string): Role | null {
  const tp = (teamPos || '').trim().toUpperCase();
  if (tp && RIOT_ROLE_MAP[tp]) return RIOT_ROLE_MAP[tp];
  return laneToRole(lane, role);
}

function normalizeEliteKind(raw?: string): EliteMonsterKind {
  const s = (raw || '').toUpperCase();
  if (s === 'DRAGON') return 'DRAGON';
  if (s === 'BARON_NASHOR' || s === 'BARON') return 'BARON_NASHOR';
  if (s === 'RIFTHERALD' || s === 'RIFT_HERALD') return 'RIFTHERALD';
  if (s === 'HORDE' || s === 'VOIDGRUB') return 'HORDE';
  if (s === 'ATAKHAN') return 'ATAKHAN';
  return 'OTHER';
}

export function normalizeTimeline(
  raw: RawTimelineDto | null | undefined,
  participantTeams: Map<number, 100 | 200>,
): { frames: PostGameTimelineFrame[]; events: PostGameTimelineEvent[] } | null {
  const rawFrames = raw?.info?.frames ?? raw?.frames;
  if (!Array.isArray(rawFrames) || rawFrames.length === 0) return null;

  const frames: PostGameTimelineFrame[] = [];
  const events: PostGameTimelineEvent[] = [];

  for (const f of rawFrames) {
    const ts = typeof f.timestamp === 'number' && Number.isFinite(f.timestamp) ? Math.max(0, f.timestamp) : 0;
    const pfOut: Record<number, PostGameFrameParticipant> = {};
    const pfIn = f.participantFrames ?? {};
    for (const [key, val] of Object.entries(pfIn)) {
      const pid = Number(key);
      if (!Number.isInteger(pid) || pid <= 0 || !val) continue;
      pfOut[pid] = {
        totalGold: Number(val.totalGold ?? 0) || 0,
        xp: Number(val.xp ?? 0) || 0,
        level: Number(val.level ?? 1) || 1,
        minionsKilled: Number(val.minionsKilled ?? 0) || 0,
        jungleMinionsKilled: Number(val.jungleMinionsKilled ?? 0) || 0,
      };
    }
    frames.push({ timestampMs: ts, minute: Math.round(ts / 60_000), participants: pfOut });

    for (const ev of f.events ?? []) {
      const evTs = typeof ev.timestamp === 'number' && Number.isFinite(ev.timestamp) ? Math.max(0, ev.timestamp) : ts;
      const assists = Array.isArray(ev.assistingParticipantIds) ? ev.assistingParticipantIds.filter((x) => Number.isInteger(x) && x > 0) : [];
      if (ev.type === 'CHAMPION_KILL' && typeof ev.victimId === 'number' && ev.victimId > 0) {
        events.push({
          type: 'CHAMPION_KILL',
          timestampMs: evTs,
          killerId: typeof ev.killerId === 'number' ? ev.killerId : 0,
          victimId: ev.victimId,
          assistingIds: assists,
          ...(typeof ev.position?.x === 'number' && typeof ev.position?.y === 'number' ? { x: ev.position.x, y: ev.position.y } : {}),
        });
      } else if (ev.type === 'ELITE_MONSTER_KILL') {
        const killerId = typeof ev.killerId === 'number' ? ev.killerId : 0;
        const kTeam: 100 | 200 | null =
          ev.killerTeamId === 100 || ev.killerTeamId === 200
            ? ev.killerTeamId
            : (participantTeams.get(killerId) ?? null);
        events.push({
          type: 'ELITE_MONSTER_KILL',
          timestampMs: evTs,
          monsterType: normalizeEliteKind(ev.monsterType),
          killerTeamId: kTeam,
          killerId,
          assistingIds: assists,
        });
      } else if (ev.type === 'BUILDING_KILL' && (ev.teamId === 100 || ev.teamId === 200)) {
        const lostTeamId: 100 | 200 = ev.teamId;
        const killerTeamId: 100 | 200 = lostTeamId === 100 ? 200 : 100;
        events.push({
          type: 'BUILDING_KILL',
          timestampMs: evTs,
          buildingType: ev.buildingType === 'INHIBITOR_BUILDING' ? 'INHIBITOR_BUILDING' : 'TOWER_BUILDING',
          laneType: ev.laneType,
          towerType: ev.towerType,
          lostTeamId,
          killerTeamId,
          killerId: typeof ev.killerId === 'number' ? ev.killerId : 0,
          assistingIds: assists,
        });
      } else if (ev.type === 'TURRET_PLATE_DESTROYED' && (ev.teamId === 100 || ev.teamId === 200)) {
        const lostTeamId: 100 | 200 = ev.teamId;
        events.push({
          type: 'TURRET_PLATE_DESTROYED',
          timestampMs: evTs,
          lostTeamId,
          killerTeamId: lostTeamId === 100 ? 200 : 100,
          killerId: typeof ev.killerId === 'number' ? ev.killerId : 0,
        });
      }
    }
  }

  frames.sort((a, b) => a.timestampMs - b.timestampMs);
  events.sort((a, b) => a.timestampMs - b.timestampMs);
  return { frames, events };
}

export function normalizeRiotMatchToPostGame(
  matchDto: RiotMatchV5Dto | null | undefined,
  timelineDto: RawTimelineDto | null | undefined,
  myPuuid: string,
  dynamicKeyMap?: ReadonlyMap<number, string> | null,
): PostGameMatchInput | null {
  const info = matchDto?.info;
  if (!info || !Array.isArray(info.participants) || info.participants.length === 0) return null;

  const rawDuration = typeof info.gameDuration === 'number' ? info.gameDuration : 0;
  // Riot Match-V5 antigua usaba ms si > 100000; moderna usa segundos.
  const durationSec = rawDuration > 25_000 ? Math.round(rawDuration / 1000) : Math.round(rawDuration);

  const participants: PostGameParticipant[] = info.participants.map((p, idx) => {
    const pid = typeof p.participantId === 'number' && p.participantId > 0 ? p.participantId : idx + 1;
    const teamId: 100 | 200 = p.teamId === 200 ? 200 : 100;
    return {
      participantId: pid,
      teamId,
      puuid: p.puuid,
      summonerName: p.riotIdGameName || p.summonerName,
      championId: resolveDraftmasterChampionId({
        numericKey: p.championId,
        riotChampionName: p.championName,
        dynamicKeyMap,
      }),
      role: normalizeRole(p.teamPosition || p.individualPosition),
      win: Boolean(p.win),
      kills: p.kills ?? 0,
      deaths: p.deaths ?? 0,
      assists: p.assists ?? 0,
      cs: (p.totalMinionsKilled ?? 0) + (p.neutralMinionsKilled ?? 0),
      goldEarned: p.goldEarned ?? 0,
      damageToChampions: p.totalDamageDealtToChampions ?? 0,
      damageToObjectives: p.damageDealtToObjectives ?? 0,
      visionScore: p.visionScore ?? 0,
      wardsPlaced: p.wardsPlaced ?? 0,
      wardsKilled: p.wardsKilled ?? 0,
      controlWardsBought: p.visionWardsBoughtInGame ?? 0,
      turretKills: p.turretKills ?? 0,
      soloKills: p.challenges?.soloKills,
      timeCcOthers: p.timeCCingOthers,
    };
  });

  const me = participants.find((p) => p.puuid && p.puuid === myPuuid);
  if (!me) return null;

  const teamMap = new Map<number, 100 | 200>();
  for (const p of participants) teamMap.set(p.participantId, p.teamId);

  const teams: PostGameTeamStats[] = (info.teams ?? []).map((t) => ({
    teamId: t.teamId === 200 ? 200 : 100,
    win: Boolean(t.win),
    dragons: t.objectives?.dragon?.kills ?? 0,
    barons: t.objectives?.baron?.kills ?? 0,
    heralds: t.objectives?.riftHerald?.kills ?? 0,
    voidgrubs: t.objectives?.horde?.kills ?? 0,
    atakhan: t.objectives?.atakhan?.kills ?? 0,
    towers: t.objectives?.tower?.kills ?? 0,
    inhibitors: t.objectives?.inhibitor?.kills ?? 0,
    firstBlood: t.objectives?.champion?.first,
  }));

  const timeline = normalizeTimeline(timelineDto, teamMap);
  return {
    matchId: matchDto?.metadata?.matchId || `MATCH_${info.gameCreation ?? 0}`,
    source: 'RIOT_MATCH_V5',
    queueId: typeof info.queueId === 'number' ? info.queueId : null,
    createdAtMs: typeof info.gameEndTimestamp === 'number' ? info.gameEndTimestamp : (typeof info.gameCreation === 'number' ? info.gameCreation : null),
    durationSec,
    myParticipantId: me.participantId,
    myPuuid,
    participants,
    teams,
    timeline,
    detail: (() => {
      const d = buildMatchDetail(matchDto, timelineDto, durationSec);
      if (d) for (const pl of d.players) pl.championId = participants.find((x) => x.participantId === pl.participantId)?.championId ?? null;
      return d;
    })(),
  };
}

export interface LcuMatchDetailParticipantDto {
  participantId?: number;
  teamId?: number;
  championId?: number;
  stats?: {
    win?: boolean;
    kills?: number;
    deaths?: number;
    assists?: number;
    totalMinionsKilled?: number;
    neutralMinionsKilled?: number;
    goldEarned?: number;
    totalDamageDealtToChampions?: number;
    damageDealtToObjectives?: number;
    visionScore?: number;
    wardsPlaced?: number;
    wardsKilled?: number;
    visionWardsBoughtInGame?: number;
    turretKills?: number;
    timeCCingOthers?: number;
  };
  timeline?: { lane?: string; role?: string };
}

export interface LcuMatchDetailDto {
  gameId?: number;
  platformId?: string;
  gameCreation?: number;
  gameDuration?: number;
  queueId?: number;
  participantIdentities?: Array<{ participantId?: number; player?: { puuid?: string; summonerName?: string; gameName?: string } }>;
  participants?: LcuMatchDetailParticipantDto[];
  teams?: Array<{
    teamId?: number;
    win?: string | boolean;
    dragonKills?: number;
    baronKills?: number;
    riftHeraldKills?: number;
    hordeKills?: number;
    towerKills?: number;
    inhibitorKills?: number;
    firstBlood?: boolean;
    firstTower?: boolean;
    firstDragon?: boolean;
  }>;
}

export function normalizeLcuMatchToPostGame(
  game: LcuMatchDetailDto | null | undefined,
  timelineDto: RawTimelineDto | null | undefined,
  myPuuid: string | null | undefined,
  dynamicKeyMap?: ReadonlyMap<number, string> | null,
): PostGameMatchInput | null {
  if (!game || !Array.isArray(game.participants) || game.participants.length === 0) return null;

  const idToIdentity = new Map<number, { puuid?: string; name?: string }>();
  for (const idEntry of game.participantIdentities ?? []) {
    if (typeof idEntry.participantId === 'number') {
      idToIdentity.set(idEntry.participantId, {
        puuid: idEntry.player?.puuid,
        name: idEntry.player?.gameName || idEntry.player?.summonerName,
      });
    }
  }

  const participants: PostGameParticipant[] = game.participants.map((p, idx) => {
    const pid = typeof p.participantId === 'number' && p.participantId > 0 ? p.participantId : idx + 1;
    const identity = idToIdentity.get(pid);
    const s = p.stats ?? {};
    const teamId: 100 | 200 = p.teamId === 200 ? 200 : 100;
    return {
      participantId: pid,
      teamId,
      puuid: identity?.puuid,
      summonerName: identity?.name,
      championId: p.championId ? resolveDraftmasterChampionId({ numericKey: p.championId, dynamicKeyMap }) : null,
      role: laneToRole(p.timeline?.lane, p.timeline?.role),
      win: Boolean(s.win),
      kills: s.kills ?? 0,
      deaths: s.deaths ?? 0,
      assists: s.assists ?? 0,
      cs: (s.totalMinionsKilled ?? 0) + (s.neutralMinionsKilled ?? 0),
      goldEarned: s.goldEarned ?? 0,
      damageToChampions: s.totalDamageDealtToChampions ?? 0,
      damageToObjectives: s.damageDealtToObjectives ?? 0,
      visionScore: s.visionScore ?? 0,
      wardsPlaced: s.wardsPlaced ?? 0,
      wardsKilled: s.wardsKilled ?? 0,
      controlWardsBought: s.visionWardsBoughtInGame ?? 0,
      turretKills: s.turretKills ?? 0,
      timeCcOthers: s.timeCCingOthers,
    };
  });

  // LCU summary endpoints sometimes contain only 1 participant (local player) with pid 1.
  const me =
    (myPuuid ? participants.find((p) => p.puuid && p.puuid === myPuuid) : undefined) ??
    (participants.length === 1 ? participants[0] : undefined);
  if (!me) return null;

  const teamMap = new Map<number, 100 | 200>();
  for (const p of participants) teamMap.set(p.participantId, p.teamId);

  const teams: PostGameTeamStats[] = (game.teams ?? []).map((t) => ({
    teamId: t.teamId === 200 ? 200 : 100,
    win: t.win === true || t.win === 'Win',
    dragons: t.dragonKills ?? 0,
    barons: t.baronKills ?? 0,
    heralds: t.riftHeraldKills ?? 0,
    voidgrubs: t.hordeKills ?? 0,
    atakhan: 0,
    towers: t.towerKills ?? 0,
    inhibitors: t.inhibitorKills ?? 0,
    firstBlood: t.firstBlood,
    firstTower: t.firstTower,
    firstDragon: t.firstDragon,
  }));

  const rawDuration = typeof game.gameDuration === 'number' ? game.gameDuration : 0;
  const durationSec = rawDuration > 25_000 ? Math.round(rawDuration / 1000) : Math.round(rawDuration);
  const timeline = normalizeTimeline(timelineDto, teamMap);

  return {
    matchId: game.gameId ? `${game.platformId || 'LCU'}_${game.gameId}` : `LCU_${game.gameCreation ?? 0}`,
    source: 'LCU_HISTORY',
    queueId: typeof game.queueId === 'number' ? game.queueId : null,
    createdAtMs: typeof game.gameCreation === 'number' ? game.gameCreation : null,
    durationSec,
    myParticipantId: me.participantId,
    myPuuid: myPuuid ?? me.puuid,
    participants,
    teams,
    timeline,
  };
}

export interface LcuEogPlayerDto {
  puuid?: string;
  summonerName?: string;
  championId?: number;
  teamId?: number;
  detectedTeamPosition?: string;
  selectedPosition?: string;
  stats?: Record<string, number>;
}

export interface LcuEogTeamDto {
  teamId?: number;
  isWinningTeam?: boolean;
  players?: LcuEogPlayerDto[];
  stats?: Record<string, number>;
}

export interface LcuEogStatsBlock {
  gameId?: number;
  gameLength?: number;
  queueType?: string;
  localPlayer?: LcuEogPlayerDto;
  teams?: LcuEogTeamDto[];
}

export function normalizeLcuEogToPostGame(
  eog: LcuEogStatsBlock | null | undefined,
  myPuuid: string | null | undefined,
  dynamicKeyMap?: ReadonlyMap<number, string> | null,
): PostGameMatchInput | null {
  if (!eog || !Array.isArray(eog.teams) || eog.teams.length === 0) return null;

  const participants: PostGameParticipant[] = [];
  const teams: PostGameTeamStats[] = [];
  let pidCounter = 1;

  // El jugador local puede venir solo en `localPlayer` (sin aparecer en `teams[].players`): se agrega a su equipo.
  const lp = eog.localPlayer;
  const lpListed = !!lp && eog.teams.some((t) => (t.players ?? []).some((p) => (lp.puuid && p.puuid === lp.puuid)));
  const lpWon = lp ? Number(lp.stats?.WIN ?? 0) > 0 : false;
  const lpTeam = lp && !lpListed
    ? (eog.teams.find((t) => Boolean(t.isWinningTeam) === lpWon) ?? eog.teams[0])
    : undefined;

  for (const t of eog.teams) {
    const teamId: 100 | 200 = t.teamId === 200 ? 200 : 100;
    const win = Boolean(t.isWinningTeam);
    const ts = t.stats ?? {};
    let turretSum = 0;

    for (const p of [...(t.players ?? []), ...(lpTeam === t && lp ? [lp] : [])]) {
      const s = p.stats ?? {};
      const tur = s.TURRETS_KILLED ?? 0;
      turretSum += tur;
      participants.push({
        participantId: pidCounter++,
        teamId,
        puuid: p.puuid,
        summonerName: p.summonerName,
        championId: p.championId ? resolveDraftmasterChampionId({ numericKey: p.championId, dynamicKeyMap }) : null,
        role: normalizeRole(p.detectedTeamPosition || p.selectedPosition),
        win,
        kills: s.CHAMPIONS_KILLED ?? 0,
        deaths: s.NUM_DEATHS ?? 0,
        assists: s.ASSISTS ?? 0,
        cs: (s.MINIONS_KILLED ?? 0) + (s.NEUTRAL_MINIONS_KILLED ?? 0),
        goldEarned: s.GOLD_EARNED ?? 0,
        damageToChampions: s.TOTAL_DAMAGE_DEALT_TO_CHAMPIONS ?? 0,
        damageToObjectives: s.TOTAL_DAMAGE_DEALT_TO_OBJECTIVES ?? s.DAMAGE_DEALT_TO_OBJECTIVES ?? 0,
        visionScore: s.VISION_SCORE ?? 0,
        wardsPlaced: s.WARD_PLACED ?? 0,
        wardsKilled: s.WARD_KILLED ?? 0,
        controlWardsBought: s.VISION_WARDS_BOUGHT_IN_GAME ?? 0,
        turretKills: tur,
        timeCcOthers: s.TIME_CCING_OTHERS,
      });
    }

    teams.push({
      teamId,
      win,
      dragons: ts.DRAGON_KILLS ?? 0,
      barons: ts.BARON_KILLS ?? 0,
      heralds: ts.RIFT_HERALD_KILLS ?? 0,
      voidgrubs: ts.HORDE_KILLS ?? 0,
      atakhan: ts.ATAKHAN_KILLS ?? 0,
      towers: ts.TOWER_KILLS ?? turretSum,
      inhibitors: ts.BARRACKS_KILLED ?? 0,
    });
  }

  const targetPuuid = myPuuid || eog.localPlayer?.puuid;
  const me =
    (targetPuuid ? participants.find((p) => p.puuid === targetPuuid) : undefined) ??
    (eog.localPlayer?.championId
      ? participants.find(
          (p) =>
            p.championId ===
            resolveDraftmasterChampionId({ numericKey: eog.localPlayer!.championId, dynamicKeyMap }),
        )
      : undefined);

  if (!me) return null;
  return {
    matchId: eog.gameId ? `EOG_${eog.gameId}` : `EOG_${Date.now()}`,
    source: 'LCU_EOG',
    queueId: null,
    createdAtMs: Date.now(),
    durationSec: Math.max(1, Math.round(eog.gameLength ?? 0)),
    myParticipantId: me.participantId,
    myPuuid: targetPuuid,
    participants,
    teams,
    timeline: null,
  };
}

// ---------- Helpers numéricos y de formato ----------
