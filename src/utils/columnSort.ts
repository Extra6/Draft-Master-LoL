// Orden por clic en cabecera con 3 estados: 1er clic ascendente (A→Z), 2º descendente (Z→A), 3º vuelve al orden por defecto.
export type SortDir = 'asc' | 'desc';
export interface ColumnSortState { key: string | null; dir: SortDir }
export const DEFAULT_COLUMN_SORT: ColumnSortState = { key: null, dir: 'asc' };

export function nextColumnSort(state: ColumnSortState, key: string): ColumnSortState {
  if (state.key !== key) return { key, dir: 'asc' };
  if (state.dir === 'asc') return { key, dir: 'desc' };
  return DEFAULT_COLUMN_SORT;
}

export type SortValue = string | number | null | undefined;

/** Ordena una copia. Con key null devuelve el orden original. Los vacíos van siempre al final (en ambos sentidos). */
export function sortByColumn<T>(rows: readonly T[], state: ColumnSortState, getters: Record<string, (row: T) => SortValue>): T[] {
  if (!state.key || !getters[state.key]) return [...rows];
  const get = getters[state.key];
  const sign = state.dir === 'asc' ? 1 : -1;
  const indexed = rows.map((row, i) => ({ row, i, v: get(row) }));
  const empty = (v: SortValue) => v === null || v === undefined || v === '' || (typeof v === 'number' && Number.isNaN(v));
  indexed.sort((a, b) => {
    const ae = empty(a.v), be = empty(b.v);
    if (ae || be) return ae && be ? a.i - b.i : ae ? 1 : -1;
    let c: number;
    if (typeof a.v === 'number' && typeof b.v === 'number') c = a.v - b.v;
    else c = String(a.v).localeCompare(String(b.v), undefined, { sensitivity: 'base', numeric: true });
    return c !== 0 ? c * sign : a.i - b.i;
  });
  return indexed.map((x) => x.row);
}
