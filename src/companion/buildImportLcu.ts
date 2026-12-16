/** Escritura de páginas de runas y sets de ítems en el cliente de LoL. Solo la dispara el usuario con un botón. Solo Node. */
import { lcuRequest, type LcuCredentials, type LcuFetchResult, type LcuMethod } from './lcuClient';
import { IMPORT_NAME, validateItemSet, validateRunePage, type ItemSetPayload, type RunePagePayload } from './buildImport';

export type ImportResult = { ok: true; detail: 'created' | 'updated' } | { ok: false; code: 'INVALID' | 'NO_CLIENT' | 'NO_SLOT' | 'FAILED'; reason?: string };
export type Requester = <T = unknown>(method: LcuMethod, path: string, body?: unknown) => Promise<LcuFetchResult<T>>;

export const requesterFor = (creds: LcuCredentials): Requester => (method, path, body) => lcuRequest(creds, method, path, body);

interface PerkPage { id: number; name: string; isEditable?: boolean }

/** Crea o actualiza UNA página propia ("Draftmaster · …"). Nunca pisa páginas del usuario: sin lugar libre avisa en vez de borrar. */
export async function applyRunePage(req: Requester, payload: unknown): Promise<ImportResult> {
  const bad = validateRunePage(payload);
  if (bad) return { ok: false, code: 'INVALID', reason: bad };
  const page = payload as RunePagePayload;
  const list = await req<PerkPage[]>('GET', '/lol-perks/v1/pages');
  if (!list.ok || !Array.isArray(list.data)) return { ok: false, code: 'NO_CLIENT' };
  const mine = list.data.find((p) => typeof p.name === 'string' && p.name.startsWith(IMPORT_NAME) && p.isEditable !== false);
  let id: number | null = null;
  let detail: 'created' | 'updated' = 'updated';
  if (mine) {
    const r = await req('PUT', `/lol-perks/v1/pages/${mine.id}`, { ...page, id: mine.id });
    if (!r.ok) return { ok: false, code: 'FAILED', reason: `PUT ${r.status}` };
    id = mine.id;
  } else {
    const r = await req<PerkPage>('POST', '/lol-perks/v1/pages', page);
    if (!r.ok) return { ok: false, code: r.status === 400 || r.status === 409 || r.status === 500 ? 'NO_SLOT' : 'FAILED', reason: `POST ${r.status}` };
    id = (r.data as PerkPage | null)?.id ?? null; detail = 'created';
  }
  if (id != null) await req('PUT', '/lol-perks/v1/currentpage', id); // activarla; si falla, la página queda creada igual
  return { ok: true, detail };
}

/** Agrega o reemplaza el set propio (mismo uid) sin tocar los demás sets del usuario. */
export async function applyItemSet(req: Requester, payload: unknown): Promise<ImportResult> {
  const bad = validateItemSet(payload);
  if (bad) return { ok: false, code: 'INVALID', reason: bad };
  const set = payload as ItemSetPayload;
  const me = await req<{ summonerId?: number }>('GET', '/lol-summoner/v1/current-summoner');
  const sid = me.ok ? me.data?.summonerId : undefined;
  if (typeof sid !== 'number') return { ok: false, code: 'NO_CLIENT' };
  const path = `/lol-item-sets/v1/item-sets/${sid}/sets`;
  const cur = await req<{ accountId?: number; itemSets?: ItemSetPayload[] }>('GET', path);
  if (!cur.ok) return { ok: false, code: 'NO_CLIENT' };
  const others = (cur.data?.itemSets ?? []).filter((s) => s.uid !== set.uid);
  const existed = others.length !== (cur.data?.itemSets ?? []).length;
  const w = await req('PUT', path, { accountId: cur.data?.accountId ?? sid, itemSets: [...others, set], timestamp: Date.now() });
  if (!w.ok) return { ok: false, code: 'FAILED', reason: `PUT ${w.status}` };
  return { ok: true, detail: existed ? 'updated' : 'created' };
}
