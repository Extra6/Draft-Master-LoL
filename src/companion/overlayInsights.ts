/**
 * Métricas del panel completo del overlay (función pura, solo datos reales del motor / ladder):
 *  - sinergia por aliado y counter por rival (win rate de ladder contraído hacia 50%, en puntos),
 *  - fuerza por fase de cada equipo (perfiles de línea: temprano / medio / tardío),
 *  - proporción de daño físico y frontline.
 * Cuando no hay muestra suficiente el valor es null (se muestra "–"; nunca se inventa).
 */
import type { Role } from '../types';
import type { LadderDamageLabel } from '../builds/ladderDamageLabels';
import { ladderMatchupView, ladderSynergyView, ladderVs, ladderWith } from '../utils/ladderRelations';
import { ladderChampionStats, ladderRole } from '../utils/ladderMeta';
import {
  expectedMatchupWinRate,
  expectedSynergyWinRate,
  marginalizedEnemyResidual,
  shrunkPairResidual,
} from '../utils/empiricalResiduals';
import { getChampionLaneProfile, type LaneRating } from '../utils/championLaneProfiles';
import { getChampionCapabilities } from '../utils/championCapabilities';

const K = 40; // misma contracción hacia expectativa base que la evaluación
const ROLE_K = 140;
const MIN_GAMES = 15;
const RATING: Record<LaneRating, number> = { NONE: 0, LOW: 1, MEDIUM: 2, HIGH: 3, VERY_HIGH: 4 };

export interface PairValue { id: string; role?: Role | null; value: number | null; games: number }
export interface TeamStats { early: number | null; mid: number | null; late: number | null; physical: number | null; frontline: number }
export interface FocusInsight {
  synergy: PairValue[]; counter: PairValue[];
  synAvg: number | null; cntAvg: number | null;
  championWinRate: number | null; championGames: number;
}
const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

const baseWrOf = (id: string, role: Role): number => {
  const s = ladderChampionStats(id, role);
  if (!s || s.games < 15) return 0.5;
  return (s.wins + 0.5 * ROLE_K) / (s.games + ROLE_K);
};

export function computeFocusInsight(
  focus: string,
  role: Role,
  allies: { id: string; role: Role | null }[],
  enemies: string[],
  inferredEnemyPosteriors?: ReadonlyMap<string, Readonly<Record<Role, number>>>,
): FocusInsight {
  const myBase = baseWrOf(focus, role);
  const synergy: PairValue[] = allies.filter((a) => a.id && a.id !== focus).map((a) => {
    if (a.role) {
      const exact = ladderWith(focus, role, a.id, a.role);
      if (exact && exact.games >= MIN_GAMES) {
        const prior = expectedSynergyWinRate(myBase, baseWrOf(a.id, a.role));
        const res = shrunkPairResidual(exact.winRate * exact.games, exact.games, prior, K);
        return { id: a.id, role: a.role, value: res.residualPts, games: exact.games };
      }
    }
    const v = ladderSynergyView(focus, role, a.id);
    const g = v.general;
    if (!g || g.games < MIN_GAMES) return { id: a.id, role: a.role, value: null, games: g?.games ?? 0 };
    const prior = expectedSynergyWinRate(myBase, a.role ? baseWrOf(a.id, a.role) : 0.5);
    const res = shrunkPairResidual(g.winRate * g.games, g.games, prior, K);
    return { id: a.id, role: a.role, value: res.residualPts, games: g.games };
  });

  const counter: PairValue[] = enemies.filter(Boolean).map((e) => {
    const post = inferredEnemyPosteriors?.get(e);
    if (post) {
      let totalGames = 0;
      const m = marginalizedEnemyResidual(post, (r) => {
        const st = ladderVs(focus, role, e, r);
        if (!st || st.games < MIN_GAMES) return null;
        totalGames += st.games;
        const prior = expectedMatchupWinRate(myBase, baseWrOf(e, r));
        return shrunkPairResidual(st.winRate * st.games, st.games, prior, K);
      });
      if (m) return { id: e, value: m.residualPts, games: Math.round(totalGames) };
    }
    const v = ladderMatchupView(focus, role, e);
    const g = v.general;
    if (!g || g.games < MIN_GAMES) return { id: e, value: null, games: g?.games ?? 0 };
    const prior = expectedMatchupWinRate(myBase, 0.5);
    const res = shrunkPairResidual(g.winRate * g.games, g.games, prior, K);
    return { id: e, value: res.residualPts, games: g.games };
  });

  const r = ladderRole(focus, role);
  return {
    synergy,
    counter,
    synAvg: avg(synergy.map((s) => s.value)),
    cntAvg: avg(counter.map((c) => c.value)),
    championWinRate: r ? r.winRate : null,
    championGames: r?.games ?? 0,
  };
}

export function teamStats(
  ids: string[],
  slotsWithRoles?: ReadonlyArray<{ id: string; role: Role | null }>,
  damageLabels?: Readonly<Record<string, LadderDamageLabel>>,
): TeamStats {
  const profs = ids.filter(Boolean).map((id) => getChampionLaneProfile(id));
  const phase = (k: 'earlyPower' | 'midPower' | 'latePower') => avg(profs.map((p) => (p ? RATING[p[k]] : null)));
  const roleMap = new Map<string, Role | null>();
  if (slotsWithRoles) for (const s of slotsWithRoles) if (s.id) roleMap.set(s.id, s.role);

  let phys = 0, mag = 0, front = 0;
  for (const id of ids.filter(Boolean)) {
    const r = roleMap.get(id);
    const realLbl = r && damageLabels ? damageLabels[`${id.toLowerCase()}@${r}`] : undefined;
    const cap = getChampionCapabilities(id);
    const st = realLbl ?? cap.damageProfile.primaryStyle;
    if (st === 'PHYSICAL') phys += 1; else if (st === 'MAGIC') mag += 1; else { phys += 0.5; mag += 0.5; }
    if (cap.utility.inflatedResistancesTank) front++;
  }
  return { early: phase('earlyPower'), mid: phase('midPower'), late: phase('latePower'), physical: phys + mag > 0 ? phys / (phys + mag) : null, frontline: front };
}

export type ComfortWarningReason = 'lane' | 'blind' | 'both';

export interface ComfortCounterWarning {
  reason: ComfortWarningReason;
  lanePts: number | null;
  laneScore: number | null;
  deltaLane: number | null;
  blindScore: number | null;
  worstCounterId: string | null;
  worstCounterWr: number | null;
}

/**
 * Flags MAIN/COMFORT picks when real matchup or blind-pick data signals significant counter risk.
 * Pure display insight — never alters recommendation ordering.
 */
export function evaluateComfortCounterWarning(input: {
  comfort: 'NONE' | 'KNOWN' | 'COMFORT' | 'MAIN';
  evidenceLanePts?: number | null;
  laneScore?: number | null;
  deltaLane?: number | null;
  blindSafety?: {
    tier: 'SAFE' | 'NEUTRAL' | 'RISKY';
    score: number;
    worstCounter: { enemyId: string; winRate: number } | null;
  } | null;
}): ComfortCounterWarning | null {
  if (input.comfort !== 'MAIN' && input.comfort !== 'COMFORT') return null;

  const lanePts = typeof input.evidenceLanePts === 'number' && Number.isFinite(input.evidenceLanePts)
    ? input.evidenceLanePts
    : null;
  const laneScore = typeof input.laneScore === 'number' && Number.isFinite(input.laneScore)
    ? input.laneScore
    : null;
  const deltaLane = typeof input.deltaLane === 'number' && Number.isFinite(input.deltaLane)
    ? input.deltaLane
    : null;

  const toughLane =
    lanePts !== null
      ? lanePts <= -1.5
      : laneScore !== null
        ? laneScore <= 42
        : deltaLane !== null
          ? deltaLane <= -8
          : false;

  const riskyBlind = input.blindSafety?.tier === 'RISKY';

  if (!toughLane && !riskyBlind) return null;

  const reason: ComfortWarningReason = toughLane && riskyBlind ? 'both' : riskyBlind ? 'blind' : 'lane';
  return {
    reason,
    lanePts,
    laneScore,
    deltaLane,
    blindScore: input.blindSafety?.score ?? null,
    worstCounterId: input.blindSafety?.worstCounter?.enemyId ?? null,
    worstCounterWr: input.blindSafety?.worstCounter?.winRate ?? null,
  };
}

