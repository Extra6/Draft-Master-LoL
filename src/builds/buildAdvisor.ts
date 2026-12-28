/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Builds inteligentes: dado tu campeón, su rol y el equipo rival, decide qué NECESIDADES tiene la partida
 * (anti-curación, anti-escudo, armadura/RM, penetración porcentual, anti-CC…) y elige ítems reales del parche
 * vigente que las cubren, priorizando evidencia histórica real de Diamante 4+ (ladderBuilds.json) y
 * etiquetando de forma explícita las sugerencias teóricas (0 partidas observadas).
 */
import DD from '../data/ddragonAbilityFacts.json';
import { getChampionCapabilities, normalizeId } from '../utils/championCapabilities';
import type { Role } from '../types';
import type { CompactBuild } from '../ladder/builds';
import type { ItemCatalog, ItemInfo } from './itemCatalog';
import {
  classifyItem,
  eligibleCompletedItems,
  eligibleSituationalComponents,
  itemExclusiveGroup,
  type ItemClass,
  type ItemNeed,
  type ItemOffense,
  type ItemProperty,
} from './itemSemantics';
import {
  buildItemEvidence,
  resolveChampionBuildProfile,
  semanticNeedFitScore,
  theoreticalItemFitsProfile,
  type ChampionBuildProfile,
  type ChampionPlaystyle,
  type ItemEvidence,
} from './buildEngine';
import { resolveBuildSource } from './ladderBuilds';

export {
  classifyItem,
  itemExclusiveGroup,
  type ItemClass,
  type ItemNeed,
  type ItemOffense,
  type ItemProperty,
};

export type BuildProvenance = 'DATA' | 'READING';

export interface NeedReport { need: ItemNeed; weight: number; reason: string; provenance: BuildProvenance; champions: string[] }
export interface ItemPick {
  id: string;
  name: string;
  need: ItemNeed;
  score: number;
  why: string;
  goldTotal: number;
  isComponent?: boolean;
  evidence: ItemEvidence;
}
export interface BuildAdvice {
  champion: string;
  role: Role;
  patch: string;
  ownDamage: 'PHYSICAL' | 'MAGIC' | 'MIXED';
  profile: ChampionBuildProfile;
  /** Partidas ponderadas del campeón+rol (0 si no hay historial). NO equivale al soporte individual de cada ítem. */
  champRoleGamesWeighted: number;
  /** Partidas reales sin ponderar del campeón+rol (null si no hay dato). */
  champRoleGamesRaw: number | null;
  needs: NeedReport[];
  uncoveredNeeds: ItemNeed[];
  picks: ItemPick[];
  alternatives: Partial<Record<ItemNeed, ItemPick[]>>;
  summary: string;
}

type FactsMap = Record<string, { tags?: string[]; abilities?: { slot: string; description?: string }[] }>;
const FACTS = (DD as unknown as { champions: FactsMap }).champions;

const HEAL_RE = /\bheals?\b|\bhealing\b|restores? (?:\w+ ){0,4}health|life ?steal|omnivamp|drains? (?:\w+ ){0,3}health/i;
const SHIELD_RE = /\bshields?\b|\bshielding\b/i;
const HARD_CC_RE = /\b(?:stuns?|stunned|roots?|rooted|suppress(?:es|ed)?|knock(?:s|ed)?\s*(?:up|airborne|back|aside)|taunts?|taunted|fears?|feared|charms?|charmed|airborne|petrif(?:y|ies|ied)|banish(?:es|ed)?)\b/i;

function factsFor(id: string) {
  const n = normalizeId(id);
  return FACTS[id] ?? FACTS[n] ?? Object.entries(FACTS).find(([k]) => normalizeId(k) === n)?.[1];
}

export interface EnemyTraits {
  healers: { id: string; slots: number }[];
  shielders: { id: string; slots: number }[];
  tanks: string[];
  assassins: string[];
  physical: number; magic: number; // cantidad de rivales de cada estilo principal
  hardCc: string[];
  size: number;
}

/** Rasgos del equipo rival, leídos del kit oficial y de las capacidades verificadas. */
export function enemyTraits(enemyIds: string[]): EnemyTraits {
  const t: EnemyTraits = { healers: [], shielders: [], tanks: [], assassins: [], physical: 0, magic: 0, hardCc: [], size: 0 };
  for (const id of enemyIds.filter(Boolean)) {
    t.size++;
    const f = factsFor(id);
    const text = (f?.abilities ?? []).map((a) => a.description ?? '');
    const heal = text.filter((d) => HEAL_RE.test(d)).length;
    const sh = text.filter((d) => SHIELD_RE.test(d) && !/spell shield/i.test(d)).length;
    if (heal) t.healers.push({ id, slots: heal });
    if (sh) t.shielders.push({ id, slots: sh });
    const cap = getChampionCapabilities(id);
    const tags = f?.tags ?? [];
    if (tags.includes('Tank') || cap.utility.inflatedResistancesTank) t.tanks.push(id);
    if (tags.includes('Assassin')) t.assassins.push(id);
    const style = cap.damageProfile.primaryStyle;
    if (style === 'PHYSICAL') t.physical++; else if (style === 'MAGIC') t.magic++; else { t.physical += 0.5; t.magic += 0.5; }
    const c = cap.crowdControl;
    const kinds = [c.hasKnockup, c.hasSuppression, c.hasHook, c.hasWallStun, c.hasPerimeterStun, c.hasBanishToRealm, c.hasSilence, c.hasPointAndClickCC].filter(Boolean).length;
    const textHardCc = text.filter((d) => HARD_CC_RE.test(d)).length;
    if (kinds >= 2 || c.hasSuppression || (kinds >= 1 && textHardCc >= 1) || textHardCc >= 2) t.hardCc.push(id);
  }
  return t;
}

const NEED_ORDER: ItemNeed[] = ['ANTI_HEAL', 'ARMOR_PEN', 'MAGIC_PEN', 'ANTI_SHIELD', 'ARMOR', 'MAGIC_RESIST', 'ANTI_CC'];

export interface ComputeNeedsOptions {
  /** Perfil funcional observado; cuando es UTILITY_TANK no se exige penetración anti-tanque salvo evidencia histórica. */
  playstyle?: ChampionPlaystyle;
  /** true cuando el campeón realmente compra penetración porcentual en su historial. */
  hasHistoricalArmorPen?: boolean;
  hasHistoricalMagicPen?: boolean;
}

/** Necesidades de la partida con su peso (0..1) y razón con procedencia. */
export function computeNeeds(
  ownDamage: 'PHYSICAL' | 'MAGIC' | 'MIXED',
  tr: EnemyTraits,
  opts?: ComputeNeedsOptions,
): NeedReport[] {
  const out: NeedReport[] = [];
  const healScore = tr.healers.reduce((a, h) => a + (h.slots >= 2 ? 1 : 0.5), 0);
  if (healScore >= 1) out.push({ need: 'ANTI_HEAL', weight: Math.min(1, healScore / 2.5), provenance: 'DATA', champions: tr.healers.map((h) => h.id),
    reason: `Curación en el kit de ${tr.healers.map((h) => h.id).join(', ')} (habilidades que curan según Data Dragon).` });
  const shieldScore = tr.shielders.reduce((a, h) => a + (h.slots >= 2 ? 1 : 0.5), 0);
  if (shieldScore >= 2) out.push({ need: 'ANTI_SHIELD', weight: Math.min(1, shieldScore / 4), provenance: 'DATA', champions: tr.shielders.map((h) => h.id),
    reason: `Varios escudos en el equipo rival (${tr.shielders.map((h) => h.id).join(', ')}).` });
  if (tr.tanks.length >= 2) {
    const w = Math.min(1, tr.tanks.length / 3);
    const isUtilTank = opts?.playstyle === 'UTILITY_TANK';
    if (ownDamage !== 'MAGIC' && (!isUtilTank || opts?.hasHistoricalArmorPen)) {
      out.push({ need: 'ARMOR_PEN', weight: w, provenance: 'READING', champions: tr.tanks,
        reason: `${tr.tanks.length} rivales de frontline (${tr.tanks.join(', ')}): la penetración de armadura porcentual rinde más que el daño bruto.` });
    }
    if (ownDamage !== 'PHYSICAL' && (!isUtilTank || opts?.hasHistoricalMagicPen)) {
      out.push({ need: 'MAGIC_PEN', weight: w, provenance: 'READING', champions: tr.tanks,
        reason: `${tr.tanks.length} rivales de frontline (${tr.tanks.join(', ')}): la penetración mágica porcentual rinde más que el daño bruto.` });
    }
  }
  const total = tr.physical + tr.magic;
  if (total >= 3) {
    const threat = Math.min(1, 0.45 + tr.assassins.length * 0.2);
    if (tr.physical / total >= 0.6) out.push({ need: 'ARMOR', weight: Math.min(1, (tr.physical / total) * threat + 0.15), provenance: 'DATA', champions: [], reason: `El daño rival es sobre todo físico (${tr.physical} de ${tr.size} campeones; perfil de daño verificado).` });
    if (tr.magic / total >= 0.6) out.push({ need: 'MAGIC_RESIST', weight: Math.min(1, (tr.magic / total) * threat + 0.15), provenance: 'DATA', champions: [], reason: `El daño rival es sobre todo mágico (${tr.magic} de ${tr.size} campeones; perfil de daño verificado).` });
  }
  if (tr.hardCc.length >= 3) out.push({ need: 'ANTI_CC', weight: Math.min(1, tr.hardCc.length / 4), provenance: 'DATA', champions: tr.hardCc, reason: `Mucho control duro rival (${tr.hardCc.join(', ')}).` });
  return out.sort((a, b) => b.weight - a.weight || NEED_ORDER.indexOf(a.need) - NEED_ORDER.indexOf(b.need));
}

export interface BuildAdviceOptions {
  /** Build histórica ya resuelta; si se omite se consulta `resolveBuildSource(championId, role)`. */
  build?: CompactBuild | null;
  isFallbackToPrimary?: boolean;
  lowSample?: boolean;
}

const shrunkWr = (n: number, w: number, k = 25) => (w + 0.5 * k) / (n + k);

export function buildAdvice(
  championId: string,
  role: Role,
  enemyIds: string[],
  catalog: ItemCatalog,
  opts?: BuildAdviceOptions,
): BuildAdvice {
  const byId = new Map(catalog.items.map((it) => [it.id, it]));
  let build: CompactBuild | null = null;
  let isFallbackToPrimary = false;
  let lowSample = false;
  if (opts && opts.build !== undefined) {
    build = opts.build;
    isFallbackToPrimary = Boolean(opts.isFallbackToPrimary);
    lowSample = Boolean(opts.lowSample);
  } else {
    const src = resolveBuildSource(championId, role, undefined, undefined, catalog);
    build = src.build;
    isFallbackToPrimary = src.isFallbackToPrimary;
    lowSample = src.lowSample;
  }

  const profile = resolveChampionBuildProfile(championId, build, byId, { isFallbackToPrimary, lowSample });
  const own = profile.damageProfile;

  // Historial individual por ítem dentro del campeón+rol (incluye componentes situacionales reales).
  const ladderStats = new Map<string, { n: number; w: number }>();
  let hasHistoricalArmorPen = false;
  let hasHistoricalMagicPen = false;
  if (build && build.n > 0) {
    for (const [id, n, w] of build.items) {
      const key = String(id);
      ladderStats.set(key, { n, w });
      const it = byId.get(key);
      if (!it) continue;
      const cls = classifyItem(it);
      if (!cls.completed) continue;
      if (cls.properties.includes('ARMOR_PEN_PCT') && n / build.n >= 0.03) hasHistoricalArmorPen = true;
      if (cls.properties.includes('MAGIC_PEN_PCT') && n / build.n >= 0.03) hasHistoricalMagicPen = true;
    }
  }

  const tr = enemyTraits(enemyIds);
  const needs = computeNeeds(own, tr, {
    playstyle: profile.playstyle,
    hasHistoricalArmorPen,
    hasHistoricalMagicPen,
  });

  const completedPool = eligibleCompletedItems(catalog);
  const componentPool = eligibleSituationalComponents(catalog);
  const allEligible = [...completedPool, ...componentPool];

  const alternatives: Partial<Record<ItemNeed, ItemPick[]>> = {};
  const uncoveredNeeds: ItemNeed[] = [];

  for (const n of needs) {
    const matching = allEligible.filter((x) => x.cls.needs.includes(n.need));
    // Separación estricta: primero candidatos con historial real; solo si no hay ninguno se evalúan teóricos compatibles.
    const historical = matching.filter((x) => {
      const st = ladderStats.get(x.it.id);
      return Boolean(st && st.n > 0 && build && build.n > 0);
    });

    const rankedHistorical = historical
      .map((x) => {
        const st = ladderStats.get(x.it.id)!;
        const pr = st.n / build!.n;
        const wr = shrunkWr(st.n, st.w);
        const extra = x.cls.needs.filter((k) => k !== n.need && needs.some((m) => m.need === k)).length;
        const fit = semanticNeedFitScore(x.cls, n.need, profile);
        // Prioriza soporte real (pickRate), ajuste suave de winrate y adecuación semántica.
        const score = 100 + pr * 60 + (wr - 0.5) * 40 + fit * 0.4 + extra * 8 - (x.cls.situationalComponent ? 2 : 0);
        const evidence = buildItemEvidence({
          build,
          itemGamesWeighted: st.n,
          itemWinsWeighted: st.w,
          provenance: 'LADDER_HISTORY',
          isFallbackToPrimary,
        });
        return { it: x.it, cls: x.cls, score, evidence };
      })
      .sort((a, b) => b.score - a.score || a.it.name.localeCompare(b.it.name));

    let chosen = rankedHistorical;
    if (chosen.length === 0) {
      // Sin historial específico: solo candidatos teóricamente compatibles con el perfil funcional.
      const theoretical = matching
        .filter((x) => theoreticalItemFitsProfile(x.cls, profile))
        .map((x) => {
          const extra = x.cls.needs.filter((k) => k !== n.need && needs.some((m) => m.need === k)).length;
          const fit = semanticNeedFitScore(x.cls, n.need, profile);
          // Para anti-curación en utilidad/tanque sin historial, preferir componente barato (800g) o ítem defensivo antes que carry AP/AD.
          const compBonus = n.need === 'ANTI_HEAL' && profile.playstyle === 'UTILITY_TANK' && x.cls.situationalComponent ? 12 : 0;
          const score = n.weight * 30 + fit + extra * 8 + compBonus - (x.it.goldTotal / 10000);
          const evidence = buildItemEvidence({
            build,
            itemGamesWeighted: 0,
            itemWinsWeighted: 0,
            provenance: 'THEORETICAL',
            isFallbackToPrimary,
          });
          return { it: x.it, cls: x.cls, score, evidence };
        })
        .sort((a, b) => b.score - a.score || a.it.name.localeCompare(b.it.name));
      chosen = theoretical;
    }

    if (chosen.length === 0) {
      uncoveredNeeds.push(n.need);
      alternatives[n.need] = [];
      continue;
    }

    alternatives[n.need] = chosen.slice(0, 3).map(({ it, cls, score, evidence }) => ({
      id: it.id,
      name: it.name,
      need: n.need,
      score: Math.round(score),
      goldTotal: it.goldTotal,
      why: n.reason,
      ...(cls.situationalComponent ? { isComponent: true } : {}),
      evidence,
    }));
  }

  const seen = new Set<string>();
  const usedGroups = new Set<string>();
  const picks: ItemPick[] = [];
  for (const n of needs) {
    const first = (alternatives[n.need] ?? []).find((p) => {
      if (seen.has(p.id)) return false;
      const info = byId.get(p.id);
      const grp = info ? itemExclusiveGroup(info) : null;
      return !(grp && usedGroups.has(grp));
    });
    if (first) {
      seen.add(first.id);
      const info = byId.get(first.id);
      const grp = info ? itemExclusiveGroup(info) : null;
      if (grp) usedGroups.add(grp);
      picks.push(first);
    }
  }

  const summary = needs.length === 0
    ? 'Sin necesidades marcadas contra este equipo: usa tu build estándar.'
    : `Prioridades: ${needs.slice(0, 3).map((n) => n.need).join(' > ')}.`;

  return {
    champion: championId,
    role,
    patch: catalog.version,
    ownDamage: own,
    profile,
    champRoleGamesWeighted: build ? Math.round(build.n) : 0,
    champRoleGamesRaw: build?.raw ?? null,
    needs,
    uncoveredNeeds,
    picks,
    alternatives,
    summary,
  };
}
