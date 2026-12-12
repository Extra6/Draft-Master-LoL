/**
 * Invalidación por cambios de parche: si un campeón o un ítem cambió en un parche POSTERIOR al de una partida, esa partida
 * describe una versión vieja de ese campeón/ítem y pesa menos (no se descarta: la evidencia histórica casi siempre sirve).
 * Los cambios salen de comparar Data Dragon entre parches consecutivos (scripts/build_patch_changes.ts → src/data/patchChanges.json).
 */
export interface PatchChanges {
  /** Parches comparados (nombre de temporada, ej. 26.23), del más viejo al más nuevo. */
  patches: string[];
  /** Clave numérica del campeón (championId) → parches en los que cambió (kit/estadísticas). `big` = cambio fuerte (rework). */
  champions: Record<string, { changed: string[]; big?: string[] }>;
  /** itemId → parches en los que cambió (coste, recetas, estadísticas o pasiva). */
  items: Record<string, string[]>;
}
/** Un cambio normal deja el peso en 40 %; uno fuerte (rework) en 10 %; con varios cambios se multiplica, con piso de 5 %. */
export const CHANGE_FACTOR = 0.4;
export const BIG_CHANGE_FACTOR = 0.1;
export const CHANGE_FLOOR = 0.05;
const key = (p: string) => { const [a, b] = p.split('.').map(Number); return a * 1000 + b; };

/** Peso multiplicador de una partida del parche `matchPatch` para algo que cambió en `changed` (solo cuentan cambios posteriores). */
export function changeFactor(changed: string[] | undefined, big: string[] | undefined, matchPatch: string | null): number {
  if (!matchPatch || !changed?.length) return 1;
  const mk = key(matchPatch); let f = 1;
  for (const c of changed) if (key(c) > mk) f *= big?.includes(c) ? BIG_CHANGE_FACTOR : CHANGE_FACTOR;
  return Math.max(CHANGE_FLOOR, f);
}
export const champFactor = (ch: PatchChanges | undefined, championId: number | undefined, matchPatch: string | null) => {
  const c = championId !== undefined ? ch?.champions[String(championId)] : undefined; return c ? changeFactor(c.changed, c.big, matchPatch) : 1;
};
export const itemFactor = (ch: PatchChanges | undefined, itemId: number, matchPatch: string | null) => changeFactor(ch?.items[String(itemId)], undefined, matchPatch);
