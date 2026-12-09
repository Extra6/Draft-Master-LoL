/** Calendario y reglas de actualización del ladder (sin dependencias: lo usan la UI, el script y los tests). */
/** Cron del workflow refresh-ladder.yml: lunes 06:00 UTC. Si se cambia allí, cambiar acá. */
export const REFRESH_DAY_UTC = 1;
export const REFRESH_HOUR_UTC = 6;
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
