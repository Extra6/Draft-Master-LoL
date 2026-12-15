/**
 * Métricas del panel completo del overlay (función pura, solo datos reales del motor / ladder):
 *  - sinergia por aliado y counter por rival (win rate de ladder contraído hacia 50%, en puntos),
 *  - fuerza por fase de cada equipo (perfiles de línea: temprano / medio / tardío),
 *  - proporción de daño físico y frontline.
 * Cuando no hay muestra suficiente el valor es null (se muestra "–"; nunca se inventa).
 */
import type { Role } from '../types';
import { ladderMatchupView, ladderSynergyView } from '../utils/ladderRelations';
import { ladderRole } from '../utils/ladderMeta';
import { getChampionLaneProfile, type LaneRating } from '../utils/championLaneProfiles';
import { getChampionCapabilities } from '../utils/championCapabilities';

const K = 40; // misma contracción hacia 50% que el motor
const MIN_GAMES = 15;
const pts = (w: number, n: number) => ((w * n + 0.5 * K) / (n + K) - 0.5) * 100;
const RATING: Record<LaneRating, number> = { NONE: 0, LOW: 1, MEDIUM: 2, HIGH: 3, VERY_HIGH: 4 };

export interface PairValue { id: string; role?: Role | null; value: number | null; games: number }
export interface TeamStats { early: number | null; mid: number | null; late: number | null; physical: number | null; frontline: number }
export interface FocusInsight {
  synergy: PairValue[]; counter: PairValue[];
  synAvg: number | null; cntAvg: number | null;
  championWinRate: number | null; championGames: number;
}
const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

export function computeFocusInsight(focus: string, role: Role, allies: { id: string; role: Role | null }[], enemies: string[]): FocusInsight {
  const synergy: PairValue[] = allies.filter((a) => a.id && a.id !== focus).map((a) => {
    const v = ladderSynergyView(focus, role, a.id);
    const g = v.general;
    return { id: a.id, role: a.role, value: g && g.games >= MIN_GAMES ? pts(g.winRate, g.games) : null, games: g?.games ?? 0 };
  });
  const counter: PairValue[] = enemies.filter(Boolean).map((e) => {
    const v = ladderMatchupView(focus, role, e);
    const g = v.general;
    return { id: e, value: g && g.games >= MIN_GAMES ? pts(g.winRate, g.games) : null, games: g?.games ?? 0 };
  });
  const r = ladderRole(focus, role);
  return { synergy, counter, synAvg: avg(synergy.map((s) => s.value)), cntAvg: avg(counter.map((c) => c.value)), championWinRate: r ? r.winRate : null, championGames: r?.games ?? 0 };
}

export function teamStats(ids: string[]): TeamStats {
  const profs = ids.filter(Boolean).map((id) => getChampionLaneProfile(id));
  const phase = (k: 'earlyPower' | 'midPower' | 'latePower') => avg(profs.map((p) => (p ? RATING[p[k]] : null)));
  let phys = 0, mag = 0, front = 0;
  for (const id of ids.filter(Boolean)) {
    const cap = getChampionCapabilities(id);
    const st = cap.damageProfile.primaryStyle;
    if (st === 'PHYSICAL') phys += 1; else if (st === 'MAGIC') mag += 1; else { phys += 0.5; mag += 0.5; }
    if (cap.utility.inflatedResistancesTank) front++;
  }
  return { early: phase('earlyPower'), mid: phase('midPower'), late: phase('latePower'), physical: phys + mag > 0 ? phys / (phys + mag) : null, frontline: front };
}
