import { useEffect, useState } from 'react';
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
  };
}
