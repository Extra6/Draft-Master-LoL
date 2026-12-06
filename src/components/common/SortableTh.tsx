import type { ReactNode } from 'react';
import type { ColumnSortState } from '../../utils/columnSort';

interface Props {
  sortKey: string;
  state: ColumnSortState;
  onToggle: (key: string) => void;
  children: ReactNode;
  className?: string;
}

/** Cabecera de tabla clicable: A→Z, Z→A, orden por defecto. */
export function SortableTh({ sortKey, state, onToggle, children, className = '' }: Props) {
  const active = state.key === sortKey;
  const arrow = active ? (state.dir === 'asc' ? '▲' : '▼') : '↕';
  return (
    <th
      className={className}
      aria-sort={active ? (state.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      data-sort-key={sortKey}
    >
      <button
        type="button"
        onClick={() => onToggle(sortKey)}
        data-testid={`th-sort-${sortKey}`}
        className={`inline-flex items-center gap-1 cursor-pointer uppercase-none hover:text-lo-beige ${active ? 'text-lo-gold' : ''}`}
      >
        <span>{children}</span>
        <span aria-hidden="true" className={`text-[9px] ${active ? '' : 'opacity-40'}`}>{arrow}</span>
      </button>
    </th>
  );
}
