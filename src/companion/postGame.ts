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
import type { PostGameMatchInput, PostGameAnalysis } from './postGameTypes';
import { formatMatchTime } from './postGameShared';
import { analyzeGold, analyzeDeaths } from './postGameGoldDeaths';
import { analyzePhases, analyzeObjectives, analyzeLaning, analyzeFundamentals } from './postGameGameParts';
import { synthesizeInsights } from './postGameInsights';
import { analyzeRecurringPatterns } from './postGamePatterns';
import { laneToRole, type RecentGame } from './playerProfile';
export * from './postGameTypes';
export * from './postGameNormalize';
export { formatMatchTime } from './postGameShared';
export { analyzeRecurringPatterns } from './postGamePatterns';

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
