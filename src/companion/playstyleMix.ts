/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Mezcla de estilos y tipos de campeón jugados a partir del historial de partidas.
 * Clasificación pura sin listas manuales campeón-a-campeón:
 *  - Clases (tags[0] primario y tags.slice(1) secundarios) desde `Champion.tags` (`getAllChampions()` / catálogo).
 *  - Daño (AD / AP / Mixto) desde `Champion.damageType` si viene en el dato o `CAPABILITY_REGISTRY` vía `getChampionCapabilities`.
 *  - Alcance (Melee / Rango) desde `CANONICAL_ATTACK_RANGES` / `CAPABILITY_REGISTRY` vía `getChampionCapabilities`.
 * Si un campeón no tiene dato verificable en un eje, cuenta como "desconocido" y nunca se adivina.
 */
import type { Champion } from '../types';
import {
  CANONICAL_ATTACK_RANGES,
  CAPABILITY_REGISTRY,
  getChampionCapabilities,
  normalizeId,
} from '../utils/championCapabilities';
import { resolveDraftmasterChampionId } from '../utils/championNumericKeys';
import type { HistoryEntry } from './historyStore';

export type DamageKind = 'AD' | 'AP' | 'MIXED';
export type RangeKind = 'MELEE' | 'RANGED';

export interface MixBucket<T extends string = string> {
  key: T;
  games: number;
  wins: number;
  winRate: number;
  pct: number;
}

export interface ClassStat {
  tag: string;
  games: number;
  wins: number;
  winRate: number;
  pct: number;
}

export interface PlaystyleMixReport {
  total: number;
  sample: number;
  unknown: number;
  classes: {
    sample: number;
    unknown: number;
    primary: ClassStat[];
    secondary: ClassStat[];
    top: ClassStat[];
  };
  damage: {
    sample: number;
    unknown: number;
    AD: MixBucket<'AD'>;
    AP: MixBucket<'AP'>;
    MIXED: MixBucket<'MIXED'>;
    buckets: MixBucket<DamageKind>[];
  };
  range: {
    sample: number;
    unknown: number;
    MELEE: MixBucket<'MELEE'>;
    RANGED: MixBucket<'RANGED'>;
    buckets: MixBucket<RangeKind>[];
  };
}

type ChampionWithDamage = Champion & { damageType?: string };

/** Redondeo entero Hamilton (largest-remainder) para que los porcentajes de una partición no vacía sumen exactamente 100. */
function allocatePercentages(counts: number[]): number[] {
  const total = counts.reduce((acc, n) => acc + n, 0);
  if (total <= 0) return counts.map(() => 0);
  const exact = counts.map((c) => (c / total) * 100);
  const floored = exact.map((v) => Math.floor(v));
  let remainder = 100 - floored.reduce((acc, n) => acc + n, 0);
  if (remainder > 0) {
    const order = exact
      .map((v, i) => ({ i, frac: v - floored[i], count: counts[i] }))
      .sort((a, b) => b.frac - a.frac || b.count - a.count || a.i - b.i);
    for (let k = 0; k < order.length && remainder > 0; k++) {
      if (order[k].count > 0) {
        floored[order[k].i] += 1;
        remainder -= 1;
      }
    }
  }
  return floored;
}

function toChampionLookup(
  champions?: Iterable<Champion> | ReadonlyMap<string, Champion>,
): Map<string, ChampionWithDamage> {
  const map = new Map<string, ChampionWithDamage>();
  if (!champions) return map;
  const list = champions instanceof Map ? champions.values() : (champions as Iterable<Champion>);
  for (const c of list) {
    if (!c || !c.id) continue;
    map.set(c.id.toLowerCase(), c);
    const norm = normalizeId(c.id);
    if (norm && !map.has(norm)) map.set(norm, c);
  }
  return map;
}

function resolveChampionEntry(
  rawId: string | null | undefined,
  lookup: Map<string, ChampionWithDamage>,
): { canonicalId: string | null; champ: ChampionWithDamage | undefined } {
  if (!rawId || !rawId.trim()) return { canonicalId: null, champ: undefined };
  const trimmed = rawId.trim();
  const resolved = resolveDraftmasterChampionId({ riotChampionName: trimmed }) ?? trimmed;
  const champ =
    lookup.get(resolved.toLowerCase()) ??
    lookup.get(trimmed.toLowerCase()) ??
    lookup.get(normalizeId(resolved)) ??
    lookup.get(normalizeId(trimmed));
  return { canonicalId: champ?.id ?? resolved, champ };
}

function parseExplicitDamageType(raw: string | undefined): DamageKind | null {
  if (!raw) return null;
  const u = raw.trim().toUpperCase();
  if (u === 'AD' || u === 'PHYSICAL') return 'AD';
  if (u === 'AP' || u === 'MAGIC') return 'AP';
  if (u === 'MIXED' || u === 'MIXTO' || u === 'HYBRID') return 'MIXED';
  return null;
}

function classifyDamage(
  canonicalId: string | null,
  champ: ChampionWithDamage | undefined,
): DamageKind | null {
  const explicit = parseExplicitDamageType(champ?.damageType);
  if (explicit) return explicit;
  if (!canonicalId) return null;
  const norm = normalizeId(canonicalId);
  if (!CAPABILITY_REGISTRY[norm]) return null;
  const { damageProfile } = getChampionCapabilities(canonicalId);
  if (damageProfile.primaryStyle === 'PHYSICAL') return 'AD';
  if (damageProfile.primaryStyle === 'MAGIC') return 'AP';
  if (damageProfile.primaryStyle === 'MIXED') return 'MIXED';
  if (damageProfile.primaryStyle === 'TRUE') {
    const physCount = damageProfile.sources.physical.filter((s) => s !== 'AA').length;
    const magCount = damageProfile.sources.magic.filter((s) => s !== 'AA').length;
    if (damageProfile.dealsPhysical && !damageProfile.dealsMagic) return 'AD';
    if (damageProfile.dealsMagic && !damageProfile.dealsPhysical) return 'AP';
    if (physCount >= 2 && magCount >= 2) return 'MIXED';
    if (magCount > physCount) return 'AP';
    if (physCount > magCount) return 'AD';
    return 'MIXED';
  }
  return null;
}

function classifyRange(canonicalId: string | null): RangeKind | null {
  if (!canonicalId) return null;
  const norm = normalizeId(canonicalId);
  if (CANONICAL_ATTACK_RANGES[norm] === undefined && !CAPABILITY_REGISTRY[norm]) {
    return null;
  }
  const caps = getChampionCapabilities(canonicalId);
  return caps.isMelee ? 'MELEE' : 'RANGED';
}

export function computePlaystyleMix(
  entries: HistoryEntry[],
  champions?: Iterable<Champion> | ReadonlyMap<string, Champion>,
): PlaystyleMixReport {
  const lookup = toChampionLookup(champions);
  const total = entries.length;

  const primaryAcc = new Map<string, { games: number; wins: number }>();
  const secondaryAcc = new Map<string, { games: number; wins: number }>();
  let classSample = 0;

  const dmgAcc: Record<DamageKind, { games: number; wins: number }> = {
    AD: { games: 0, wins: 0 },
    AP: { games: 0, wins: 0 },
    MIXED: { games: 0, wins: 0 },
  };
  let dmgSample = 0;

  const rngAcc: Record<RangeKind, { games: number; wins: number }> = {
    MELEE: { games: 0, wins: 0 },
    RANGED: { games: 0, wins: 0 },
  };
  let rngSample = 0;

  let fullyClassified = 0;

  for (const e of entries) {
    const { canonicalId, champ } = resolveChampionEntry(e.championId, lookup);
    const winInc = e.win ? 1 : 0;

    const tags = Array.isArray(champ?.tags) ? champ!.tags.filter((t) => typeof t === 'string' && t.trim().length > 0) : [];
    const hasClass = tags.length > 0;
    if (hasClass) {
      classSample += 1;
      const pTag = tags[0];
      const pCur = primaryAcc.get(pTag) ?? { games: 0, wins: 0 };
      pCur.games += 1;
      pCur.wins += winInc;
      primaryAcc.set(pTag, pCur);

      const seenSec = new Set<string>();
      for (const sTag of tags.slice(1)) {
        if (sTag === pTag || seenSec.has(sTag)) continue;
        seenSec.add(sTag);
        const sCur = secondaryAcc.get(sTag) ?? { games: 0, wins: 0 };
        sCur.games += 1;
        sCur.wins += winInc;
        secondaryAcc.set(sTag, sCur);
      }
    }

    const dmg = classifyDamage(canonicalId, champ);
    if (dmg) {
      dmgSample += 1;
      dmgAcc[dmg].games += 1;
      dmgAcc[dmg].wins += winInc;
    }

    const rng = classifyRange(canonicalId);
    if (rng) {
      rngSample += 1;
      rngAcc[rng].games += 1;
      rngAcc[rng].wins += winInc;
    }

    if (hasClass && dmg !== null && rng !== null) {
      fullyClassified += 1;
    }
  }

  // Primary classes (ordered by games desc, then winRate desc, then tag name)
  const primaryEntries = [...primaryAcc.entries()].sort(
    (a, b) => b[1].games - a[1].games || b[1].wins / b[1].games - a[1].wins / a[1].games || a[0].localeCompare(b[0]),
  );
  const primaryPcts = allocatePercentages(primaryEntries.map(([, v]) => v.games));
  const primary: ClassStat[] = primaryEntries.map(([tag, v], i) => ({
    tag,
    games: v.games,
    wins: v.wins,
    winRate: v.games ? v.wins / v.games : 0,
    pct: primaryPcts[i] ?? 0,
  }));

  const secondaryEntries = [...secondaryAcc.entries()].sort(
    (a, b) => b[1].games - a[1].games || b[1].wins / b[1].games - a[1].wins / a[1].games || a[0].localeCompare(b[0]),
  );
  const secondary: ClassStat[] = secondaryEntries.map(([tag, v]) => ({
    tag,
    games: v.games,
    wins: v.wins,
    winRate: v.games ? v.wins / v.games : 0,
    pct: classSample > 0 ? Math.round((v.games / classSample) * 100) : 0,
  }));

  const dmgKeys: DamageKind[] = ['AD', 'AP', 'MIXED'];
  const dmgPcts = allocatePercentages(dmgKeys.map((k) => dmgAcc[k].games));
  const dmgBuckets: Record<DamageKind, MixBucket<DamageKind>> = {
    AD: { key: 'AD', games: dmgAcc.AD.games, wins: dmgAcc.AD.wins, winRate: dmgAcc.AD.games ? dmgAcc.AD.wins / dmgAcc.AD.games : 0, pct: dmgPcts[0] },
    AP: { key: 'AP', games: dmgAcc.AP.games, wins: dmgAcc.AP.wins, winRate: dmgAcc.AP.games ? dmgAcc.AP.wins / dmgAcc.AP.games : 0, pct: dmgPcts[1] },
    MIXED: { key: 'MIXED', games: dmgAcc.MIXED.games, wins: dmgAcc.MIXED.wins, winRate: dmgAcc.MIXED.games ? dmgAcc.MIXED.wins / dmgAcc.MIXED.games : 0, pct: dmgPcts[2] },
  };

  const rngKeys: RangeKind[] = ['MELEE', 'RANGED'];
  const rngPcts = allocatePercentages(rngKeys.map((k) => rngAcc[k].games));
  const rngBuckets: Record<RangeKind, MixBucket<RangeKind>> = {
    MELEE: { key: 'MELEE', games: rngAcc.MELEE.games, wins: rngAcc.MELEE.wins, winRate: rngAcc.MELEE.games ? rngAcc.MELEE.wins / rngAcc.MELEE.games : 0, pct: rngPcts[0] },
    RANGED: { key: 'RANGED', games: rngAcc.RANGED.games, wins: rngAcc.RANGED.wins, winRate: rngAcc.RANGED.games ? rngAcc.RANGED.wins / rngAcc.RANGED.games : 0, pct: rngPcts[1] },
  };

  return {
    total,
    sample: fullyClassified,
    unknown: Math.max(0, total - fullyClassified),
    classes: {
      sample: classSample,
      unknown: Math.max(0, total - classSample),
      primary,
      secondary,
      top: primary.slice(0, 5),
    },
    damage: {
      sample: dmgSample,
      unknown: Math.max(0, total - dmgSample),
      AD: dmgBuckets.AD as MixBucket<'AD'>,
      AP: dmgBuckets.AP as MixBucket<'AP'>,
      MIXED: dmgBuckets.MIXED as MixBucket<'MIXED'>,
      buckets: dmgKeys.map((k) => dmgBuckets[k]),
    },
    range: {
      sample: rngSample,
      unknown: Math.max(0, total - rngSample),
      MELEE: rngBuckets.MELEE as MixBucket<'MELEE'>,
      RANGED: rngBuckets.RANGED as MixBucket<'RANGED'>,
      buckets: rngKeys.map((k) => rngBuckets[k]),
    },
  };
}
