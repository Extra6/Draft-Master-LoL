/** Progreso del modo práctica: guarda cada intento localmente (localStorage) y resume el rendimiento. */
export interface PracticeAttempt { t: number; rank: number; total: number; matchedReal: boolean; realRank: number | null }
export interface PracticeSummary { attempts: number; avgPercentile: number | null; top10Rate: number | null; matchedRate: number | null; recentPercentile: number | null; trend: number | null; bestStreakTop10: number }

const KEY = 'dm.practice.v1';
const MAX = 200;

const percentile = (a: PracticeAttempt) => (a.total > 1 ? 1 - (a.rank - 1) / (a.total - 1) : 1); // 1 = mejor opción del motor

function storage(): Storage | null { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } }

export function loadAttempts(st: Pick<Storage, 'getItem'> | null = storage()): PracticeAttempt[] {
  try {
    const raw = st?.getItem(KEY); if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((a) => a && Number.isFinite(a.rank) && Number.isFinite(a.total) && a.total > 0).slice(-MAX) : [];
  } catch { return []; }
}

export function recordAttempt(a: PracticeAttempt, st: Pick<Storage, 'getItem' | 'setItem'> | null = storage()): PracticeAttempt[] {
  const all = [...loadAttempts(st), a].slice(-MAX);
  try { st?.setItem(KEY, JSON.stringify(all)); } catch { /* cuota o modo privado: el progreso de esta sesión se pierde, nada más */ }
  return all;
}

export function clearAttempts(st: Pick<Storage, 'removeItem'> | null = storage()) { try { st?.removeItem(KEY); } catch { /* sin almacenamiento */ } }

export function summarize(list: PracticeAttempt[]): PracticeSummary {
  const n = list.length;
  if (!n) return { attempts: 0, avgPercentile: null, top10Rate: null, matchedRate: null, recentPercentile: null, trend: null, bestStreakTop10: 0 };
  const avg = (xs: PracticeAttempt[]) => xs.reduce((s, a) => s + percentile(a), 0) / xs.length;
  const recent = list.slice(-10), before = list.slice(-20, -10);
  let best = 0, cur = 0;
  for (const a of list) { if (a.rank <= 10) { cur++; best = Math.max(best, cur); } else cur = 0; }
  return {
    attempts: n, avgPercentile: avg(list), top10Rate: list.filter((a) => a.rank <= 10).length / n,
    matchedRate: list.filter((a) => a.matchedReal).length / n, recentPercentile: avg(recent),
    trend: before.length >= 5 ? avg(recent) - avg(before) : null, bestStreakTop10: best,
  };
}
