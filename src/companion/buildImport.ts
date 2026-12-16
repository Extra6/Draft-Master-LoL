/**
 * Importación de runas e ítems al cliente de LoL: arma y VALIDA los datos que se escriben.
 * Puro (sin red ni Electron). Lo usa el overlay para armar el pedido y el proceso principal para volver a validarlo antes de escribir,
 * porque el pedido llega desde la web cargada en la ventana.
 */
import { STATIC_CHAMPION_KEY_TO_ID } from '../utils/championNumericKeys';

export const IMPORT_NAME = 'Draftmaster';
const PERK_MIN = 8000, PERK_MAX = 9999; // ids de runas y árboles
const SHARD_IDS = new Set([5001, 5002, 5003, 5005, 5007, 5008, 5010, 5011, 5013]);
const DEFAULT_SHARDS: [number, number, number] = [5008, 5008, 5011];

export interface RunePagePayload { name: string; primaryStyleId: number; subStyleId: number; selectedPerkIds: number[]; current: boolean }
export interface ItemSetBlock { type: string; items: { id: string; count: number }[] }
export interface ItemSetPayload {
  uid: string; title: string; type: 'custom'; map: 'any'; mode: 'any'; sortrank: number;
  associatedChampions: number[]; associatedMaps: number[]; blocks: ItemSetBlock[];
}

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

export function championNumericKey(championId: string): number | null {
  for (const [k, v] of Object.entries(STATIC_CHAMPION_KEY_TO_ID)) if (v === championId) return Number(k);
  return null;
}

/** Página de runas: 4 del árbol principal + 2 del secundario + 3 fragmentos. Sin fragmentos en los datos usa los más comunes. */
export function buildRunePagePayload(
  page: { primary: number; secondary: number; main: number[]; sub: number[] },
  shards: number[] | null,
  label: string,
): { payload: RunePagePayload; shardsAssumed: boolean } {
  const useShards = shards && shards.length === 3 && shards.every((x) => SHARD_IDS.has(x)) ? shards : DEFAULT_SHARDS;
  const payload: RunePagePayload = {
    name: `${IMPORT_NAME} · ${label}`.slice(0, 24),
    primaryStyleId: page.primary, subStyleId: page.secondary,
    selectedPerkIds: [...page.main, ...page.sub, ...useShards], current: true,
  };
  return { payload, shardsAssumed: useShards === DEFAULT_SHARDS };
}

/** Validación estricta: 9 ids enteros, árboles distintos, fragmentos válidos, nombre acotado. Devuelve el motivo o null si es válida. */
export function validateRunePage(p: unknown): string | null {
  const x = p as Partial<RunePagePayload> | null;
  if (!x || typeof x !== 'object') return 'formato';
  if (typeof x.name !== 'string' || x.name.length < 1 || x.name.length > 24) return 'nombre';
  if (!isInt(x.primaryStyleId) || !isInt(x.subStyleId)) return 'árbol';
  if (x.primaryStyleId < PERK_MIN || x.primaryStyleId > PERK_MAX || x.subStyleId < PERK_MIN || x.subStyleId > PERK_MAX || x.primaryStyleId === x.subStyleId) return 'árbol';
  const ids = x.selectedPerkIds;
  if (!Array.isArray(ids) || ids.length !== 9 || !ids.every(isInt)) return 'runas';
  if (new Set(ids.slice(0, 6)).size !== 6) return 'repetidas'; // los fragmentos sí pueden repetirse (adaptativo x2)
  if (!ids.slice(0, 6).every((i) => i >= PERK_MIN && i <= PERK_MAX)) return 'runas';
  if (!ids.slice(6).every((i) => SHARD_IDS.has(i))) return 'fragmentos';
  return null;
}

/** Set de ítems: bloques con los ítems finales más usados + botas. */
export function buildItemSetPayload(opts: { championId: string; role: string; title: string; boots: number | null; core: number[]; extra?: { label: string; ids: number[] }[] }): ItemSetPayload | null {
  const key = championNumericKey(opts.championId);
  if (key == null) return null;
  const blocks: ItemSetBlock[] = [];
  if (opts.boots) blocks.push({ type: 'Botas', items: [{ id: String(opts.boots), count: 1 }] });
  if (opts.core.length) blocks.push({ type: 'Ítems finales (en orden de preferencia)', items: opts.core.map((id) => ({ id: String(id), count: 1 })) });
  for (const e of opts.extra ?? []) if (e.ids.length) blocks.push({ type: e.label.slice(0, 60), items: e.ids.map((id) => ({ id: String(id), count: 1 })) });
  if (blocks.length === 0) return null;
  return {
    uid: `draftmaster-${opts.championId}-${opts.role}`.toLowerCase().replace(/[^a-z0-9-]/g, ''),
    title: `${IMPORT_NAME} · ${opts.title}`.slice(0, 40), type: 'custom', map: 'any', mode: 'any', sortrank: 0,
    associatedChampions: [key], associatedMaps: [11, 12], blocks,
  };
}

export function validateItemSet(s: unknown): string | null {
  const x = s as Partial<ItemSetPayload> | null;
  if (!x || typeof x !== 'object') return 'formato';
  if (typeof x.uid !== 'string' || !/^draftmaster-[a-z0-9-]{1,60}$/.test(x.uid)) return 'uid';
  if (typeof x.title !== 'string' || x.title.length < 1 || x.title.length > 40) return 'título';
  if (!Array.isArray(x.associatedChampions) || x.associatedChampions.length !== 1 || !isInt(x.associatedChampions[0]) || !STATIC_CHAMPION_KEY_TO_ID[x.associatedChampions[0]]) return 'campeón';
  if (!Array.isArray(x.blocks) || x.blocks.length < 1 || x.blocks.length > 6) return 'bloques';
  let total = 0;
  for (const b of x.blocks) {
    if (!b || typeof b.type !== 'string' || b.type.length > 60 || !Array.isArray(b.items) || b.items.length < 1 || b.items.length > 12) return 'bloque';
    for (const it of b.items) { if (!it || !/^\d{3,5}$/.test(String(it.id)) || it.count !== 1) return 'ítem'; total++; }
  }
  return total > 30 ? 'demasiados' : null;
}
