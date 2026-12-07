/**
 * Builds Master+ por campeón+rol desde Match-V5 (ítems finales, runas, hechizos). Datos agregados, sin jugadores.
 * Ojo: Match-V5 da el INVENTARIO FINAL (item0-5), no el orden de compra: se habla de "ítems finales", no de "core en orden".
 */
import type { Role } from '../types';

export interface BuildParticipant {
  item0?: number; item1?: number; item2?: number; item3?: number; item4?: number; item5?: number;
  summoner1Id?: number; summoner2Id?: number;
  perks?: { styles?: { description?: string; style?: number; selections?: { perk?: number }[] }[] };
}
type Pair = [number, number]; // [n_eff, wins_eff]
export interface BuildAcc {
  rows: Map<string, { n: number; w: number; items: Map<number, Pair>; keystones: Map<number, Pair>; pages: Map<string, Pair>; spells: Map<string, Pair> }>;
  games: number;
}
export const newBuildAcc = (): BuildAcc => ({ rows: new Map(), games: 0 });

const bump = <K>(m: Map<K, Pair>, k: K, wt: number, win: boolean) => { const e = m.get(k) ?? [0, 0]; e[0] += wt; e[1] += win ? wt : 0; m.set(k, e); };

export function addBuilds(acc: BuildAcc, rows: { champ: string; role: Role; win: boolean; p: BuildParticipant }[], wt: number): void {
  acc.games++;
  for (const r of rows) {
    const k = `${r.champ}|${r.role}`;
    const row = acc.rows.get(k) ?? { n: 0, w: 0, items: new Map(), keystones: new Map(), pages: new Map(), spells: new Map() };
    row.n += wt; row.w += r.win ? wt : 0;
    const p = r.p;
    const items = new Set([p.item0, p.item1, p.item2, p.item3, p.item4, p.item5].filter((x): x is number => typeof x === 'number' && x > 0));
    for (const it of items) bump(row.items, it, wt, r.win);
    const prim = p.perks?.styles?.find((s) => s.description === 'primaryStyle');
    const sub = p.perks?.styles?.find((s) => s.description === 'subStyle');
    const sel = (prim?.selections ?? []).map((s) => s.perk).filter((x): x is number => typeof x === 'number');
    if (prim?.style && sel.length === 4 && sub?.style) {
      bump(row.keystones, sel[0], wt, r.win);
      const subSel = (sub.selections ?? []).map((s) => s.perk).filter((x): x is number => typeof x === 'number');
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
  items: [number, number, number][];      // [itemId, n, w]
  keystones: [number, number, number][];  // [perkId, n, w]
  pages: { primary: number; secondary: number; main: number[]; sub: number[]; n: number; w: number }[];
  spells: { ids: [number, number]; n: number; w: number }[];
}

export function compactBuilds(acc: BuildAcc, minGames = 15): { meta: { champRoles: number; note: string }; builds: Record<string, CompactBuild> } {
  const builds: Record<string, CompactBuild> = {};
  for (const [k, row] of [...acc.rows.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (row.n < minGames) continue;
    const minItem = Math.max(3, row.n * 0.03);
    builds[k] = {
      n: r4(row.n), w: r4(row.w),
      items: top(row.items, 14, minItem).map(([id, [n, w]]) => [id, r4(n), r4(w)]),
      keystones: top(row.keystones, 4, minItem).map(([id, [n, w]]) => [id, r4(n), r4(w)]),
      pages: top(row.pages, 3, minItem).map(([json, [n, w]]) => { const [primary, secondary, main, sub] = JSON.parse(json) as [number, number, number[], number[]]; return { primary, secondary, main, sub, n: r4(n), w: r4(w) }; }),
      spells: top(row.spells, 3, minItem).map(([ids, [n, w]]) => ({ ids: ids.split('-').map(Number) as [number, number], n: r4(n), w: r4(w) })),
    };
  }
  return { meta: { champRoles: Object.keys(builds).length, note: 'Ítems finales (inventario al terminar), runas y hechizos más usados en Master+; ponderado por recencia. No es el orden de compra.' }, builds };
}
