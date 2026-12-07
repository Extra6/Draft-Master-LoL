import { analyzePostGame } from './postGame';
import { DEMO_POST_GAME } from './demoSession';
import { toHistoryEntry, type HistoryEntry } from './historyStore';
import type { LiveClientData } from './inGame';

/** Historial de ejemplo determinista (modo demo y e2e): 14 partidas con análisis, la más reciente es la partida demo completa. */
export function demoHistory(now = Date.now()): HistoryEntry[] {
  const base = toHistoryEntry({ ...DEMO_POST_GAME, createdAtMs: now - 3_600_000 }, analyzePostGame(DEMO_POST_GAME));
  const champs = ['Ekko', 'Ahri', 'Ekko', 'Syndra', 'Ekko', 'Ahri', 'Orianna'];
  const out: HistoryEntry[] = [base];
  for (let i = 1; i < 14; i++) {
    const win = i % 3 !== 0;
    out.push({
      ...base,
      matchId: `DEMO_${i}`,
      ts: now - (i + 1) * 86_400_000 / 2,
      win,
      championId: champs[i % champs.length],
      opponentChampionId: ['Zed', 'Yasuo', 'Ahri', 'Viktor'][i % 4],
      kills: 3 + (i % 5), deaths: 2 + (i % 4), assists: 4 + (i % 6),
      cs: 170 + (i * 7) % 60, durationSec: 1500 + (i % 6) * 150, vision: 14 + (i % 9),
      analysis: base.analysis && {
        ...base.analysis,
        preObjectiveDeaths: i % 3, earlyLaneDeaths: i % 3, isolatedMidLateDeaths: 1 + (i % 2),
        csDropOffPerMin: 1.5 + (i % 4) * 0.8, killParticipationPct: 45 + (i % 5) * 4,
        eliteParticipationPct: 30 + (i % 4) * 12, laneDiffAt14: -200 + (i % 5) * 150,
        mistakes: [], strengths: [], priorities: base.analysis.priorities.slice(0, 1),
        moments: [{ sec: 540 + i * 30, label: `Muerte ${i}`, kind: 'DEATH' }],
      },
    });
  }
  return out;
}

/** Partida en curso de ejemplo (Live Client Data API) para el modo demo del overlay (`?overlay=1&live=1`). */
export const DEMO_LIVE_CLIENT: LiveClientData = {
  activePlayer: { riotIdGameName: 'DemoMe', currentGold: 1750, level: 9 },
  gameData: { gameTime: 1010, gameMode: 'CLASSIC' },
  allPlayers: [
    { riotIdGameName: 'DemoMe', championName: 'Ekko', team: 'ORDER', position: 'MIDDLE', level: 9, scores: { kills: 1, deaths: 5, assists: 2, creepScore: 92 }, items: [{ displayName: 'Dark Seal', count: 1 }] },
    { riotIdGameName: 'Ally2', championName: 'Ahri', team: 'ORDER', position: 'TOP', level: 10, scores: { kills: 2, deaths: 1, assists: 1, creepScore: 110 } },
    { riotIdGameName: 'Foe1', championName: 'Zed', team: 'CHAOS', position: 'MIDDLE', level: 11, scores: { kills: 8, deaths: 2, assists: 3, creepScore: 140 } },
    { riotIdGameName: 'Foe2', championName: 'Soraka', team: 'CHAOS', position: 'UTILITY', level: 8, scores: { kills: 0, deaths: 1, assists: 9, creepScore: 20 } },
  ],
  events: { Events: [{ EventName: 'DragonKill', EventTime: 340, KillerName: 'Foe1' }, { EventName: 'DragonKill', EventTime: 700, KillerName: 'Foe1' }] },
};
