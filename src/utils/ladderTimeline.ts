import { TIMELINE_MARKS } from '../ladder/timeline';
type Raw = { meta?: { games?: number; marks?: number[] }; lane?: Record<string, { all: number[]; vs: Record<string, number[]> }> };
let DATA: Raw | null = null; let loading: Promise<void> | null = null;
export function loadLadderTimeline(): Promise<void> {
  if (!loading) loading = import('../data/ladderTimeline.json').then((m) => { DATA = (m as { default: Raw }).default ?? (m as unknown as Raw); }).catch(() => { DATA = null; });
  return loading;
}
export function setLadderTimelineForTest(d: Raw | null) { DATA = d; loading = Promise.resolve(); }
export interface TimelinePoint { minute: number; gold: number; xp: number; cs: number }
export interface TimelineCurve { games: number; winRate: number; aheadGames: number; aheadWinRate: number | null; behindWinRate: number | null; points: TimelinePoint[] }
function toCurve(a: number[]): TimelineCurve {
  const [n, w, an, aw] = a;
  const points = TIMELINE_MARKS.map((minute, k) => ({ minute, gold: a[4 + k * 3], xp: a[5 + k * 3], cs: a[6 + k * 3] }));
  return { games: n, winRate: n ? w / n : 0, aheadGames: an, aheadWinRate: an >= 5 ? aw / an : null, behindWinRate: n - an >= 5 ? (w - aw) / (n - an) : null, points };
}
/** Ventaja media (oro/exp/CS) del campeón en su línea por minuto: contra cualquier rival (`general`) y contra `enemy` si hay muestra. */
export function ladderLaneTimeline(champ: string, role: string, enemy?: string): { general: TimelineCurve | null; matchup: TimelineCurve | null } {
  const e = DATA?.lane?.[`${champ}|${role}`];
  return { general: e ? toCurve(e.all) : null, matchup: e && enemy && e.vs[enemy] ? toCurve(e.vs[enemy]) : null };
}
export const ladderTimelineAvailable = () => (DATA?.meta?.games ?? 0) > 0;
