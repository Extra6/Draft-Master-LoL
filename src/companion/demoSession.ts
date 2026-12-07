import type { LcuSession } from './lcuMapper';
import type { LcuProfileRaw } from './playerProfile';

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

/** Perfil de ejemplo: main de Tristana, cómodo con Ezreal, sin práctica con el resto. */
export const DEMO_PROFILE_RAW: LcuProfileRaw = {
  mastery: [
    { championId: 18, championLevel: 7, championPoints: 210000, lastPlayTime: Date.now() - 2 * 86_400_000 },
    { championId: 81, championLevel: 5, championPoints: 52000, lastPlayTime: Date.now() - 9 * 86_400_000 },
    { championId: 222, championLevel: 6, championPoints: 98000, lastPlayTime: Date.now() - 30 * 86_400_000 },
  ],
  games: [18, 18, 81, 18, 222, 81].map((championId, i) => ({
    gameId: i, gameCreation: Date.now() - i * 86_400_000, gameDuration: 1800 + i * 60, queueId: 420,
    participants: [{ championId, stats: { win: i % 3 !== 2, kills: 6, deaths: 4, assists: 7, totalMinionsKilled: 230, goldEarned: 12000, totalDamageDealtToChampions: 24000, visionScore: 18 }, timeline: { lane: 'BOTTOM', role: 'DUO_CARRY' } }],
  })),
};
