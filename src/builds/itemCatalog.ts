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
}

export interface ItemCatalog { version: string; items: ItemInfo[] }

/** Normaliza el JSON crudo de Data Dragon (`data` de item.json). */
export function parseItemJson(version: string, raw: unknown): ItemCatalog {
  const data = (raw as { data?: Record<string, any> } | null)?.data ?? {};
  const items: ItemInfo[] = [];
  for (const [id, it] of Object.entries(data)) {
    if (!it || typeof it.name !== 'string') continue;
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
      onSummonersRift: it.maps?.['11'] !== false,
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
      const res = await fetch(`https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(version)}/data/en_US/item.json`);
      if (!res.ok) throw new Error(`item.json ${res.status}`);
      return parseItemJson(version, await res.json());
    })().catch((e) => { cache = null; throw e; });
  }
  return cache;
}

export function itemIconUrl(version: string, id: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(version)}/img/item/${encodeURIComponent(id)}.png`;
}
