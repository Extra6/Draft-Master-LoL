/**
 * Orden de compra y orden de habilidades observados en partidas reales (Match-V5 /timeline: ITEM_PURCHASED, ITEM_UNDO,
 * SKILL_LEVEL_UP). Todo es frecuencia real por campeón+rol; con menos de ORDERS_MIN_N partidas no se publica nada
 * (el overlay muestra "sin datos", nunca un orden inventado).
 */
import type { LadderMatch, ChampResolver, LadderParticipant } from './aggregate';

export const ORDERS_MIN_N = 20;
/** Compras hasta este segundo cuentan como ítems iniciales. */
export const START_WINDOW_SEC = 75;
const MAX_BUY_SEC = 3600;
/** Hasta este nivel se muestra la secuencia exacta de subidas de habilidad. */
export const SKILL_SEQ_LEVELS = 9;

/** Por participante (índice participantId−1): compras [segundo, itemId] en orden y habilidades subidas ('1'..'4' = Q,W,E,R). */
export interface ParticipantOrders { b: [number, number][]; k: string }

interface Ev { type?: string; participantId?: number; itemId?: number; beforeId?: number; afterId?: number; timestamp?: number; skillSlot?: number; levelUpType?: string }
interface RawTimeline { info?: { frames?: { events?: Ev[] }[] } }

/** Extrae compras y subidas de habilidad de la respuesta cruda de /timeline. Devuelve null si no hay eventos. */
export function extractOrders(raw: RawTimeline | null | undefined): ParticipantOrders[] | null {
  const frames = raw?.info?.frames;
  if (!frames?.length) return null;
  const out: ParticipantOrders[] = Array.from({ length: 10 }, () => ({ b: [], k: '' }));
  const sold: [number, number][][] = Array.from({ length: 10 }, () => []);
  let seen = 0;
  for (const fr of frames) for (const e of fr.events ?? []) {
    const p = (e.participantId ?? 0) - 1; if (p < 0 || p > 9) continue;
    if (e.type === 'ITEM_PURCHASED' && e.itemId) {
      const sec = Math.round((e.timestamp ?? 0) / 1000); if (sec < 0 || sec > MAX_BUY_SEC) continue;
      out[p].b.push([sec, e.itemId]); seen++;
    } else if (e.type === 'ITEM_SOLD' && e.itemId) {
      const sec = Math.round((e.timestamp ?? 0) / 1000);
      const b = out[p].b;
      for (let i = b.length - 1; i >= 0; i--) {
        if (b[i][1] === e.itemId) {
          // Solo quitamos ventas dentro de la ventana inicial, o compras hechas después de ella (vender el ítem inicial en late no borra el inicio).
          if (sec <= START_WINDOW_SEC || b[i][0] > START_WINDOW_SEC) sold[p].push(b.splice(i, 1)[0]);
          break;
        }
      }
    } else if (e.type === 'ITEM_UNDO') {
      if (e.beforeId) {
        const b = out[p].b; for (let i = b.length - 1; i >= 0; i--) if (b[i][1] === e.beforeId) { b.splice(i, 1); break; }
      } else if (e.afterId) {
        const sp = sold[p];
        for (let i = sp.length - 1; i >= 0; i--) if (sp[i][1] === e.afterId) {
          out[p].b.push(sp.splice(i, 1)[0]);
          out[p].b.sort((a, b) => a[0] - b[0]);
          break;
        }
      }
    } else if (e.type === 'SKILL_LEVEL_UP' && e.skillSlot && e.skillSlot >= 1 && e.skillSlot <= 4 && (e.levelUpType ?? 'NORMAL') === 'NORMAL') {
      out[p].k += String(e.skillSlot); seen++;
    }
  }
  return seen ? out : null;
}

const finalItems = (p: LadderParticipant): number[] => [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5].filter((x): x is number => !!x);

interface Cell {
  n: number;
  /** Orden en que Q/W/E llegan al máximo (5 puntos): "QWE", "EQW"... → partidas. */
  maxOrder: Map<string, number>;
  /** Primeros SKILL_SEQ_LEVELS niveles ("112131...") → partidas. */
  seq: Map<string, number>;
  /** Ítems iniciales (ids ordenados) → partidas. */
  start: Map<string, number>;
  /** Ítem final → { compraron, minutos de la primera compra (para la mediana) }. */
  items: Map<number, { c: number; mins: number[] }>;
}
export type OrdersAcc = Map<string, Cell>;
export const newOrdersAcc = (): OrdersAcc => new Map();
const bump = <K,>(m: Map<K, number>, k: K) => m.set(k, (m.get(k) ?? 0) + 1);
const LETTER = ['', 'Q', 'W', 'E', 'R'];

/** Orden de maximización Q/W/E: la habilidad que llega a 5 puntos primero va primero. Null si no maximizó las tres. */
export function maxOrderOf(k: string): string | null {
  const c = [0, 0, 0, 0, 0]; const order: string[] = [];
  for (const ch of k) {
    const s = Number(ch); if (s < 1 || s > 3) continue;
    c[s]++; if (c[s] === 5) order.push(LETTER[s]);
  }
  return order.length === 3 ? order.join('') : null;
}

/** Trinkets gratuitos / de visión que no deben ensuciar el conjunto de ítems iniciales (IDs de Summoner's Rift). */
export const TRINKET_ITEM_IDS: ReadonlySet<number> = new Set([1104, 3330, 3340, 3348, 3363, 3364, 3513]);

/** Ítems finales transformados/evolucionados → posibles ítems base comprables cuyo timestamp representa la compra real. */
export const EVOLVED_ITEM_BASES: Readonly<Record<number, readonly number[]>> = {
  3040: [3003], // Seraph's Embrace ← Archangel's Staff
  3042: [3004], // Muramana ← Manamune
  3121: [3119], // Fimbulwinter ← Winter's Approach
  3866: [3865], // Runic Compass ← World Atlas
  3867: [3866, 3865], // Bounty of Worlds ← Runic Compass / World Atlas
  3869: [3867, 3866, 3865], // Celestial Opposition
  3870: [3867, 3866, 3865], // Dream Maker
  3871: [3867, 3866, 3865], // Zaz'Zak's Realmspike
  3876: [3867, 3866, 3865], // Solstice Sleigh
  3877: [3867, 3866, 3865], // Bloodsong
};

/** Busca la primera compra del ítem o, si es un ítem evolucionado sin evento propio, la de su ítem base. */
export function findFirstPurchase(buys: readonly [number, number][], itemId: number): [number, number] | undefined {
  const direct = buys.find(([, bid]) => bid === itemId);
  if (direct) return direct;
  const bases = EVOLVED_ITEM_BASES[itemId];
  if (!bases) return undefined;
  for (const baseId of bases) {
    const found = buys.find(([, bid]) => bid === baseId);
    if (found) return found;
  }
  return undefined;
}

/** Suma una partida. Devuelve cuántos participantes aportaron. */
export function addOrders(acc: OrdersAcc, m: LadderMatch, orders: ParticipantOrders[], resolve: ChampResolver): number {
  const parts = m.info?.participants; if (!parts || parts.length !== 10) return 0;
  const toRole: Record<string, string> = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MID', BOTTOM: 'ADC', UTILITY: 'SUPPORT' };
  let used = 0;
  parts.forEach((p, i) => {
    const pid = (p as { participantId?: number }).participantId ?? i + 1;
    const o = orders[pid - 1]; const champ = resolve(p); const role = p.teamPosition ? toRole[p.teamPosition] : undefined;
    if (!o || !champ || !role || (!o.b.length && !o.k)) return;
    const key = `${champ}|${role}`;
    const c = acc.get(key) ?? { n: 0, maxOrder: new Map(), seq: new Map(), start: new Map(), items: new Map() }; acc.set(key, c);
    c.n++; used++;
    if (o.k.length >= SKILL_SEQ_LEVELS) bump(c.seq, o.k.slice(0, SKILL_SEQ_LEVELS));
    const mo = maxOrderOf(o.k); if (mo) bump(c.maxOrder, mo);
    const start = o.b.filter(([s, id]) => s <= START_WINDOW_SEC && !TRINKET_ITEM_IDS.has(id)).map(([, id]) => id).sort((a, b) => a - b);
    if (start.length) bump(c.start, start.join('-'));
    for (const id of new Set(finalItems(p))) {
      const first = findFirstPurchase(o.b, id); if (!first) continue;
      const it = c.items.get(id) ?? { c: 0, mins: [] }; c.items.set(id, it);
      it.c++; it.mins.push(first[0] / 60);
    }
  });
  return used;
}

export interface OrdersEntry {
  n: number;
  /** Orden de maximización, p. ej. "QEW", con su % de partidas entre las que maximizaron las tres. */
  max?: { order: string; pct: number };
  /** Secuencia más común de los primeros niveles ("QWEQQRQWE"...) y su % de partidas. */
  seq?: { s: string; pct: number };
  /** Ítems iniciales más comunes y su %. */
  start?: { ids: number[]; pct: number };
  /** Ítems finales con su % de partidas y mediana del minuto de la primera compra, ordenados por mediana. */
  items: { id: number; pct: number; min: number }[];
}
export type OrdersOut = Record<string, OrdersEntry>;
const mode = <K,>(m: Map<K, number>): [K, number] | null => { let best: [K, number] | null = null; for (const e of m) if (!best || e[1] > best[1]) best = e; return best; };
const pct = (x: number, n: number) => Math.round((x / n) * 1000) / 10;
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

/** Salida compacta: solo campeón+rol con al menos `minN` partidas; ítems con al menos `minItemPct` % de compradores. */
export function compactOrders(acc: OrdersAcc, opts: { minN?: number; minItemPct?: number; maxItems?: number } = {}): { orders: OrdersOut; entries: number } {
  const minN = opts.minN ?? ORDERS_MIN_N, minItemPct = opts.minItemPct ?? 15, maxItems = opts.maxItems ?? 8;
  const orders: OrdersOut = {};
  for (const [key, c] of acc) {
    if (c.n < minN) continue;
    const e: OrdersEntry = { n: c.n, items: [] };
    const mo = mode(c.maxOrder); const nMax = [...c.maxOrder.values()].reduce((a, b) => a + b, 0);
    if (mo && nMax >= minN) e.max = { order: mo[0], pct: pct(mo[1], nMax) };
    const sq = mode(c.seq); const nSeq = [...c.seq.values()].reduce((a, b) => a + b, 0);
    if (sq && nSeq >= minN) e.seq = { s: [...sq[0]].map((d) => LETTER[Number(d)]).join(''), pct: pct(sq[1], nSeq) };
    const st = mode(c.start); const nSt = [...c.start.values()].reduce((a, b) => a + b, 0);
    if (st && nSt >= minN) e.start = { ids: st[0].split('-').map(Number), pct: pct(st[1], nSt) };
    e.items = [...c.items].filter(([, v]) => (v.c / c.n) * 100 >= minItemPct).map(([id, v]) => ({ id, pct: pct(v.c, c.n), min: Math.round(median(v.mins) * 10) / 10 }))
      .sort((a, b) => a.min - b.min).slice(0, maxItems);
    orders[key] = e;
  }
  return { orders, entries: Object.keys(orders).length };
}
