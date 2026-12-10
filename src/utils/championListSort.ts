/** Orden de listas de campeones (rejilla del draft, labs, selectores) con datos Diamante 4+ del ladder. Puro y testeable. */
import { ladderChampionStats, ladderRolePickRate } from './ladderMeta';

export type ChampSortKey = 'ALPHA' | 'META_POPULAR' | 'META_WINRATE';
export const CHAMP_SORT_KEYS: ChampSortKey[] = ['ALPHA', 'META_POPULAR', 'META_WINRATE'];

export interface SortableChamp { id: string; name: string }

/** Tasa de victoria encogida hacia 50% (K=40) para que 3-0 no supere a 600-400. */
const shrunk = (wins: number, games: number) => (wins + 20) / (games + 40);

/** Valor por el que se ordena (mayor = primero); null = sin datos (va al final). */
export function champSortValue(c: SortableChamp, key: ChampSortKey, role?: string | null): number | null {
  if (key === 'META_POPULAR') {
    if (role) { const r = ladderRolePickRate(c.id, role); return r && r > 0 ? r : null; }
    const s = ladderChampionStats(c.id);
    return s ? s.games : null;
  }
  if (key === 'META_WINRATE') {
    const s = ladderChampionStats(c.id, role ?? undefined);
    return s ? shrunk(s.wins, s.games) : null;
  }
  return 0;
}

/** `desc` = criterio natural (más popular / mayor winrate / A→Z). El orden alfabético desempata siempre; los sin datos van al final. */
export function sortChamps<T extends SortableChamp>(list: T[], key: ChampSortKey, desc = true, role?: string | null): T[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name);
  return [...list].sort((a, b) => {
    if (key === 'ALPHA') return desc ? byName(a, b) : byName(b, a);
    const va = champSortValue(a, key, role), vb = champSortValue(b, key, role);
    if (va === null && vb === null) return byName(a, b);
    if (va === null) return 1;
    if (vb === null) return -1;
    return (desc ? vb - va : va - vb) || byName(a, b);
  });
}

/** Campeones con presencia real en un rol en ladder Diamante 4+ (≥ minPickRate % de las partidas del rol). Sin datos de ladder devuelve todos. */
export function champsPlayedInRole<T extends SortableChamp>(list: T[], role: string, minPickRate = 0.3): T[] {
  if (ladderRolePickRate('__none__', role) === null) return list;
  return list.filter((c) => (ladderRolePickRate(c.id, role) ?? 0) >= minPickRate);
}
