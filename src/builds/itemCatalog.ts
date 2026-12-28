/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Catálogo de ítems desde Data Dragon (item.json del parche vigente). Sin nombres ni IDs fijos:
 * cada ítem se clasifica por su texto/estadísticas oficiales (ver buildAdvisor).
 */
import { getLatestVersion } from '../services/lolService';

export interface ItemInfo {
  id: string;
  name: string;
  description: string;
  plaintext?: string;
  tags: string[];
  stats: Record<string, number>;
  goldTotal: number;
  purchasable: boolean;
  into: string[];
  onSummonersRift: boolean;
  maps?: Record<string, boolean>;
  from?: string[];
  inStore?: boolean;
  hideFromAll?: boolean;
  requiredAlly?: string;
  requiredChampion?: string;
  specialRecipe?: number;
}

export interface ItemCatalog { version: string; items: ItemInfo[] }

/**
 * Determines whether a Data Dragon item entry is eligible as a standard Summoner's Rift item.
 * Excludes items unavailable on map 11, hidden/non-store items, Ornn/champion-locked/special-recipe
 * variants, and single-map special-mode/event copies explicitly disabled on all other maps (12/22/30/453).
 * Does NOT filter by ID prefix or hardcode item names.
 */
export function isStandardSummonersRiftItem(raw: {
  maps?: Record<string, boolean>;
  inStore?: boolean;
  hideFromAll?: boolean;
  requiredAlly?: string;
  requiredChampion?: string;
  specialRecipe?: number;
}): boolean {
  const maps = raw.maps;
  if (maps?.['11'] === false) return false;
  if (raw.inStore === false) return false;
  if (raw.hideFromAll === true) return false;
  if (raw.requiredAlly) return false;
  if (raw.requiredChampion) return false;
  if (typeof raw.specialRecipe === 'number' && raw.specialRecipe > 0) return false;
  if (
    maps
    && maps['11'] === true
    && maps['12'] === false
    && maps['22'] === false
    && maps['30'] === false
    && maps['453'] === false
  ) {
    return false;
  }
  return true;
}

/** Normaliza el JSON crudo de Data Dragon (`data` de item.json). */
export function parseItemJson(version: string, raw: unknown): ItemCatalog {
  const data = (raw as { data?: Record<string, any> } | null)?.data ?? {};
  const items: ItemInfo[] = [];
  for (const [id, it] of Object.entries(data)) {
    if (!it || typeof it.name !== 'string') continue;
    const maps = typeof it.maps === 'object' && it.maps
      ? Object.fromEntries(Object.entries(it.maps).filter(([, v]) => typeof v === 'boolean')) as Record<string, boolean>
      : undefined;
    const inStore = typeof it.inStore === 'boolean' ? it.inStore : undefined;
    const hideFromAll = typeof it.hideFromAll === 'boolean' ? it.hideFromAll : undefined;
    const requiredAlly = typeof it.requiredAlly === 'string' && it.requiredAlly ? it.requiredAlly : undefined;
    const requiredChampion = typeof it.requiredChampion === 'string' && it.requiredChampion ? it.requiredChampion : undefined;
    const specialRecipe = typeof it.specialRecipe === 'number' ? it.specialRecipe : undefined;
    items.push({
      id,
      name: it.name,
      description: String(it.description ?? ''),
      plaintext: typeof it.plaintext === 'string' ? it.plaintext : undefined,
      tags: Array.isArray(it.tags) ? it.tags.map(String) : [],
      stats: typeof it.stats === 'object' && it.stats ? Object.fromEntries(Object.entries(it.stats).filter(([, v]) => typeof v === 'number')) as Record<string, number> : {},
      goldTotal: Number(it.gold?.total ?? 0),
      purchasable: it.gold?.purchasable !== false,
      into: Array.isArray(it.into) ? it.into.map(String) : [],
      onSummonersRift: isStandardSummonersRiftItem({ maps, inStore, hideFromAll, requiredAlly, requiredChampion, specialRecipe }),
      maps,
      from: Array.isArray(it.from) ? it.from.map(String) : undefined,
      inStore,
      hideFromAll,
      requiredAlly,
      requiredChampion,
      specialRecipe,
    });
  }
  return { version, items };
}

let cache: Promise<ItemCatalog> | null = null;

/** Descarga item.json del último parche (cacheado por sesión). Rechaza si no hay red. */
export function loadItemCatalog(): Promise<ItemCatalog> {
  if (!cache) {
    cache = (async () => {
      const version = await getLatestVersion();
      try {
        const res = await fetch(`https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(version)}/data/en_US/item.json`);
        if (!res.ok) throw new Error(`item.json ${res.status}`);
        return parseItemJson(version, await res.json());
      } catch (e) {
        // Sin red a Data Dragon: copia local (parche indicado en su campo `version`; los iconos usan esa versión).
        const local = await fetch('/data/item.fallback.json');
        if (!local.ok) throw e;
        const raw = await local.json();
        return parseItemJson(String(raw?.version ?? version), raw);
      }
    })().catch((e) => { cache = null; throw e; });
  }
  return cache;
}

export function itemIconUrl(version: string, id: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(version)}/img/item/${encodeURIComponent(id)}.png`;
}

// ---------- Runas y hechizos (nombres/íconos oficiales; los IDs de Match-V5 son numéricos) ----------
export interface RuneInfo { id: number; name: string; icon: string; tree: number; slot: number; /** Descripción corta sin HTML. */ desc: string }
export interface RuneCatalog { version: string; runes: Map<number, RuneInfo>; trees: Map<number, string>; treeIcons: Map<number, string> }
export interface SpellCatalog { version: string; spells: Map<number, string>; /** id → archivo de icono (p. ej. SummonerFlash.png). */ images: Map<number, string> }

export function parseRunes(version: string, raw: unknown): RuneCatalog {
  const runes = new Map<number, RuneInfo>(); const trees = new Map<number, string>(); const treeIcons = new Map<number, string>();
  for (const tr of Array.isArray(raw) ? raw : []) {
    if (typeof tr?.id !== 'number') continue;
    trees.set(tr.id, String(tr.name ?? tr.id)); if (tr.icon) treeIcons.set(tr.id, String(tr.icon));
    (tr.slots ?? []).forEach((slot: any, si: number) => { for (const r of slot?.runes ?? []) if (typeof r?.id === 'number') runes.set(r.id, { id: r.id, name: String(r.name ?? r.id), icon: String(r.icon ?? ''), tree: tr.id, slot: si, desc: String(r.shortDesc ?? r.longDesc ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() }); });
  }
  return { version, runes, trees, treeIcons };
}
export function parseSpells(version: string, raw: unknown): SpellCatalog {
  const spells = new Map<number, string>(); const images = new Map<number, string>();
  for (const s of Object.values((raw as { data?: Record<string, any> } | null)?.data ?? {})) { const k = Number(s?.key); if (Number.isFinite(k)) { spells.set(k, String(s.name ?? k)); if (s.image?.full) images.set(k, String(s.image.full)); } }
  return { version, spells, images };
}

let runeCache: Promise<RuneCatalog> | null = null;
let spellCache: Promise<SpellCatalog> | null = null;
export function loadRuneCatalog(): Promise<RuneCatalog> {
  if (!runeCache) runeCache = (async () => { const v = await getLatestVersion(); try { const r = await fetch(`https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(v)}/data/en_US/runesReforged.json`); if (!r.ok) throw new Error(`runes ${r.status}`); return parseRunes(v, await r.json()); } catch (e) { const l = await fetch('/data/en_US/runesReforged.json'); if (!l.ok) throw e; return parseRunes(v, await l.json()); } })().catch((e) => { runeCache = null; throw e; });
  return runeCache;
}
export function loadSpellCatalog(): Promise<SpellCatalog> {
  if (!spellCache) spellCache = (async () => { const v = await getLatestVersion(); try { const r = await fetch(`https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(v)}/data/en_US/summoner.json`); if (!r.ok) throw new Error(`spells ${r.status}`); return parseSpells(v, await r.json()); } catch (e) { const l = await fetch('/data/en_US/summoner.json'); if (!l.ok) throw e; return parseSpells(v, await l.json()); } })().catch((e) => { spellCache = null; throw e; });
  return spellCache;
}
export const runeIconUrl = (icon: string) => `https://ddragon.leagueoflegends.com/cdn/img/${icon}`;
