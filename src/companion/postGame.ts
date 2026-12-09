/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Motor de análisis post-partida (Companion Fase F).
 *
 * Funciones puras y deterministas (sin red ni DOM):
 *  - Normaliza partidas completas de LCU (`/lol-match-history/v1/games/{id}` + `game-timelines/{id}`,
 *    o fallback `/lol-end-of-game/v1/eog-stats-block`) y Riot Match-V5 (`MatchDto` + `TimelineDto`).
 *  - No inventa datos: cuando falta la línea de tiempo o el rol del rival directo, lo declara
 *    explícitamente y degrada sin fabricar cifras.
 *  - Prioriza decisiones de alto impacto (muertes con pérdida de objetivos, ventajas perdidas,
 *    caída de farmeo tras el carril y patrones recurrentes) por encima de volcados de estadísticas.
 */
import type { Role } from '../types';
import { resolveDraftmasterChampionId } from '../utils/championNumericKeys';
import { laneToRole, type RecentGame } from './playerProfile';

export type GamePhaseId = 'EARLY' | 'MID' | 'LATE';
export type PhaseVerdict = 'STRONG' | 'EVEN' | 'BEHIND' | 'UNAVAILABLE';
export type ImpactSeverity = 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
export type DeathContext = 'SOLO' | 'GANK_OR_PICK' | 'TEAMFIGHT';
export type PostGameSource = 'LCU_EOG' | 'LCU_HISTORY' | 'RIOT_MATCH_V5' | 'DEMO';

export interface PostGameParticipant {
  participantId: number;
  teamId: 100 | 200;
  puuid?: string;
  summonerName?: string;
  championId: string | null;
  role: Role | null;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  goldEarned: number;
  damageToChampions: number;
  damageToObjectives: number;
  visionScore: number;
  wardsPlaced: number;
  wardsKilled: number;
  controlWardsBought: number;
  turretKills: number;
  soloKills?: number;
  timeCcOthers?: number;
}

export interface PostGameTeamStats {
  teamId: 100 | 200;
  win: boolean;
  dragons: number;
  barons: number;
  heralds: number;
  voidgrubs: number;
  atakhan: number;
  towers: number;
  inhibitors: number;
  firstBlood?: boolean;
  firstTower?: boolean;
  firstDragon?: boolean;
}

export interface PostGameFrameParticipant {
  totalGold: number;
  xp: number;
  level: number;
  minionsKilled: number;
  jungleMinionsKilled: number;
}

export interface PostGameTimelineFrame {
  timestampMs: number;
  minute: number;
  participants: Record<number, PostGameFrameParticipant>;
}

export type EliteMonsterKind = 'DRAGON' | 'BARON_NASHOR' | 'RIFTHERALD' | 'HORDE' | 'ATAKHAN' | 'OTHER';

export type PostGameTimelineEvent =
  | {
      type: 'CHAMPION_KILL';
      timestampMs: number;
      killerId: number;
      victimId: number;
      assistingIds: number[];
      x?: number;
      y?: number;
    }
  | {
      type: 'ELITE_MONSTER_KILL';
      timestampMs: number;
      monsterType: EliteMonsterKind;
      killerTeamId: 100 | 200 | null;
      killerId: number;
      assistingIds: number[];
    }
  | {
      type: 'BUILDING_KILL';
      timestampMs: number;
      buildingType: 'TOWER_BUILDING' | 'INHIBITOR_BUILDING';
      laneType?: string;
      towerType?: string;
      lostTeamId: 100 | 200;
      killerTeamId: 100 | 200;
      killerId: number;
      assistingIds: number[];
    }
  | {
      type: 'TURRET_PLATE_DESTROYED';
      timestampMs: number;
      lostTeamId: 100 | 200;
      killerTeamId: 100 | 200;
      killerId: number;
    };

import type { MatchDetail } from './matchDetailTypes';
import { buildMatchDetail } from './matchDetail';

export interface PostGameMatchInput {
  matchId: string;
  source: PostGameSource;
  queueId: number | null;
  createdAtMs: number | null;
  durationSec: number;
  myParticipantId: number;
  myPuuid?: string;
  participants: PostGameParticipant[];
  teams: PostGameTeamStats[];
  timeline?: {
    frames: PostGameTimelineFrame[];
    events: PostGameTimelineEvent[];
  } | null;
  /** Detalle enriquecido (solo Riot Match-V5). */
  detail?: MatchDetail | null;
}

export interface PhasePerformance {
  phase: GamePhaseId;
  windowLabel: string;
  available: boolean;
  durationMin: number;
  kills: number;
  deaths: number;
  assists: number;
  csGained: number;
  csPerMin: number;
  laneGoldDiffDelta: number | null;
  teamGoldDiffDelta: number | null;
  laneCsDiffDelta: number | null;
  objectiveParticipations: number;
  verdict: PhaseVerdict;
  summary: string;
}

export interface DeathConsequence {
  kind: 'ELITE_LOST' | 'TOWER_LOST' | 'GOLD_SWING' | 'PRE_OBJECTIVE_WINDOW';
  delaySec: number;
  /** Épico perdido (para localizar el texto en la interfaz). */
  monster?: string;
  inhibitor?: boolean;
  label: string;
  severity: ImpactSeverity;
}

export interface AnalyzedDeath {
  index: number;
  timestampSec: number;
  timeLabel: string;
  phase: GamePhaseId;
  attackersCount: number;
  context: DeathContext;
  traded: boolean;
  respawnWindowSec: number;
  goldSwingVsTeam: number | null;
  goldSwingVsLane: number | null;
  consequences: DeathConsequence[];
  impactScore: number;
  impactLevel: ImpactSeverity;
  summary: string;
}

export interface DeathsAnalysis {
  available: boolean;
  totalDeaths: number;
  uncompensatedDeaths: number;
  preObjectiveDeaths: number;
  earlyLaneDeaths: number;
  isolatedMidLateDeaths: number;
  events: AnalyzedDeath[];
  topCostlyDeaths: AnalyzedDeath[];
  summary: string;
}

export interface GoldCheckpoint {
  minute: number;
  label: string;
  myGold: number;
  opponentGold: number | null;
  laneDiff: number | null;
  teamDiff: number;
}

export type GoldTrajectory = 'SNOWBALLED' | 'THROWN_LEAD' | 'COMEBACK' | 'CHRONIC_DEFICIT' | 'BACK_AND_FORTH';

export interface GoldAnalysis {
  availableTimeline: boolean;
  checkpoints: GoldCheckpoint[];
  laneDiffAt10: number | null;
  laneDiffAt14: number | null;
  laneDiffAt20: number | null;
  laneDiffEnd: number | null;
  teamDiffAt10: number | null;
  teamDiffAt14: number | null;
  teamDiffAt20: number | null;
  teamDiffEnd: number;
  peakTeamLead: number;
  worstTeamDeficit: number;
  peakLaneLead: number | null;
  worstLaneDeficit: number | null;
  trajectory: GoldTrajectory;
  summary: string;
}

export interface ObjectivesAnalysis {
  allyDragons: number;
  enemyDragons: number;
  allyVoidgrubs: number;
  enemyVoidgrubs: number;
  allyHeralds: number;
  enemyHeralds: number;
  allyBarons: number;
  enemyBarons: number;
  allyAtakhan: number;
  enemyAtakhan: number;
  allyTowers: number;
  enemyTowers: number;
  playerEliteTakedowns: number | null;
  totalAllyElites: number;
  eliteParticipationPct: number | null;
  playerTowerTakedowns: number | null;
  totalAllyTowers: number;
  towerParticipationPct: number | null;
  damageToObjectives: number;
  teamObjectiveDamageSharePct: number;
  missedObjectiveWindows: number;
  verdict: 'HIGH' | 'AVERAGE' | 'LOW';
  summary: string;
}

export interface LaningAnalysis {
  available: boolean;
  opponentChampionId: string | null;
  opponentRole: Role | null;
  csAt10: number | null;
  csDiffAt10: number | null;
  csAt14: number | null;
  csDiffAt14: number | null;
  goldDiffAt10: number | null;
  goldDiffAt14: number | null;
  xpDiffAt14: number | null;
  levelDiffAt14: number | null;
  earlyKills: number | null;
  earlyDeaths: number | null;
  earlyAssists: number | null;
  platesTaken: number | null;
  platesLost: number | null;
  verdict: 'DOMINANT' | 'AHEAD' | 'EVEN' | 'BEHIND' | 'UNAVAILABLE';
  summary: string;
}

export interface FundamentalsAnalysis {
  kda: number;
  killParticipationPct: number | null;
  damagePerMin: number;
  damageSharePct: number;
  goldSharePct: number;
  damagePerGold: number;
  csTotal: number;
  csPerMin: number;
  earlyCsPerMin: number | null;
  postLaneCsPerMin: number | null;
  csDropOffPerMin: number | null;
  visionScore: number;
  visionPerMin: number;
  wardsPlaced: number;
  wardsKilled: number;
  controlWardsBought: number;
  csVerdict: 'HIGH' | 'SOLID' | 'LOW' | 'NOT_APPLICABLE';
  damageVerdict: 'HIGH' | 'SOLID' | 'LOW';
  visionVerdict: 'HIGH' | 'SOLID' | 'LOW';
  summary: string;
}

export interface PostGameInsight {
  id: string;
  kind: 'STRENGTH' | 'MISTAKE';
  severity: ImpactSeverity;
  title: string;
  detail: string;
  timestampLabel?: string;
}

export interface ActionablePriority {
  id: string;
  title: string;
  why: string;
  nextGameAction: string;
}

export interface RecurringPattern {
  id: string;
  kind: 'IMPROVE' | 'STRENGTH';
  sampleSize: number;
  affectedGames: number;
  title: string;
  metricText: string;
  action: string;
}

export interface RecurringPatternsReport {
  sampleSize: number;
  insufficientSample: boolean;
  patterns: RecurringPattern[];
  summary: string;
}

export interface PostGameAnalysis {
  matchId: string;
  source: PostGameSource;
  hasTimeline: boolean;
  durationSec: number;
  durationLabel: string;
  win: boolean;
  queueId: number | null;
  me: {
    championId: string | null;
    role: Role | null;
    kills: number;
    deaths: number;
    assists: number;
    kda: number;
  };
  opponent: {
    championId: string | null;
    role: Role | null;
  } | null;
  phases: PhasePerformance[];
  deaths: DeathsAnalysis;
  gold: GoldAnalysis;
  objectives: ObjectivesAnalysis;
  laning: LaningAnalysis;
  fundamentals: FundamentalsAnalysis;
  keyStrengths: PostGameInsight[];
  keyMistakes: PostGameInsight[];
  topActionablePriority: ActionablePriority[];
  recurringPatterns: RecurringPatternsReport;
}

// ---------- Normalizadores externos (Riot Match-V5, LCU Match History, LCU EoG) ----------

export interface RiotMatchV5ParticipantDto {
  participantId?: number;
  teamId?: number;
  puuid?: string;
  riotIdGameName?: string;
  summonerName?: string;
  championId?: number;
  championName?: string;
  teamPosition?: string;
  individualPosition?: string;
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
  challenges?: { soloKills?: number };
  timeCCingOthers?: number;
}

export interface RiotMatchV5TeamDto {
  teamId?: number;
  win?: boolean;
  objectives?: {
    baron?: { kills?: number };
    dragon?: { kills?: number };
    riftHerald?: { kills?: number };
    horde?: { kills?: number };
    atakhan?: { kills?: number };
    tower?: { kills?: number };
    inhibitor?: { kills?: number };
    champion?: { first?: boolean };
  };
}

export interface RiotMatchV5Dto {
  metadata?: { matchId?: string; participants?: string[] };
  info?: {
    gameDuration?: number;
    gameEndTimestamp?: number;
    gameCreation?: number;
    queueId?: number;
    participants?: RiotMatchV5ParticipantDto[];
    teams?: RiotMatchV5TeamDto[];
  };
}

export interface RawTimelineParticipantFrame {
  totalGold?: number;
  xp?: number;
  level?: number;
  minionsKilled?: number;
  jungleMinionsKilled?: number;
}

export interface RawTimelineEvent {
  type?: string;
  timestamp?: number;
  killerId?: number;
  victimId?: number;
  assistingParticipantIds?: number[];
  position?: { x?: number; y?: number };
  monsterType?: string;
  killerTeamId?: number;
  buildingType?: string;
  laneType?: string;
  towerType?: string;
  teamId?: number;
}

export interface RawTimelineDto {
  info?: {
    frames?: Array<{
      timestamp?: number;
      participantFrames?: Record<string, RawTimelineParticipantFrame>;
      events?: RawTimelineEvent[];
    }>;
  };
  frames?: Array<{
    timestamp?: number;
    participantFrames?: Record<string, RawTimelineParticipantFrame>;
    events?: RawTimelineEvent[];
  }>;
}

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

export function formatMatchTime(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

function signed(n: number): string {
  const r = Math.round(n);
  return r >= 0 ? `+${r.toLocaleString('en-US')}` : `${r.toLocaleString('en-US')}`;
}

function phaseForSec(sec: number): GamePhaseId {
  if (sec < 14 * 60) return 'EARLY';
  if (sec < 25 * 60) return 'MID';
  return 'LATE';
}

function frameAtOrNearMinute(frames: PostGameTimelineFrame[], targetMinute: number): PostGameTimelineFrame | null {
  if (!frames.length) return null;
  let best: PostGameTimelineFrame | null = null;
  let bestDist = Infinity;
  for (const f of frames) {
    const dist = Math.abs(f.timestampMs - targetMinute * 60_000);
    if (dist < bestDist) {
      bestDist = dist;
      best = f;
    }
  }
  return bestDist <= 75_000 ? best : null;
}

function frameAtSec(frames: PostGameTimelineFrame[], sec: number): PostGameTimelineFrame | null {
  if (!frames.length) return null;
  const targetMs = sec * 1000;
  let best = frames[0];
  let bestDist = Math.abs(best.timestampMs - targetMs);
  for (const f of frames) {
    const d = Math.abs(f.timestampMs - targetMs);
    if (d < bestDist) {
      bestDist = d;
      best = f;
    }
  }
  return best;
}

function csInFrame(pf: PostGameFrameParticipant | undefined): number {
  if (!pf) return 0;
  return pf.minionsKilled + pf.jungleMinionsKilled;
}

function teamGoldInFrame(frame: PostGameTimelineFrame, teamIds: number[]): number {
  let sum = 0;
  for (const pid of teamIds) sum += frame.participants[pid]?.totalGold ?? 0;
  return sum;
}

function monsterLabelEs(kind: EliteMonsterKind): string {
  switch (kind) {
    case 'DRAGON': return 'Dragón';
    case 'BARON_NASHOR': return 'Barón Nashor';
    case 'RIFTHERALD': return 'Heraldo';
    case 'HORDE': return 'Larvas del Vacío';
    case 'ATAKHAN': return 'Atakhan';
    default: return 'objetivo épico';
  }
}

function estimateRespawnWindowSec(level: number, minute: number): number {
  const base = 10 + Math.max(1, level) * 2.5 + (minute > 15 ? (minute - 15) * 1.35 : 0);
  return Math.max(14, Math.min(68, Math.round(base)));
}

// ---------- Cálculos por dimensión ----------

function analyzeGold(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  opponent: PostGameParticipant | null,
  allyIds: number[],
  enemyIds: number[],
): GoldAnalysis {
  const frames = match.timeline?.frames ?? [];
  const durationMin = Math.max(1, match.durationSec / 60);
  const myTeamTotalGold = match.participants.filter((p) => p.teamId === me.teamId).reduce((s, p) => s + p.goldEarned, 0);
  const enemyTeamTotalGold = match.participants.filter((p) => p.teamId !== me.teamId).reduce((s, p) => s + p.goldEarned, 0);
  const teamDiffEnd = myTeamTotalGold - enemyTeamTotalGold;
  const laneDiffEnd = opponent ? me.goldEarned - opponent.goldEarned : null;

  if (frames.length < 2) {
    return {
      availableTimeline: false,
      checkpoints: [
        {
          minute: Math.round(durationMin),
          label: 'Final',
          myGold: me.goldEarned,
          opponentGold: opponent ? opponent.goldEarned : null,
          laneDiff: laneDiffEnd,
          teamDiff: teamDiffEnd,
        },
      ],
      laneDiffAt10: null,
      laneDiffAt14: null,
      laneDiffAt20: null,
      laneDiffEnd,
      teamDiffAt10: null,
      teamDiffAt14: null,
      teamDiffAt20: null,
      teamDiffEnd,
      peakTeamLead: Math.max(0, teamDiffEnd),
      worstTeamDeficit: Math.min(0, teamDiffEnd),
      peakLaneLead: laneDiffEnd !== null ? Math.max(0, laneDiffEnd) : null,
      worstLaneDeficit: laneDiffEnd !== null ? Math.min(0, laneDiffEnd) : null,
      trajectory: teamDiffEnd >= 1500 && me.win ? 'SNOWBALLED' : teamDiffEnd <= -1500 && !me.win ? 'CHRONIC_DEFICIT' : 'BACK_AND_FORTH',
      summary:
        laneDiffEnd !== null
          ? `Sin timeline minuto a minuto: diferencia final de ${signed(laneDiffEnd)} oro vs ${opponent?.championId ?? 'rival'} y ${signed(teamDiffEnd)} oro de equipo.`
          : `Sin timeline minuto a minuto: diferencia final de ${signed(teamDiffEnd)} oro de equipo.`,
    };
  }

  let peakTeamLead = 0;
  let worstTeamDeficit = 0;
  let peakLaneLead: number | null = opponent ? 0 : null;
  let worstLaneDeficit: number | null = opponent ? 0 : null;

  for (const f of frames) {
    const tDiff = teamGoldInFrame(f, allyIds) - teamGoldInFrame(f, enemyIds);
    if (tDiff > peakTeamLead) peakTeamLead = tDiff;
    if (tDiff < worstTeamDeficit) worstTeamDeficit = tDiff;
    if (opponent) {
      const myG = f.participants[me.participantId]?.totalGold;
      const oppG = f.participants[opponent.participantId]?.totalGold;
      if (typeof myG === 'number' && typeof oppG === 'number') {
        const lDiff = myG - oppG;
        if (peakLaneLead === null || lDiff > peakLaneLead) peakLaneLead = lDiff;
        if (worstLaneDeficit === null || lDiff < worstLaneDeficit) worstLaneDeficit = lDiff;
      }
    }
  }

  const atMin = (m: number) => {
    const f = frameAtOrNearMinute(frames, m);
    if (!f) return null;
    const myG = f.participants[me.participantId]?.totalGold ?? 0;
    const oppG = opponent ? (f.participants[opponent.participantId]?.totalGold ?? null) : null;
    const laneDiff = oppG !== null ? myG - oppG : null;
    const teamDiff = teamGoldInFrame(f, allyIds) - teamGoldInFrame(f, enemyIds);
    return { minute: m, label: `${m}'`, myGold: myG, opponentGold: oppG, laneDiff, teamDiff };
  };

  const c10 = atMin(10);
  const c14 = atMin(14);
  const c20 = durationMin >= 19.5 ? atMin(20) : null;
  const endCheckpoint: GoldCheckpoint = {
    minute: Math.round(durationMin),
    label: 'Final',
    myGold: me.goldEarned,
    opponentGold: opponent ? opponent.goldEarned : null,
    laneDiff: laneDiffEnd,
    teamDiff: teamDiffEnd,
  };

  const checkpoints = [c10, c14, c20, endCheckpoint].filter((x): x is GoldCheckpoint => x !== null);
  const laneDiffAt10 = c10?.laneDiff ?? null;
  const laneDiffAt14 = c14?.laneDiff ?? null;
  const laneDiffAt20 = c20?.laneDiff ?? null;
  const teamDiffAt10 = c10?.teamDiff ?? null;
  const teamDiffAt14 = c14?.teamDiff ?? null;
  const teamDiffAt20 = c20?.teamDiff ?? null;

  let trajectory: GoldTrajectory = 'BACK_AND_FORTH';
  if (!me.win && (peakTeamLead >= 1500 || (laneDiffAt14 !== null && laneDiffAt14 >= 600 && teamDiffEnd < -1000))) {
    trajectory = 'THROWN_LEAD';
  } else if (me.win && worstTeamDeficit <= -1800) {
    trajectory = 'COMEBACK';
  } else if (me.win && worstTeamDeficit > -900 && teamDiffEnd >= 2500) {
    trajectory = 'SNOWBALLED';
  } else if (!me.win && peakTeamLead < 900 && teamDiffEnd <= -2500) {
    trajectory = 'CHRONIC_DEFICIT';
  }

  let summary = `Diferencia de equipo: ${teamDiffAt14 !== null ? `${signed(teamDiffAt14)} al 14'` : ''} → ${signed(teamDiffEnd)} al final.`;
  if (trajectory === 'THROWN_LEAD') {
    summary = `Ventaja no convertida: llegaron a liderar por ${signed(peakTeamLead)} oro${laneDiffAt14 !== null && laneDiffAt14 >= 500 ? ` (tu carril ${signed(laneDiffAt14)} al 14')` : ''} antes de ceder ${signed(teamDiffEnd)} al cierre.`;
  } else if (trajectory === 'COMEBACK') {
    summary = `Remontada sólida: superaron un déficit máximo de ${signed(worstTeamDeficit)} oro hasta cerrar ${signed(teamDiffEnd)}.`;
  } else if (trajectory === 'SNOWBALLED') {
    summary = `Control progresivo de economía: ventaja escalada hasta ${signed(teamDiffEnd)} oro sin perder la iniciativa.`;
  } else if (trajectory === 'CHRONIC_DEFICIT') {
    summary = `Economía siempre cuesta arriba (pico máximo ${signed(peakTeamLead)} oro, déficit mínimo ${signed(worstTeamDeficit)}).`;
  }

  return {
    availableTimeline: true,
    checkpoints,
    laneDiffAt10,
    laneDiffAt14,
    laneDiffAt20,
    laneDiffEnd,
    teamDiffAt10,
    teamDiffAt14,
    teamDiffAt20,
    teamDiffEnd,
    peakTeamLead,
    worstTeamDeficit,
    peakLaneLead,
    worstLaneDeficit,
    trajectory,
    summary: summary.trim(),
  };
}

function analyzeDeaths(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  opponent: PostGameParticipant | null,
  allyIds: number[],
  enemyIds: number[],
): DeathsAnalysis {
  const timeline = match.timeline;
  if (!timeline || timeline.frames.length === 0) {
    return {
      available: false,
      totalDeaths: me.deaths,
      uncompensatedDeaths: 0,
      preObjectiveDeaths: 0,
      earlyLaneDeaths: 0,
      isolatedMidLateDeaths: 0,
      events: [],
      topCostlyDeaths: [],
      summary:
        me.deaths === 0
          ? '0 muertes en la partida.'
          : `${me.deaths} muerte${me.deaths > 1 ? 's' : ''} totales (sin timeline para medir exactamente qué objetivos o ventajas se perdieron tras cada una).`,
    };
  }

  const allySet = new Set(allyIds);
  const myKillsAndAssists = new Set<number>();
  void myKillsAndAssists;

  const deathEvents = timeline.events
    .filter((e): e is Extract<PostGameTimelineEvent, { type: 'CHAMPION_KILL' }> => e.type === 'CHAMPION_KILL' && e.victimId === me.participantId)
    .sort((a, b) => a.timestampMs - b.timestampMs);

  if (deathEvents.length === 0) {
    return {
      available: true,
      totalDeaths: 0,
      uncompensatedDeaths: 0,
      preObjectiveDeaths: 0,
      earlyLaneDeaths: 0,
      isolatedMidLateDeaths: 0,
      events: [],
      topCostlyDeaths: [],
      summary: 'Partida limpia: 0 muertes registradas en la línea de tiempo.',
    };
  }

  const analyzed: AnalyzedDeath[] = deathEvents.map((ev, idx) => {
    const timestampSec = Math.round(ev.timestampMs / 1000);
    const timeLabel = formatMatchTime(timestampSec);
    const phase = phaseForSec(timestampSec);
    const attackersCount = (ev.killerId > 0 ? 1 : 0) + ev.assistingIds.length;

    const nearbyAllyEvents = timeline.events.filter((other) => {
      if (other.type !== 'CHAMPION_KILL') return false;
      const dt = Math.abs(other.timestampMs - ev.timestampMs);
      return dt <= 12_000 && other !== ev;
    }) as Array<Extract<PostGameTimelineEvent, { type: 'CHAMPION_KILL' }>>;

    const alliedDeathsNearby = nearbyAllyEvents.filter((k) => allySet.has(k.victimId)).length;
    const enemyDeathsNearby = nearbyAllyEvents.filter((k) => !allySet.has(k.victimId)).length;
    const enemyObjectivesInWindow = timeline.events.filter(
      (other) =>
        (other.type === 'ELITE_MONSTER_KILL' && other.killerTeamId !== null && other.killerTeamId !== me.teamId) ||
        (other.type === 'BUILDING_KILL' && other.lostTeamId === me.teamId),
    );
    const allyObjectivesInTrade = timeline.events.filter(
      (other) =>
        Math.abs(other.timestampMs - ev.timestampMs) <= 15_000 &&
        ((other.type === 'ELITE_MONSTER_KILL' && other.killerTeamId === me.teamId) ||
          (other.type === 'BUILDING_KILL' && other.killerTeamId === me.teamId)),
    );

    // Misma regla que el detalle de partida: 3+ kills dentro de 20 s (contando esta) es una pelea grupal.
    const killsWithin20s = timeline.events.filter((other) => other.type === 'CHAMPION_KILL' && Math.abs(other.timestampMs - ev.timestampMs) <= 20_000).length;
    const context: DeathContext =
      killsWithin20s >= 3 || alliedDeathsNearby >= 1 || attackersCount >= 4 || enemyDeathsNearby >= 2
        ? 'TEAMFIGHT'
        : attackersCount <= 1
          ? 'SOLO'
          : 'GANK_OR_PICK';
    const traded = enemyDeathsNearby >= 1 || allyObjectivesInTrade.length >= 1;

    const frameBefore = frameAtSec(timeline.frames, Math.max(0, timestampSec - 25));
    const myLevel = frameBefore?.participants[me.participantId]?.level ?? Math.max(1, Math.min(18, Math.round(timestampSec / 95)));
    const respawnWindowSec = estimateRespawnWindowSec(myLevel, timestampSec / 60);
    const windowEndMs = ev.timestampMs + (respawnWindowSec + 12) * 1000;

    const consequences: DeathConsequence[] = [];
    let impactScore = traded ? 1 : 3;

    for (const obj of enemyObjectivesInWindow) {
      if (obj.timestampMs < ev.timestampMs || obj.timestampMs > windowEndMs) continue;
      const delaySec = Math.max(1, Math.round((obj.timestampMs - ev.timestampMs) / 1000));
      if (obj.type === 'ELITE_MONSTER_KILL') {
        const isMajor = obj.monsterType === 'BARON_NASHOR' || obj.monsterType === 'ATAKHAN' || obj.monsterType === 'DRAGON';
        const sev: ImpactSeverity = obj.monsterType === 'BARON_NASHOR' || obj.monsterType === 'ATAKHAN' ? 'CRITICAL' : isMajor ? 'HIGH' : 'MODERATE';
        impactScore += obj.monsterType === 'BARON_NASHOR' || obj.monsterType === 'ATAKHAN' ? 6 : 4;
        consequences.push({
          kind: 'ELITE_LOST',
          delaySec,
          monster: obj.monsterType,
          label: `${delaySec}s después el rival tomó ${monsterLabelEs(obj.monsterType)}`,
          severity: sev,
        });
      } else if (obj.type === 'BUILDING_KILL') {
        const isInhib = obj.buildingType === 'INHIBITOR_BUILDING';
        impactScore += isInhib ? 4 : 3;
        consequences.push({
          kind: 'TOWER_LOST',
          delaySec,
          inhibitor: isInhib,
          label: `${delaySec}s después cayó ${isInhib ? 'un inhibidor' : 'una torre'} aliada`,
          severity: isInhib ? 'HIGH' : 'MODERATE',
        });
      }
    }

    const frameAfter = frameAtSec(timeline.frames, timestampSec + respawnWindowSec + 15);
    let goldSwingVsTeam: number | null = null;
    let goldSwingVsLane: number | null = null;
    if (frameBefore && frameAfter) {
      const beforeT = teamGoldInFrame(frameBefore, allyIds) - teamGoldInFrame(frameBefore, enemyIds);
      const afterT = teamGoldInFrame(frameAfter, allyIds) - teamGoldInFrame(frameAfter, enemyIds);
      goldSwingVsTeam = afterT - beforeT;
      if (opponent) {
        const beforeL =
          (frameBefore.participants[me.participantId]?.totalGold ?? 0) -
          (frameBefore.participants[opponent.participantId]?.totalGold ?? 0);
        const afterL =
          (frameAfter.participants[me.participantId]?.totalGold ?? 0) -
          (frameAfter.participants[opponent.participantId]?.totalGold ?? 0);
        goldSwingVsLane = afterL - beforeL;
      }
      if (goldSwingVsTeam <= -700 && !traded) {
        impactScore += 2;
        consequences.push({
          kind: 'GOLD_SWING',
          delaySec: respawnWindowSec,
          label: `Balance de oro del equipo ${signed(goldSwingVsTeam)} en la ventana de muerte`,
          severity: goldSwingVsTeam <= -1300 ? 'HIGH' : 'MODERATE',
        });
      }
    }

    if (!traded && phase !== 'EARLY' && context !== 'TEAMFIGHT') impactScore += 2;
    if (phase === 'EARLY' && context === 'SOLO') impactScore += 1;

    const impactLevel: ImpactSeverity =
      impactScore >= 9 ? 'CRITICAL' : impactScore >= 6 ? 'HIGH' : impactScore >= 3 ? 'MODERATE' : 'LOW';

    const ctxText =
      context === 'SOLO'
        ? 'duelo 1v1'
        : context === 'TEAMFIGHT'
          ? `pelea grupal (${attackersCount} rivales)`
          : `atrapado (${attackersCount} rivales)`;
    const tradeText = traded ? 'intercambiada' : 'sin intercambio';
    const consText = consequences.length > 0 ? consequences.map((c) => c.label).join('; ') : 'sin pérdida directa de estructuras ni épicos';

    return {
      index: idx + 1,
      timestampSec,
      timeLabel,
      phase,
      attackersCount,
      context,
      traded,
      respawnWindowSec,
      goldSwingVsTeam,
      goldSwingVsLane,
      consequences,
      impactScore,
      impactLevel,
      summary: `${timeLabel} (${ctxText}, ${tradeText}) — ${consText}.`,
    };
  });

  const uncompensatedDeaths = analyzed.filter((d) => !d.traded).length;
  const preObjectiveDeaths = analyzed.filter((d) => d.consequences.some((c) => c.kind === 'ELITE_LOST' || c.kind === 'TOWER_LOST')).length;
  const earlyLaneDeaths = analyzed.filter((d) => d.phase === 'EARLY').length;
  const isolatedMidLateDeaths = analyzed.filter((d) => d.phase !== 'EARLY' && d.context !== 'TEAMFIGHT' && !d.traded).length;
  const topCostlyDeaths = [...analyzed]
    .sort((a, b) => b.impactScore - a.impactScore || a.timestampSec - b.timestampSec)
    .slice(0, 3);

  const summary =
    preObjectiveDeaths > 0
      ? `${preObjectiveDeaths} de tus ${analyzed.length} muertes ocurrieron justo antes de que el rival asegurara épicos o torres (${uncompensatedDeaths} sin intercambio).`
      : isolatedMidLateDeaths > 0
        ? `${isolatedMidLateDeaths} muerte${isolatedMidLateDeaths > 1 ? 's' : ''} aislada${isolatedMidLateDeaths > 1 ? 's' : ''} tras el carril sin intercambio aliado.`
        : `${analyzed.length} muertes en total (${uncompensatedDeaths} sin intercambio, sin objetivos mayores cedidos directamente).`;

  return {
    available: true,
    totalDeaths: analyzed.length,
    uncompensatedDeaths,
    preObjectiveDeaths,
    earlyLaneDeaths,
    isolatedMidLateDeaths,
    events: analyzed,
    topCostlyDeaths,
    summary,
  };
}

function analyzePhases(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  opponent: PostGameParticipant | null,
  allyIds: number[],
  enemyIds: number[],
): PhasePerformance[] {
  const durationMin = match.durationSec / 60;
  const timeline = match.timeline;

  const specs: Array<{ phase: GamePhaseId; startMin: number; endMin: number; label: string }> = [
    { phase: 'EARLY', startMin: 0, endMin: Math.min(14, durationMin), label: '0–14m' },
    { phase: 'MID', startMin: 14, endMin: Math.min(25, durationMin), label: '14–25m' },
    { phase: 'LATE', startMin: 25, endMin: durationMin, label: '25m+' },
  ];

  return specs.map((spec) => {
    const happened = durationMin >= spec.startMin + 1;
    if (!happened || !timeline || timeline.frames.length < 2) {
      return {
        phase: spec.phase,
        windowLabel: spec.label,
        available: false,
        durationMin: happened ? Math.max(0, spec.endMin - spec.startMin) : 0,
        kills: 0,
        deaths: 0,
        assists: 0,
        csGained: 0,
        csPerMin: 0,
        laneGoldDiffDelta: null,
        teamGoldDiffDelta: null,
        laneCsDiffDelta: null,
        objectiveParticipations: 0,
        verdict: 'UNAVAILABLE',
        summary: !happened
          ? 'La partida terminó antes de entrar en esta fase.'
          : 'Sin línea de tiempo para desglosar esta fase.',
      };
    }

    const startSec = spec.startMin * 60;
    const endSec = Math.min(match.durationSec, spec.endMin * 60);
    const phaseMin = Math.max(1, (endSec - startSec) / 60);
    const fStart = frameAtSec(timeline.frames, startSec)!;
    const fEnd = frameAtSec(timeline.frames, endSec)!;

    const myStart = fStart.participants[me.participantId];
    const myEnd = fEnd.participants[me.participantId];
    const csGained = Math.max(0, csInFrame(myEnd) - csInFrame(myStart));
    const csPerMin = Number((csGained / phaseMin).toFixed(1));

    const tGoldStart = teamGoldInFrame(fStart, allyIds) - teamGoldInFrame(fStart, enemyIds);
    const tGoldEnd = teamGoldInFrame(fEnd, allyIds) - teamGoldInFrame(fEnd, enemyIds);
    const teamGoldDiffDelta = tGoldEnd - tGoldStart;

    let laneGoldDiffDelta: number | null = null;
    let laneCsDiffDelta: number | null = null;
    if (opponent) {
      const oppStart = fStart.participants[opponent.participantId];
      const oppEnd = fEnd.participants[opponent.participantId];
      if (myStart && myEnd && oppStart && oppEnd) {
        laneGoldDiffDelta = (myEnd.totalGold - oppEnd.totalGold) - (myStart.totalGold - oppStart.totalGold);
        laneCsDiffDelta = (csInFrame(myEnd) - csInFrame(oppEnd)) - (csInFrame(myStart) - csInFrame(oppStart));
      }
    }

    const startMs = startSec * 1000;
    const endMs = spec.phase === 'LATE' ? Infinity : endSec * 1000;
    let kills = 0;
    let deaths = 0;
    let assists = 0;
    let objectiveParticipations = 0;

    for (const ev of timeline.events) {
      if (ev.timestampMs < startMs || ev.timestampMs > endMs) continue;
      if (ev.type === 'CHAMPION_KILL') {
        if (ev.killerId === me.participantId) kills++;
        if (ev.victimId === me.participantId) deaths++;
        if (ev.assistingIds.includes(me.participantId)) assists++;
      } else if (ev.type === 'ELITE_MONSTER_KILL' && ev.killerTeamId === me.teamId) {
        if (ev.killerId === me.participantId || ev.assistingIds.includes(me.participantId)) objectiveParticipations++;
      } else if (ev.type === 'BUILDING_KILL' && ev.killerTeamId === me.teamId) {
        if (ev.killerId === me.participantId || ev.assistingIds.includes(me.participantId)) objectiveParticipations++;
      }
    }

    const metricDiff = laneGoldDiffDelta !== null ? laneGoldDiffDelta : teamGoldDiffDelta * 0.35;
    let score = 0;
    score += kills * 1.2 + assists * 0.7 - deaths * 1.6;
    score += objectiveParticipations * 0.8;
    if (metricDiff >= 450) score += 2;
    else if (metricDiff <= -450) score -= 2;
    if (me.role !== 'SUPPORT') {
      if (csPerMin >= 7.2) score += 1;
      else if (csPerMin < 4.5 && phaseMin >= 4) score -= 1.2;
    }

    const verdict: PhaseVerdict = score >= 1.8 ? 'STRONG' : score <= -1.4 ? 'BEHIND' : 'EVEN';
    const goldText =
      laneGoldDiffDelta !== null
        ? `${signed(laneGoldDiffDelta)} oro vs rival`
        : `${signed(teamGoldDiffDelta)} oro de equipo`;
    const csText = me.role === 'SUPPORT' ? '' : ` · ${csPerMin} CS/min`;
    const objText = objectiveParticipations > 0 ? ` · ${objectiveParticipations} obj` : '';
    const summary = `${kills}/${deaths}/${assists} · ${goldText}${csText}${objText}`;

    return {
      phase: spec.phase,
      windowLabel: spec.label,
      available: true,
      durationMin: Number(phaseMin.toFixed(1)),
      kills,
      deaths,
      assists,
      csGained,
      csPerMin,
      laneGoldDiffDelta,
      teamGoldDiffDelta,
      laneCsDiffDelta,
      objectiveParticipations,
      verdict,
      summary,
    };
  });
}

function analyzeObjectives(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  deaths: DeathsAnalysis,
): ObjectivesAnalysis {
  const allyTeam = match.teams.find((t) => t.teamId === me.teamId);
  const enemyTeam = match.teams.find((t) => t.teamId !== me.teamId);

  const allyDragons = allyTeam?.dragons ?? 0;
  const enemyDragons = enemyTeam?.dragons ?? 0;
  const allyVoidgrubs = allyTeam?.voidgrubs ?? 0;
  const enemyVoidgrubs = enemyTeam?.voidgrubs ?? 0;
  const allyHeralds = allyTeam?.heralds ?? 0;
  const enemyHeralds = enemyTeam?.heralds ?? 0;
  const allyBarons = allyTeam?.barons ?? 0;
  const enemyBarons = enemyTeam?.barons ?? 0;
  const allyAtakhan = allyTeam?.atakhan ?? 0;
  const enemyAtakhan = enemyTeam?.atakhan ?? 0;
  const allyTowers = allyTeam?.towers ?? 0;
  const enemyTowers = enemyTeam?.towers ?? 0;

  const allies = match.participants.filter((p) => p.teamId === me.teamId);
  const teamObjDmg = allies.reduce((s, p) => s + p.damageToObjectives, 0);
  const teamObjectiveDamageSharePct = teamObjDmg > 0 ? Math.round((me.damageToObjectives / teamObjDmg) * 100) : 0;

  let playerEliteTakedowns: number | null = null;
  let playerTowerTakedowns: number | null = null;
  let totalAllyElites = allyDragons + allyHeralds + allyBarons + allyAtakhan + (allyVoidgrubs > 0 ? 1 : 0);
  let totalAllyTowers = allyTowers;

  if (match.timeline?.events.length) {
    const eliteEvents = match.timeline.events.filter(
      (e): e is Extract<PostGameTimelineEvent, { type: 'ELITE_MONSTER_KILL' }> =>
        e.type === 'ELITE_MONSTER_KILL' && e.killerTeamId === me.teamId,
    );
    const towerEvents = match.timeline.events.filter(
      (e): e is Extract<PostGameTimelineEvent, { type: 'BUILDING_KILL' }> =>
        e.type === 'BUILDING_KILL' && e.killerTeamId === me.teamId && e.buildingType === 'TOWER_BUILDING',
    );
    totalAllyElites = eliteEvents.length || totalAllyElites;
    totalAllyTowers = towerEvents.length || totalAllyTowers;
    playerEliteTakedowns = eliteEvents.filter((e) => e.killerId === me.participantId || e.assistingIds.includes(me.participantId)).length;
    playerTowerTakedowns = towerEvents.filter((e) => e.killerId === me.participantId || e.assistingIds.includes(me.participantId)).length;
  }

  const eliteParticipationPct =
    playerEliteTakedowns !== null && totalAllyElites > 0 ? Math.round((playerEliteTakedowns / totalAllyElites) * 100) : null;
  const towerParticipationPct =
    playerTowerTakedowns !== null && totalAllyTowers > 0 ? Math.round((playerTowerTakedowns / totalAllyTowers) * 100) : null;
  const missedObjectiveWindows = deaths.preObjectiveDeaths;

  let verdict: 'HIGH' | 'AVERAGE' | 'LOW' = 'AVERAGE';
  if (
    ((eliteParticipationPct !== null && eliteParticipationPct >= 60) || teamObjectiveDamageSharePct >= 28) &&
    missedObjectiveWindows <= 1
  ) {
    verdict = 'HIGH';
  } else if (
    (eliteParticipationPct !== null && totalAllyElites >= 3 && eliteParticipationPct <= 25 && teamObjectiveDamageSharePct < 14) ||
    missedObjectiveWindows >= 2
  ) {
    verdict = 'LOW';
  }

  const parts: string[] = [`Dragones ${allyDragons}-${enemyDragons}`, `Barones ${allyBarons}-${enemyBarons}`, `Torres ${allyTowers}-${enemyTowers}`];
  if (playerEliteTakedowns !== null && totalAllyElites > 0) {
    parts.push(`estuviste en ${playerEliteTakedowns}/${totalAllyElites} épicos (${eliteParticipationPct}%)`);
  } else if (teamObjectiveDamageSharePct > 0) {
    parts.push(`${teamObjectiveDamageSharePct}% del daño a objetivos`);
  }

  return {
    allyDragons,
    enemyDragons,
    allyVoidgrubs,
    enemyVoidgrubs,
    allyHeralds,
    enemyHeralds,
    allyBarons,
    enemyBarons,
    allyAtakhan,
    enemyAtakhan,
    allyTowers,
    enemyTowers,
    playerEliteTakedowns,
    totalAllyElites,
    eliteParticipationPct,
    playerTowerTakedowns,
    totalAllyTowers,
    towerParticipationPct,
    damageToObjectives: me.damageToObjectives,
    teamObjectiveDamageSharePct,
    missedObjectiveWindows,
    verdict,
    summary: parts.join(' · '),
  };
}

function analyzeLaning(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  opponent: PostGameParticipant | null,
  gold: GoldAnalysis,
): LaningAnalysis {
  const frames = match.timeline?.frames ?? [];
  if (frames.length < 2) {
    return {
      available: false,
      opponentChampionId: opponent?.championId ?? null,
      opponentRole: opponent?.role ?? null,
      csAt10: null,
      csDiffAt10: null,
      csAt14: null,
      csDiffAt14: null,
      goldDiffAt10: gold.laneDiffAt10,
      goldDiffAt14: gold.laneDiffAt14,
      xpDiffAt14: null,
      levelDiffAt14: null,
      earlyKills: null,
      earlyDeaths: null,
      earlyAssists: null,
      platesTaken: null,
      platesLost: null,
      verdict: 'UNAVAILABLE',
      summary: opponent
        ? `Rival directo: ${opponent.championId ?? opponent.role}. Sin timeline no hay corte exacto al min 10/14.`
        : 'Sin timeline ni rol rival confirmado para aislar la fase de líneas.',
    };
  }

  const f10 = frameAtOrNearMinute(frames, 10);
  const f14 = frameAtOrNearMinute(frames, 14) ?? frames[frames.length - 1];
  const csAt10 = f10 ? csInFrame(f10.participants[me.participantId]) : null;
  const csAt14 = f14 ? csInFrame(f14.participants[me.participantId]) : null;
  const csDiffAt10 = f10 && opponent ? csInFrame(f10.participants[me.participantId]) - csInFrame(f10.participants[opponent.participantId]) : null;
  const csDiffAt14 = f14 && opponent ? csInFrame(f14.participants[me.participantId]) - csInFrame(f14.participants[opponent.participantId]) : null;
  const xpDiffAt14 =
    f14 && opponent && f14.participants[me.participantId] && f14.participants[opponent.participantId]
      ? f14.participants[me.participantId].xp - f14.participants[opponent.participantId].xp
      : null;
  const levelDiffAt14 =
    f14 && opponent && f14.participants[me.participantId] && f14.participants[opponent.participantId]
      ? f14.participants[me.participantId].level - f14.participants[opponent.participantId].level
      : null;

  let earlyKills = 0;
  let earlyDeaths = 0;
  let earlyAssists = 0;
  let platesTaken = 0;
  let platesLost = 0;
  for (const ev of match.timeline?.events ?? []) {
    if (ev.timestampMs > 14 * 60_000) continue;
    if (ev.type === 'CHAMPION_KILL') {
      if (ev.killerId === me.participantId) earlyKills++;
      if (ev.victimId === me.participantId) earlyDeaths++;
      if (ev.assistingIds.includes(me.participantId)) earlyAssists++;
    } else if (ev.type === 'TURRET_PLATE_DESTROYED') {
      if (ev.killerId === me.participantId) platesTaken++;
      else if (ev.lostTeamId === me.teamId && me.role !== 'JUNGLE') platesLost++;
    }
  }

  const g14 = gold.laneDiffAt14;
  let verdict: LaningAnalysis['verdict'] = 'EVEN';
  if (g14 !== null) {
    if (g14 >= 850 || (g14 >= 550 && earlyDeaths === 0)) verdict = 'DOMINANT';
    else if (g14 >= 300) verdict = 'AHEAD';
    else if (g14 <= -500 || earlyDeaths >= 2 && g14 <= -250) verdict = 'BEHIND';
  } else if (earlyDeaths >= 2 && earlyKills === 0) {
    verdict = 'BEHIND';
  } else if (earlyKills + earlyAssists >= 3 && earlyDeaths === 0) {
    verdict = 'AHEAD';
  }

  const oppName = opponent?.championId ?? (opponent?.role || 'rival de rol');
  const pieces: string[] = [];
  if (g14 !== null) pieces.push(`${signed(g14)} oro al 14' vs ${oppName}`);
  if (csDiffAt14 !== null && me.role !== 'SUPPORT') pieces.push(`${signed(csDiffAt14)} CS`);
  else if (csAt14 !== null && me.role !== 'SUPPORT') pieces.push(`${csAt14} CS al 14'`);
  pieces.push(`${earlyKills}/${earlyDeaths}/${earlyAssists} antes del 14'`);

  return {
    available: true,
    opponentChampionId: opponent?.championId ?? null,
    opponentRole: opponent?.role ?? null,
    csAt10,
    csDiffAt10,
    csAt14,
    csDiffAt14,
    goldDiffAt10: gold.laneDiffAt10,
    goldDiffAt14: g14,
    xpDiffAt14,
    levelDiffAt14,
    earlyKills,
    earlyDeaths,
    earlyAssists,
    platesTaken,
    platesLost,
    verdict,
    summary: pieces.join(' · '),
  };
}

function analyzeFundamentals(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  phases: PhasePerformance[],
): FundamentalsAnalysis {
  const durationMin = Math.max(1, match.durationSec / 60);
  const allies = match.participants.filter((p) => p.teamId === me.teamId);
  const teamKills = allies.reduce((s, p) => s + p.kills, 0);
  const teamDmg = allies.reduce((s, p) => s + p.damageToChampions, 0);
  const teamGold = allies.reduce((s, p) => s + p.goldEarned, 0);

  const kda = Number(((me.kills + me.assists) / Math.max(1, me.deaths)).toFixed(2));
  const killParticipationPct = teamKills > 0 ? Math.min(100, Math.round(((me.kills + me.assists) / teamKills) * 100)) : null;
  const damagePerMin = Math.round(me.damageToChampions / durationMin);
  const damageSharePct = teamDmg > 0 ? Math.round((me.damageToChampions / teamDmg) * 100) : 0;
  const goldSharePct = teamGold > 0 ? Math.round((me.goldEarned / teamGold) * 100) : 0;
  const damagePerGold = me.goldEarned > 0 ? Number((me.damageToChampions / me.goldEarned).toFixed(2)) : 0;

  const csPerMin = Number((me.cs / durationMin).toFixed(1));
  const earlyPhase = phases.find((p) => p.phase === 'EARLY' && p.available);
  const postPhases = phases.filter((p) => p.phase !== 'EARLY' && p.available);
  const earlyCsPerMin = earlyPhase ? earlyPhase.csPerMin : null;
  const postMin = postPhases.reduce((s, p) => s + p.durationMin, 0);
  const postCs = postPhases.reduce((s, p) => s + p.csGained, 0);
  const postLaneCsPerMin = postMin >= 3 ? Number((postCs / postMin).toFixed(1)) : null;
  const csDropOffPerMin =
    earlyCsPerMin !== null && postLaneCsPerMin !== null ? Number((earlyCsPerMin - postLaneCsPerMin).toFixed(1)) : null;

  const visionPerMin = Number((me.visionScore / durationMin).toFixed(2));

  let csVerdict: FundamentalsAnalysis['csVerdict'] = 'SOLID';
  if (me.role === 'SUPPORT') csVerdict = 'NOT_APPLICABLE';
  else if (me.role === 'JUNGLE') csVerdict = csPerMin >= 6.0 ? 'HIGH' : csPerMin >= 4.7 ? 'SOLID' : 'LOW';
  else csVerdict = csPerMin >= 7.2 ? 'HIGH' : csPerMin >= 5.6 ? 'SOLID' : 'LOW';

  const dmgExpect = me.role === 'SUPPORT' ? 11 : me.role === 'JUNGLE' ? 16 : 22;
  const damageVerdict: FundamentalsAnalysis['damageVerdict'] =
    damageSharePct >= dmgExpect + 6 || (me.role !== 'SUPPORT' && damagePerGold >= 1.75)
      ? 'HIGH'
      : damageSharePct < Math.max(8, dmgExpect - 6) && me.role !== 'SUPPORT'
        ? 'LOW'
        : 'SOLID';

  const visTarget = me.role === 'SUPPORT' ? 1.55 : me.role === 'JUNGLE' ? 0.85 : 0.65;
  const visionVerdict: FundamentalsAnalysis['visionVerdict'] =
    visionPerMin >= visTarget * 1.25 ? 'HIGH' : visionPerMin < visTarget * 0.65 ? 'LOW' : 'SOLID';

  const summary =
    me.role === 'SUPPORT'
      ? `Visión ${visionPerMin}/min (${me.controlWardsBought} Control Wards) · KP ${killParticipationPct ?? '—'}% · ${damageSharePct}% del daño.`
      : `${csPerMin} CS/min · ${damagePerMin} DPM (${damageSharePct}% daño) · Visión ${visionPerMin}/min (${me.controlWardsBought} Control).`;

  return {
    kda,
    killParticipationPct,
    damagePerMin,
    damageSharePct,
    goldSharePct,
    damagePerGold,
    csTotal: me.cs,
    csPerMin,
    earlyCsPerMin,
    postLaneCsPerMin,
    csDropOffPerMin,
    visionScore: me.visionScore,
    visionPerMin,
    wardsPlaced: me.wardsPlaced,
    wardsKilled: me.wardsKilled,
    controlWardsBought: me.controlWardsBought,
    csVerdict,
    damageVerdict,
    visionVerdict,
    summary,
  };
}

// ---------- Errores, Aciertos y Prioridades de mejora ----------

function synthesizeInsights(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  phases: PhasePerformance[],
  deaths: DeathsAnalysis,
  gold: GoldAnalysis,
  objectives: ObjectivesAnalysis,
  laning: LaningAnalysis,
  fundamentals: FundamentalsAnalysis,
): {
  keyStrengths: PostGameInsight[];
  keyMistakes: PostGameInsight[];
  topActionablePriority: ActionablePriority[];
} {
  const strengths: PostGameInsight[] = [];
  const mistakes: PostGameInsight[] = [];
  const durationMin = Math.max(1, match.durationSec / 60);

  // ---- ERRORES ----
  if (deaths.topCostlyDeaths.length > 0 && deaths.topCostlyDeaths[0].impactScore >= 6) {
    const worst = deaths.topCostlyDeaths[0];
    mistakes.push({
      id: 'costly-death',
      kind: 'MISTAKE',
      severity: worst.impactLevel,
      title: `Muerte de alto costo al ${worst.timeLabel}`,
      detail: worst.summary,
      timestampLabel: worst.timeLabel,
    });
  }

  if (gold.trajectory === 'THROWN_LEAD') {
    mistakes.push({
      id: 'thrown-lead',
      kind: 'MISTAKE',
      severity: 'HIGH',
      title: 'Ventaja temprana no convertida',
      detail: gold.summary,
    });
  }

  if (
    me.role !== 'SUPPORT' &&
    fundamentals.csDropOffPerMin !== null &&
    fundamentals.csDropOffPerMin >= 1.8 &&
    fundamentals.postLaneCsPerMin !== null &&
    fundamentals.postLaneCsPerMin < 5.5
  ) {
    mistakes.push({
      id: 'post-lane-cs-drop',
      kind: 'MISTAKE',
      severity: 'HIGH',
      title: `Caída de farmeo tras el 14' (−${fundamentals.csDropOffPerMin} CS/min)`,
      detail: `Pasaste de ${fundamentals.earlyCsPerMin} CS/min en carril a ${fundamentals.postLaneCsPerMin} CS/min en mid/late al rotar sin recoger oleadas.`,
    });
  } else if (fundamentals.csVerdict === 'LOW') {
    mistakes.push({
      id: 'low-cs',
      kind: 'MISTAKE',
      severity: 'MODERATE',
      title: `Ingreso de súbditos bajo (${fundamentals.csPerMin} CS/min)`,
      detail: `Cerraste con ${fundamentals.csTotal} CS en ${Math.round(durationMin)} min; limitó tu acceso a picos de objetos.`,
    });
  }

  if (laning.verdict === 'BEHIND' && laning.available) {
    mistakes.push({
      id: 'lane-deficit',
      kind: 'MISTAKE',
      severity: (laning.earlyDeaths ?? 0) >= 2 ? 'HIGH' : 'MODERATE',
      title: 'Desventaja en fase de líneas (0–14m)',
      detail: laning.summary,
    });
  }

  if (deaths.isolatedMidLateDeaths >= 2) {
    mistakes.push({
      id: 'isolated-deaths',
      kind: 'MISTAKE',
      severity: 'HIGH',
      title: `${deaths.isolatedMidLateDeaths} muertes aisladas en mid/late`,
      detail: 'Moriste lejos de tu equipo o sin intercambio en momentos donde el mapa requería control de oleadas o setup.',
    });
  } else if (!deaths.available && me.deaths >= 7) {
    mistakes.push({
      id: 'high-deaths',
      kind: 'MISTAKE',
      severity: 'HIGH',
      title: `Exceso de muertes (${me.deaths})`,
      detail: `${me.deaths} muertes en ${Math.round(durationMin)} min regalaron tiempo fuera del mapa y presión de mapa.`,
    });
  }

  if (fundamentals.visionVerdict === 'LOW' || (durationMin >= 20 && fundamentals.controlWardsBought === 0 && (me.role === 'SUPPORT' || me.role === 'JUNGLE'))) {
    mistakes.push({
      id: 'low-vision',
      kind: 'MISTAKE',
      severity: me.role === 'SUPPORT' ? 'HIGH' : 'MODERATE',
      title: 'Control de visión insuficiente',
      detail: `${fundamentals.visionPerMin} visión/min (${fundamentals.wardsPlaced} wards puestos, ${fundamentals.controlWardsBought} Control Wards comprados).`,
    });
  }

  if (objectives.verdict === 'LOW') {
    mistakes.push({
      id: 'low-objectives',
      kind: 'MISTAKE',
      severity: 'HIGH',
      title: 'Baja incidencia en objetivos',
      detail:
        objectives.missedObjectiveWindows >= 2
          ? `Faltaste a ${objectives.missedObjectiveWindows} ventanas de objetivos rivales por estar muerto.`
          : objectives.summary,
    });
  }

  if (
    me.role !== 'SUPPORT' &&
    fundamentals.goldSharePct >= 23 &&
    fundamentals.damageSharePct <= fundamentals.goldSharePct - 7
  ) {
    mistakes.push({
      id: 'low-dmg-conversion',
      kind: 'MISTAKE',
      severity: 'MODERATE',
      title: 'Baja conversión de oro en daño',
      detail: `Concentraste ${fundamentals.goldSharePct}% del oro del equipo pero generaste solo ${fundamentals.damageSharePct}% del daño a campeones.`,
    });
  }

  // ---- ACIERTOS ----
  if (laning.verdict === 'DOMINANT' || laning.verdict === 'AHEAD') {
    strengths.push({
      id: 'strong-lane',
      kind: 'STRENGTH',
      severity: laning.verdict === 'DOMINANT' ? 'HIGH' : 'MODERATE',
      title: 'Línea ganada al minuto 14',
      detail: laning.summary,
    });
  }

  if (objectives.verdict === 'HIGH') {
    strengths.push({
      id: 'high-objectives',
      kind: 'STRENGTH',
      severity: 'HIGH',
      title: 'Presencia decisiva en objetivos',
      detail: objectives.summary,
    });
  }

  if (deaths.totalDeaths <= 3 && durationMin >= 20 && deaths.preObjectiveDeaths === 0) {
    strengths.push({
      id: 'clean-survival',
      kind: 'STRENGTH',
      severity: 'HIGH',
      title: `Disciplina de supervivencia (${deaths.totalDeaths} muertes)`,
      detail: `No regalaste ninguna muerte antes de objetivos rivales en ${Math.round(durationMin)} min.`,
    });
  }

  if (fundamentals.damageVerdict === 'HIGH') {
    strengths.push({
      id: 'high-damage',
      kind: 'STRENGTH',
      severity: 'HIGH',
      title: `Impacto ofensivo (${fundamentals.damageSharePct}% del daño)`,
      detail: `${fundamentals.damagePerMin} DPM con eficiencia de ${fundamentals.damagePerGold} daño por cada punto de oro.`,
    });
  }

  if (fundamentals.csVerdict === 'HIGH' && (fundamentals.csDropOffPerMin === null || fundamentals.csDropOffPerMin < 1.5)) {
    strengths.push({
      id: 'consistent-farm',
      kind: 'STRENGTH',
      severity: 'MODERATE',
      title: `Farmeo sostenido (${fundamentals.csPerMin} CS/min)`,
      detail:
        fundamentals.postLaneCsPerMin !== null
          ? `Mantuviste ${fundamentals.postLaneCsPerMin} CS/min después del minuto 14 sin perder oleadas.`
          : `${fundamentals.csTotal} CS totales para sostener tus picos de poder.`,
    });
  }

  if (fundamentals.visionVerdict === 'HIGH') {
    strengths.push({
      id: 'strong-vision',
      kind: 'STRENGTH',
      severity: 'MODERATE',
      title: `Control de visión destacado (${fundamentals.visionPerMin}/min)`,
      detail: `${fundamentals.controlWardsBought} Control Wards y ${fundamentals.wardsKilled} wards rivales denegados.`,
    });
  }

  if (gold.trajectory === 'COMEBACK') {
    strengths.push({
      id: 'comeback',
      kind: 'STRENGTH',
      severity: 'HIGH',
      title: 'Capacidad de remontada',
      detail: gold.summary,
    });
  }

  const sevRank: Record<ImpactSeverity, number> = { CRITICAL: 4, HIGH: 3, MODERATE: 2, LOW: 1 };
  const keyMistakes = [...mistakes].sort((a, b) => sevRank[b.severity] - sevRank[a.severity]).slice(0, 3);
  const keyStrengths = [...strengths].sort((a, b) => sevRank[b.severity] - sevRank[a.severity]).slice(0, 3);

  const topActionablePriority: ActionablePriority[] = [];
  for (const m of keyMistakes.slice(0, 2)) {
    if (m.id === 'costly-death' || m.id === 'isolated-deaths' || m.id === 'high-deaths') {
      topActionablePriority.push({
        id: 'priority-deaths',
        title: 'Evitar muertes 45s antes de objetivos y sin visión lateral',
        why: m.detail,
        nextGameAction: 'Antes de cruzar río o empujar tier 2 tras min 14, verificá temporizador de Dragón/Barón y posición de los 5 rivales.',
      });
    } else if (m.id === 'post-lane-cs-drop' || m.id === 'low-cs') {
      topActionablePriority.push({
        id: 'priority-cs',
        title: 'Sostener el farmeo tras la fase de líneas (14m+)',
        why: m.detail,
        nextGameAction: 'Limpiá la oleada lateral asignada antes de agrupar hacia medio para no quedar atrás en experiencia y oro.',
      });
    } else if (m.id === 'thrown-lead') {
      topActionablePriority.push({
        id: 'priority-convert-lead',
        title: 'Convertir ventajas tempranas en torres y épicos sin forzar',
        why: m.detail,
        nextGameAction: 'Con ventaja al 14\', rotá a torres exteriores y visión profunda en la jungla rival antes de buscar peleas 5v5.',
      });
    } else if (m.id === 'lane-deficit') {
      topActionablePriority.push({
        id: 'priority-lane',
        title: 'Proteger los primeros niveles y los timers de gank (0–14m)',
        why: m.detail,
        nextGameAction: 'Si perdés el push temprano, priorizá XP y control de oleada cerca de torre en vez de intercambiar sin información del jungla.',
      });
    } else if (m.id === 'low-vision') {
      topActionablePriority.push({
        id: 'priority-vision',
        title: 'Comprar Control Wards y limpiar visión antes de objetivos',
        why: m.detail,
        nextGameAction: 'Llevá al menos 1 Control Ward en cada back relevante previo a Dragón o Barón.',
      });
    } else if (m.id === 'low-objectives') {
      topActionablePriority.push({
        id: 'priority-objectives',
        title: 'Llegar 30s antes al río en ventanas de objetivos neutros',
        why: m.detail,
        nextGameAction: 'Empujá tu línea 40s antes del spawn para rotar primero junto a tu jungla/soporte.',
      });
    } else if (m.id === 'low-dmg-conversion') {
      topActionablePriority.push({
        id: 'priority-dmg',
        title: 'Transformar el oro acumulado en presencia real en teamfights',
        why: m.detail,
        nextGameAction: 'Jugá alrededor de tus picos de 2 y 3 objetos forzando objetivos con ventaja numérica.',
      });
    }
  }

  if (topActionablePriority.length === 0) {
    const worstPhase = phases.find((p) => p.available && p.verdict === 'BEHIND');
    topActionablePriority.push({
      id: 'priority-clean',
      title: worstPhase ? `Ajustar consistencia en fase ${worstPhase.windowLabel}` : 'Mantener disciplina de mapa y objetivos',
      why: worstPhase ? worstPhase.summary : 'No se detectaron errores críticos estructurales en esta partida.',
      nextGameAction: worstPhase
        ? 'Revisá las transiciones al inicio de esa ventana para sostener ritmo de oro y presión.'
        : 'Repetí la gestión de oleadas, control de visión y presencia en objetivos de esta partida.',
    });
  }

  return { keyStrengths, keyMistakes, topActionablePriority };
}

// ---------- Patrones recurrentes multi-partida ----------

const MIN_PATTERN_GAMES = 4;

export function analyzeRecurringPatterns(
  recentGames: RecentGame[],
  currentAnalysis?: Omit<PostGameAnalysis, 'recurringPatterns'> | null,
  recentAnalyses: Array<Omit<PostGameAnalysis, 'recurringPatterns'>> = [],
): RecurringPatternsReport {
  // Combinamos análisis ricos disponibles con el historial reciente sin duplicar la partida actual.
  const combinedGames: RecentGame[] = [...recentGames];
  if (currentAnalysis) {
    const alreadyInRecent = combinedGames.some(
      (g) =>
        (currentAnalysis.matchId && g.championId === currentAnalysis.me.championId && Math.abs(g.durationMin - currentAnalysis.durationSec / 60) < 0.25 && g.kills === currentAnalysis.me.kills && g.deaths === currentAnalysis.me.deaths),
    );
    if (!alreadyInRecent) {
      combinedGames.unshift({
        championId: currentAnalysis.me.championId,
        role: currentAnalysis.me.role,
        win: currentAnalysis.win,
        kills: currentAnalysis.me.kills,
        deaths: currentAnalysis.me.deaths,
        assists: currentAnalysis.me.assists,
        cs: currentAnalysis.fundamentals.csTotal,
        durationMin: Math.max(1, currentAnalysis.durationSec / 60),
        gold: 0,
        damage: 0,
        vision: currentAnalysis.fundamentals.visionScore,
        createdAt: Date.now(),
        queueId: currentAnalysis.queueId,
      });
    }
  }

  // Solo partidas reales de Grieta (filtrar remakes < 5 min)
  const validGames = combinedGames.filter((g) => g.durationMin >= 5).slice(0, 20);
  const n = validGames.length;
  if (n < MIN_PATTERN_GAMES) {
    return {
      sampleSize: n,
      insufficientSample: true,
      patterns: [],
      summary: `Muestra insuficiente (${n}/${MIN_PATTERN_GAMES} partidas recientes) para identificar patrones recurrentes sin inventar lecturas.`,
    };
  }

  const patterns: RecurringPattern[] = [];

  // 1. Patrones profundos sobre análisis con timeline (si se acumularon ≥ 3 análisis en sesión)
  const allAnalyses = currentAnalysis
    ? [currentAnalysis, ...recentAnalyses.filter((a) => a.matchId !== currentAnalysis.matchId)]
    : [...recentAnalyses];
  const withTimeline = allAnalyses.filter((a) => a.hasTimeline);

  if (withTimeline.length >= 3) {
    const preObjCount = withTimeline.filter((a) => a.deaths.preObjectiveDeaths >= 1).length;
    if (preObjCount >= Math.ceil(withTimeline.length * 0.5)) {
      patterns.push({
        id: 'pattern-pre-objective-deaths',
        kind: 'IMPROVE',
        sampleSize: withTimeline.length,
        affectedGames: preObjCount,
        title: 'Muertes repetidas antes de objetivos',
        metricText: `${preObjCount}/${withTimeline.length} partidas con timeline`,
        action: 'Poné alarma mental 60s antes de cada Dragón/Barón para reiniciar oleadas y no quedar expuesto.',
      });
    }

    const thrownLeads = withTimeline.filter(
      (a) => a.gold.trajectory === 'THROWN_LEAD' || ((a.gold.laneDiffAt14 ?? 0) >= 500 && !a.win),
    ).length;
    if (thrownLeads >= 2) {
      patterns.push({
        id: 'pattern-leads-not-converted',
        kind: 'IMPROVE',
        sampleSize: withTimeline.length,
        affectedGames: thrownLeads,
        title: 'Ventajas al 14\' no convertidas en victoria',
        metricText: `${thrownLeads}/${withTimeline.length} partidas analizadas`,
        action: 'Traducí tu ventaja temprana en torres exteriores y visión profunda antes de forzar peleas en solitario.',
      });
    }

    const nonSupAnalyses = withTimeline.filter((a) => a.me.role !== 'SUPPORT');
    if (nonSupAnalyses.length >= 3) {
      const drops = nonSupAnalyses.filter(
        (a) => a.fundamentals.csDropOffPerMin !== null && a.fundamentals.csDropOffPerMin >= 1.8 && (a.fundamentals.postLaneCsPerMin ?? 9) < 5.6,
      ).length;
      if (drops >= Math.ceil(nonSupAnalyses.length * 0.5)) {
        patterns.push({
          id: 'pattern-midgame-cs-drop',
          kind: 'IMPROVE',
          sampleSize: nonSupAnalyses.length,
          affectedGames: drops,
          title: 'Caída recurrente de farmeo tras el minuto 14',
          metricText: `${drops}/${nonSupAnalyses.length} partidas con caída ≥ 1.8 CS/min`,
          action: 'Evitá quedarte en ARAM de mid sin motivo: recolectá la oleada lateral antes de cada agrupación.',
        });
      }
    }
  }

  // 2. Patrones transversales sobre historial reciente (hasta 20 partidas)
  const avgDeaths = validGames.reduce((s, g) => s + g.deaths, 0) / n;
  const highDeathGames = validGames.filter((g) => g.deaths >= 6).length;
  const losses = validGames.filter((g) => !g.win);
  const avgDeathsLoss = losses.length > 0 ? losses.reduce((s, g) => s + g.deaths, 0) / losses.length : null;

  if (avgDeaths >= 5.8 || highDeathGames >= Math.ceil(n * 0.5)) {
    patterns.push({
      id: 'pattern-high-deaths',
      kind: 'IMPROVE',
      sampleSize: n,
      affectedGames: highDeathGames,
      title: 'Exceso recurrente de muertes',
      metricText: `${avgDeaths.toFixed(1)} muertes/partida (${highDeathGames}/${n} con ≥6)${avgDeathsLoss !== null ? ` · ${avgDeathsLoss.toFixed(1)} en derrotas` : ''}`,
      action: 'Reducí riesgos sin visión y priorizá no ceder muertes evitables en mid-game.',
    });
  } else if (avgDeaths <= 3.8) {
    patterns.push({
      id: 'pattern-clean-survival',
      kind: 'STRENGTH',
      sampleSize: n,
      affectedGames: validGames.filter((g) => g.deaths <= 4).length,
      title: 'Consistencia para evitar muertes innecesarias',
      metricText: `${avgDeaths.toFixed(1)} muertes promedio en ${n} partidas`,
      action: 'Mantené ese criterio de posicionamiento incluso cuando tu equipo va por detrás.',
    });
  }

  const nonSupGames = validGames.filter((g) => g.role !== 'SUPPORT');
  if (nonSupGames.length >= MIN_PATTERN_GAMES) {
    const csValues = nonSupGames.map((g) => g.cs / g.durationMin);
    const avgCs = csValues.reduce((s, x) => s + x, 0) / nonSupGames.length;
    const lowCsCount = csValues.filter((x) => x < 5.3).length;
    const highCsCount = csValues.filter((x) => x >= 7.0).length;

    if (lowCsCount >= Math.ceil(nonSupGames.length * 0.6)) {
      patterns.push({
        id: 'pattern-low-cs',
        kind: 'IMPROVE',
        sampleSize: nonSupGames.length,
        affectedGames: lowCsCount,
        title: 'Ritmo de farmeo por debajo del objetivo',
        metricText: `${avgCs.toFixed(1)} CS/min promedio (${lowCsCount}/${nonSupGames.length} bajo 5.3)`,
        action: 'Mejorá last-hit temprano y asignación de oleadas laterales después del minuto 14.',
      });
    } else if (highCsCount >= Math.ceil(nonSupGames.length * 0.5) && avgCs >= 6.8) {
      patterns.push({
        id: 'pattern-strong-farm',
        kind: 'STRENGTH',
        sampleSize: nonSupGames.length,
        affectedGames: highCsCount,
        title: 'Ritmo de economía sólido',
        metricText: `${avgCs.toFixed(1)} CS/min en ${nonSupGames.length} partidas`,
        action: 'Usá esa ventaja consistente de recursos para liderar las peleas de tercer objeto.',
      });
    }
  }

  const visionGames = validGames.filter((g) => g.vision > 0 || g.durationMin >= 15);
  if (visionGames.length >= MIN_PATTERN_GAMES) {
    const isLowVision = (g: RecentGame) => {
      const vpm = g.vision / g.durationMin;
      const minNeed = g.role === 'SUPPORT' ? 1.15 : g.role === 'JUNGLE' ? 0.65 : 0.45;
      return vpm < minNeed;
    };
    const isHighVision = (g: RecentGame) => {
      const vpm = g.vision / g.durationMin;
      const target = g.role === 'SUPPORT' ? 1.65 : g.role === 'JUNGLE' ? 0.95 : 0.72;
      return vpm >= target;
    };
    const lowVisCount = visionGames.filter(isLowVision).length;
    const highVisCount = visionGames.filter(isHighVision).length;
    const avgVpm = visionGames.reduce((s, g) => s + g.vision / g.durationMin, 0) / visionGames.length;

    if (lowVisCount >= Math.ceil(visionGames.length * 0.6)) {
      patterns.push({
        id: 'pattern-low-vision',
        kind: 'IMPROVE',
        sampleSize: visionGames.length,
        affectedGames: lowVisCount,
        title: 'Hábito bajo de visión en el mapa',
        metricText: `${avgVpm.toFixed(2)} visión/min (${lowVisCount}/${visionGames.length} por debajo de su rol)`,
        action: 'Comprá Control Wards con regularidad y usá trinket en entradas de río antes de empujar.',
      });
    } else if (highVisCount >= Math.ceil(visionGames.length * 0.5)) {
      patterns.push({
        id: 'pattern-strong-vision',
        kind: 'STRENGTH',
        sampleSize: visionGames.length,
        affectedGames: highVisCount,
        title: 'Control de visión constante',
        metricText: `${avgVpm.toFixed(2)} visión/min en ${visionGames.length} partidas`,
        action: 'Seguí colocando visión adelantada antes de rotar con tu jungla o soporte.',
      });
    }
  }

  const summary =
    patterns.length > 0
      ? `${patterns.filter((p) => p.kind === 'IMPROVE').length} hábito(s) a corregir y ${patterns.filter((p) => p.kind === 'STRENGTH').length} fortaleza(s) en ${n} partidas.`
      : `Sin desvíos marcados en tus últimas ${n} partidas.`;

  return {
    sampleSize: n,
    insufficientSample: false,
    patterns: patterns.slice(0, 5),
    summary,
  };
}

// ---------- Orquestador principal ----------

export function analyzePostGame(
  match: PostGameMatchInput,
  options: {
    recentGames?: RecentGame[];
    recentAnalyses?: Array<Omit<PostGameAnalysis, 'recurringPatterns'>>;
  } = {},
): PostGameAnalysis {
  const me = match.participants.find((p) => p.participantId === match.myParticipantId) ?? match.participants[0];
  const allyIds = match.participants.filter((p) => p.teamId === me.teamId).map((p) => p.participantId);
  const enemyIds = match.participants.filter((p) => p.teamId !== me.teamId).map((p) => p.participantId);
  const opponent = me.role ? (match.participants.find((p) => p.teamId !== me.teamId && p.role === me.role) ?? null) : null;

  const gold = analyzeGold(match, me, opponent, allyIds, enemyIds);
  const deaths = analyzeDeaths(match, me, opponent, allyIds, enemyIds);
  const phases = analyzePhases(match, me, opponent, allyIds, enemyIds);
  const objectives = analyzeObjectives(match, me, deaths);
  const laning = analyzeLaning(match, me, opponent, gold);
  const fundamentals = analyzeFundamentals(match, me, phases);
  const { keyStrengths, keyMistakes, topActionablePriority } = synthesizeInsights(
    match,
    me,
    phases,
    deaths,
    gold,
    objectives,
    laning,
    fundamentals,
  );

  const coreAnalysis: Omit<PostGameAnalysis, 'recurringPatterns'> = {
    matchId: match.matchId,
    source: match.source,
    hasTimeline: Boolean(match.timeline && match.timeline.frames.length >= 2),
    durationSec: match.durationSec,
    durationLabel: formatMatchTime(match.durationSec),
    win: me.win,
    queueId: match.queueId,
    me: {
      championId: me.championId,
      role: me.role,
      kills: me.kills,
      deaths: me.deaths,
      assists: me.assists,
      kda: fundamentals.kda,
    },
    opponent: opponent ? { championId: opponent.championId, role: opponent.role } : null,
    phases,
    deaths,
    gold,
    objectives,
    laning,
    fundamentals,
    keyStrengths,
    keyMistakes,
    topActionablePriority,
  };

  const recurringPatterns = analyzeRecurringPatterns(
    options.recentGames ?? [],
    coreAnalysis,
    options.recentAnalyses ?? [],
  );

  return {
    ...coreAnalysis,
    recurringPatterns,
  };
}
