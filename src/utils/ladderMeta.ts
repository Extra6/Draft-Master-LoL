/** Acceso a evidencia de ladder alto elo (src/data/ladderMeta.json). Vacío/ausente = sin evidencia. */
import raw from '../data/ladderMeta.json';

interface LadderData { meta: { games: number }; champions: Record<string, { n: number; w: number; roles: Record<string, number>; roleWins: Record<string, number>; edge10: Record<string, number> }>; lane: Record<string, [number, number]> }
const data = raw as unknown as LadderData;
export const LADDER_MIN_GAMES = 15;

export const ladderAvailable = () => (data.meta?.games ?? 0) > 0;
export function ladderRole(id: string, role: string) {
  const c = data.champions?.[id]; const n = c?.roles?.[role] ?? 0;
  if (!c || n < LADDER_MIN_GAMES) return null;
  const total = c.n || 1;
  return { games: n, share: n / total, winRate: (c.roleWins[role] ?? 0) / n, edge10: c.edge10?.[role] ?? null };
}
export function ladderMatchup(role: string, a: string, b: string) {
  const e = data.lane?.[`${role}|${a}|${b}`]; if (!e || e[0] < 8) return null;
  return { games: e[0], winRate: e[1] / e[0] };
}

/** Cuota de un rol en las partidas de ladder del campeón; null si la muestra total es chica. */
export const LADDER_MIN_TOTAL = 60;
export function ladderRoleShare(id: string, role: string): { share: number; total: number } | null {
  const c = data.champions?.[id];
  if (!c || c.n < LADDER_MIN_TOTAL) return null;
  return { share: (c.roles?.[role] ?? 0) / c.n, total: c.n };
}
