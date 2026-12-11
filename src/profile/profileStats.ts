/**
 * Estadísticas de perfil (resumen, pool, roles, dúos, estilo, radar, rendimiento) calculadas SOLO con las partidas reales
 * del historial del jugador. Lo que la API de Riot no entrega (por ejemplo emboscadas de jungla) no se inventa.
 */
import type { HistoryEntry } from '../companion/historyStore';
import type { Role } from '../types';

export interface RoleRef { cspm: number; dpm: number; vpm: number; d: number; k: number; a: number }
export type BaselineFn = (role: string) => RoleRef | null;

const r1 = (x: number) => Math.round(x * 10) / 10;
const kdaOf = (k: number, d: number, a: number) => (k + a) / Math.max(1, d);
const mins = (e: HistoryEntry) => Math.max(1, e.durationSec / 60);

export interface RecentSummary { games: number; wins: number; losses: number; winRate: number; kills: number; deaths: number; assists: number; kda: number; kp: number | null; csPerMin: number; form: boolean[] }
export function recentSummary(entries: HistoryEntry[], n = 20): RecentSummary {
  const list = [...entries].sort((a, b) => b.ts - a.ts).slice(0, n);
  const g = list.length || 1; const wins = list.filter((e) => e.win).length;
  const k = list.reduce((s, e) => s + e.kills, 0), d = list.reduce((s, e) => s + e.deaths, 0), a = list.reduce((s, e) => s + e.assists, 0);
  const kps = list.map((e) => e.card?.kp ?? e.analysis?.killParticipationPct ?? null).map((x, i) => (x === null ? null : (list[i].card?.kp != null ? x * 100 : x)));
  const kpVals = kps.filter((x): x is number => x !== null);
  const full = list.filter((e) => !e.partial && e.cs > 0);
  return {
    games: list.length, wins, losses: list.length - wins, winRate: list.length ? wins / list.length : 0,
    kills: r1(k / g), deaths: r1(d / g), assists: r1(a / g), kda: r1(kdaOf(k, d, a)),
    kp: kpVals.length ? Math.round(kpVals.reduce((s, x) => s + x, 0) / kpVals.length) : null,
    csPerMin: full.length ? r1(full.reduce((s, e) => s + e.cs / mins(e), 0) / full.length) : 0,
    form: list.slice(0, 15).map((e) => e.win),
  };
}

export interface RolePref { role: Role; games: number; share: number; winRate: number }
export function rolePreference(entries: HistoryEntry[]): RolePref[] {
  const m = new Map<Role, { g: number; w: number }>(); let total = 0;
  for (const e of entries) { if (!e.role) continue; total++; const x = m.get(e.role) ?? { g: 0, w: 0 }; x.g++; x.w += e.win ? 1 : 0; m.set(e.role, x); }
  return [...m.entries()].map(([role, x]) => ({ role, games: x.g, share: total ? x.g / total : 0, winRate: x.w / x.g })).sort((a, b) => b.games - a.games);
}

export interface ChampRow { championId: string; games: number; wins: number; winRate: number; kda: number; k: number; d: number; a: number; csPerMin: number; role: Role | null }
export function championPool(entries: HistoryEntry[], role?: Role | null): ChampRow[] {
  const m = new Map<string, HistoryEntry[]>();
  for (const e of entries) { if (!e.championId || (role && e.role !== role)) continue; (m.get(e.championId) ?? m.set(e.championId, []).get(e.championId)!).push(e); }
  return [...m.entries()].map(([championId, l]) => {
    const w = l.filter((e) => e.win).length, k = l.reduce((s, e) => s + e.kills, 0), d = l.reduce((s, e) => s + e.deaths, 0), a = l.reduce((s, e) => s + e.assists, 0);
    const full = l.filter((e) => !e.partial && e.cs > 0);
    const roles = new Map<Role, number>(); for (const e of l) if (e.role) roles.set(e.role, (roles.get(e.role) ?? 0) + 1);
    return { championId, games: l.length, wins: w, winRate: w / l.length, kda: r1(kdaOf(k, d, a)), k: r1(k / l.length), d: r1(d / l.length), a: r1(a / l.length), csPerMin: full.length ? r1(full.reduce((s, e) => s + e.cs / mins(e), 0) / full.length) : 0, role: [...roles.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null };
  }).sort((a, b) => b.games - a.games || b.winRate - a.winRate);
}

export interface DuoRow { key: string; name: string; tag?: string; puuid?: string; games: number; winRate: number }
/** Compañeros de equipo con los que más jugó (≥ minGames partidas juntos). Requiere la tarjeta de partida con los 10 jugadores. */
export function duoPartners(entries: HistoryEntry[], mePuuid: string | undefined, minGames = 3): DuoRow[] {
  const m = new Map<string, { name: string; tag?: string; puuid?: string; g: number; w: number }>();
  for (const e of entries) for (const p of e.card?.players ?? []) {
    if (!p.ally || !p.name || (mePuuid && p.puuid === mePuuid)) continue;
    const key = p.puuid ?? `${p.name}#${p.tag ?? ''}`;
    const x = m.get(key) ?? { name: p.name, tag: p.tag, puuid: p.puuid, g: 0, w: 0 }; x.g++; x.w += e.win ? 1 : 0; m.set(key, x);
  }
  return [...m.entries()].filter(([, x]) => x.g >= minGames).map(([key, x]) => ({ key, name: x.name, tag: x.tag, puuid: x.puuid, games: x.g, winRate: x.w / x.g })).sort((a, b) => b.games - a.games).slice(0, 5);
}

export interface PerfOverview { gd14: number | null; gd10: number | null; visionScore: number; controlWards: number; soloKills: number; deathsPerGame: number; objectiveDamage: number | null; sample: number }
export function perfOverview(entries: HistoryEntry[]): PerfOverview {
  const avg = (xs: number[]) => (xs.length ? r1(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
  const full = entries.filter((e) => !e.partial);
  return {
    gd14: avg(entries.map((e) => e.analysis?.laneDiffAt14).filter((x): x is number => typeof x === 'number')),
    gd10: avg(entries.map((e) => e.analysis?.laneDiffAt10).filter((x): x is number => typeof x === 'number')),
    visionScore: avg(full.map((e) => e.vision)) ?? 0, controlWards: avg(full.map((e) => e.controlWards)) ?? 0,
    soloKills: avg(entries.map((e) => e.card?.soloKills).filter((x): x is number => typeof x === 'number')) ?? 0,
    deathsPerGame: avg(entries.map((e) => e.deaths)) ?? 0,
    objectiveDamage: avg(entries.map((e) => e.card?.damageToObjectives).filter((x): x is number => typeof x === 'number')),
    sample: entries.length,
  };
}

export type RadarId = 'combat' | 'farm' | 'vision' | 'survival' | 'presence' | 'lane';
export interface RadarAxis { id: RadarId; value: number | null }
const clamp = (x: number) => Math.max(0, Math.min(100, x));
/** 50 = igual al promedio Diamante 4+ de ese rol; +/- según cuánto se aleja (escala ±50% → 0/100). Sin referencia no se calcula. */
const vsRef = (mine: number, ref: number) => (ref > 0 ? clamp(50 + ((mine / ref) - 1) * 100) : null);

/** Radar de 6 ejes comparado con el promedio Diamante 4+ por rol. Cada eje es null si falta muestra o referencia (nunca se rellena). */
export function radar(entries: HistoryEntry[], baseline: BaselineFn): RadarAxis[] {
  const full = entries.filter((e) => !e.partial && e.cs > 0 && e.role);
  const per = (f: (e: HistoryEntry, b: RoleRef) => number | null) => {
    const vals: number[] = [];
    for (const e of full) { const b = baseline(e.role as string); if (!b) continue; const v = f(e, b); if (v !== null && Number.isFinite(v)) vals.push(v); }
    return vals.length >= 3 ? Math.round(vals.reduce((s, x) => s + x, 0) / vals.length) : null;
  };
  const lane = entries.map((e) => e.analysis?.laneDiffAt14).filter((x): x is number => typeof x === 'number');
  return [
    { id: 'combat', value: per((e, b) => vsRef(kdaOf(e.kills, e.deaths, e.assists), kdaOf(b.k, b.d, b.a))) },
    { id: 'farm', value: per((e, b) => vsRef(e.cs / mins(e), b.cspm)) },
    { id: 'vision', value: per((e, b) => vsRef(e.vision / mins(e), b.vpm)) },
    { id: 'survival', value: per((e, b) => (b.d > 0 ? clamp(50 - ((e.deaths / b.d) - 1) * 100) : null)) },
    { id: 'presence', value: (() => { const v = entries.map((e) => e.card?.kp ?? null).filter((x): x is number => x !== null); return v.length >= 3 ? Math.round(clamp(((v.reduce((s, x) => s + x, 0) / v.length) / 0.55) * 50)) : null; })() },
    { id: 'lane', value: lane.length >= 3 ? Math.round(clamp(50 + (lane.reduce((s, x) => s + x, 0) / lane.length) / 20)) : null }, // ±1000 de oro a los 14 min ≈ ±50
  ];
}
/** Puntaje general: promedio de los ejes con datos (mínimo 4 de 6). */
export function profileScore(axes: RadarAxis[]): number | null { const v = axes.map((a) => a.value).filter((x): x is number => x !== null); return v.length >= 4 ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null; }

export type StyleTag = 'visionFocused' | 'lateBloomer' | 'earlyBully' | 'farmer' | 'aggressive' | 'safe' | 'teamPlayer' | 'oneTrick' | 'flexible';
/** Etiquetas de estilo con reglas explícitas (cada una necesita muestra mínima; se explican en la UI). */
export function styleTags(entries: HistoryEntry[], axes: RadarAxis[]): StyleTag[] {
  const tags: StyleTag[] = []; if (entries.length < 8) return tags;
  const ax = (id: RadarId) => axes.find((a) => a.id === id)?.value ?? null;
  if ((ax('vision') ?? 0) >= 65) tags.push('visionFocused');
  if ((ax('farm') ?? 0) >= 65) tags.push('farmer');
  if ((ax('presence') ?? 0) >= 65) tags.push('teamPlayer');
  if ((ax('survival') ?? 100) <= 35 && (ax('combat') ?? 0) >= 50) tags.push('aggressive'); else if ((ax('survival') ?? 0) >= 65) tags.push('safe');
  if ((ax('lane') ?? 0) >= 62) tags.push('earlyBully');
  const long = entries.filter((e) => e.durationSec >= 1800), short = entries.filter((e) => e.durationSec < 1500);
  if (long.length >= 5 && short.length >= 5 && long.filter((e) => e.win).length / long.length - short.filter((e) => e.win).length / short.length >= 0.15) tags.push('lateBloomer');
  const pool = championPool(entries);
  if (pool[0] && pool[0].games / entries.length >= 0.5) tags.push('oneTrick'); else if (pool.length >= 8 && pool[0].games / entries.length < 0.2) tags.push('flexible');
  return tags;
}
