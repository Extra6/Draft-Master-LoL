/**
 * Relaciones entre campeones (sin importar el rol) y itemización según el contexto, desde partidas Diamante 4+ de Match-V5.
 *
 *  - Relaciones: para cada campeón+rol "focal", su win rate y métricas (KDA, oro/min, exp/min, CS/min, daño/min, visión/min)
 *    CONTRA cada campeón enemigo (de cualquier rol) y CON cada campeón aliado (de cualquier rol). Contra el rival de línea
 *    se guardan además las diferencias de oro, exp y CS por minuto (focal − rival).
 *  - Contexto de ítems: qué ítems finales cambian según el mix de daño enemigo/aliado, el rival de línea, cada enemigo y cada aliado.
 *
 * Puro y sin red. Todo agregado (sin datos de jugadores).
 */
import type { Role } from '../types';
import type { BuildParticipant } from './builds';

export interface RelCtx { durationSec?: number; patch?: string | null; itemMul?: (id: number) => number }
type Row = { champ: string; role: Role; win: boolean; team: number; p: BuildParticipant; mul?: number };
/** Índices del vector de estadísticas (sumas ponderadas). */
const N = 0, W = 1, RAW = 2, MW = 3, K = 4, D = 5, A = 6, GPM = 7, XPM = 8, CSPM = 9, DPM = 10, VPM = 11, GD = 12, XD = 13, CSD = 14, DW = 15, LEN = 16;
const vec = () => new Array<number>(LEN).fill(0);

type Pair = [number, number];
interface Ctx { n: number; w: number; raw: number; items: Map<number, Pair> }
interface Focal { n: number; items: Map<number, Pair>; ctx: Map<string, Ctx> }
export interface RelAcc {
  /** focal `champ|ROL` → `E|ROL_OTRO|champ` o `A|ROL_OTRO|champ` → vector */
  rel: Map<string, Map<string, number[]>>;
  focal: Map<string, Focal>;
  games: number;
}
export const newRelAcc = (): RelAcc => ({ rel: new Map(), focal: new Map(), games: 0 });

const bump = <K2>(m: Map<K2, Pair>, k: K2, wt: number, win: boolean) => { const e = m.get(k) ?? [0, 0]; e[0] += wt; e[1] += win ? wt : 0; m.set(k, e); };
const itemsOf = (p: BuildParticipant) => [...new Set([p.item0, p.item1, p.item2, p.item3, p.item4, p.item5].filter((x): x is number => typeof x === 'number' && x > 0))];

/** Mix de daño de un equipo: AP / AD / MIX según la proporción de daño mágico a campeones. */
export function damageMix(team: BuildParticipant[]): 'AP' | 'AD' | 'MIX' | null {
  let mag = 0, tot = 0;
  for (const p of team) {
    const m = p.magicDamageDealtToChampions, ph = p.physicalDamageDealtToChampions, t = p.trueDamageDealtToChampions;
    if (typeof m !== 'number' || typeof ph !== 'number') return null;
    mag += m; tot += m + ph + (t ?? 0);
  }
  if (tot <= 0) return null;
  const s = mag / tot;
  return s >= 0.55 ? 'AP' : s <= 0.35 ? 'AD' : 'MIX';
}

export function addRelations(acc: RelAcc, rows: Row[], wt0: number, ctx: RelCtx = {}): void {
  acc.games++;
  const dur = ctx.durationSec ?? 0; const min = dur > 0 ? dur / 60 : 0;
  const perMin = (p: BuildParticipant) => ({
    gpm: (p.goldEarned ?? 0) / min, xpm: (p.champExperience ?? 0) / min,
    cspm: ((p.totalMinionsKilled ?? 0) + (p.neutralMinionsKilled ?? 0)) / min,
    dpm: (p.totalDamageDealtToChampions ?? 0) / min, vpm: (p.visionScore ?? 0) / min,
  });
  const hasStats = (p: BuildParticipant) => min > 0 && typeof p.kills === 'number' && typeof p.goldEarned === 'number';
  const teams = new Map<number, Row[]>();
  for (const r of rows) { const a = teams.get(r.team) ?? []; a.push(r); teams.set(r.team, a); }
  for (const f of rows) {
    const wtf = wt0 * (f.mul ?? 1);
    const wt = wtf;
    const fk = `${f.champ}|${f.role}`;
    const relMap = acc.rel.get(fk) ?? new Map<string, number[]>(); acc.rel.set(fk, relMap);
    const foc = acc.focal.get(fk) ?? { n: 0, items: new Map(), ctx: new Map() }; acc.focal.set(fk, foc);
    const items = itemsOf(f.p);
    foc.n += wt; for (const it of items) bump(foc.items, it, wt * (ctx.itemMul?.(it) ?? 1), f.win);
    const fm = hasStats(f.p) ? perMin(f.p) : null;
    const allies = rows.filter((o) => o.team === f.team && o !== f);
    const enemies = rows.filter((o) => o.team !== f.team);
    for (const o of [...allies.map((x) => ['A', x] as const), ...enemies.map((x) => ['E', x] as const)]) {
      const [kind, other] = o;
      const wt = wtf * (other.mul ?? 1);
      const v = relMap.get(`${kind}|${other.role}|${other.champ}`) ?? vec(); relMap.set(`${kind}|${other.role}|${other.champ}`, v);
      v[N] += wt; v[W] += f.win ? wt : 0; v[RAW]++;
      if (fm) {
        v[MW] += wt; v[K] += (f.p.kills ?? 0) * wt; v[D] += (f.p.deaths ?? 0) * wt; v[A] += (f.p.assists ?? 0) * wt;
        v[GPM] += fm.gpm * wt; v[XPM] += fm.xpm * wt; v[CSPM] += fm.cspm * wt; v[DPM] += fm.dpm * wt; v[VPM] += fm.vpm * wt;
        if (kind === 'E' && other.role === f.role && hasStats(other.p)) {
          const om = perMin(other.p);
          v[GD] += (fm.gpm - om.gpm) * wt; v[XD] += (fm.xpm - om.xpm) * wt; v[CSD] += (fm.cspm - om.cspm) * wt; v[DW] += wt;
        }
      }
    }
    // Contexto de ítems.
    const ctxKeys: string[] = [];
    const em = damageMix(enemies.map((x) => x.p)); if (em) ctxKeys.push(`ed:${em}`);
    const am = damageMix(allies.map((x) => x.p)); if (am) ctxKeys.push(`ad:${am}`);
    const lane = enemies.find((x) => x.role === f.role); if (lane) ctxKeys.push(`el:${lane.champ}`);
    for (const e of enemies) ctxKeys.push(`ec:${e.champ}`);
    for (const a of allies) ctxKeys.push(`ac:${a.champ}`);
    for (const ck of ctxKeys) {
      const c = foc.ctx.get(ck) ?? { n: 0, w: 0, raw: 0, items: new Map() }; foc.ctx.set(ck, c);
      c.n += wt; c.w += f.win ? wt : 0; c.raw++;
      for (const it of items) bump(c.items, it, wt * (ctx.itemMul?.(it) ?? 1), f.win);
    }
  }
}

const r4 = (n: number) => Math.round(n * 10000) / 10000;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Entrada de relación: [champ, n, w, raw, K, D, A, oro/min, exp/min, cs/min, daño/min, visión/min, Δoro/min, Δexp/min, Δcs/min] (los Δ solo contra el rival de línea). */
export type RelEntry = [string, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
export interface RelOut { E: Record<string, RelEntry[]>; A: Record<string, RelEntry[]> }
export const REL_FIELDS = ['champ', 'n', 'w', 'raw', 'k', 'd', 'a', 'gpm', 'xpm', 'cspm', 'dpm', 'vpm', 'goldDiff', 'xpDiff', 'csDiff'] as const;

export function compactRelations(acc: RelAcc, opts: { minRaw?: number; compactMinRaw?: number; perGroup?: number } = {}): { relations: Record<string, RelOut>; count: number; compactCount: number } {
  const minRaw = opts.minRaw ?? 5;
  const compactMinRaw = opts.compactMinRaw !== undefined ? Math.min(minRaw, Math.max(1, opts.compactMinRaw)) : minRaw;
  const cap = opts.perGroup ?? 30;
  const relations: Record<string, RelOut> = {};
  let count = 0;
  let compactCount = 0;
  for (const [fk, m] of [...acc.rel.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const groups = new Map<string, RelEntry[]>();
    for (const [k, v] of m) {
      if (v[RAW] < compactMinRaw) continue;
      const [kind, role, champ] = k.split('|');
      let e: RelEntry;
      if (v[RAW] >= minRaw) {
        const mw = v[MW]; const av = (x: number) => (mw > 0 ? r2(x / mw) : 0);
        const dw = v[DW]; const df = (x: number) => (dw > 0 ? r2(x / dw) : 0);
        e = [champ, r4(v[N]), r4(v[W]), v[RAW], av(v[K]), av(v[D]), av(v[A]), Math.round(av(v[GPM]) * 10) / 10, Math.round(av(v[XPM]) * 10) / 10, av(v[CSPM]), Math.round(av(v[DPM])), av(v[VPM]), df(v[GD]), df(v[XD]), df(v[CSD])];
      } else {
        // Entrada compacta para la cola media (raw ∈ [compactMinRaw, minRaw)): preserva n/w/raw para residuos bayesianos.
        e = [champ, r4(v[N]), r4(v[W]), v[RAW], 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        compactCount++;
      }
      const gk = `${kind}|${role}`; const arr = groups.get(gk) ?? []; arr.push(e); groups.set(gk, arr);
    }
    if (!groups.size) continue;
    const out: RelOut = { E: {}, A: {} };
    for (const [gk, arr] of groups) {
      const [kind, role] = gk.split('|');
      arr.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      // Los duelos de la misma línea se guardan casi completos (se listan y buscan todos); el resto se recorta.
      const c = kind === 'E' && role === fk.split('|')[1] ? Math.max(cap, 80) : cap;
      (out[kind as 'E' | 'A'])[role] = arr.slice(0, c); count += Math.min(arr.length, c);
    }
    relations[fk] = out;
  }
  return { relations, count, compactCount };
}

/** Contexto de ítems: [n, w, raw, [[itemId, n, w], …]]. */
export type CtxEntry = [number, number, number, [number, number, number][]];
export interface FocalCtxOut { n: number; base: [number, number, number][]; ctx: Record<string, CtxEntry> }

export function compactItemContext(acc: RelAcc, opts: { minRaw?: number; perPrefix?: number; minFocal?: number } = {}): { itemContext: Record<string, FocalCtxOut>; count: number } {
  const minRaw = opts.minRaw ?? 12, cap = opts.perPrefix ?? 15, minFocal = opts.minFocal ?? 30;
  const itemContext: Record<string, FocalCtxOut> = {}; let count = 0;
  for (const [fk, foc] of [...acc.focal.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (foc.n < minFocal) continue;
    const base = new Map(foc.items);
    const baseRate = (id: number) => (base.get(id)?.[0] ?? 0) / foc.n;
    const ctx: Record<string, CtxEntry> = {};
    const byPrefix = new Map<string, [string, Ctx][]>();
    for (const [ck, c] of foc.ctx) {
      const isMix = ck.startsWith('ed:') || ck.startsWith('ad:');
      if (c.raw < (isMix ? minRaw * 2 : minRaw)) continue;
      const pf = ck.slice(0, 2); const arr = byPrefix.get(pf) ?? []; arr.push([ck, c]); byPrefix.set(pf, arr);
    }
    for (const [pf, arr] of byPrefix) {
      arr.sort((a, b) => b[1].raw - a[1].raw);
      for (const [ck, c] of arr.slice(0, pf === 'ed' || pf === 'ad' ? 3 : cap)) {
        // Ítems relevantes: los más elegidos en este contexto + los que cambian respecto del promedio del campeón.
        const sorted = [...c.items.entries()].sort((a, b) => b[1][0] - a[1][0]);
        const keep = new Map<number, Pair>();
        for (const [id, pr] of sorted.slice(0, 6)) keep.set(id, pr);
        for (const [id, pr] of sorted) if (pr[0] / c.n >= 0.08 && Math.abs(pr[0] / c.n - baseRate(id)) >= 0.06) keep.set(id, pr);
        ctx[ck] = [r4(c.n), r4(c.w), c.raw, [...keep.entries()].sort((a, b) => b[1][0] - a[1][0]).slice(0, 12).map(([id, [n, w]]) => [id, r4(n), r4(w)] as [number, number, number])];
        count++;
      }
    }
    if (!Object.keys(ctx).length) continue;
    itemContext[fk] = { n: r4(foc.n), base: [...base.entries()].sort((a, b) => b[1][0] - a[1][0]).slice(0, 30).map(([id, [n, w]]) => [id, r4(n), r4(w)] as [number, number, number]), ctx };
  }
  return { itemContext, count };
}
