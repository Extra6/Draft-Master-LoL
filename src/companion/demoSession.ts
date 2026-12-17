import type { LcuSession } from './lcuMapper';
import type { LcuProfileRaw } from './playerProfile';
import type { LiveGame } from './liveGame';
import type { PostGameMatchInput, PostGameTimelineEvent, PostGameTimelineFrame } from './postGame';
import type { RiotMatchLogEntry, RiotMasteryEntry } from '../teamPrep/types';

/** Sesión de ejemplo (somos azul, ADC, nos toca elegir) para ver el overlay sin abrir el cliente de LoL. */
export const DEMO_SESSION: LcuSession = {
  localPlayerCellId: 3,
  timer: { phase: 'BAN_PICK', adjustedTimeLeftInPhase: 24000, totalTimeInPhase: 30000 },
  myTeam: [
    { cellId: 0, championId: 86, assignedPosition: 'top', team: 1 },
    { cellId: 1, championId: 64, assignedPosition: 'jungle', team: 1 },
    { cellId: 2, championId: 103, assignedPosition: 'middle', team: 1 },
    { cellId: 3, championId: 0, assignedPosition: 'bottom', team: 1 },
    { cellId: 4, championId: 0, assignedPosition: 'utility', team: 1 },
  ],
  theirTeam: [
    { cellId: 5, championId: 238, assignedPosition: '', team: 2 },
    { cellId: 6, championId: 245, assignedPosition: '', team: 2 },
    { cellId: 7, championId: 0, assignedPosition: '', team: 2 },
    { cellId: 8, championId: 0, assignedPosition: '', team: 2 },
    { cellId: 9, championId: 0, assignedPosition: '', team: 2 },
  ],
  bans: { myTeamBans: [222], theirTeamBans: [51] },
  actions: [[{ actorCellId: 3, championId: 0, completed: false, isAllyAction: true, isInProgress: true, type: 'pick' }]],
};

/** Draft terminado de ejemplo (somos ADC con Jinx; rival completo) para ver runas e ítems en el overlay sin abrir el cliente. */
export const DEMO_SESSION_DONE: LcuSession = {
  ...DEMO_SESSION,
  timer: { phase: 'FINALIZATION', adjustedTimeLeftInPhase: 9000, totalTimeInPhase: 10000 },
  myTeam: DEMO_SESSION.myTeam!.map((p) => (p.cellId === 3 ? { ...p, championId: 222 } : p.cellId === 4 ? { ...p, championId: 117 } : p)),
  theirTeam: [238, 245, 54, 157, 12].map((championId, i) => ({ cellId: 5 + i, championId, assignedPosition: '', team: 2 })),
  actions: [],
};

/** Perfil de ejemplo: main de Tristana, cómodo con Ezreal, sin práctica con el resto. */
export const DEMO_PROFILE_RAW: LcuProfileRaw = {
  mastery: [
    { championId: 18, championLevel: 7, championPoints: 210000, lastPlayTime: Date.now() - 2 * 86_400_000 },
    { championId: 81, championLevel: 5, championPoints: 52000, lastPlayTime: Date.now() - 9 * 86_400_000 },
    { championId: 222, championLevel: 6, championPoints: 98000, lastPlayTime: Date.now() - 30 * 86_400_000 },
  ],
  games: [18, 18, 81, 18, 222, 81].map((championId, i) => ({
    gameId: 100 + i,
    gameCreation: Date.now() - (i + 1) * 86_400_000,
    gameDuration: 1860 + i * 60,
    queueId: 420,
    participants: [
      {
        championId,
        stats: {
          win: i % 3 === 0,
          kills: 6,
          deaths: i % 2 === 0 ? 7 : 6,
          assists: 6,
          totalMinionsKilled: 225,
          goldEarned: 11800,
          totalDamageDealtToChampions: 23500,
          visionScore: 10,
        },
        timeline: { lane: 'BOTTOM', role: 'DUO_CARRY' },
      },
    ],
  })),
};

/** Partida en curso de ejemplo para ver el scouting sin Riot. */
export const DEMO_LIVE_GAME: LiveGame = {
  phase: 'GameStart', queueId: 420, region: 'LA2', myPuuid: 'demo-me',
  allies: [{ puuid: 'demo-me', name: 'Yo', championId: 'Ekko', role: 'MID' }],
  enemies: [
    { puuid: 'demo-1', name: 'Rival 1', championId: 'Yasuo', role: 'MID' },
    { puuid: 'demo-2', name: 'Rival 2', championId: 'Lulu', role: 'SUPPORT' },
  ],
};

/** Partida de ejemplo con los 10 campeones y líneas (`?overlay=1&scout=1&full=1`), para ver la probabilidad estimada del draft. */
export const DEMO_LIVE_GAME_FULL: LiveGame = {
  phase: 'GameStart', queueId: 420, region: 'LA2', myPuuid: 'demo-me',
  allies: [
    { puuid: 'demo-me', name: 'Yo', championId: 'Ekko', role: 'MID' },
    { puuid: 'demo-a1', name: 'Aliado 1', championId: 'Garen', role: 'TOP' },
    { puuid: 'demo-a2', name: 'Aliado 2', championId: 'LeeSin', role: 'JUNGLE' },
    { puuid: 'demo-a3', name: 'Aliado 3', championId: 'Jinx', role: 'ADC' },
    { puuid: 'demo-a4', name: 'Aliado 4', championId: 'Lulu', role: 'SUPPORT' },
  ],
  enemies: [
    { puuid: 'demo-1', name: 'Rival 1', championId: 'Yasuo', role: 'MID' },
    { puuid: 'demo-2', name: 'Rival 2', championId: 'Thresh', role: 'SUPPORT' },
    { puuid: 'demo-3', name: 'Rival 3', championId: 'Darius', role: 'TOP' },
    { puuid: 'demo-4', name: 'Rival 4', championId: 'Vi', role: 'JUNGLE' },
    { puuid: 'demo-5', name: 'Rival 5', championId: 'Caitlyn', role: 'ADC' },
  ],
};

export function demoScoutData(puuid: string): { matches: RiotMatchLogEntry[]; masteries: RiotMasteryEntry[] } {
  const otp = puuid === 'demo-1';
  const matches: RiotMatchLogEntry[] = Array.from({ length: 12 }, (_, i) => ({
    matchId: `D_${puuid}_${i}`, endMs: Date.now() - i * 3_600_000, queueGroup: 'SOLO', championId: otp ? (i < 8 ? 'Yasuo' : 'Ahri') : 'Ahri',
    role: 'MID', win: otp ? i < 5 || i % 2 === 0 : i % 2 === 1, kills: 6, deaths: otp ? 5 : 4, assists: 6, durationSec: 1800,
  }));
  return { matches, masteries: otp ? [{ championId: 'Yasuo', masteryLevel: 7, masteryPoints: 420000, lastPlayTime: null }] : [] };
}

/** Partida finalizada de ejemplo (31:20) con timeline para probar Post-Game Analysis en `?overlay=1&postgame=1`. */
export const DEMO_POST_GAME: PostGameMatchInput = (() => {
  const frames: PostGameTimelineFrame[] = Array.from({ length: 32 }, (_, m) => {
    const myEarlyCs = m <= 14 ? Math.round(m * 7.8) : 109 + Math.round((m - 14) * 4.3);
    const oppCs = m <= 14 ? Math.round(m * 7.0) : 98 + Math.round((m - 14) * 6.4);
    const myGold = m <= 14 ? 500 + m * 390 : 5960 + (m - 14) * 320;
    const oppGold = m <= 14 ? 500 + m * 345 : 5330 + (m - 14) * 435;
    const allyAvg = 500 + m * 370 - (m > 18 ? (m - 18) * 140 : 0);
    const enemyAvg = 500 + m * 355 + (m > 18 ? (m - 18) * 130 : 0);
    return {
      timestampMs: m * 60_000,
      minute: m,
      participants: {
        1: { totalGold: allyAvg, xp: m * 460, level: Math.min(18, 1 + Math.floor(m / 2)), minionsKilled: Math.round(m * 6.6), jungleMinionsKilled: 0 },
        2: { totalGold: allyAvg - 200, xp: m * 430, level: Math.min(18, 1 + Math.floor(m / 2)), minionsKilled: Math.round(m * 1.1), jungleMinionsKilled: Math.round(m * 4.2) },
        3: { totalGold: myGold, xp: m * 485, level: Math.min(18, 1 + Math.floor(m / 1.9)), minionsKilled: myEarlyCs, jungleMinionsKilled: 0 },
        4: { totalGold: allyAvg + 150, xp: m * 440, level: Math.min(18, 1 + Math.floor(m / 2)), minionsKilled: Math.round(m * 7.4), jungleMinionsKilled: 0 },
        5: { totalGold: Math.round(allyAvg * 0.65), xp: m * 340, level: Math.min(16, 1 + Math.floor(m / 2.4)), minionsKilled: Math.round(m * 1.1), jungleMinionsKilled: 0 },
        6: { totalGold: enemyAvg, xp: m * 460, level: Math.min(18, 1 + Math.floor(m / 2)), minionsKilled: Math.round(m * 6.5), jungleMinionsKilled: 0 },
        7: { totalGold: enemyAvg + 100, xp: m * 440, level: Math.min(18, 1 + Math.floor(m / 2)), minionsKilled: Math.round(m * 1.0), jungleMinionsKilled: Math.round(m * 4.4) },
        8: { totalGold: oppGold, xp: m * 470, level: Math.min(18, 1 + Math.floor(m / 1.95)), minionsKilled: oppCs, jungleMinionsKilled: 0 },
        9: { totalGold: enemyAvg + 250, xp: m * 450, level: Math.min(18, 1 + Math.floor(m / 2)), minionsKilled: Math.round(m * 7.5), jungleMinionsKilled: 0 },
        10: { totalGold: Math.round(enemyAvg * 0.68), xp: m * 350, level: Math.min(16, 1 + Math.floor(m / 2.4)), minionsKilled: Math.round(m * 1.2), jungleMinionsKilled: 0 },
      },
    };
  });

  const events: PostGameTimelineEvent[] = [
    { type: 'CHAMPION_KILL', timestampMs: 8 * 60_000, killerId: 3, victimId: 8, assistingIds: [2] },
    { type: 'ELITE_MONSTER_KILL', timestampMs: 11 * 60_000, monsterType: 'DRAGON', killerTeamId: 100, killerId: 2, assistingIds: [3, 4, 5] },
    { type: 'TURRET_PLATE_DESTROYED', timestampMs: 12 * 60_000 + 30_000, lostTeamId: 200, killerTeamId: 100, killerId: 3 },
    { type: 'CHAMPION_KILL', timestampMs: 18 * 60_000 + 20_000, killerId: 7, victimId: 3, assistingIds: [8] },
    { type: 'ELITE_MONSTER_KILL', timestampMs: 18 * 60_000 + 52_000, monsterType: 'DRAGON', killerTeamId: 200, killerId: 7, assistingIds: [8, 9, 10] },
    { type: 'BUILDING_KILL', timestampMs: 19 * 60_000 + 5_000, buildingType: 'TOWER_BUILDING', laneType: 'MID_LANE', lostTeamId: 100, killerTeamId: 200, killerId: 8, assistingIds: [7, 9] },
    { type: 'CHAMPION_KILL', timestampMs: 21 * 60_000 + 10_000, killerId: 8, victimId: 3, assistingIds: [] },
    { type: 'CHAMPION_KILL', timestampMs: 23 * 60_000 + 45_000, killerId: 6, victimId: 3, assistingIds: [7, 10] },
    { type: 'ELITE_MONSTER_KILL', timestampMs: 24 * 60_000 + 20_000, monsterType: 'BARON_NASHOR', killerTeamId: 200, killerId: 7, assistingIds: [6, 8, 9, 10] },
    { type: 'CHAMPION_KILL', timestampMs: 27 * 60_000 + 30_000, killerId: 3, victimId: 9, assistingIds: [4, 5] },
    { type: 'CHAMPION_KILL', timestampMs: 27 * 60_000 + 35_000, killerId: 7, victimId: 3, assistingIds: [6, 8, 10] },
    { type: 'CHAMPION_KILL', timestampMs: 30 * 60_000 + 15_000, killerId: 9, victimId: 3, assistingIds: [6, 7, 8, 10] },
  ];

  return {
    matchId: 'LA2_DEMO_POSTGAME',
    source: 'DEMO',
    queueId: 420,
    createdAtMs: Date.now() - 120_000,
    durationSec: 1880,
    myParticipantId: 3,
    myPuuid: 'demo-me',
    participants: [
      { participantId: 1, teamId: 100, championId: 'Garen', role: 'TOP', win: false, kills: 4, deaths: 5, assists: 4, cs: 208, goldEarned: 11200, damageToChampions: 19400, damageToObjectives: 4200, visionScore: 17, wardsPlaced: 9, wardsKilled: 2, controlWardsBought: 1, turretKills: 1 },
      { participantId: 2, teamId: 100, championId: 'LeeSin', role: 'JUNGLE', win: false, kills: 5, deaths: 6, assists: 8, cs: 162, goldEarned: 10800, damageToChampions: 15800, damageToObjectives: 14500, visionScore: 28, wardsPlaced: 11, wardsKilled: 6, controlWardsBought: 3, turretKills: 1 },
      { participantId: 3, teamId: 100, puuid: 'demo-me', summonerName: 'Yo', championId: 'Ekko', role: 'MID', win: false, kills: 5, deaths: 5, assists: 6, cs: 184, goldEarned: 11400, damageToChampions: 23200, damageToObjectives: 3600, visionScore: 13, wardsPlaced: 7, wardsKilled: 1, controlWardsBought: 0, turretKills: 1 },
      { participantId: 4, teamId: 100, championId: 'Jinx', role: 'ADC', win: false, kills: 6, deaths: 4, assists: 6, cs: 234, goldEarned: 12100, damageToChampions: 25400, damageToObjectives: 5800, visionScore: 19, wardsPlaced: 8, wardsKilled: 3, controlWardsBought: 1, turretKills: 1 },
      { participantId: 5, teamId: 100, championId: 'Thresh', role: 'SUPPORT', win: false, kills: 1, deaths: 6, assists: 13, cs: 34, goldEarned: 7400, damageToChampions: 7200, damageToObjectives: 1100, visionScore: 54, wardsPlaced: 24, wardsKilled: 9, controlWardsBought: 5, turretKills: 0 },
      { participantId: 6, teamId: 200, championId: 'Darius', role: 'TOP', win: true, kills: 6, deaths: 3, assists: 5, cs: 215, goldEarned: 12600, damageToChampions: 22100, damageToObjectives: 7900, visionScore: 21, wardsPlaced: 10, wardsKilled: 3, controlWardsBought: 2, turretKills: 2 },
      { participantId: 7, teamId: 200, championId: 'Viego', role: 'JUNGLE', win: true, kills: 7, deaths: 4, assists: 9, cs: 174, goldEarned: 12900, damageToChampions: 19800, damageToObjectives: 21000, visionScore: 31, wardsPlaced: 9, wardsKilled: 8, controlWardsBought: 4, turretKills: 2 },
      { participantId: 8, teamId: 200, championId: 'Ahri', role: 'MID', win: true, kills: 6, deaths: 4, assists: 10, cs: 207, goldEarned: 12720, damageToChampions: 24900, damageToObjectives: 6200, visionScore: 26, wardsPlaced: 11, wardsKilled: 4, controlWardsBought: 3, turretKills: 2 },
      { participantId: 9, teamId: 200, championId: 'Caitlyn', role: 'ADC', win: true, kills: 6, deaths: 4, assists: 8, cs: 248, goldEarned: 13500, damageToChampions: 26800, damageToObjectives: 11200, visionScore: 23, wardsPlaced: 9, wardsKilled: 5, controlWardsBought: 2, turretKills: 3 },
      { participantId: 10, teamId: 200, championId: 'Lulu', role: 'SUPPORT', win: true, kills: 1, deaths: 6, assists: 16, cs: 38, goldEarned: 8600, damageToChampions: 7900, damageToObjectives: 1800, visionScore: 62, wardsPlaced: 28, wardsKilled: 11, controlWardsBought: 6, turretKills: 0 },
    ],
    teams: [
      { teamId: 100, win: false, dragons: 1, barons: 0, heralds: 1, voidgrubs: 3, atakhan: 0, towers: 4, inhibitors: 0, firstBlood: true },
      { teamId: 200, win: true, dragons: 3, barons: 1, heralds: 0, voidgrubs: 3, atakhan: 0, towers: 9, inhibitors: 2 },
    ],
    timeline: { frames, events },
  };
})();

