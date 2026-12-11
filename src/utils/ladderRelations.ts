/**
 * Acceso a las relaciones entre campeones y a la itemización por contexto del ladder Diamante 4+
 * (src/data/ladderRelations.json y ladderItemContext.json). Los archivos son grandes: se cargan bajo demanda
 * (`loadLadderRelations()`); hasta entonces las funciones devuelven null.
 * DM_DISABLE_LADDER=1 las apaga (backtests sin fuga).
 */
import type { RelEntry, RelOut, FocalCtxOut } from '../ladder/relations';
import {
  evaluateSlicePatchPolicy,
  getActiveEvidenceSnapshot,
  isLadderDisabledByEnv,
} from '../engines/evidence/empiricalPolicy';

interface RelData { meta: { games?: number; entries?: number; minRaw?: number; halfLifePatches?: number; patches?: Record<string, number> }; relations: Record<string, RelOut> }
interface CtxData { meta: { games?: number; entries?: number; patches?: Record<string, number> }; itemContext: Record<string, FocalCtxOut> }
let REL: RelData | null = null, CTX: CtxData | null = null, loading: Promise<void> | null = null;
const disabled = () => isLadderDisabledByEnv();

function activeRel(): RelData | null {
  if (disabled() || !REL) return null;
  const snap = getActiveEvidenceSnapshot();
  const pol = evaluateSlicePatchPolicy(
    { meta: REL.meta },
    { targetPatch: snap?.targetPatch, strictPatchOnly: Boolean(snap?.strictPatchOnly), countByEntriesOnly: true, honorEnvDisable: true }
  );
  return pol.usable ? REL : null;
}

function activeCtx(): CtxData | null {
  if (disabled() || !CTX) return null;
  const snap = getActiveEvidenceSnapshot();
  const pol = evaluateSlicePatchPolicy(
    { meta: CTX.meta },
    { targetPatch: snap?.targetPatch, strictPatchOnly: Boolean(snap?.strictPatchOnly), countByEntriesOnly: true, honorEnvDisable: true }
  );
  return pol.usable ? CTX : null;
}

export function loadLadderRelations(): Promise<void> {
  if (disabled()) return Promise.resolve();
  return (loading ||= Promise.all([import('../data/ladderRelations.json'), import('../data/ladderItemContext.json')]).then(([a, b]) => {
    REL = (a.default ?? a) as unknown as RelData; CTX = (b.default ?? b) as unknown as CtxData;
    baselineCache.clear();
  }).catch(() => { loading = null; }));
}
/** Para tests: inyecta datos sin pasar por import dinámico. */
export function setLadderRelationsForTest(rel: RelData | null, ctx: CtxData | null) { REL = rel; CTX = ctx; loading = Promise.resolve(); baselineCache.clear(); }
export const ladderRelationsAvailable = () => (activeRel()?.meta?.entries ?? 0) > 0;
export const ladderItemContextAvailable = () => (activeCtx()?.meta?.entries ?? 0) > 0;

const K_SHRINK = 25;
export interface RelationStat {
  champ: string; role: string; games: number; raw: number; winRate: number;
  /** Win rate contraído hacia 50% (para ordenar/pesar sin sobreajustar muestras chicas). */
  shrunk: number;
  k: number; d: number; a: number; gpm: number; xpm: number; cspm: number; dpm: number; vpm: number;
  /** Diferencias por minuto frente al rival de línea (focal − rival); null si no es el rival de línea. */
  goldDiff: number | null; xpDiff: number | null; csDiff: number | null;
}
function toStat(e: RelEntry, role: string, lane: boolean): RelationStat {
  const [champ, n, w, raw, k, d, a, gpm, xpm, cspm, dpm, vpm, gd, xd, csd] = e;
  return { champ, role, games: n, raw, winRate: n ? w / n : 0, shrunk: (w + 0.5 * K_SHRINK) / (n + K_SHRINK), k, d, a, gpm, xpm, cspm, dpm, vpm, goldDiff: lane ? gd : null, xpDiff: lane ? xd : null, csDiff: lane ? csd : null };
}
/** Todas las relaciones de un campeón+rol con un rol del otro lado. `kind` E = enemigo, A = aliado. */
export function ladderRelations(champ: string, role: string, kind: 'E' | 'A', otherRole: string): RelationStat[] {
  const g = activeRel()?.relations?.[`${champ}|${role}`]?.[kind]?.[otherRole];
  return g ? g.map((e) => toStat(e, otherRole, kind === 'E' && otherRole === role)) : [];
}
const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
function find(champ: string, role: string, kind: 'E' | 'A', other: string, otherRole?: string): RelationStat | null {
  const rel = activeRel();
  for (const r of otherRole ? [otherRole] : ROLES) {
    const e = rel?.relations?.[`${champ}|${role}`]?.[kind]?.[r]?.find((x) => x[0] === other);
    if (e) return toStat(e, r, kind === 'E' && r === role);
  }
  return null;
}
/** Win rate y métricas de `champ` (en `role`) CONTRA `enemy` en cualquier rol (o en `enemyRole`). */
export const ladderVs = (champ: string, role: string, enemy: string, enemyRole?: string) => find(champ, role, 'E', enemy, enemyRole);
/** Win rate y métricas de `champ` (en `role`) JUNTO a `ally` en cualquier rol (o en `allyRole`). */
export const ladderWith = (champ: string, role: string, ally: string, allyRole?: string) => find(champ, role, 'A', ally, allyRole);
/** Mejores/peores relaciones (por win rate contraído) con un mínimo de partidas reales. */
export function ladderRelationRank(champ: string, role: string, kind: 'E' | 'A', otherRole: string, order: 'best' | 'worst' = 'best', minRaw = 20, n = 5): RelationStat[] {
  const list = ladderRelations(champ, role, kind, otherRole).filter((s) => s.raw >= minRaw);
  list.sort((a, b) => (order === 'best' ? b.shrunk - a.shrunk : a.shrunk - b.shrunk));
  return list.slice(0, n);
}

export interface ItemShift { id: number; games: number; pickRate: number; baseRate: number; lift: number; winRate: number }
export interface ContextItems { key: string; games: number; raw: number; winRate: number; items: ItemShift[] }
/** Ítems de un contexto (`ed:AP`, `ad:AD`, `el:Zed`, `ec:Zed`, `ac:Lulu`) con su diferencia contra el promedio del campeón. */
export function ladderItemContext(champ: string, role: string, key: string): ContextItems | null {
  const f = activeCtx()?.itemContext?.[`${champ}|${role}`]; const c = f?.ctx?.[key];
  if (!f || !c) return null;
  const base = new Map(f.base.map(([id, n]) => [id, n / f.n]));
  const items = c[3].map(([id, n, w]) => { const pr = c[0] ? n / c[0] : 0; const br = base.get(id) ?? 0; return { id, games: n, pickRate: pr, baseRate: br, lift: pr - br, winRate: n ? w / n : 0 }; });
  return { key, games: c[0], raw: c[2], winRate: c[0] ? c[1] / c[0] : 0, items };
}
/** Contextos disponibles (por prefijo) de un campeón+rol. */
export const ladderItemContextKeys = (champ: string, role: string, prefix?: string): string[] =>
  Object.keys(activeCtx()?.itemContext?.[`${champ}|${role}`]?.ctx ?? {}).filter((k) => !prefix || k.startsWith(prefix));

/** Cambios de itemización relevantes para una situación concreta (rival de línea, enemigos, aliados): ítems que más suben/bajan. */
export function ladderItemAdjustments(champ: string, role: string, sit: { laneOpponent?: string; enemies?: string[]; allies?: string[]; enemyMix?: 'AP' | 'AD' | 'MIX'; allyMix?: 'AP' | 'AD' | 'MIX' }, minLift = 0.08): { key: string; label: 'lane' | 'enemy' | 'ally' | 'enemyMix' | 'allyMix'; ctx: ContextItems; up: ItemShift[]; down: ItemShift[] }[] {
  const keys: [string, 'lane' | 'enemy' | 'ally' | 'enemyMix' | 'allyMix'][] = [];
  if (sit.enemyMix) keys.push([`ed:${sit.enemyMix}`, 'enemyMix']);
  if (sit.allyMix) keys.push([`ad:${sit.allyMix}`, 'allyMix']);
  if (sit.laneOpponent) keys.push([`el:${sit.laneOpponent}`, 'lane']);
  for (const e of sit.enemies ?? []) keys.push([`ec:${e}`, 'enemy']);
  for (const a of sit.allies ?? []) keys.push([`ac:${a}`, 'ally']);
  const out: ReturnType<typeof ladderItemAdjustments> = [];
  for (const [key, label] of keys) {
    const ctx = ladderItemContext(champ, role, key); if (!ctx) continue;
    const up = ctx.items.filter((i) => i.lift >= minLift).sort((a, b) => b.lift - a.lift);
    // Bajan: ítems de la base que en este contexto casi no se llevan.
    // Solo se afirma que baja un ítem si el contexto lo trae listado (los ausentes pueden estar recortados, no ser realmente raros).
    const down = ctx.items.filter((i) => i.lift <= -minLift).sort((a, b) => a.lift - b.lift);
    if (up.length || down.length) out.push({ key, label, ctx, up: up.slice(0, 4), down: down.slice(0, 3) });
  }
  return out;
}

/** Roles en los que el campeón tiene datos de relaciones. */
export const ladderFocalRoles = (champ: string): string[] => {
  const rel = activeRel();
  return ROLES.filter((r) => !!rel?.relations?.[`${champ}|${r}`]);
};
/** Todos los duelos de la misma línea de `champ` en `role` (rival de ese mismo rol), por muestra. */
export const ladderLaneMatchups = (champ: string, role: string): RelationStat[] => ladderRelations(champ, role, 'E', role);

export interface MatchupView {
  /** 1) Misma línea: champ en `role` contra `enemy` en el mismo rol. */
  lane: RelationStat | null;
  /** 2) General: champ en `role` contra `enemy` en cualquier rol (suma de todos). */
  general: { games: number; raw: number; winRate: number; byEnemyRole: RelationStat[] } | null;
  /** 3) Otros roles: cada combinación (rol de champ, rol del rival) distinta de la misma línea, incluidos los otros roles de champ. */
  others: { focalRole: string; enemyRole: string; stat: RelationStat }[];
}
/** Vista de un duelo: primero la misma línea, después en general y después en los demás roles. */
export function ladderMatchupView(champ: string, role: string, enemy: string): MatchupView {
  const rel = activeRel();
  const byEnemyRole: RelationStat[] = [];
  for (const r of ROLES) { const e = rel?.relations?.[`${champ}|${role}`]?.E?.[r]?.find((x) => x[0] === enemy); if (e) byEnemyRole.push(toStat(e, r, r === role)); }
  const n = byEnemyRole.reduce((a, s) => a + s.games, 0), raw = byEnemyRole.reduce((a, s) => a + s.raw, 0);
  const wins = byEnemyRole.reduce((a, s) => a + s.winRate * s.games, 0);
  const others: MatchupView['others'] = [];
  for (const fr of ROLES) for (const er of ROLES) {
    if (fr === role && er === role) continue;
    const e = rel?.relations?.[`${champ}|${fr}`]?.E?.[er]?.find((x) => x[0] === enemy);
    if (e) others.push({ focalRole: fr, enemyRole: er, stat: toStat(e, er, fr === er) });
  }
  others.sort((a, b) => b.stat.games - a.stat.games);
  return {
    lane: byEnemyRole.find((s) => s.role === role) ?? null,
    general: byEnemyRole.length ? { games: n, raw, winRate: n ? wins / n : 0, byEnemyRole } : null,
    others,
  };
}

/** Sinergias: `champ` en `role` junto a `ally` (en cada rol del aliado) y las demás combinaciones de roles. */
export function ladderSynergyView(champ: string, role: string, ally: string): { general: { games: number; raw: number; winRate: number } | null; mine: RelationStat[]; others: { focalRole: string; stat: RelationStat }[] } {
  const rel = activeRel();
  const mine: RelationStat[] = []; const others: { focalRole: string; stat: RelationStat }[] = [];
  for (const fr of ROLES) for (const ar of ROLES) {
    const e = rel?.relations?.[`${champ}|${fr}`]?.A?.[ar]?.find((x) => x[0] === ally);
    if (!e) continue;
    const st = toStat(e, ar, false);
    if (fr === role) mine.push(st); else others.push({ focalRole: fr, stat: st });
  }
  const n = mine.reduce((a, x) => a + x.games, 0);
  return { general: mine.length ? { games: n, raw: mine.reduce((a, x) => a + x.raw, 0), winRate: n ? mine.reduce((a, x) => a + x.winRate * x.games, 0) / n : 0 } : null, mine, others: others.sort((a, b) => b.stat.games - a.stat.games) };
}

export interface RoleBaseline { role: string; games: number; k: number; d: number; a: number; gpm: number; cspm: number; dpm: number; vpm: number }
const baselineCache = new Map<string, RoleBaseline | null>();
/** Promedio Diamante 4+ por rol (de los duelos de la misma línea, ponderado por partidas): referencia para comparar a un jugador. */
export function ladderRoleBaseline(role: string): RoleBaseline | null {
  const rel = activeRel();
  if (!rel) return null;
  const hit = baselineCache.get(role); if (hit !== undefined) return hit;
  let n = 0, k = 0, d = 0, a = 0, gpm = 0, cspm = 0, dpm = 0, vpm = 0;
  for (const [key, out] of Object.entries(rel.relations)) {
    if (!key.endsWith(`|${role}`)) continue;
    for (const e of out.E?.[role] ?? []) { const w = e[1]; n += w; k += e[4] * w; d += e[5] * w; a += e[6] * w; gpm += e[7] * w; cspm += e[9] * w; dpm += e[10] * w; vpm += e[11] * w; }
  }
  const r = n >= 200 ? { role, games: Math.round(n), k: k / n, d: d / n, a: a / n, gpm: gpm / n, cspm: cspm / n, dpm: dpm / n, vpm: vpm / n } : null;
  baselineCache.set(role, r); return r;
}
