/**
 * Build Master+ de un campeón+rol (ítems finales, runas, hechizos) lista para mostrar. Los datos vienen de
 * src/data/ladderBuilds.json (generado por el ladder semanal); sin datos no se muestra nada.
 * Es el inventario FINAL (no el orden de compra), y así se rotula.
 */
import LB from '../data/ladderBuilds.json';
import type { Role } from '../types';
import type { CompactBuild } from '../ladder/builds';
import type { ItemCatalog, RuneCatalog, SpellCatalog } from './itemCatalog';
import { classifyItem } from './buildAdvisor';

export const LADDER_BUILDS = (LB as unknown as { meta: { champRoles: number; patches?: Record<string, number>; refDate?: string }; builds: Record<string, CompactBuild> });

export function getLadderBuild(championId: string, role: Role, data: { builds: Record<string, CompactBuild> } = LADDER_BUILDS): CompactBuild | null {
  return data.builds[`${championId}|${role}`] ?? null;
}

export interface RankedItem { id: number; name: string; pickRate: number; winRate: number }
export interface DescribedBuild {
  games: number;
  coreItems: RankedItem[];
  boots: RankedItem | null;
  keystones: { id: number; name: string; pickRate: number; winRate: number }[];
  page: { primaryTree: string; secondaryTree: string; main: string[]; sub: string[]; pickRate: number; winRate: number } | null;
  spells: { names: string[]; pickRate: number; winRate: number }[];
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);

export function describeLadderBuild(b: CompactBuild, items: ItemCatalog | null, runes: RuneCatalog | null, spells: SpellCatalog | null): DescribedBuild {
  const byId = new Map((items?.items ?? []).map((i) => [i.id, i]));
  const ranked: RankedItem[] = []; let boots: RankedItem | null = null;
  for (const [id, n, w] of b.items) {
    const it = byId.get(String(id));
    const r: RankedItem = { id, name: it?.name ?? `#${id}`, pickRate: pct(n, b.n), winRate: pct(w, n) };
    if (it?.tags.includes('Boots')) { if (!boots) boots = r; continue; }
    // Sin catálogo no se puede separar ítems finales de componentes: se muestran solo los que el catálogo confirma como finales.
    if (it && classifyItem(it).completed) ranked.push(r);
  }
  const rn = (id: number) => runes?.runes.get(id)?.name ?? `#${id}`;
  const p = b.pages[0];
  return {
    games: Math.round(b.n),
    coreItems: ranked.slice(0, 5),
    boots,
    keystones: b.keystones.map(([id, n, w]) => ({ id, name: rn(id), pickRate: pct(n, b.n), winRate: pct(w, n) })),
    page: p ? { primaryTree: runes?.trees.get(p.primary) ?? `#${p.primary}`, secondaryTree: runes?.trees.get(p.secondary) ?? `#${p.secondary}`, main: p.main.map(rn), sub: p.sub.map(rn), pickRate: pct(p.n, b.n), winRate: pct(p.w, p.n) } : null,
    spells: b.spells.map((s) => ({ names: s.ids.map((i) => spells?.spells.get(i) ?? `#${i}`), pickRate: pct(s.n, b.n), winRate: pct(s.w, s.n) })),
  };
}
