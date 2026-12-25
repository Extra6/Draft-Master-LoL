/**
 * Señales continuas de fase de línea (oro/exp/CS a los 10 min desde `ladderTimeline.json` o `edge10` de `ladderMeta.json`).
 * Objetivo auxiliar para investigación: tiene mucho menos ruido por partida que el bit binario victoria/derrota (1 bit).
 * Funciones puras, sin red ni aleatoriedad. No altera el motor de producción.
 */
import type { Role } from '../types';
import type { CandidateRanker } from './recommenderEval';
import { ladderRole } from '../utils/ladderMeta';
import { ladderLaneTimeline } from '../utils/ladderTimeline';

export interface LaneSignalConfig {
  /** Peso relativo de Δoro@10 (default 1.0, unidades en cientos de oro). */
  goldWeight: number;
  /** Peso relativo de Δexp@10 (default 0.35, unidades en cientos de XP). */
  xpWeight: number;
  /** Peso relativo de Δcs@10 (default 0.15, unidades en CS). */
  csWeight: number;
  /** Constante de contracción bayesiana hacia 0 (en partidas). */
  shrinkK: number;
  /** Peso de la ventaja de winrate de rol cuando se combina en un ranker multi-objetivo. */
  wrWeight: number;
  /** Peso de la señal continua de línea en el ranker multi-objetivo. */
  laneSignalWeight: number;
}

export const DEFAULT_LANE_SIGNAL_CONFIG: LaneSignalConfig = {
  goldWeight: 1.0,
  xpWeight: 0.35,
  csWeight: 0.15,
  shrinkK: 25,
  wrWeight: 1.0,
  laneSignalWeight: 0.25,
};

export interface LaneSignalEstimate {
  /** Puntaje compuesto continuo (centrado en 0; positivo = suele ir adelante a los 10 min). */
  score: number;
  goldDiff10: number | null;
  xpDiff10: number | null;
  csDiff10: number | null;
  source: 'timeline_matchup' | 'timeline_general' | 'meta_edge10' | 'none';
  games: number;
}

/** Calcula la señal continua de ventaja en línea al minuto 10 (contraída hacia 0 según la muestra real). */
export function estimateLaneSignal10(
  championId: string,
  role: Role,
  laneOpponentId?: string | null,
  cfg: Partial<LaneSignalConfig> = {},
): LaneSignalEstimate {
  const c = { ...DEFAULT_LANE_SIGNAL_CONFIG, ...cfg };
  const shrink = (v: number, n: number) => (v * n) / (n + c.shrinkK);

  const tl = ladderLaneTimeline(championId, role, laneOpponentId ?? undefined);
  const curve = tl.matchup && tl.matchup.games >= 5 ? tl.matchup : tl.general;
  if (curve && curve.games > 0) {
    const p10 = curve.points.find((p) => p.minute === 10);
    if (p10) {
      const raw =
        c.goldWeight * (p10.gold / 100) +
        c.xpWeight * (p10.xp / 100) +
        c.csWeight * p10.cs;
      return {
        score: Math.round(shrink(raw, curve.games) * 1000) / 1000,
        goldDiff10: p10.gold,
        xpDiff10: p10.xp,
        csDiff10: p10.cs,
        source: curve === tl.matchup ? 'timeline_matchup' : 'timeline_general',
        games: curve.games,
      };
    }
  }

  const meta = ladderRole(championId, role);
  if (meta && typeof meta.edge10 === 'number' && Number.isFinite(meta.edge10)) {
    const scaled = shrink(meta.edge10 / 100, meta.games);
    return {
      score: Math.round(scaled * 1000) / 1000,
      goldDiff10: meta.edge10,
      xpDiff10: null,
      csDiff10: null,
      source: 'meta_edge10',
      games: meta.games,
    };
  }

  return { score: 0, goldDiff10: null, xpDiff10: null, csDiff10: null, source: 'none', games: 0 };
}

/**
 * Ranker de investigación multi-objetivo: combina la ventaja de winrate de rol (contraída)
 * con la señal continua de ventaja en línea al minuto 10 (contraída).
 * Determinista: desempata por id de campeón.
 */
export function makeMultiTargetLaneRanker(
  cfg: Partial<LaneSignalConfig> = {},
  wrEdgeOf: (id: string, role: Role) => number | null = (id, role) => {
    const s = ladderRole(id, role);
    if (!s || s.games < 30) return null;
    const wins = s.winRate * s.games;
    return ((wins + 0.5 * 140) / (s.games + 140) - 0.5) * 100;
  },
): CandidateRanker {
  const c = { ...DEFAULT_LANE_SIGNAL_CONFIG, ...cfg };
  return ({ draft, role, side, availableCandidates }) => {
    const enemySide = side === 'BLUE' ? draft.redPicks : draft.bluePicks;
    const laneOpp = enemySide.find((s) => s.role === role && s.isAssigned && s.championId)?.championId ?? null;
    return availableCandidates
      .map((id) => {
        const wrPts = wrEdgeOf(id, role) ?? 0;
        const ls = estimateLaneSignal10(id, role, laneOpp, c);
        const s = c.wrWeight * wrPts + c.laneSignalWeight * ls.score;
        return { id, s };
      })
      .sort((a, b) => (b.s !== a.s ? b.s - a.s : a.id.localeCompare(b.id)))
      .map((x) => x.id);
  };
}

/**
 * Estima el residuo de un duelo de línea usando la señal continua `@10` como prior de baja varianza
 * cuando la muestra directa `matchupGames` es pequeña (p. ej. 15–80 partidas).
 * `laneToLogit`: factor conservador que convierte el score `@10` (en cientos de oro equiv.) a log-odds.
 */
export function priorEnhancedMatchupResidual(
  championId: string,
  role: Role,
  opponentId: string,
  matchupWins: number,
  matchupGames: number,
  baseExpectedWr = 0.5,
  k = 30,
  laneToLogit = 0.04,
): { residualLogit: number; priorWr: number; laneSignal: LaneSignalEstimate } {
  const ls = estimateLaneSignal10(championId, role, opponentId);
  const clampedBase = Math.min(0.95, Math.max(0.05, Number.isFinite(baseExpectedWr) ? baseExpectedWr : 0.5));
  const baseLogit = Math.log(clampedBase / (1 - clampedBase));
  const priorLogit = baseLogit + laneToLogit * ls.score;
  const priorWr = 1 / (1 + Math.exp(-priorLogit));
  const shrunkWr = (Math.max(0, matchupWins) + k * priorWr) / (Math.max(0, matchupGames) + k);
  const safeShrunk = Math.min(0.995, Math.max(0.005, shrunkWr));
  const residualLogit = Math.log(safeShrunk / (1 - safeShrunk)) - baseLogit;
  return {
    residualLogit: Math.round(residualLogit * 10000) / 10000,
    priorWr: Math.round(priorWr * 10000) / 10000,
    laneSignal: ls,
  };
}
