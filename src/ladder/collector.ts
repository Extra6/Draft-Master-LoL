/**
 * Recolector de ladder: Diamante 4+ → puuids → ids de partidas SoloQ → detalle Match-V5, con reanudación.
 * Sin dependencias de entorno: recibe `fetchImpl`, la clave y un almacén de caché, así es testeable sin red.
 * La clave viaja en el header X-Riot-Token (nunca en la URL) y no se loguea.
 */
import { getRiotRoutingForRegion } from '../teamPrep/riotRegions';
import { rankTierWeight } from '../utils/empiricalResiduals';
import type { LadderMatch } from './aggregate';

export interface CollectorOptions {
  apiKey: string;
  region: string; // LAS, LAN, BR, NA, EUW, KR...
  maxPlayers: number;
  matchesPerPlayer: number;
  maxMatches: number;
  days: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  log?: (s: string) => void;
  /** Caché de partidas ya descargadas (reanudar tras cortes). */
  /** Recibe la lista completa de puuids Diamante 4+ de la región (para verificar el rango de los 10 jugadores de cada partida). */
  onMasterList?: (puuids: string[]) => void;
  cache: { has(id: string): boolean; get(id: string): LadderMatch | undefined; put(id: string, m: LadderMatch): void };
}

const QUEUE = 'RANKED_SOLO_5x5';

export async function collectLadder(o: CollectorOptions): Promise<LadderMatch[]> {
  const f = o.fetchImpl ?? fetch;
  const sleep = o.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const log = o.log ?? (() => {});
  const routing = getRiotRoutingForRegion(o.region as never);
  if (!routing) throw new Error(`Región desconocida: ${o.region}`);
  let calls = 0;

  async function get<T>(url: string): Promise<T | null> {
    for (let attempt = 0; attempt < 8; attempt++) {
      calls++;
      let res: Response;
      try {
        res = await f(url, { headers: { 'X-Riot-Token': o.apiKey } });
        if (res.status === 200) return (await res.json()) as T;
      } catch (e) {
        // Corte de red (ECONNRESET, "terminated", timeout): se reintenta con espera creciente; nunca tumba la descarga entera.
        if (attempt === 7) { log(`red caída en ${new URL(url).pathname}: ${(e as Error).message}`); return null; }
        await sleep(2000 * (attempt + 1)); continue;
      }
      if (res.status === 429) {
        const wait = Math.min(125, Number(res.headers.get('retry-after')) || 10) * 1000 + 250;
        log(`límite de Riot alcanzado: espero ${Math.round(wait / 1000)}s`);
        await sleep(wait); continue;
      }
      if (res.status === 404) return null;
      if (res.status === 401 || res.status === 403) throw new Error(`Riot rechazó la clave (${res.status}): ¿venció la clave de desarrollo? (dura 24 h)`);
      if (res.status >= 500) { await sleep(1500 * (attempt + 1)); continue; }
      log(`respuesta inesperada ${res.status} en ${new URL(url).pathname}`);
      return null;
    }
    return null;
  }

  // 1. Jugadores Diamante 4+ (Challenger → Grandmaster → Master), por LP descendente.
  type Entry = { puuid?: string; summonerId?: string; leaguePoints?: number };
  const entries: Entry[] = [];
  const rankOf = new Map<string, string>(); // puuid → CHALLENGER|GRANDMASTER|MASTER|D1..D4 (al momento de la recolección)
  for (const tier of ['challengerleagues', 'grandmasterleagues', 'masterleagues']) {
    const league = await get<{ entries?: Entry[] }>(`${routing.platformHost}/lol/league/v4/${tier}/by-queue/${QUEUE}`);
    for (const e of league?.entries ?? []) if (e.puuid && !rankOf.has(e.puuid)) rankOf.set(e.puuid, tier.replace('leagues', '').toUpperCase());
    entries.push(...(league?.entries ?? []).sort((a, b) => (b.leaguePoints ?? 0) - (a.leaguePoints ?? 0)));
  }
  // Diamante IV+ : Diamante I→IV paginado (205 entradas/página), tras Diamante 4+. Tope de páginas por división para acotar el tiempo.
  const maxDiaPages = Number(process.env.DM_DIAMOND_PAGES) || 250;
  if (process.env.DM_NO_DIAMOND !== '1') for (const div of ['I', 'II', 'III', 'IV']) {
    const divEntries: Entry[] = [];
    for (let page = 1; page <= maxDiaPages; page++) {
      const arr = await get<Entry[]>(`${routing.platformHost}/lol/league/v4/entries/${QUEUE}/DIAMOND/${div}?page=${page}`);
      if (!Array.isArray(arr) || arr.length === 0) break;
      divEntries.push(...arr);
    }
    for (const e of divEntries) if (e.puuid && !rankOf.has(e.puuid)) rankOf.set(e.puuid, `D${{ I: 1, II: 2, III: 3, IV: 4 }[div]}`);
    log(`Diamante ${div}: ${divEntries.length} jugadores en ${routing.platform}`);
    entries.push(...divEntries.sort((a, b) => (b.leaguePoints ?? 0) - (a.leaguePoints ?? 0)));
  }
  // Lista COMPLETA Diamante IV+ de la región (no solo los jugadores muestreados): sirve para descartar partidas con rivales/aliados de menor rango.
  const masterList = entries.map((e) => e.puuid).filter(Boolean) as string[];
  const noPuuid = entries.length - masterList.length;
  if (noPuuid > 0) log(`aviso: ${noPuuid} entradas de liga sin puuid (formato antiguo): la verificación de rango será incompleta`);
  o.onMasterList?.(masterList);
  const puuids: string[] = [];
  for (const e of entries.slice(0, o.maxPlayers)) {
    if (e.puuid) { puuids.push(e.puuid); continue; }
    if (e.summonerId) { // formato antiguo: summonerId → puuid
      const s = await get<{ puuid?: string }>(`${routing.platformHost}/lol/summoner/v4/summoners/${encodeURIComponent(e.summonerId)}`);
      if (s?.puuid) puuids.push(s.puuid);
    }
  }
  log(`${puuids.length} jugadores Diamante IV+ muestreados en ${routing.platform}`);

  // 2. Ids de partidas recientes (dedupe entre jugadores).
  const startTime = Math.floor(Date.now() / 1000) - o.days * 86400;
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const p of puuids) {
    if (ids.length >= o.maxMatches) break;
    const list = await get<string[]>(`${routing.matchHost}/lol/match/v5/matches/by-puuid/${encodeURIComponent(p)}/ids?queue=420&type=ranked&startTime=${startTime}&start=0&count=${o.matchesPerPlayer}`);
    for (const id of list ?? []) if (!seen.has(id)) { seen.add(id); ids.push(id); }
  }
  log(`${ids.length} partidas únicas a revisar (${ids.filter((i) => o.cache.has(i)).length} ya en caché)`);

  // 3. Detalle (con caché: reanuda sin repetir).
  const out: LadderMatch[] = [];
  for (const id of ids.slice(0, o.maxMatches)) {
    let m = o.cache.get(id);
    if (!m) {
      const fresh = await get<LadderMatch>(`${routing.matchHost}/lol/match/v5/matches/${encodeURIComponent(id)}`);
      if (!fresh) continue;
      attachRankSnapshot(fresh, rankOf);
      o.cache.put(id, fresh); m = fresh;
      if (out.length % 100 === 0) log(`${out.length}/${Math.min(ids.length, o.maxMatches)} partidas`);
    }
    out.push(m);
  }
  log(`listo: ${out.length} partidas, ${calls} llamadas a Riot`);
  return out;
}

/**
 * Guarda en la partida el rango (al momento de recolectar, no al jugarse) de los participantes que están en las listas Diamante IV+.
 * Quien no figura queda fuera del mapa (rango menor o no listado). Devuelve cuántos participantes quedaron con rango.
 */
export function attachRankSnapshot(m: LadderMatch & { dmRanks?: Record<string, string> }, rankOf: ReadonlyMap<string, string>): number {
  const ranks: Record<string, string> = {};
  for (const p of m.info?.participants ?? []) { const id = p.puuid; const r = id ? rankOf.get(id) : undefined; if (id && r) ranks[id] = r; }
  if (Object.keys(ranks).length) m.dmRanks = ranks;
  return Object.keys(ranks).length;
}

/**
 * Peso medio de una partida según la jerarquía competitiva (`dmRanks`) de sus participantes.
 * Sin sesgo regional; devuelve 1.0 si la partida no tiene snapshot de rangos.
 */
export function computeMatchRankWeight(m: LadderMatch & { dmRanks?: Record<string, string> }): number {
  const ranks = m.dmRanks ? Object.values(m.dmRanks) : [];
  if (!ranks.length) return 1.0;
  const total = ranks.reduce((s, r) => s + rankTierWeight(r), 0);
  return Math.round((total / ranks.length) * 1000) / 1000;
}
