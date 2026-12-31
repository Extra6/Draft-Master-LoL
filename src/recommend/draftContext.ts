/**
 * Capa de contexto de draft (counters y sinergias) — SEPARADA del orden competitivo.
 *
 * Una relación par-a-par solo aporta evidencia si va MÁS ALLÁ de lo que ya explican los win rates individuales
 * (si no, se cuenta dos veces: un campeón fuerte "contrarresta" a todos). Por eso se mide la INTERACCIÓN:
 *   enemigo:  pairWR − (wrA − (wrB − 0.5))      aliado: pairWR − (wrA + wrB − 0.5)
 * y se contrae con un prior de media 0: delta = interacción · n/(n+κ).
 * κ se estima por método de momentos sobre los datos reales (ver scripts/audit_draft_context.ts):
 *   enemigos κ≈7300 (τ≈0.6 pp), aliados: τ≈0 ⇒ sin heterogeneidad detectable ⇒ κ de tope (señal casi nula).
 * Nunca reordena la vista competitiva; se muestra como evidencia contextual aparte.
 */
import { ladderRelations } from '../utils/ladderRelations';
import { ladderRoleCounts, ladderAllRoleCounts } from '../utils/ladderMeta';

export type ContextRole = 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT';
export const CONTEXT_ROLES: readonly ContextRole[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export interface ContextPick { championId: string; role?: ContextRole | null }
export interface ContextConfig { kappaEnemy: number; kappaAlly: number; minPairGames: number; minRoleGames: number; displayPp: number }
export const DEFAULT_CONTEXT_CONFIG: ContextConfig = { kappaEnemy: 7300, kappaAlly: 30000, minPairGames: 40, minRoleGames: 200, displayPp: 0.15 };

export type ContextState = 'ESTIMATED' | 'NO_DATA';
export interface ContextTerm {
  kind: 'ENEMY' | 'ALLY';
  otherId: string;
  otherRole: ContextRole;
  roleAssumed: boolean;
  games: number;
  /** Interacción cruda (pp) tras descontar fuerzas individuales. */
  rawPp: number;
  /** Interacción contraída (pp): lo que realmente se muestra. */
  shrunkPp: number;
}
export interface ContextSignal {
  championId: string;
  state: ContextState;
  /** Suma contraída de interacciones (pp). Nula si NO_DATA: desconocido ≠ neutro. */
  totalPp: number | null;
  terms: ContextTerm[];
  /** Pares evaluables / pares posibles (para comunicar cobertura). */
  coverage: { used: number; possible: number };
}

function modalRole(id: string): ContextRole | null {
  let best: { r: string; g: number } | null = null;
  for (const row of ladderAllRoleCounts()) if (row.championId === id && (!best || row.games > best.g)) best = { r: row.role, g: row.games };
  return best ? (best.r as ContextRole) : null;
}
const roleWr = (id: string, role: string, minGames: number): number | null => {
  const c = ladderRoleCounts(id, role);
  return c && c.games >= minGames ? c.wins / c.games : null;
};

export function draftContextSignal(
  championId: string,
  role: ContextRole,
  enemies: readonly ContextPick[],
  allies: readonly ContextPick[],
  cfg: ContextConfig = DEFAULT_CONTEXT_CONFIG,
): ContextSignal {
  const terms: ContextTerm[] = [];
  const wa = roleWr(championId, role, cfg.minRoleGames);
  const picks = [...enemies.map((p) => ({ p, kind: 'ENEMY' as const })), ...allies.filter((p) => p.championId !== championId).map((p) => ({ p, kind: 'ALLY' as const }))];
  if (wa !== null) {
    for (const { p, kind } of picks) {
      const otherRole = (p.role ?? modalRole(p.championId)) as ContextRole | null;
      if (!otherRole) continue;
      if (kind === 'ALLY' && otherRole === role) continue; // mismo rol aliado: no es una relación de composición
      const wb = roleWr(p.championId, otherRole, cfg.minRoleGames);
      if (wb === null) continue;
      const s = ladderRelations(championId, role, kind === 'ENEMY' ? 'E' : 'A', otherRole).find((x) => x.champ === p.championId);
      if (!s || s.games < cfg.minPairGames) continue;
      const expected = kind === 'ENEMY' ? wa - (wb - 0.5) : wa + wb - 0.5;
      const raw = (s.winRate - expected) * 100;
      const k = kind === 'ENEMY' ? cfg.kappaEnemy : cfg.kappaAlly;
      terms.push({ kind, otherId: p.championId, otherRole, roleAssumed: !p.role, games: s.games, rawPp: raw, shrunkPp: raw * s.games / (s.games + k) });
    }
  }
  const possible = enemies.length + allies.filter((p) => p.championId !== championId).length;
  if (terms.length === 0) return { championId, state: 'NO_DATA', totalPp: null, terms, coverage: { used: 0, possible } };
  return { championId, state: 'ESTIMATED', totalPp: terms.reduce((t, x) => t + x.shrunkPp, 0), terms, coverage: { used: terms.length, possible } };
}
