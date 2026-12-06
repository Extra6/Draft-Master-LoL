import { useCallback, useMemo, useState } from 'react';
import { DEFAULT_COLUMN_SORT, nextColumnSort, sortByColumn, type ColumnSortState, type SortValue } from '../utils/columnSort';

export function useColumnSort<T>(rows: readonly T[], getters: Record<string, (row: T) => SortValue>) {
  const [state, setState] = useState<ColumnSortState>(DEFAULT_COLUMN_SORT);
  const toggle = useCallback((key: string) => setState((s) => nextColumnSort(s, key)), []);
  const sorted = useMemo(() => (state.key ? sortByColumn(rows, state, getters) : (rows as T[])), [rows, state, getters]);
  return { sorted, state, toggle };
}
