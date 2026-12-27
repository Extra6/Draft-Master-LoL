/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Normalizadores externos del post-partida: Riot Match-V5, LCU Match History y LCU End-of-Game → PostGameMatchInput.
 */
import type { Role } from '../types';
import { asNum, asCount, asStr, asBool, asTeamId, isRec, asRec, asRecs, asArr } from '../utils/externalData';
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

function normalizeRole(teamPos?: unknown, lane?: unknown, role?: unknown): Role | null {
  const tp = (asStr(teamPos) ?? '').trim().toUpperCase();
  if (tp && RIOT_ROLE_MAP[tp]) return RIOT_ROLE_MAP[tp];
  return laneToRole(lane, role);
}

function normalizeEliteKind(raw?: unknown): EliteMonsterKind {
  const s = (asStr(raw) ?? '').toUpperCase();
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
  const rawFramesAny = raw?.info?.frames ?? raw?.frames;
  if (!Array.isArray(rawFramesAny) || rawFramesAny.length === 0) return null;
  const rawFrames = rawFramesAny.filter(isRec) as unknown as NonNullable<RawTimelineDto['frames']>;
  if (rawFrames.length === 0) return null;

  const frames: PostGameTimelineFrame[] = [];
  const events: PostGameTimelineEvent[] = [];
  const idOf = (v: unknown): number | undefined => { const n = asNum(v); return n !== undefined && Number.isInteger(n) ? n : undefined; };

  for (const f of rawFrames) {
    const ts = Math.max(0, asNum(f.timestamp) ?? 0);
    const pfOut: Record<number, PostGameFrameParticipant> = {};
    for (const [key, val] of Object.entries(asRec(f.participantFrames))) {
      const pid = Number(key);
      if (!Number.isInteger(pid) || pid <= 0 || !isRec(val)) continue;
      // El oro es la serie que se grafica: un oro inválido omite a ese participante en ese frame (no se dibuja un 0 inventado).
      const gold = asCount(val.totalGold);
      if (gold === undefined) continue;
      pfOut[pid] = {
        totalGold: gold,
        xp: asCount(val.xp) ?? 0,
        level: asCount(val.level) || 1,
        minionsKilled: asCount(val.minionsKilled) ?? 0,
        jungleMinionsKilled: asCount(val.jungleMinionsKilled) ?? 0,
      };
    }
    frames.push({ timestampMs: ts, minute: Math.round(ts / 60_000), participants: pfOut });

    for (const ev of asRecs(f.events)) {
      const evTs = Math.max(0, asNum(ev.timestamp) ?? ts);
      const assists = asArr(ev.assistingParticipantIds).map(idOf).filter((x): x is number => x !== undefined && x > 0);
      const killerNum = idOf(ev.killerId);
      const victimNum = idOf(ev.victimId);
      const pos = asRec(ev.position);
      if (ev.type === 'CHAMPION_KILL' && victimNum !== undefined && victimNum > 0) {
        events.push({
          type: 'CHAMPION_KILL',
          timestampMs: evTs,
          killerId: killerNum ?? 0,
          victimId: victimNum,
          assistingIds: assists,
          ...(typeof pos.x === 'number' && typeof pos.y === 'number' ? { x: pos.x, y: pos.y } : {}),
        });
      } else if (ev.type === 'ELITE_MONSTER_KILL') {
        const killerId = killerNum ?? 0;
        const kt = asTeamId(ev.killerTeamId);
        const kTeam: 100 | 200 | null = kt ?? (participantTeams.get(killerId) ?? null);
        events.push({
          type: 'ELITE_MONSTER_KILL',
          timestampMs: evTs,
          monsterType: normalizeEliteKind(ev.monsterType),
          killerTeamId: kTeam,
          killerId,
          assistingIds: assists,
        });
      } else if (ev.type === 'BUILDING_KILL' && asTeamId(ev.teamId)) {
        const lostTeamId = asTeamId(ev.teamId) as 100 | 200;
        const killerTeamId: 100 | 200 = lostTeamId === 100 ? 200 : 100;
        events.push({
          type: 'BUILDING_KILL',
          timestampMs: evTs,
          buildingType: ev.buildingType === 'INHIBITOR_BUILDING' ? 'INHIBITOR_BUILDING' : 'TOWER_BUILDING',
          laneType: asStr(ev.laneType) as never,
          towerType: asStr(ev.towerType) as never,
          lostTeamId,
          killerTeamId,
          killerId: killerNum ?? 0,
          assistingIds: assists,
        });
      } else if (ev.type === 'TURRET_PLATE_DESTROYED' && asTeamId(ev.teamId)) {
        const lostTeamId = asTeamId(ev.teamId) as 100 | 200;
        events.push({
          type: 'TURRET_PLATE_DESTROYED',
          timestampMs: evTs,
          lostTeamId,
          killerTeamId: lostTeamId === 100 ? 200 : 100,
          killerId: killerNum ?? 0,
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
  if (!isRec(info) || !Array.isArray(info.participants) || info.participants.length === 0) return null;

  const rawDuration = asNum(info.gameDuration) ?? 0;
  // Riot Match-V5 antigua usaba ms si > 100000; moderna usa segundos.
  const durationSec = rawDuration > 25_000 ? Math.round(rawDuration / 1000) : Math.round(rawDuration);

  // Equipos: un equipo con teamId inválido se omite (no se le inventa un lado); un win inválido se informa como ausente.
  const teams: PostGameTeamStats[] = [];
  const teamWinById = new Map<number, boolean>();
  for (const t of asRecs(info.teams)) {
    const teamId = asTeamId(t.teamId); if (!teamId) continue;
    const obj = asRec(t.objectives);
    const kills = (k: string) => asCount(asRec(obj[k]).kills) ?? 0;
    const win = asBool(t.win);
    if (win !== undefined) teamWinById.set(teamId, win);
    teams.push({
      teamId, win: win ?? false,
      dragons: kills('dragon'), barons: kills('baron'), heralds: kills('riftHerald'), voidgrubs: kills('horde'),
      atakhan: kills('atakhan'), towers: kills('tower'), inhibitors: kills('inhibitor'),
      firstBlood: asBool(asRec(obj.champion).first),
    });
  }

  const participants: PostGameParticipant[] = [];
  for (let idx = 0; idx < info.participants.length; idx++) {
    const p = info.participants[idx];
    if (!isRec(p)) return null; // un participante ilegible deja un equipo incompleto: no se analiza una partida de 9 jugadores como si fuera de 10
    const pidRaw = asNum(p.participantId);
    const pid = pidRaw !== undefined && Number.isInteger(pidRaw) && pidRaw > 0 ? pidRaw : idx + 1;
    // Obligatorios: equipo y resultado. Sin ellos no se puede atribuir nada; se rechaza en vez de asumir "equipo azul / derrota".
    const teamId = asTeamId(p.teamId);
    if (!teamId) return null;
    const win = asBool(p.win) ?? teamWinById.get(teamId);
    if (win === undefined) return null;
    const ch = asRec(p.challenges);
    participants.push({
      participantId: pid,
      teamId,
      puuid: asStr(p.puuid),
      summonerName: asStr(p.riotIdGameName) || asStr(p.summonerName),
      championId: resolveDraftmasterChampionId({
        numericKey: asNum(p.championId),
        riotChampionName: asStr(p.championName),
        dynamicKeyMap,
      }),
      role: normalizeRole(p.teamPosition || p.individualPosition),
      win,
      kills: asCount(p.kills) ?? 0,
      deaths: asCount(p.deaths) ?? 0,
      assists: asCount(p.assists) ?? 0,
      cs: (asCount(p.totalMinionsKilled) ?? 0) + (asCount(p.neutralMinionsKilled) ?? 0),
      goldEarned: asCount(p.goldEarned) ?? 0,
      damageToChampions: asCount(p.totalDamageDealtToChampions) ?? 0,
      damageToObjectives: asCount(p.damageDealtToObjectives) ?? 0,
      visionScore: asCount(p.visionScore) ?? 0,
      wardsPlaced: asCount(p.wardsPlaced) ?? 0,
      wardsKilled: asCount(p.wardsKilled) ?? 0,
      controlWardsBought: asCount(p.visionWardsBoughtInGame) ?? 0,
      turretKills: asCount(p.turretKills) ?? 0,
      soloKills: asCount(ch.soloKills),
      timeCcOthers: asCount(p.timeCCingOthers),
    });
  }

  const me = participants.find((p) => p.puuid && p.puuid === myPuuid);
  if (!me) return null;

  const teamMap = new Map<number, 100 | 200>();
  for (const p of participants) teamMap.set(p.participantId, p.teamId);

  const timeline = normalizeTimeline(timelineDto, teamMap);
  const meta = asRec(matchDto?.metadata);
  const endTs = asNum(info.gameEndTimestamp), createTs = asNum(info.gameCreation), queue = asNum(info.queueId);
  return {
    matchId: asStr(meta.matchId) || `MATCH_${createTs ?? 0}`,
    source: 'RIOT_MATCH_V5',
    queueId: queue ?? null,
    createdAtMs: endTs ?? createTs ?? null,
    durationSec,
    myParticipantId: me.participantId,
    myPuuid,
    participants,
    teams,
    timeline,
    detail: (() => {
      const d = buildMatchDetail(matchDto, timelineDto, durationSec);
      if (d) for (const pl of d.players) { const px = participants.find((x) => x.participantId === pl.participantId); pl.championId = px?.championId ?? null; if (px) { pl.win = px.win; pl.teamId = px.teamId; } }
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
  if (!isRec(game) || !Array.isArray(game.participants) || game.participants.length === 0) return null;

  const idToIdentity = new Map<number, { puuid?: string; name?: string }>();
  for (const idEntry of asRecs(game.participantIdentities)) {
    const pidn = asNum(idEntry.participantId);
    if (pidn !== undefined) {
      const pl = asRec(idEntry.player);
      idToIdentity.set(pidn, { puuid: asStr(pl.puuid), name: asStr(pl.gameName) || asStr(pl.summonerName) });
    }
  }

  const teamWinById = new Map<number, boolean>();
  const teams: PostGameTeamStats[] = [];
  for (const t of asRecs(game.teams)) {
    const teamId = asTeamId(t.teamId); if (!teamId) continue;
    const winRaw = t.win === true || t.win === 'Win' ? true : t.win === false || t.win === 'Fail' ? false : undefined;
    if (winRaw !== undefined) teamWinById.set(teamId, winRaw);
    teams.push({
      teamId, win: winRaw ?? false,
      dragons: asCount(t.dragonKills) ?? 0, barons: asCount(t.baronKills) ?? 0, heralds: asCount(t.riftHeraldKills) ?? 0, voidgrubs: asCount(t.hordeKills) ?? 0,
      atakhan: 0, towers: asCount(t.towerKills) ?? 0, inhibitors: asCount(t.inhibitorKills) ?? 0,
      firstBlood: asBool(t.firstBlood), firstTower: asBool(t.firstTower), firstDragon: asBool(t.firstDragon),
    });
  }

  const participants: PostGameParticipant[] = [];
  for (let idx = 0; idx < game.participants.length; idx++) {
    const p = game.participants[idx] as unknown;
    if (!isRec(p)) return null;
    const pidn = asNum(p.participantId);
    const pid = pidn !== undefined && Number.isInteger(pidn) && pidn > 0 ? pidn : idx + 1;
    const identity = idToIdentity.get(pid);
    const s = asRec(p.stats);
    const teamId = asTeamId(p.teamId);
    if (!teamId) return null;
    const win = asBool(s.win) ?? teamWinById.get(teamId);
    if (win === undefined) return null;
    const tl = asRec(p.timeline);
    const ck = asNum(p.championId);
    participants.push({
      participantId: pid,
      teamId,
      puuid: identity?.puuid,
      summonerName: identity?.name,
      championId: ck && ck > 0 ? resolveDraftmasterChampionId({ numericKey: ck, dynamicKeyMap }) : null,
      role: laneToRole(tl.lane, tl.role),
      win,
      kills: asCount(s.kills) ?? 0,
      deaths: asCount(s.deaths) ?? 0,
      assists: asCount(s.assists) ?? 0,
      cs: (asCount(s.totalMinionsKilled) ?? 0) + (asCount(s.neutralMinionsKilled) ?? 0),
      goldEarned: asCount(s.goldEarned) ?? 0,
      damageToChampions: asCount(s.totalDamageDealtToChampions) ?? 0,
      damageToObjectives: asCount(s.damageDealtToObjectives) ?? 0,
      visionScore: asCount(s.visionScore) ?? 0,
      wardsPlaced: asCount(s.wardsPlaced) ?? 0,
      wardsKilled: asCount(s.wardsKilled) ?? 0,
      controlWardsBought: asCount(s.visionWardsBoughtInGame) ?? 0,
      turretKills: asCount(s.turretKills) ?? 0,
      timeCcOthers: asCount(s.timeCCingOthers),
    });
  }

  // LCU summary endpoints sometimes contain only 1 participant (local player) with pid 1.
  const me =
    (myPuuid ? participants.find((p) => p.puuid && p.puuid === myPuuid) : undefined) ??
    (participants.length === 1 ? participants[0] : undefined);
  if (!me) return null;

  const teamMap = new Map<number, 100 | 200>();
  for (const p of participants) teamMap.set(p.participantId, p.teamId);

  const rawDuration = asNum(game.gameDuration) ?? 0;
  const durationSec = rawDuration > 25_000 ? Math.round(rawDuration / 1000) : Math.round(rawDuration);
  const timeline = normalizeTimeline(timelineDto, teamMap);
  const gid = asNum(game.gameId);
  const queue = asNum(game.queueId), created = asNum(game.gameCreation);

  return {
    matchId: gid ? `${asStr(game.platformId) || 'LCU'}_${gid}` : `LCU_${created ?? 0}`,
    source: 'LCU_HISTORY',
    queueId: queue ?? null,
    createdAtMs: created ?? null,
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
  if (!isRec(eog) || !Array.isArray(eog.teams) || eog.teams.length === 0) return null;

  const participants: PostGameParticipant[] = [];
  const teams: PostGameTeamStats[] = [];
  let pidCounter = 1;
  const stat = (s: Record<string, unknown>, k: string): number | undefined => asCount(s[k]);

  // El jugador local puede venir solo en `localPlayer` (sin aparecer en `teams[].players`): se agrega a su equipo.
  const lp = isRec(eog.localPlayer) ? (eog.localPlayer as unknown as Record<string, unknown>) : undefined;
  const eogTeams = asRecs(eog.teams);
  if (eogTeams.length === 0 || eogTeams.length !== eog.teams.length) return null; // equipo ilegible: partida incompleta
  if (eogTeams.some((t) => Array.isArray(t.players) && asRecs(t.players).length !== t.players.length)) return null;
  const lpPuuid = asStr(lp?.puuid);
  const lpListed = !!lp && eogTeams.some((t) => asRecs(t.players).some((p) => lpPuuid && asStr(p.puuid) === lpPuuid));
  const lpWon = lp ? (stat(asRec(lp.stats), 'WIN') ?? 0) > 0 : false;
  const winOf = (t: Record<string, unknown>): boolean | undefined => asBool(t.isWinningTeam);
  const lpTeam = lp && !lpListed
    ? (eogTeams.find((t) => winOf(t) === lpWon) ?? eogTeams[0])
    : undefined;

  for (const t of eogTeams) {
    const teamId = asTeamId(t.teamId);
    // Sin isWinningTeam, el resultado se deriva del jugador local solo con exactamente 2 equipos.
    const win = winOf(t) ?? (lp && eogTeams.length === 2 && eogTeams.every((x) => winOf(x) === undefined)
      ? (t === (lpTeam ?? eogTeams.find((x) => asRecs(x.players).some((p) => lpPuuid && asStr(p.puuid) === lpPuuid))) ? lpWon : !lpWon)
      : undefined);
    if (!teamId || win === undefined) return null; // sin equipo/resultado no se puede atribuir nada
    const ts = asRec(t.stats);
    let turretSum = 0;

    for (const p of [...asRecs(t.players), ...(lpTeam === t && lp ? [lp] : [])]) {
      const s = asRec(p.stats);
      const tur = stat(s, 'TURRETS_KILLED') ?? 0;
      turretSum += tur;
      const ck = asNum(p.championId);
      participants.push({
        participantId: pidCounter++,
        teamId,
        puuid: asStr(p.puuid),
        summonerName: asStr(p.summonerName),
        championId: ck && ck > 0 ? resolveDraftmasterChampionId({ numericKey: ck, dynamicKeyMap }) : null,
        role: normalizeRole(asStr(p.detectedTeamPosition) || asStr(p.selectedPosition)),
        win,
        kills: stat(s, 'CHAMPIONS_KILLED') ?? 0,
        deaths: stat(s, 'NUM_DEATHS') ?? 0,
        assists: stat(s, 'ASSISTS') ?? 0,
        cs: (stat(s, 'MINIONS_KILLED') ?? 0) + (stat(s, 'NEUTRAL_MINIONS_KILLED') ?? 0),
        goldEarned: stat(s, 'GOLD_EARNED') ?? 0,
        damageToChampions: stat(s, 'TOTAL_DAMAGE_DEALT_TO_CHAMPIONS') ?? 0,
        damageToObjectives: stat(s, 'TOTAL_DAMAGE_DEALT_TO_OBJECTIVES') ?? stat(s, 'DAMAGE_DEALT_TO_OBJECTIVES') ?? 0,
        visionScore: stat(s, 'VISION_SCORE') ?? 0,
        wardsPlaced: stat(s, 'WARD_PLACED') ?? 0,
        wardsKilled: stat(s, 'WARD_KILLED') ?? 0,
        controlWardsBought: stat(s, 'VISION_WARDS_BOUGHT_IN_GAME') ?? 0,
        turretKills: tur,
        timeCcOthers: stat(s, 'TIME_CCING_OTHERS'),
      });
    }

    teams.push({
      teamId,
      win,
      dragons: stat(ts, 'DRAGON_KILLS') ?? 0,
      barons: stat(ts, 'BARON_KILLS') ?? 0,
      heralds: stat(ts, 'RIFT_HERALD_KILLS') ?? 0,
      voidgrubs: stat(ts, 'HORDE_KILLS') ?? 0,
      atakhan: stat(ts, 'ATAKHAN_KILLS') ?? 0,
      towers: stat(ts, 'TOWER_KILLS') ?? turretSum,
      inhibitors: stat(ts, 'BARRACKS_KILLED') ?? 0,
    });
  }

  const targetPuuid = myPuuid || lpPuuid;
  const me =
    (targetPuuid ? participants.find((p) => p.puuid === targetPuuid) : undefined) ??
    (asNum(lp?.championId)
      ? participants.find(
          (p) =>
            p.championId ===
            resolveDraftmasterChampionId({ numericKey: asNum(lp?.championId), dynamicKeyMap }),
        )
      : undefined);

  if (!me) return null;
  return {
    matchId: asNum(eog.gameId) ? `EOG_${asNum(eog.gameId)}` : `EOG_${Date.now()}`,
    source: 'LCU_EOG',
    queueId: null,
    createdAtMs: Date.now(),
    durationSec: Math.max(1, Math.round(asNum(eog.gameLength) ?? 0)),
    myParticipantId: me.participantId,
    myPuuid: targetPuuid,
    participants,
    teams,
    timeline: null,
  };
}

// ---------- Helpers numéricos y de formato ----------
