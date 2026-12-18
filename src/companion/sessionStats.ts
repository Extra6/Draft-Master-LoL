import type { RecentGame } from './playerProfile';

export interface SessionStats {
  /** Partidas de la sesión actual (separadas por menos de 3 h, y la última de hace menos de 3 h). */
  games: number; wins: number; losses: number;
  /** Derrotas consecutivas más recientes. */
  lossStreak: number;
  /** Horas desde la primera partida de la sesión hasta la última (aprox. de cuánto llevás jugando). */
  hours: number;
  /** createdAt de la última partida: sirve para no repetir un aviso ya descartado. */
  lastGameAt: number | null;
}

export const SESSION_GAP_MS = 3 * 3_600_000;
export const EMPTY_SESSION: SessionStats = { games: 0, wins: 0, losses: 0, lossStreak: 0, hours: 0, lastGameAt: null };

/** Estadísticas de la sesión de juego actual a partir del historial reciente (cliente + Draftmaster). */
export function sessionStats(recent: RecentGame[], now = Date.now()): SessionStats {
  const games = recent.filter((g) => g.createdAt !== null && (g.createdAt as number) <= now + 60_000).sort((a, b) => (b.createdAt as number) - (a.createdAt as number));
  if (!games.length || now - (games[0].createdAt as number) > SESSION_GAP_MS) return EMPTY_SESSION;
  const session: RecentGame[] = [games[0]];
  for (let i = 1; i < games.length; i++) {
    if ((games[i - 1].createdAt as number) - (games[i].createdAt as number) > SESSION_GAP_MS) break;
    session.push(games[i]);
  }
  let lossStreak = 0;
  for (const g of session) { if (g.win) break; lossStreak++; }
  const wins = session.filter((g) => g.win).length;
  const first = session[session.length - 1].createdAt as number, last = session[0].createdAt as number;
  return { games: session.length, wins, losses: session.length - wins, lossStreak, hours: Math.round(((last - first) / 3_600_000) * 10) / 10, lastGameAt: last };
}

/** ¿Corresponde avisar? Desde 2 derrotas seguidas, salvo que ya se haya descartado el aviso para esta misma última partida. */
export function shouldShowStreak(s: SessionStats, dismissedFor: number | null, minLosses = 2): boolean {
  return s.lossStreak >= minLosses && s.lastGameAt !== null && s.lastGameAt !== dismissedFor;
}
