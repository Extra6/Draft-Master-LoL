/** Acceso a evidencia de ladder alto elo (src/data/ladderMeta.json). Vacío/ausente = sin evidencia. */
import raw from '../data/ladderMeta.json';

interface LadderData { meta: { games: number }; champions: Record<string, { n: number; w: number; roles: Record<string, number>; roleWins: Record<string, number>; edge10: Record<string, number> }>; lane: Record<string, [number, number]> }
const EMPTY: LadderData = { meta: { games: 0 }, champions: {}, lane: {} };
/** DM_DISABLE_LADDER=1 apaga toda la evidencia de ladder (sirve para medir el motor sin fuga de datos en backtests). */
const data: LadderData = typeof process !== 'undefined' && process.env?.DM_DISABLE_LADDER === '1' ? EMPTY : (raw as unknown as LadderData);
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

/**
 * Ajuste empírico (en puntos de laneValue) por el historial de la línea en ladder Master+.
 * Tasa de victoria encogida hacia 50% (K=40), recién con ≥15 partidas ponderadas, tope ±4 puntos:
 * la victoria de partida incluye el resto del equipo, así que pesa poco. Antisimétrico: (a,b) = −(b,a).
 */
export function ladderMatchupAdjustment(role: string, a: string, b: string): { delta: number; games: number; winRate: number } | null {
  const e = data.lane?.[`${role}|${a}|${b}`];
  if (!e || e[0] < 15) return null;
  const shrunk = (e[1] + 20) / (e[0] + 40);
  const delta = Math.max(-4, Math.min(4, (shrunk - 0.5) * 100 * 0.5));
  return Math.abs(delta) < 0.25 ? null : { delta, games: e[0], winRate: e[1] / e[0] };
}
