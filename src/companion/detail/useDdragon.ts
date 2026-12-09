import { useEffect, useState } from 'react';
import type { ItemInfo } from '../../builds/itemCatalog';
import { itemIconUrl, loadItemCatalog, loadRuneCatalog, loadSpellCatalog, runeIconUrl, type ItemCatalog, type RuneCatalog, type SpellCatalog } from '../../builds/itemCatalog';

export interface Ddragon {
  version: string | null;
  itemName: (id: number) => string;
  itemUrl: (id: number) => string | null;
  champUrl: (championName: string) => string | null;
  spellUrl: (id: number) => string | null;
  spellName: (id: number) => string;
  runeUrl: (id: number) => string | null;
  runeName: (id: number) => string;
  treeName: (id: number) => string;
  runeDesc: (id: number) => string;
  treeUrl: (id: number) => string | null;
  /** Filas de un árbol (0 = claves, 1..3 = menores) con todas sus opciones, en el orden del juego. */
  treeRows: (tree: number) => Array<Array<{ id: number }>>;
  itemInfo: (id: number) => ItemInfo | undefined;
}

export interface ChampionSkill { slot: 'P' | 'Q' | 'W' | 'E' | 'R'; name: string; desc: string; icon: string }
const skillCache = new Map<string, Promise<ChampionSkill[]>>();
/** Habilidades (icono, nombre, descripción) del campeón desde Data Dragon; vacío si no hay red. */
export function useChampionSkills(championName: string, version: string | null): ChampionSkill[] {
  const [skills, setSkills] = useState<ChampionSkill[]>([]);
  useEffect(() => {
    if (!version || !championName) return;
    let on = true;
    const key = `${version}|${championName}`;
    if (!skillCache.has(key)) {
      skillCache.set(key, (async () => {
        let json: any;
        try {
          const r = await fetch(`https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(version)}/data/en_US/champion/${encodeURIComponent(championName)}.json`);
          if (!r.ok) throw new Error(`champion ${r.status}`);
          json = await r.json();
        } catch (e) {
          const l = await fetch(`/data/en_US/champion/${encodeURIComponent(championName)}.json`);
          if (!l.ok) throw e;
          json = await l.json();
        }
        const c = Object.values(json.data ?? {})[0] as { passive?: { name: string; description: string; image: { full: string } }; spells?: Array<{ name: string; description: string; image: { full: string } }> };
        const strip = (h: string) => String(h ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
        const base = `https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(version)}/img`;
        const out: ChampionSkill[] = [];
        if (c.passive) out.push({ slot: 'P', name: c.passive.name, desc: strip(c.passive.description), icon: `${base}/passive/${c.passive.image.full}` });
        (c.spells ?? []).slice(0, 4).forEach((sp, i) => out.push({ slot: (['Q', 'W', 'E', 'R'] as const)[i], name: sp.name, desc: strip(sp.description), icon: `${base}/spell/${sp.image.full}` }));
        return out;
      })().catch((e) => { skillCache.delete(key); throw e; }));
    }
    skillCache.get(key)!.then((v) => on && setSkills(v)).catch(() => {});
    return () => { on = false; };
  }, [championName, version]);
  return skills;
}

/** Catálogos de Data Dragon (ítems, runas, hechizos) con degradación honesta: sin red, los iconos no se muestran. */
export function useDdragon(): Ddragon {
  const [items, setItems] = useState<ItemCatalog | null>(null);
  const [runes, setRunes] = useState<RuneCatalog | null>(null);
  const [spells, setSpells] = useState<SpellCatalog | null>(null);
  useEffect(() => {
    let on = true;
    loadItemCatalog().then((c) => on && setItems(c)).catch(() => {});
    loadRuneCatalog().then((c) => on && setRunes(c)).catch(() => {});
    loadSpellCatalog().then((c) => on && setSpells(c)).catch(() => {});
    return () => { on = false; };
  }, []);
  const version = items?.version ?? runes?.version ?? spells?.version ?? null;
  const byItem = new Map<string, ItemInfo>((items?.items ?? []).map((i) => [i.id, i] as [string, ItemInfo]));
  const byId = new Map<string, { name: string }>((items?.items ?? []).map((i) => [i.id, i] as [string, { name: string }]));
  return {
    version,
    itemName: (id) => byId.get(String(id))?.name ?? `#${id}`,
    itemUrl: (id) => (items && id > 0 ? itemIconUrl(items.version, String(id)) : null),
    champUrl: (n) => (version && n ? `https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(version)}/img/champion/${encodeURIComponent(n)}.png` : null),
    spellUrl: (id) => { const f = spells?.images.get(id); return spells && f ? `https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(spells.version)}/img/spell/${encodeURIComponent(f)}` : null; },
    spellName: (id) => spells?.spells.get(id) ?? `#${id}`,
    runeUrl: (id) => { const r = runes?.runes.get(id); return r?.icon ? runeIconUrl(r.icon) : null; },
    runeName: (id) => runes?.runes.get(id)?.name ?? `#${id}`,
    treeName: (id) => runes?.trees.get(id) ?? `#${id}`,
    runeDesc: (id) => runes?.runes.get(id)?.desc ?? '',
    treeUrl: (id) => { const f = runes?.treeIcons.get(id); return f ? runeIconUrl(f) : null; },
    treeRows: (tree) => { const rows: Array<Array<{ id: number }>> = [[], [], [], []]; for (const r of runes?.runes.values() ?? []) if (r.tree === tree && rows[r.slot]) rows[r.slot].push({ id: r.id }); return rows; },
    itemInfo: (id) => byItem.get(String(id)),
  };
}
