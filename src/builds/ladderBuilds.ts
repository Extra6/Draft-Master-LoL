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

export interface ResolvedBuildSource {
  build: CompactBuild | null;
  requestedRole: Role;
  sourceRole: Role;
  isFallbackToPrimary: boolean;
  games: number;
  lowSample: boolean;
  patchStatus: ChampionPatchStatus;
}

/**
 * Resuelve la build de ladder para campeón+rol sin inventar datos:
 * si el rol pedido no tiene muestra, cae explícitamente al rol principal y lo rotula.
 */
export function resolveBuildSource(
  championId: string,
  role: Role,
  data: { builds: Record<string, CompactBuild> } = LADDER_BUILDS,
  changes: PatchChanges = PC_DATA,
): ResolvedBuildSource {
  const direct = getLadderBuild(championId, role, data);
  const primaryRole = getChampionRoleProfile(championId).primaryRole;
  const fallback = !direct && role !== primaryRole ? getLadderBuild(championId, primaryRole, data) : null;
  const build = direct ?? fallback ?? null;
  const isFallbackToPrimary = !direct && Boolean(fallback);
  const sourceRole = isFallbackToPrimary ? primaryRole : role;
  const games = build ? Math.round(build.n) : 0;
  const lowSample = Boolean(build && games < MIN_BUILD_GAMES);
  return {
    build,
    requestedRole: role,
    sourceRole,
    isFallbackToPrimary,
    games,
    lowSample,
    patchStatus: getChampionPatchStatus(championId, build, changes),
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
