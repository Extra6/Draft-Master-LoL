import history from '../data/backtestHistory.json';

export interface BacktestRow {
  date: string; trainMatches: number; testMatches: number;
  accuracy: number; ci95: number; laneAccuracy?: number; compAccuracy?: number; blueRate?: number;
  quartileAccuracy?: number[]; significant?: boolean;
}

export type BacktestVerdict = 'NO_DATA' | 'INDISTINGUISHABLE' | 'ABOVE_CHANCE' | 'BELOW_CHANCE';

/** Filas del historial, de la más antigua a la más nueva. */
export function backtestRows(rows: BacktestRow[] = (history as { rows: BacktestRow[] }).rows): BacktestRow[] {
  return [...(rows ?? [])].filter((r) => Number.isFinite(r.accuracy) && Number.isFinite(r.ci95)).sort((a, b) => a.date.localeCompare(b.date));
}

/** Un resultado solo se considera distinto del azar si el IC95% de la precisión excluye 0,5. */
export function backtestVerdict(row: BacktestRow | undefined): BacktestVerdict {
  if (!row) return 'NO_DATA';
  const lo = row.accuracy - row.ci95, hi = row.accuracy + row.ci95;
  if (lo > 0.5) return 'ABOVE_CHANCE';
  if (hi < 0.5) return 'BELOW_CHANCE';
  return 'INDISTINGUISHABLE';
}
