import type { SavedComposition } from '../types';

/** "scrim, Dive ,dive" → ["scrim", "dive"]: minúsculas, sin duplicados, hasta 5 etiquetas de 20 caracteres. */
export function normalizeTags(input: string | string[] | undefined | null): string[] {
  const raw = Array.isArray(input) ? input : String(input ?? '').split(',');
  const out: string[] = [];
  for (const r of raw) {
    const tag = r.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 20);
    if (tag && !out.includes(tag)) out.push(tag);
    if (out.length >= 5) break;
  }
  return out;
}

export function allTags(list: SavedComposition[]): string[] {
  return [...new Set(list.flatMap((c) => c.tags ?? []))].sort((a, b) => a.localeCompare(b));
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Busca por nombre, campeones, veredicto o etiqueta (sin distinguir tildes ni mayúsculas); `tag` exige esa etiqueta. */
export function filterSavedComps(list: SavedComposition[], query: string, tag: string | null): SavedComposition[] {
  const q = fold(query.trim());
  return list.filter((c) => {
    if (tag && !(c.tags ?? []).includes(tag)) return false;
    if (!q) return true;
    const hay = [c.name, c.overallVerdict ?? '', ...(c.tags ?? []), ...c.bluePicks.map((p) => p.championId ?? ''), ...c.redPicks.map((p) => p.championId ?? ''), ...c.blueBans, ...c.redBans].map(fold).join(' ');
    return q.split(/\s+/).every((w) => hay.includes(w));
  });
}
