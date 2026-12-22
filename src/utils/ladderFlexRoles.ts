/**
 * Capa opt-in de roles flex desde evidencia de ladder (`ladderMeta.json`), SIN modificar `CHAMPION_ROLE_PROFILES` base.
 * Mismos umbrales explícitos que `docs/flex_pairs.md`:
 *   - JUGADA_REAL:      share >= 8% && games >= 60 (con n_total >= 120)
 *   - FLEX_SECUNDARIO:  share >= 5% && games >= 30 (con n_total >= 120)
 */
import type { Role } from '../types';
import { ladderRolePopularity } from './ladderMeta';

export const FLEX_MIN_TOTAL_GAMES = 120;
export const FLEX_REAL_MIN_SHARE = 0.08;
export const FLEX_REAL_MIN_GAMES = 60;
export const FLEX_SECONDARY_MIN_SHARE = 0.05;
export const FLEX_SECONDARY_MIN_GAMES = 30;

const ALL_ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export type LadderFlexTier = 'JUGADA_REAL' | 'FLEX_SECUNDARIO' | 'RUIDO_O_ESCASA';

export interface LadderFlexOptions {
  /** Incluir también los pares FLEX_SECUNDARIO (share >= 5% && games >= 30). Default false (solo JUGADA_REAL). */
  includeSecondary?: boolean;
}

export function getLadderTotalGames(championId: string): number {
  let total = 0;
  for (const r of ALL_ROLES) {
    total += ladderRolePopularity(championId, r)?.games ?? 0;
  }
  return total;
}

export function classifyLadderRolePair(championId: string, role: Role): {
  games: number;
  total: number;
  share: number;
  tier: LadderFlexTier;
} {
  const total = getLadderTotalGames(championId);
  const games = ladderRolePopularity(championId, role)?.games ?? 0;
  const share = total > 0 ? games / total : 0;
  if (total < FLEX_MIN_TOTAL_GAMES) return { games, total, share, tier: 'RUIDO_O_ESCASA' };
  if (share >= FLEX_REAL_MIN_SHARE && games >= FLEX_REAL_MIN_GAMES) return { games, total, share, tier: 'JUGADA_REAL' };
  if (share >= FLEX_SECONDARY_MIN_SHARE && games >= FLEX_SECONDARY_MIN_GAMES) return { games, total, share, tier: 'FLEX_SECUNDARIO' };
  return { games, total, share, tier: 'RUIDO_O_ESCASA' };
}

/**
 * Devuelve los roles adicionales respaldados por ladder para `championId` según los umbrales de `docs/flex_pairs.md`.
 */
export function getLadderFlexRoles(championId: string, opts?: LadderFlexOptions): Role[] {
  const total = getLadderTotalGames(championId);
  if (total < FLEX_MIN_TOTAL_GAMES) return [];
  const out: Role[] = [];
  for (const r of ALL_ROLES) {
    const games = ladderRolePopularity(championId, r)?.games ?? 0;
    const share = games / total;
    const isReal = share >= FLEX_REAL_MIN_SHARE && games >= FLEX_REAL_MIN_GAMES;
    const isSecondary = Boolean(opts?.includeSecondary) && share >= FLEX_SECONDARY_MIN_SHARE && games >= FLEX_SECONDARY_MIN_GAMES;
    if (isReal || isSecondary) out.push(r);
  }
  return out;
}

/**
 * Amplía un arreglo de `plausibleRoles` base con roles de ladder sin quitar ninguno y manteniendo orden determinista.
 */
export function expandPlausibleRolesWithLadder(
  championId: string,
  baseRoles: readonly Role[],
  opts?: LadderFlexOptions,
): Role[] {
  const added = getLadderFlexRoles(championId, opts);
  if (added.length === 0) return [...baseRoles];
  const seen = new Set<Role>(baseRoles);
  const out = [...baseRoles];
  for (const r of added) {
    if (!seen.has(r)) {
      seen.add(r);
      out.push(r);
    }
  }
  return out;
}
