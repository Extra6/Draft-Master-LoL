/**
 * Build Diamante 4+ de un campeón+rol (ítems finales, runas, hechizos) lista para mostrar. Los datos vienen de
 * src/data/ladderBuilds.json (generado por el ladder semanal); sin datos no se muestra nada.
 * Es el inventario FINAL (no el orden de compra), y así se rotula.
 */
import LB from '../data/ladderBuilds.json';
import PATCH_CHANGES from '../data/patchChanges.json';
import type { Role } from '../types';
import type { CompactBuild } from '../ladder/builds';
import type { ItemCatalog, RuneCatalog, SpellCatalog } from './itemCatalog';
import { classifyItem } from './buildAdvisor';
import { SHARDS } from '../companion/detail/statShards';
import { getChampionRoleProfile } from '../utils/championRoles';
import { championNumericKey } from '../companion/buildImport';
import type { PatchChanges } from '../ladder/patchChanges';

export const MIN_BUILD_GAMES = 30;
export const MIN_LOW_SAMPLE_BUILD_GAMES = 8;
export type BuildDataState = 'DATOS' | 'MUESTRA_BAJA' | 'FALLBACK' | 'SIN_BUILD_FIABLE';
export const LADDER_BUILDS = (LB as unknown as { meta: { champRoles: number; patches?: Record<string, number>; refDate?: string }; builds: Record<string, CompactBuild> });
const PC_DATA = PATCH_CHANGES as unknown as PatchChanges;

export interface ChampionPatchStatus {
  changedPatches: string[];
  bigPatches: string[];
  hasRecentChange: boolean;
  hasBigChange: boolean;
  latestPatch: string | null;
  hasOlderPatchData: boolean;
  confidence: 'NORMAL' | 'REDUCED' | 'LOW';
}

const patchNum = (p: string): number => {
  const [a, b] = p.split('.').map(Number);
  return (Number.isFinite(a) ? a : 0) * 1000 + (Number.isFinite(b) ? b : 0);
};

/** Estado de frescura de un campeón según patchChanges.json y los parches presentes en su build (sin cambiar puntajes). */
export function getChampionPatchStatus(
  championId: string,
  build?: CompactBuild | null,
  changes: PatchChanges = PC_DATA,
): ChampionPatchStatus {
  const key = championNumericKey(championId);
  const entry = key !== null ? changes.champions[String(key)] : undefined;
  const changedPatches = entry?.changed ? [...entry.changed] : [];
  const bigPatches = entry?.big ? [...entry.big] : [];
  const hasRecentChange = changedPatches.length > 0;
  const hasBigChange = bigPatches.length > 0;
  const latestPatch = changes.patches.length > 0 ? changes.patches[changes.patches.length - 1] : null;
  const latestChangeKey = hasRecentChange ? Math.max(...changedPatches.map(patchNum)) : 0;
  const buildPatches = Object.keys(build?.patches ?? {});
  const hasOlderPatchData = hasRecentChange && buildPatches.some((p) => patchNum(p) < latestChangeKey);
  const confidence: ChampionPatchStatus['confidence'] =
    hasBigChange || (hasRecentChange && hasOlderPatchData) ? 'LOW'
      : hasRecentChange ? 'REDUCED'
        : 'NORMAL';
  return { changedPatches, bigPatches, hasRecentChange, hasBigChange, latestPatch, hasOlderPatchData, confidence };
}

/**
 * Links item balance changes in `patchChanges.json` to champion confidence using real core item
 * pick rates from `ladderBuilds.json` (items bought in >= `coreShareMin` of games).
 * Zero hardcoded champion-to-item mappings.
 */
export function getItemAdjustedChampionConfidence(
  championId: string,
  role: Role,
  opts: {
    build?: CompactBuild | null;
    changes?: PatchChanges;
    coreShareMin?: number;
  } = {},
): { confidence: ChampionPatchStatus['confidence']; affectedCoreItemIds: number[]; baseConfidence: ChampionPatchStatus['confidence'] } {
  const changes = opts.changes ?? PC_DATA;
  const build = opts.build !== undefined ? opts.build : getLadderBuild(championId, role);
  const baseStatus = getChampionPatchStatus(championId, build, changes);
  const coreShareMin = opts.coreShareMin ?? 0.35;
  const affectedCoreItemIds: number[] = [];

  if (build && build.n >= MIN_LOW_SAMPLE_BUILD_GAMES && Array.isArray(build.items)) {
    const buildPatches = Object.keys(build.patches ?? {});
    const oldestBuildPatchKey = buildPatches.length > 0 ? Math.min(...buildPatches.map(patchNum)) : 0;
    for (const [itemId, count] of build.items) {
      if (count / build.n < coreShareMin) continue;
      const itemChanged = changes.items[String(itemId)];
      if (!itemChanged || itemChanged.length === 0) continue;
      const hasNewerChange = oldestBuildPatchKey === 0 || itemChanged.some((p) => patchNum(p) > oldestBuildPatchKey);
      if (hasNewerChange) affectedCoreItemIds.push(itemId);
    }
  }

  let confidence: ChampionPatchStatus['confidence'] = baseStatus.confidence;
  if (affectedCoreItemIds.length >= 2) {
    confidence = 'LOW';
  } else if (affectedCoreItemIds.length === 1) {
    confidence = baseStatus.confidence === 'NORMAL' ? 'REDUCED' : 'LOW';
  }

  return { confidence, affectedCoreItemIds, baseConfidence: baseStatus.confidence };
}

/** Detecta incompatibilidad clara al reusar la build del rol principal en un rol secundario (p. ej. core letalidad/jungle en SUPPORT). */
export function isFallbackIncompatible(
  primaryBuild: CompactBuild | null,
  requestedRole: Role,
  primaryRole: Role,
  items: ItemCatalog | null = null,
): string | null {
  if (!primaryBuild || requestedRole === primaryRole) return null;
  if (!items) return null;
  const byId = new Map(items.items.map((i) => [i.id, i]));
  const completed = primaryBuild.items
    .map(([id, n]) => ({ it: byId.get(String(id)), n }))
    .filter((x): x is { it: NonNullable<typeof x.it>; n: number } => Boolean(x.it) && classifyItem(x.it!).completed)
    .slice(0, 5);
  if (completed.length === 0) return null;
  const lethalityCore = completed.filter((x) => /lethality/i.test(x.it.description)).length;
  if (requestedRole === 'SUPPORT' && lethalityCore >= 2) {
    return 'primary_lethality_for_support';
  }
  return null;
}

export interface ResolvedBuildSource {
  build: CompactBuild | null;
  requestedRole: Role;
  sourceRole: Role;
  isFallbackToPrimary: boolean;
  /** Estado explícito de calidad/origen de la build según umbrales documentados (T4). */
  state: BuildDataState;
  /** Motivo cuando el fallback del rol principal no es fiable para el rol pedido. */
  incompatibleReason: string | null;
  games: number;
  lowSample: boolean;
  patchStatus: ChampionPatchStatus;
}

/**
 * Resuelve la build de ladder para campeón+rol sin inventar datos:
 *  - n ≥ 30: DATOS
 *  - 8 ≤ n < 30: MUESTRA_BAJA
 *  - n < 8: FALLBACK al rol principal (o SIN_BUILD_FIABLE si es incompatible o tampoco hay datos).
 */
export function resolveBuildSource(
  championId: string,
  role: Role,
  data: { builds: Record<string, CompactBuild> } = LADDER_BUILDS,
  changes: PatchChanges = PC_DATA,
  items: ItemCatalog | null = null,
): ResolvedBuildSource {
  const direct = getLadderBuild(championId, role, data);
  const directGames = direct ? Math.round(direct.n) : 0;
  const primaryRole = getChampionRoleProfile(championId).primaryRole;
  const useDirect = Boolean(direct && directGames >= MIN_LOW_SAMPLE_BUILD_GAMES);

  if (useDirect && direct) {
    const lowSample = directGames < MIN_BUILD_GAMES;
    return {
      build: direct,
      requestedRole: role,
      sourceRole: role,
      isFallbackToPrimary: false,
      state: lowSample ? 'MUESTRA_BAJA' : 'DATOS',
      incompatibleReason: null,
      games: directGames,
      lowSample,
      patchStatus: getChampionPatchStatus(championId, direct, changes),
    };
  }

  const fallback = role !== primaryRole ? getLadderBuild(championId, primaryRole, data) : null;
  const incompatibleReason = fallback ? isFallbackIncompatible(fallback, role, primaryRole, items) : null;
  if (fallback && !incompatibleReason) {
    const fbGames = Math.round(fallback.n);
    return {
      build: fallback,
      requestedRole: role,
      sourceRole: primaryRole,
      isFallbackToPrimary: true,
      state: 'FALLBACK',
      incompatibleReason: null,
      games: fbGames,
      lowSample: fbGames < MIN_BUILD_GAMES,
      patchStatus: getChampionPatchStatus(championId, fallback, changes),
    };
  }

  // Sin build fiable: si existe muestra directa (<8), se preserva solo como referencia parcial explícitamente marcada.
  return {
    build: null,
    requestedRole: role,
    sourceRole: role,
    isFallbackToPrimary: false,
    state: 'SIN_BUILD_FIABLE',
    incompatibleReason: incompatibleReason ?? 'no_ladder_data',
    games: directGames,
    lowSample: directGames > 0,
    patchStatus: getChampionPatchStatus(championId, direct ?? fallback, changes),
  };
}

export function getLadderBuild(championId: string, role: Role, data: { builds: Record<string, CompactBuild> } = LADDER_BUILDS): CompactBuild | null {
  return data.builds[`${championId}|${role}`] ?? null;
}

export interface RankedItem { id: number; name: string; pickRate: number; winRate: number }
export interface DescribedBuild {
  games: number;
  coreItems: RankedItem[];
  boots: RankedItem | null;
  keystones: { id: number; name: string; pickRate: number; winRate: number }[];
  page: { primaryTree: string; secondaryTree: string; main: string[]; sub: string[]; pickRate: number; winRate: number } | null;
  spells: { names: string[]; pickRate: number; winRate: number }[];
  /** Datos extra de la misma muestra (solo si la actualización del ladder los trae). */
  more: {
    raw: number; blueWr: number | null; redWr: number | null; blueGames: number; redGames: number;
    len: { label: string; games: number; winRate: number }[];
    avg: NonNullable<CompactBuild['avg']> | null;
    shards: { names: string[]; pickRate: number; winRate: number } | null;
    runes: { id: number; name: string; pickRate: number; winRate: number }[];
    pairs: { names: string[]; pickRate: number; winRate: number }[];
    patches: { patch: string; games: number; winRate: number }[];
  } | null;
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);

export function describeLadderBuild(b: CompactBuild, items: ItemCatalog | null, runes: RuneCatalog | null, spells: SpellCatalog | null): DescribedBuild {
  const byId = new Map((items?.items ?? []).map((i) => [i.id, i]));
  const ranked: RankedItem[] = []; let boots: RankedItem | null = null;
  for (const [id, n, w] of b.items) {
    const it = byId.get(String(id));
    const r: RankedItem = { id, name: it?.name ?? `#${id}`, pickRate: pct(n, b.n), winRate: pct(w, n) };
    if (it?.tags.includes('Boots')) {
      if (it.purchasable && it.onSummonersRift && !boots) boots = r;
      continue;
    }
    // Sin catálogo no se puede separar ítems finales de componentes: se muestran solo los que el catálogo confirma como finales.
    if (it && classifyItem(it).completed) ranked.push(r);
  }
  const rn = (id: number) => runes?.runes.get(id)?.name ?? `#${id}`;
  const p = b.pages[0];
  return {
    games: Math.round(b.n),
    coreItems: ranked.slice(0, 5),
    boots,
    keystones: b.keystones.map(([id, n, w]) => ({ id, name: rn(id), pickRate: pct(n, b.n), winRate: pct(w, n) })),
    page: p ? { primaryTree: runes?.trees.get(p.primary) ?? `#${p.primary}`, secondaryTree: runes?.trees.get(p.secondary) ?? `#${p.secondary}`, main: p.main.map(rn), sub: p.sub.map(rn), pickRate: pct(p.n, b.n), winRate: pct(p.w, p.n) } : null,
    more: b.raw === undefined ? null : (() => {
      const sd = b.side; const lenLabels = ['<25', '25–30', '30–35', '35+'];
      const sh = b.shards?.[0];
      const name = (id: number) => byId.get(String(id))?.name ?? `#${id}`;
      return {
        raw: b.raw, blueGames: Math.round(sd?.blue[0] ?? 0), redGames: Math.round(sd?.red[0] ?? 0),
        blueWr: sd && sd.blue[0] > 0 ? pct(sd.blue[1], sd.blue[0]) : null, redWr: sd && sd.red[0] > 0 ? pct(sd.red[1], sd.red[0]) : null,
        len: (b.len ?? []).map(([n, w], i) => ({ label: lenLabels[i], games: Math.round(n), winRate: pct(w, n) })).filter((x) => x.games > 0),
        avg: b.avg ?? null,
        shards: sh ? { names: sh.ids.map((id) => SHARDS[id]?.name ?? `#${id}`), pickRate: pct(sh.n, b.n), winRate: pct(sh.w, sh.n) } : null,
        runes: (b.runes ?? []).slice(0, 12).map(([id, n, w]) => ({ id, name: rn(id), pickRate: pct(n, b.n), winRate: pct(w, n) })),
        pairs: (b.pairs ?? []).filter((x) => { const a = byId.get(String(x.items[0])); const c = byId.get(String(x.items[1])); return !a || !c || (classifyItem(a).completed && classifyItem(c).completed); }).slice(0, 5).map((x) => ({ names: x.items.map(name), pickRate: pct(x.n, b.n), winRate: pct(x.w, x.n) })),
        patches: Object.entries(b.patches ?? {}).sort((a, c) => c[0].localeCompare(a[0], undefined, { numeric: true })).map(([patch, [n, w]]) => ({ patch, games: Math.round(n), winRate: pct(w, n) })),
      };
    })(),
    spells: b.spells.map((s) => ({ names: s.ids.map((i) => spells?.spells.get(i) ?? `#${i}`), pickRate: pct(s.n, b.n), winRate: pct(s.w, s.n) })),
  };
}
