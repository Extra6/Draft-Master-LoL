/**
 * Builds Diamante 4+ por campeón+rol desde Match-V5 (ítems finales, runas, hechizos). Datos agregados, sin jugadores.
 * Ojo: Match-V5 da el INVENTARIO FINAL (item0-5), no el orden de compra: se habla de "ítems finales", no de "core en orden".
 */
import type { Role } from '../types';

export interface BuildParticipant {
  item0?: number; item1?: number; item2?: number; item3?: number; item4?: number; item5?: number;
  summoner1Id?: number; summoner2Id?: number;
  perks?: { statPerks?: { offense?: number; flex?: number; defense?: number }; styles?: { description?: string; style?: number; selections?: { perk?: number }[] }[] };
  champExperience?: number; magicDamageDealtToChampions?: number; physicalDamageDealtToChampions?: number; trueDamageDealtToChampions?: number;
  challenges?: Record<string, number | undefined>;
  kills?: number; deaths?: number; assists?: number; totalDamageDealtToChampions?: number; totalMinionsKilled?: number; neutralMinionsKilled?: number; goldEarned?: number; visionScore?: number; teamId?: number;
}
export interface BuildCtx { durationSec?: number; patch?: string | null; /** Multiplicador por ítem (cambios de parche posteriores a la partida). */ itemMul?: (id: number) => number }
interface Row {
  n: number; w: number; raw: number; items: Map<number, Pair>; keystones: Map<number, Pair>; pages: Map<string, Pair>; spells: Map<string, Pair>;
  runes: Map<number, Pair>; shards: Map<string, Pair>; side: Map<number, Pair>; len: Map<number, Pair>; patches: Map<string, Pair>; pairs: Map<string, Pair>;
  /** Sumas ponderadas de rendimiento y su peso (solo partidas con el dato). */
  sums: { k: number; d: number; a: number; dpm: number; cspm: number; gpm: number; vpm: number; dur: number; wt: number };
}
type Pair = [number, number]; // [n_eff, wins_eff]
export interface BuildAcc {
  rows: Map<string, Row>;
  games: number;
}
export const newBuildAcc = (): BuildAcc => ({ rows: new Map(), games: 0 });

const bump = <K>(m: Map<K, Pair>, k: K, wt: number, win: boolean) => { const e = m.get(k) ?? [0, 0]; e[0] += wt; e[1] += win ? wt : 0; m.set(k, e); };

const lenBucket = (sec: number) => (sec < 1500 ? 0 : sec < 1800 ? 1 : sec < 2100 ? 2 : 3);
const newRow = (): Row => ({ n: 0, w: 0, raw: 0, items: new Map(), keystones: new Map(), pages: new Map(), spells: new Map(), runes: new Map(), shards: new Map(), side: new Map(), len: new Map(), patches: new Map(), pairs: new Map(), sums: { k: 0, d: 0, a: 0, dpm: 0, cspm: 0, gpm: 0, vpm: 0, dur: 0, wt: 0 } });

export function addBuilds(acc: BuildAcc, rows: { champ: string; role: Role; win: boolean; p: BuildParticipant; mul?: number }[], wt0: number, ctx: BuildCtx = {}): void {
  acc.games++;
  for (const r of rows) {
    const wt = wt0 * (r.mul ?? 1); // campeón cambiado después de la partida: pesa menos
    const k = `${r.champ}|${r.role}`;
    const row = acc.rows.get(k) ?? newRow();
    row.n += wt; row.w += r.win ? wt : 0; row.raw++;
    const p = r.p;
    if (p.teamId === 100 || p.teamId === 200) bump(row.side, p.teamId, wt, r.win);
    if (ctx.durationSec && ctx.durationSec > 0) {
      bump(row.len, lenBucket(ctx.durationSec), wt, r.win);
      const min = ctx.durationSec / 60;
      if (typeof p.kills === 'number' && typeof p.deaths === 'number' && typeof p.assists === 'number') {
        const sm = row.sums; sm.k += p.kills * wt; sm.d += p.deaths * wt; sm.a += p.assists * wt; sm.dur += ctx.durationSec * wt; sm.wt += wt;
        sm.dpm += ((p.totalDamageDealtToChampions ?? 0) / min) * wt; sm.cspm += (((p.totalMinionsKilled ?? 0) + (p.neutralMinionsKilled ?? 0)) / min) * wt;
        sm.gpm += ((p.goldEarned ?? 0) / min) * wt; sm.vpm += ((p.visionScore ?? 0) / min) * wt;
      }
    }
    if (ctx.patch) bump(row.patches, ctx.patch, wt, r.win);
    const items = new Set([p.item0, p.item1, p.item2, p.item3, p.item4, p.item5].filter((x): x is number => typeof x === 'number' && x > 0));
    for (const it of items) bump(row.items, it, wt * (ctx.itemMul?.(it) ?? 1), r.win);
    const sorted = [...items].sort((a, b) => a - b);
    for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length; j++) bump(row.pairs, `${sorted[i]}-${sorted[j]}`, wt, r.win);
    const prim = p.perks?.styles?.find((s) => s.description === 'primaryStyle');
    const sub = p.perks?.styles?.find((s) => s.description === 'subStyle');
    const sel = (prim?.selections ?? []).map((s) => s.perk).filter((x): x is number => typeof x === 'number');
    if (prim?.style && sel.length === 4 && sub?.style) {
      bump(row.keystones, sel[0], wt, r.win);
      const subSel = (sub.selections ?? []).map((s) => s.perk).filter((x): x is number => typeof x === 'number');
      for (const id of [...sel, ...subSel]) bump(row.runes, id, wt, r.win);
      const sp = p.perks?.statPerks;
      if (sp?.offense && sp.flex && sp.defense) bump(row.shards, `${sp.offense}-${sp.flex}-${sp.defense}`, wt, r.win);
      bump(row.pages, JSON.stringify([prim.style, sub.style, sel, subSel.sort((a, b) => a - b)]), wt, r.win);
    }
    if (p.summoner1Id && p.summoner2Id) bump(row.spells, [p.summoner1Id, p.summoner2Id].sort((a, b) => a - b).join('-'), wt, r.win);
    acc.rows.set(k, row);
  }
}

const r4 = (n: number) => Math.round(n * 10000) / 10000;
const top = <K>(m: Map<K, Pair>, n: number, minEff: number) => [...m.entries()].filter(([, [c]]) => c >= minEff).sort((a, b) => b[1][0] - a[1][0]).slice(0, n);

export interface CompactBuild {
  n: number; w: number;
  /** Partidas reales (sin ponderar) de este campeón+rol. */
  raw?: number;
  items: [number, number, number][];      // [itemId, n, w]
  keystones: [number, number, number][];  // [perkId, n, w]
  pages: { primary: number; secondary: number; main: number[]; sub: number[]; n: number; w: number }[];
  spells: { ids: [number, number]; n: number; w: number }[];
  /** Cada runa elegida (las 6 de la página) con su n y victorias. */
  runes?: [number, number, number][];
  shards?: { ids: [number, number, number]; n: number; w: number }[];
  /** Win rate por lado: 100 = azul, 200 = rojo. */
  side?: { blue: [number, number]; red: [number, number] };
  /** Por duración: <25, 25–30, 30–35 y 35+ min: [n, w]. */
  len?: [number, number][];
  patches?: Record<string, [number, number]>;
  /** Pares de ítems finales que se llevan juntos. */
  pairs?: { items: [number, number]; n: number; w: number }[];
  /** Rendimiento medio: K/D/A, CS/min, daño/min, oro/min, visión/min y duración (s). */
  avg?: { k: number; d: number; a: number; cspm: number; dpm: number; gpm: number; vpm: number; dur: number };
}

export function compactBuilds(acc: BuildAcc, minGames = 15): { meta: { champRoles: number; note: string }; builds: Record<string, CompactBuild> } {
  const builds: Record<string, CompactBuild> = {};
  for (const [k, row] of [...acc.rows.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (row.n < minGames) continue;
    const minItem = Math.max(3, row.n * 0.01);
    const pair = (m: Map<number, Pair>) => [m.get(100) ?? [0, 0], m.get(200) ?? [0, 0]].map(([n, w]) => [r4(n), r4(w)] as [number, number]);
    const [blue, red] = pair(row.side);
    const sm = row.sums; const av = (x: number) => (sm.wt > 0 ? Math.round((x / sm.wt) * 100) / 100 : 0);
    builds[k] = {
      n: r4(row.n), w: r4(row.w), raw: row.raw,
      items: top(row.items, 20, minItem).map(([id, [n, w]]) => [id, r4(n), r4(w)]),
      keystones: top(row.keystones, 6, minItem).map(([id, [n, w]]) => [id, r4(n), r4(w)]),
      pages: top(row.pages, 6, minItem).map(([json, [n, w]]) => { const [primary, secondary, main, sub] = JSON.parse(json) as [number, number, number[], number[]]; return { primary, secondary, main, sub, n: r4(n), w: r4(w) }; }),
      spells: top(row.spells, 5, minItem).map(([ids, [n, w]]) => ({ ids: ids.split('-').map(Number) as [number, number], n: r4(n), w: r4(w) })),
      runes: top(row.runes, 24, minItem).map(([id, [n, w]]) => [id, r4(n), r4(w)]),
      shards: top(row.shards, 4, minItem).map(([ids, [n, w]]) => ({ ids: ids.split('-').map(Number) as [number, number, number], n: r4(n), w: r4(w) })),
      side: { blue, red },
      len: [0, 1, 2, 3].map((i) => { const [n, w] = row.len.get(i) ?? [0, 0]; return [r4(n), r4(w)] as [number, number]; }),
      patches: Object.fromEntries([...row.patches.entries()].map(([p, [n, w]]) => [p, [r4(n), r4(w)] as [number, number]])),
      pairs: top(row.pairs, 10, minItem).map(([ids, [n, w]]) => ({ items: ids.split('-').map(Number) as [number, number], n: r4(n), w: r4(w) })),
      avg: { k: av(sm.k), d: av(sm.d), a: av(sm.a), cspm: av(sm.cspm), dpm: Math.round(av(sm.dpm)), gpm: Math.round(av(sm.gpm)), vpm: av(sm.vpm), dur: Math.round(av(sm.dur)) },
    };
  }
  return { meta: { champRoles: Object.keys(builds).length, note: 'Ítems finales (inventario al terminar), runas, fragmentos, hechizos, lado, duración y rendimiento medio en Diamante 4+ (todas las partidas válidas, de cualquier parche, hasta 1 año). No es el orden de compra.' }, builds };
}
