/**
 * Ventaja de oro/exp/CS en la línea por minuto de partida (5, 10, 15, 20, 25) desde Match-V5 timeline.
 * Una llamada extra por partida: se muestrea (ver scripts/build_ladder_timeline.ts). Los promedios son de partidas reales, sin ponderar por parche.
 */
import type { LadderMatch, ChampResolver } from './aggregate';
import { extractOrders } from './orders';

export const TIMELINE_MARKS = [5, 10, 15, 20, 25] as const;
/** Por participante (índice participantId-1): [oro, exp, cs] × cada marca; null si la partida terminó antes. */
export interface TimelineSnap { id: string; s: (number[] | null)[]; /** Versión del formato: 2 incluye compras y habilidades. */ v?: number; /** Compras [segundo, itemId] por participante. */ b?: [number, number][][]; /** Habilidades subidas por participante ('1'..'4'). */ k?: string[] }

interface Frame { participantFrames?: Record<string, { totalGold?: number; xp?: number; minionsKilled?: number; jungleMinionsKilled?: number }> }
/** Extrae las marcas de la respuesta cruda de /timeline. Frames de 1 minuto: frames[m] = minuto m. */
export function extractSnapshot(id: string, raw: { info?: { frames?: Frame[]; frameInterval?: number } } | null): TimelineSnap | null {
  const frames = raw?.info?.frames; const iv = raw?.info?.frameInterval ?? 60000;
  if (!frames?.length) return null;
  const s: (number[] | null)[] = [];
  if (iv === 60000) {
    for (let p = 1; p <= 10; p++) {
      const out: number[] = []; let ok = true;
      for (const m of TIMELINE_MARKS) {
        const pf = frames[m]?.participantFrames?.[String(p)];
        if (!pf || pf.totalGold === undefined) { ok = false; break; }
        out.push(pf.totalGold, pf.xp ?? 0, (pf.minionsKilled ?? 0) + (pf.jungleMinionsKilled ?? 0));
      }
      s.push(ok ? out : null);
    }
  } else {
    for (let p = 1; p <= 10; p++) s.push(null);
  }
  const ord = extractOrders(raw as never);
  return ord ? { id, s, v: 2, b: ord.map((o) => o.b), k: ord.map((o) => o.k) } : { id, s, v: 2 };
}

/** [n, wins, adelanteA10_n, adelanteA10_wins, ...3 × marcas sumas de Δ(oro, exp, cs)] */
type Cell = number[];
const NM = TIMELINE_MARKS.length;
const newCell = (): Cell => new Array(4 + 3 * NM).fill(0);
export interface TimelineAcc { lane: Map<string, { all: Cell; vs: Map<string, Cell> }>; games: number; patches: Record<string, number> }
export const newTimelineAcc = (): TimelineAcc => ({ lane: new Map(), games: 0, patches: {} });

/** Suma una partida (con su snapshot) a los duelos de la misma línea. Admite peso opcional por recencia de parche. */
export function addTimeline(
  acc: TimelineAcc,
  m: LadderMatch,
  snap: TimelineSnap,
  resolve: ChampResolver,
  opts: { weight?: number; patch?: string | null } = {},
): boolean {
  const parts = m.info?.participants; if (!parts || parts.length !== 10) return false;
  const wt = typeof opts.weight === 'number' && Number.isFinite(opts.weight) && opts.weight > 0 ? opts.weight : 1;
  let used = false;
  const byRole = new Map<string, { champ: string; team?: number; win: boolean; s: number[] }[]>();
  parts.forEach((p, i) => {
    const pid = (p as { participantId?: number }).participantId ?? i + 1;
    const s = snap.s[pid - 1]; const champ = resolve(p);
    if (!s || !champ || !p.teamPosition) return;
    const l = byRole.get(p.teamPosition) ?? []; l.push({ champ, team: p.teamId, win: !!p.win, s }); byRole.set(p.teamPosition, l);
  });
  const toRole: Record<string, string> = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MID', BOTTOM: 'ADC', UTILITY: 'SUPPORT' };
  for (const [pos, l] of byRole) {
    if (l.length !== 2 || l[0].team === l[1].team) continue;
    const role = toRole[pos]; if (!role) continue;
    for (const [a, b] of [[l[0], l[1]], [l[1], l[0]]]) {
      const key = `${a.champ}|${role}`;
      const e = acc.lane.get(key) ?? { all: newCell(), vs: new Map<string, Cell>() }; acc.lane.set(key, e);
      const v = e.vs.get(b.champ) ?? newCell(); e.vs.set(b.champ, v);
      for (const c of [e.all, v]) {
        c[0] += wt; c[1] += a.win ? wt : 0;
        if (a.s[3] - b.s[3] > 0) { c[2] += wt; c[3] += a.win ? wt : 0; } // índice 3 = oro en el minuto 10
        for (let k = 0; k < NM; k++) for (let f = 0; f < 3; f++) c[4 + k * 3 + f] += (a.s[k * 3 + f] - b.s[k * 3 + f]) * wt;
      }
    }
    used = true;
  }
  if (used) {
    acc.games++;
    if (opts.patch) acc.patches[opts.patch] = (acc.patches[opts.patch] ?? 0) + 1;
  }
  return used;
}

export type TimelineOut = Record<string, { all: number[]; vs: Record<string, number[]> }>;
const r2 = (n: number) => Math.round(n * 100) / 100;
const avg = (c: Cell): number[] => [r2(c[0]), r2(c[1]), r2(c[2]), r2(c[3]), ...c.slice(4).map((x) => Math.round((x / c[0]) * 10) / 10)];
/** Salida compacta: [n, ganadas, nAdelante10, gananAdelante10, ...Δ promedio (oro, exp, cs) por marca]. */
export function compactTimeline(acc: TimelineAcc, opts: { minVs?: number; perChamp?: number; minAll?: number } = {}): { lane: TimelineOut; entries: number } {
  const minVs = opts.minVs ?? 4, cap = opts.perChamp ?? 40, minAll = opts.minAll ?? 5;
  const lane: TimelineOut = {}; let entries = 0;
  for (const [k, e] of [...acc.lane.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (e.all[0] < minAll) continue;
    const vs: Record<string, number[]> = {};
    for (const [c, v] of [...e.vs.entries()].filter(([, v]) => v[0] >= minVs).sort((a, b) => b[1][0] - a[1][0]).slice(0, cap)) { vs[c] = avg(v); entries++; }
    lane[k] = { all: avg(e.all), vs }; entries++;
  }
  return { lane, entries };
}
