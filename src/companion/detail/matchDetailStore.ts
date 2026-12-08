import type { PostGameMatchInput } from '../postGame';

const KEY = 'dm_match_detail_v1';
const MAX = 8;
const mem = new Map<string, PostGameMatchInput>();

const ck = (matchId: string, puuid: string) => `${matchId}#${puuid}`;

function readStore(): Array<{ k: string; m: PostGameMatchInput }> {
  try { const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null; const v = raw ? JSON.parse(raw) : []; return Array.isArray(v) ? v : []; } catch { return []; }
}

/** Caché del detalle ya descargado (memoria + últimas 8 partidas en localStorage): abrir una partida vista no vuelve a la API. */
export function getCachedMatch(matchId: string, puuid: string): PostGameMatchInput | null {
  const k = ck(matchId, puuid);
  const hit = mem.get(k) ?? readStore().find((x) => x.k === k)?.m ?? null;
  if (hit) mem.set(k, hit);
  return hit;
}

export function cacheMatch(matchId: string, puuid: string, m: PostGameMatchInput): void {
  const k = ck(matchId, puuid);
  mem.set(k, m);
  const list = [{ k, m }, ...readStore().filter((x) => x.k !== k)].slice(0, MAX);
  // Si el almacenamiento está lleno, se reintenta con menos partidas; nunca rompe la UI.
  for (let n = list.length; n > 0; n--) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, n))); return; } catch { /* sin espacio: probar con menos */ } }
}
