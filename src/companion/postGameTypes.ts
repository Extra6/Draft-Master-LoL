/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tipos del análisis post-partida (entradas normalizadas, resultados y DTOs de Riot/LCU). Solo tipos: sin lógica.
 */
import type { Role } from '../types';
import type { MatchDetail } from './matchDetailTypes';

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
  /** Ausente si la fuente no lo informó o venía ilegible (no se inventa 0). */
  xp?: number;
  /** Ausente si la fuente no lo informó o venía ilegible (no se inventa nivel 1). */
  level?: number;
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
