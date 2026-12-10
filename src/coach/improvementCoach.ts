/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Coach de mejora personal: lee TU historial analizado y elige 3 áreas prioritarias con una meta medible y
 * progreso. Los valores medidos son DATOS (tus partidas); las metas de referencia son LECTURA (umbrales de
 * Draftmaster, no estadísticas Diamante 4+ medidas) y así se rotulan. Función pura.
 */
import type { Role } from '../types';
import type { HistoryEntry } from '../companion/historyStore';

export type AreaId = 'EARLY_DEATHS' | 'PRE_OBJECTIVE_DEATHS' | 'ISOLATED_DEATHS' | 'CS' | 'CS_DROPOFF' | 'VISION' | 'KILL_PARTICIPATION' | 'ELITE_PARTICIPATION' | 'LANE_PHASE';
export type Trend = 'IMPROVING' | 'STABLE' | 'WORSENING' | 'NO_DATA';

export interface AreaDef {
  id: AreaId;
  /** 'LOWER' = menor es mejor. */
  better: 'LOWER' | 'HIGHER';
  target: number;
  /** escala para normalizar la brecha (qué tan grande es una "diferencia importante"). */
  scale: number;
  unit: string;
  value: (e: HistoryEntry) => number | null;
  applies?: (role: Role | null) => boolean;
}

const notSupport = (r: Role | null) => r !== 'SUPPORT';
const analyzed = (e: HistoryEntry) => !!e.analysis;

export const AREAS: AreaDef[] = [
  { id: 'EARLY_DEATHS', better: 'LOWER', target: 1, scale: 1.5, unit: 'muertes en línea por partida', value: (e) => (analyzed(e) && e.hasTimeline ? e.analysis!.earlyLaneDeaths : null) },
  { id: 'PRE_OBJECTIVE_DEATHS', better: 'LOWER', target: 0.5, scale: 1.5, unit: 'muertes antes de objetivo por partida', value: (e) => (analyzed(e) && e.hasTimeline ? e.analysis!.preObjectiveDeaths : null) },
  { id: 'ISOLATED_DEATHS', better: 'LOWER', target: 1, scale: 2, unit: 'muertes aisladas (mid/late) por partida', value: (e) => (analyzed(e) && e.hasTimeline ? e.analysis!.isolatedMidLateDeaths : null) },
  { id: 'CS', better: 'HIGHER', target: 7, scale: 1.5, unit: 'CS por minuto', applies: notSupport, value: (e) => (!e.partial && e.durationSec >= 600 ? e.cs / (e.durationSec / 60) : null) },
  { id: 'CS_DROPOFF', better: 'LOWER', target: 1.5, scale: 2, unit: 'caída de CS/min después del 14', applies: notSupport, value: (e) => (analyzed(e) ? e.analysis!.csDropOffPerMin : null) },
  { id: 'VISION', better: 'HIGHER', target: 1, scale: 0.6, unit: 'visión por minuto', value: (e) => (!e.partial && e.durationSec >= 600 ? e.vision / (e.durationSec / 60) : null) },
  { id: 'KILL_PARTICIPATION', better: 'HIGHER', target: 55, scale: 20, unit: '% de participación en kills', value: (e) => (analyzed(e) ? e.analysis!.killParticipationPct : null) },
  { id: 'ELITE_PARTICIPATION', better: 'HIGHER', target: 55, scale: 25, unit: '% de participación en objetivos épicos', value: (e) => (analyzed(e) ? e.analysis!.eliteParticipationPct : null) },
  { id: 'LANE_PHASE', better: 'HIGHER', target: 0, scale: 700, unit: 'oro de diferencia de línea al minuto 14', value: (e) => (analyzed(e) && e.hasTimeline ? e.analysis!.laneDiffAt14 : null) },
];

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = (n: number) => Math.round(n * 10) / 10;

export interface CoachPriority {
  id: AreaId;
  unit: string;
  better: 'LOWER' | 'HIGHER';
  current: number;
  previous: number | null;
  target: number;
  /** 0..1+: qué tan lejos estás de la meta. */
  gap: number;
  trend: Trend;
  sample: number;
  /** Meta medible para las próximas partidas, en texto. */
  goal: string;
  /** Partidas (más recientes) donde ocurrió el problema, para revisar. */
  worstMatches: string[];
}

export interface CoachReport {
  sample: number;           // partidas analizadas usadas
  insufficient: boolean;    // < MIN_SAMPLE
  priorities: CoachPriority[];  // hasta 3, de mayor a menor brecha
  strengths: CoachPriority[];   // áreas que ya cumplen la meta con margen
}

export const MIN_SAMPLE = 3;
const WINDOW = 10;

function trendOf(better: 'LOWER' | 'HIGHER', cur: number, prev: number | null, scale: number): Trend {
  if (prev === null) return 'NO_DATA';
  const delta = (cur - prev) / scale;
  if (Math.abs(delta) < 0.1) return 'STABLE';
  const improving = better === 'LOWER' ? delta < 0 : delta > 0;
  return improving ? 'IMPROVING' : 'WORSENING';
}

function describeGoal(a: AreaDef, cur: number): string {
  const t = a.better === 'LOWER' ? `≤ ${a.target}` : `≥ ${a.target}`;
  return `Llevar ${a.unit} de ${r1(cur)} a ${t} en promedio durante las próximas 5 partidas.`;
}

export function buildCoachReport(entries: HistoryEntry[], role?: Role | null): CoachReport {
  const sorted = [...entries].sort((a, b) => b.ts - a.ts);
  const scoped = role ? sorted.filter((e) => e.role === role || e.role === null) : sorted;
  const analyzedCount = scoped.filter(analyzed).length;
  const all: CoachPriority[] = [];
  for (const a of AREAS) {
    const rows = scoped.filter((e) => !a.applies || a.applies(e.role)).map((e) => ({ e, v: a.value(e) })).filter((x): x is { e: HistoryEntry; v: number } => typeof x.v === 'number' && Number.isFinite(x.v));
    if (rows.length < MIN_SAMPLE) continue;
    const recent = rows.slice(0, WINDOW);
    const prev = rows.slice(WINDOW, WINDOW * 2);
    const cur = mean(recent.map((x) => x.v))!;
    const prevMean = prev.length >= MIN_SAMPLE ? mean(prev.map((x) => x.v)) : null;
    const shortfall = a.better === 'LOWER' ? cur - a.target : a.target - cur;
    const gap = shortfall / a.scale;
    const worst = [...recent].sort((x, y) => (a.better === 'LOWER' ? y.v - x.v : x.v - y.v)).slice(0, 3).filter((x) => (a.better === 'LOWER' ? x.v > a.target : x.v < a.target)).map((x) => x.e.matchId);
    all.push({ id: a.id, unit: a.unit, better: a.better, current: r1(cur), previous: prevMean === null ? null : r1(prevMean), target: a.target, gap, trend: trendOf(a.better, cur, prevMean, a.scale), sample: recent.length, goal: describeGoal(a, cur), worstMatches: worst });
  }
  const priorities = all.filter((p) => p.gap > 0.05).sort((x, y) => y.gap - x.gap).slice(0, 3);
  const strengths = all.filter((p) => p.gap < -0.15).sort((x, y) => x.gap - y.gap).slice(0, 3);
  return { sample: analyzedCount, insufficient: analyzedCount < MIN_SAMPLE, priorities, strengths };
}

// ---------- Metas y progreso ----------
export interface CoachGoal { areaId: AreaId; baseline: number; target: number; setAt: number }
export interface GoalProgress { goal: CoachGoal; gamesSince: number; current: number | null; status: 'NOT_STARTED' | 'IN_PROGRESS' | 'ACHIEVED'; pct: number }

export function makeGoal(p: CoachPriority, now = Date.now()): CoachGoal {
  return { areaId: p.id, baseline: p.current, target: p.target, setAt: now };
}

/** Progreso desde que se fijó la meta: solo cuentan las partidas posteriores. */
export function goalProgress(goal: CoachGoal, entries: HistoryEntry[]): GoalProgress {
  const a = AREAS.find((x) => x.id === goal.areaId);
  if (!a) return { goal, gamesSince: 0, current: null, status: 'NOT_STARTED', pct: 0 };
  const vals = entries.filter((e) => e.ts > goal.setAt && (!a.applies || a.applies(e.role))).map((e) => a.value(e)).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (vals.length === 0) return { goal, gamesSince: 0, current: null, status: 'NOT_STARTED', pct: 0 };
  const cur = mean(vals)!;
  const span = a.better === 'LOWER' ? goal.baseline - goal.target : goal.target - goal.baseline;
  const done = a.better === 'LOWER' ? goal.baseline - cur : cur - goal.baseline;
  const pct = span <= 0 ? 100 : Math.max(0, Math.min(100, Math.round((done / span) * 100)));
  const met = a.better === 'LOWER' ? cur <= goal.target : cur >= goal.target;
  return { goal, gamesSince: vals.length, current: r1(cur), status: met && vals.length >= 3 ? 'ACHIEVED' : 'IN_PROGRESS', pct };
}

export const GOALS_KEY = 'dm_coach_goals_v1';
export function loadGoals(store: { getItem(k: string): string | null } | null = lsStore()): CoachGoal[] {
  try { const raw = store?.getItem(GOALS_KEY); const p = raw ? JSON.parse(raw) : []; return Array.isArray(p) ? p.filter((g) => g && typeof g.areaId === 'string') : []; } catch { return []; }
}
export function saveGoals(goals: CoachGoal[], store: { setItem(k: string, v: string): void } | null = lsStore()): void {
  try { store?.setItem(GOALS_KEY, JSON.stringify(goals)); } catch { /* sin almacenamiento */ }
}
function lsStore() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } }
