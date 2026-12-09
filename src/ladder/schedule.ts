/** Calendario y reglas de actualización del ladder (sin dependencias: lo usan la UI, el script y los tests). */
/** Cron del workflow refresh-ladder.yml: lunes 06:00 UTC. Si se cambia allí, cambiar acá. */
export const REFRESH_DAY_UTC = 1;
export const REFRESH_HOUR_UTC = 6;
/** Partidas válidas mínimas de un parche NUEVO para que el ladder cambie a él (con menos, la muestra por campeón sería ruido). */
export const MIN_NEW_PATCH_GAMES = 3000;

/** Próxima ejecución programada (ms epoch, estrictamente posterior a `now`). */
export function nextLadderRefresh(now: number): number {
  const d = new Date(now);
  const base = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), REFRESH_HOUR_UTC, 0, 0);
  let days = (REFRESH_DAY_UTC - d.getUTCDay() + 7) % 7;
  let t = base + days * 86400000;
  if (t <= now) t += 7 * 86400000;
  return t;
}

export function splitDuration(ms: number): { d: number; h: number; m: number } {
  const mins = Math.max(0, Math.floor(ms / 60000));
  return { d: Math.floor(mins / 1440), h: Math.floor((mins % 1440) / 60), m: mins % 60 };
}

export interface PatchCount { patch: string; valid: number }
export interface PatchChoice { use: string | null; pending: { patch: string; games: number; needed: number } | null }
const key = (p: string) => { const [a, b] = p.split('.').map(Number); return a * 1000 + b; };
/**
 * Elige el parche con el que se calcula el ladder: el más reciente que ya tenga muestra suficiente.
 * Si el más reciente no la alcanza, se sigue usando el anterior y se informa el progreso del nuevo ("pending").
 * El parche más antiguo disponible se usa siempre (no hay con qué compararlo).
 */
export function choosePatch(counts: PatchCount[], min = MIN_NEW_PATCH_GAMES): PatchChoice {
  const sorted = [...counts].filter((c) => c.valid > 0).sort((a, b) => key(b.patch) - key(a.patch));
  if (!sorted.length) return { use: null, pending: null };
  const idx = sorted.findIndex((c, i) => c.valid >= min || i === sorted.length - 1);
  const use = sorted[idx];
  const newer = sorted[0] !== use ? sorted[0] : null;
  return { use: use.patch, pending: newer ? { patch: newer.patch, games: newer.valid, needed: min } : null };
}
