/**
 * Orden y filtros de la lista de campeones de un pool. Puro y testeable.
 * "Más jugados" es el orden histórico (partidas, luego maestría); el resto son criterios explícitos del usuario.
 */
import type { ChampionPoolEntry, PoolTier } from './types';
import type { Role } from '../types';
import { TIER_WEIGHT } from './poolDisplay';

export type PoolSortKey = 'MOST_PLAYED' | 'LEAST_PLAYED' | 'RECENT' | 'WINRATE' | 'KDA' | 'MASTERY' | 'TIER' | 'ALPHA';
export const POOL_SORT_KEYS: PoolSortKey[] = ['MOST_PLAYED', 'RECENT', 'WINRATE', 'KDA', 'MASTERY', 'TIER', 'LEAST_PLAYED', 'ALPHA'];

export interface PoolFilters {
  query: string;
  tier: PoolTier | null;
  role: Role | null;
  /** Mínimo de partidas jugadas (0 = sin mínimo). */
  minGames: number;
  /** Solo campeones con maestría nivel ≥ 4 (según los datos de Riot sincronizados). */
  mastery4: boolean;
}
export const EMPTY_POOL_FILTERS: PoolFilters = { query: '', tier: null, role: null, minGames: 0, mastery4: false };

const games = (e: ChampionPoolEntry) => Math.max(e.riotStats?.games ?? 0, e.externalStats?.games ?? 0);
const decided = (e: ChampionPoolEntry) => (e.riotStats ? e.riotStats.wins + e.riotStats.losses : (e.externalStats?.wins ?? 0) + (e.externalStats?.losses ?? 0));
const wins = (e: ChampionPoolEntry) => (e.riotStats ? e.riotStats.wins : (e.externalStats?.wins ?? 0));
/** Tasa de victoria encogida hacia 50% (a 2 victorias + 2 derrotas virtuales): 1-0 no supera a 59-41. */
export const shrunkWinRate = (e: ChampionPoolEntry): number => (wins(e) + 2) / (decided(e) + 4);
const kdaNum = (e: ChampionPoolEntry) => { const n = Number.parseFloat(String(e.riotStats?.kda ?? '')); return Number.isFinite(n) ? n : null; };
const lastMs = (e: ChampionPoolEntry) => { const t = e.riotStats?.lastPlayedAt ? Date.parse(e.riotStats.lastPlayedAt) : NaN; return Number.isFinite(t) ? t : null; };
const mastery = (e: ChampionPoolEntry) => e.riotStats?.masteryPoints ?? 0;

/** Valor numérico por el que se ordena (mayor = primero); null = sin dato (siempre al final). */
function sortValue(e: ChampionPoolEntry, key: PoolSortKey): number | null {
  switch (key) {
    case 'MOST_PLAYED': return games(e);
    case 'LEAST_PLAYED': return -games(e);
    case 'RECENT': return lastMs(e);
    case 'WINRATE': return decided(e) > 0 ? shrunkWinRate(e) : null;
    case 'KDA': return kdaNum(e);
    case 'MASTERY': return mastery(e) > 0 ? mastery(e) : null;
    case 'TIER': return TIER_WEIGHT[e.tier] ?? 0;
    case 'ALPHA': return 0;
  }
}

export function filterPool(entries: ChampionPoolEntry[], f: PoolFilters, nameOf: (id: string) => string): ChampionPoolEntry[] {
  const q = f.query.trim().toLowerCase();
  return entries.filter((e) => {
    if (q && !nameOf(e.championId).toLowerCase().includes(q)) return false;
    if (f.tier && e.tier !== f.tier) return false;
    if (f.role && !e.plausibleRoles.includes(f.role)) return false;
    if (f.minGames > 0 && games(e) < f.minGames) return false;
    if (f.mastery4 && (e.riotStats?.masteryLevel ?? 0) < 4) return false;
    return true;
  });
}

/** `desc` = el criterio "natural" (más partidas, más reciente, mejor winrate…); con `desc=false` se invierte, salvo A–Z (que es ascendente por defecto). */
export function sortPool(entries: ChampionPoolEntry[], key: PoolSortKey, desc: boolean, nameOf: (id: string) => string): ChampionPoolEntry[] {
  const byName = (a: ChampionPoolEntry, b: ChampionPoolEntry) => nameOf(a.championId).localeCompare(nameOf(b.championId));
  const dir = key === 'ALPHA' ? (desc ? 1 : -1) : desc ? 1 : -1; // ALPHA: desc=true → A→Z
  return [...entries].sort((a, b) => {
    const va = sortValue(a, key), vb = sortValue(b, key);
    if (va === null && vb === null) return byName(a, b);
    if (va === null) return 1;   // sin dato: siempre al final, en ambos sentidos
    if (vb === null) return -1;
    if (key === 'ALPHA') return dir * byName(a, b);
    return (vb - va) * dir || games(b) - games(a) || mastery(b) - mastery(a) || byName(a, b);
  });
}
