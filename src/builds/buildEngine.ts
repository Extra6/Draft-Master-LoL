/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Núcleo compartido para recomendaciones de builds:
 *  - Perfil funcional del campeón a partir de TODOS los ítems completados (sin descartar utilidad/tanque).
 *  - Procedencia y soporte estadístico explícitos por ítem (evita confundir `n` de rol con soporte del ítem).
 *  - Compatibilidad semántica para candidatos teóricos (nunca prohíbe ítems respaldados por historial).
 */
import type { CompactBuild } from '../ladder/builds';
import type { ItemInfo } from './itemCatalog';
import { getChampionCapabilities } from '../utils/championCapabilities';
import { classifyItem, type ItemClass, type ItemNeed, type ItemProperty } from './itemSemantics';

export type EvidenceProvenance = 'LADDER_HISTORY' | 'CONTEXT_LIFT' | 'THEORETICAL';
export type EvidenceSpecificity = 'ITEM_IN_CHAMP_ROLE' | 'ITEM_IN_CONTEXT' | 'ROLE_FALLBACK_ITEM' | 'THEORETICAL';
export type EvidenceUncertainty = 'LOW' | 'MEDIUM' | 'HIGH';

export interface ItemEvidence {
  provenance: EvidenceProvenance;
  specificity: EvidenceSpecificity;
  uncertainty: EvidenceUncertainty;
  /** Partidas ponderadas del campeón+rol en la muestra fuente (0 si no hay build fuente). */
  champRoleGamesWeighted: number;
  /** Partidas reales sin ponderar del campeón+rol (null si no está disponible). */
  champRoleGamesRaw: number | null;
  /** Partidas ponderadas en las que apareció ESTE ítem (0 si es teórico / ausente). */
  itemGamesWeighted: number;
  /** Pick rate en porcentaje (0..100) sobre `b.n`, o null si no tiene soporte individual. */
  pickRate: number | null;
  /** Winrate en porcentaje (0..100) del ítem, o null si no tiene soporte individual. */
  winRate: number | null;
  /** Ventana de parches presentes en la build fuente. */
  patchWindow: string[];
  /** Partidas reales del contexto (solo si `provenance === 'CONTEXT_LIFT'`). */
  contextRaw?: number;
}

export type ChampionPlaystyle = 'OFFENSIVE_PHYSICAL' | 'OFFENSIVE_MAGIC' | 'OFFENSIVE_MIXED' | 'UTILITY_TANK';

export interface ChampionBuildProfile {
  /** Estilo de daño para compatibilidad general (siempre incluye soporte/tanque en los ratios). */
  damageProfile: 'PHYSICAL' | 'MAGIC' | 'MIXED';
  /** Estilo funcional dominante observado en compras reales (o estimado si no hay historial). */
  playstyle: ChampionPlaystyle;
  /** Fracción del volumen de ítems completados que aporta principalmente daño físico (0..1). */
  physicalShare: number;
  /** Fracción del volumen de ítems completados que aporta principalmente daño mágico (0..1). */
  magicShare: number;
  /** Fracción del volumen de ítems completados que es utilidad/soporte o tanque (0..1). */
  utilityTankShare: number;
  /** Indica si el perfil proviene de compras reales en el ladder o de capabilities como respaldo. */
  source: 'LADDER_ITEMS' | 'CAPABILITIES_FALLBACK';
  uncertainty: EvidenceUncertainty;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function buildPatchWindow(build?: CompactBuild | null): string[] {
  if (!build?.patches) return [];
  return Object.keys(build.patches).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/**
 * Infiere el perfil funcional del campeón considerando TODOS los ítems completados de `b.items`
 * (incluidos los de `offense === 'NONE'` y soporte/tanque). Sin listas de campeones ni prohibiciones por rol.
 */
export function resolveChampionBuildProfile(
  championId: string,
  build: CompactBuild | null | undefined,
  byId: Map<string, ItemInfo>,
  opts?: { isFallbackToPrimary?: boolean; lowSample?: boolean },
): ChampionBuildProfile {
  const capStyle = getChampionCapabilities(championId).damageProfile.primaryStyle;
  const fallbackDamage: 'PHYSICAL' | 'MAGIC' | 'MIXED' = capStyle === 'PHYSICAL' ? 'PHYSICAL' : capStyle === 'MAGIC' ? 'MAGIC' : 'MIXED';

  if (build && Array.isArray(build.items) && build.items.length > 0) {
    let phys = 0;
    let mag = 0;
    let utilTank = 0;
    // Ítems tanque/utilidad que SÍ infligen daño (p. ej. Titanic Hydra, Dusk and Dawn): no cambian el estilo de juego,
    // pero evidencian de qué tipo es el daño del campeón cuando los ítems puramente ofensivos son pocos.
    let tankPhys = 0;
    let tankMag = 0;
    for (const [id, n] of build.items) {
      const it = byId.get(String(id));
      if (!it) continue;
      const cls = classifyItem(it);
      if (!cls.completed) continue;
      if (cls.isSupportOrTank) {
        utilTank += n;
        if (cls.offense === 'PHYSICAL') tankPhys += n;
        else if (cls.offense === 'MAGIC') tankMag += n;
        else if (cls.offense === 'HYBRID') { tankPhys += n * 0.5; tankMag += n * 0.5; }
      } else if (cls.offense === 'HYBRID') {
        phys += n * 0.5;
        mag += n * 0.5;
      } else if (cls.offense === 'PHYSICAL') {
        phys += n;
      } else if (cls.offense === 'MAGIC') {
        mag += n;
      } else {
        // Ítem ofensivo sin AD/AP plano (p. ej. Zeal: velocidad de ataque + crítico).
        phys += n;
      }
    }
    const total = phys + mag + utilTank;
    if (total > 0) {
      const physicalShare = phys / total;
      const magicShare = mag / total;
      const utilityTankShare = utilTank / total;
      const damageSum = phys + mag;
      // Solo clasifica como puramente ofensivo si el volumen de daño no está dominado por utilidad/tanque.
      let playstyle: ChampionPlaystyle;
      if (utilityTankShare >= 0.6) {
        playstyle = 'UTILITY_TANK';
      } else if (damageSum === 0) {
        playstyle = 'UTILITY_TANK';
      } else {
        const magOfDmg = mag / damageSum;
        playstyle = magOfDmg >= 0.65 ? 'OFFENSIVE_MAGIC' : magOfDmg <= 0.35 ? 'OFFENSIVE_PHYSICAL' : 'OFFENSIVE_MIXED';
      }

      // damageProfile se calcula sobre ítems de daño cuando tienen masa relevante (>=40%), si no usa capabilities.
      let damageProfile: 'PHYSICAL' | 'MAGIC' | 'MIXED';
      if (damageSum / total >= 0.4) {
        const magOfDmg = mag / damageSum;
        damageProfile = magOfDmg >= 0.65 ? 'MAGIC' : magOfDmg <= 0.35 ? 'PHYSICAL' : 'MIXED';
      } else if (phys + mag + tankPhys + tankMag > 0 && (tankPhys + tankMag) / total >= 0.2) {
        // Poca masa ofensiva pura: se usa el tipo de daño de los ítems tanque que infligen daño antes que las capacidades teóricas.
        const p = phys + tankPhys;
        const m = mag + tankMag;
        const magOfDmg = m / (p + m);
        const fromItems: 'PHYSICAL' | 'MAGIC' | 'MIXED' = magOfDmg >= 0.65 ? 'MAGIC' : magOfDmg <= 0.35 ? 'PHYSICAL' : 'MIXED';
        // Si los ítems y el kit apuntan a canales distintos y el kit inflige ambos tipos, el daño es genuinamente mixto.
        const dp = getChampionCapabilities(championId).damageProfile;
        damageProfile = fromItems !== fallbackDamage && dp.dealsPhysical && dp.dealsMagic ? 'MIXED' : fromItems;
      } else {
        damageProfile = fallbackDamage;
      }

      const uncertainty: EvidenceUncertainty = opts?.isFallbackToPrimary || opts?.lowSample || build.n < 30
        ? 'HIGH'
        : damageSum / total >= 0.25 && damageSum / total < 0.45
          ? 'MEDIUM'
          : 'LOW';

      return {
        damageProfile,
        playstyle,
        physicalShare: Math.round(physicalShare * 1000) / 1000,
        magicShare: Math.round(magicShare * 1000) / 1000,
        utilityTankShare: Math.round(utilityTankShare * 1000) / 1000,
        source: 'LADDER_ITEMS',
        uncertainty,
      };
    }
  }

  return {
    damageProfile: fallbackDamage,
    playstyle: fallbackDamage === 'PHYSICAL' ? 'OFFENSIVE_PHYSICAL' : fallbackDamage === 'MAGIC' ? 'OFFENSIVE_MAGIC' : 'OFFENSIVE_MIXED',
    physicalShare: fallbackDamage === 'PHYSICAL' ? 1 : fallbackDamage === 'MIXED' ? 0.5 : 0,
    magicShare: fallbackDamage === 'MAGIC' ? 1 : fallbackDamage === 'MIXED' ? 0.5 : 0,
    utilityTankShare: 0,
    source: 'CAPABILITIES_FALLBACK',
    uncertainty: 'HIGH',
  };
}

/**
 * Crea la procedencia verificable de un ítem concreto. Nunca asigna el `n` total del rol
 * como si fuera soporte individual de un ítem teórico.
 */
export function buildItemEvidence(params: {
  build: CompactBuild | null | undefined;
  itemGamesWeighted: number;
  itemWinsWeighted: number;
  provenance: EvidenceProvenance;
  isFallbackToPrimary?: boolean;
  contextRaw?: number;
  inBaseBuild?: boolean;
}): ItemEvidence {
  const { build, itemGamesWeighted, itemWinsWeighted, provenance, isFallbackToPrimary, contextRaw, inBaseBuild = true } = params;
  const champN = build?.n ?? 0;
  const champRaw = build?.raw ?? null;
  const patchWindow = buildPatchWindow(build);

  if (provenance === 'THEORETICAL' || !build || champN <= 0 || itemGamesWeighted <= 0) {
    return {
      provenance: provenance === 'CONTEXT_LIFT' ? 'CONTEXT_LIFT' : 'THEORETICAL',
      specificity: provenance === 'CONTEXT_LIFT' ? 'ITEM_IN_CONTEXT' : 'THEORETICAL',
      uncertainty: 'HIGH',
      champRoleGamesWeighted: Math.round(champN),
      champRoleGamesRaw: champRaw,
      itemGamesWeighted: Math.round(itemGamesWeighted),
      pickRate: null,
      winRate: null,
      patchWindow,
      ...(contextRaw !== undefined ? { contextRaw } : {}),
    };
  }

  const pickRate = inBaseBuild ? r1((itemGamesWeighted / champN) * 100) : null;
  const winRate = itemGamesWeighted > 0 ? r1((itemWinsWeighted / itemGamesWeighted) * 100) : null;
  const specificity: EvidenceSpecificity = provenance === 'CONTEXT_LIFT'
    ? 'ITEM_IN_CONTEXT'
    : isFallbackToPrimary
      ? 'ROLE_FALLBACK_ITEM'
      : 'ITEM_IN_CHAMP_ROLE';

  const uncertainty: EvidenceUncertainty = isFallbackToPrimary || itemGamesWeighted < 15 || (pickRate !== null && pickRate < 5)
    ? 'HIGH'
    : itemGamesWeighted < 40 || (pickRate !== null && pickRate < 10)
      ? 'MEDIUM'
      : 'LOW';

  return {
    provenance,
    specificity,
    uncertainty,
    champRoleGamesWeighted: Math.round(champN),
    champRoleGamesRaw: champRaw,
    itemGamesWeighted: Math.round(itemGamesWeighted),
    pickRate,
    winRate,
    patchWindow,
    ...(contextRaw !== undefined ? { contextRaw } : {}),
  };
}

/**
 * Compatibilidad suave para candidatos **teóricos** (sin soporte en `b.items`).
 * Nunca se aplica para prohibir ítems que el campeón realmente compra en el historial.
 */
export function theoreticalItemFitsProfile(cls: ItemClass, profile: ChampionBuildProfile): boolean {
  if (profile.playstyle === 'UTILITY_TANK') {
    // A compradores de utilidad/tanque sin historial de ese ítem no se les inventan ítems de carry puro.
    if (cls.isSupportOrTank || cls.offense === 'NONE') return true;
    // Componentes anti-curación (Oblivion Orb / Bramble / Executioner): solo si coinciden con el tipo de daño o son defensivos.
    if (cls.situationalComponent) {
      if (profile.damageProfile === 'MAGIC' && cls.offense === 'PHYSICAL') return false;
      if (profile.damageProfile === 'PHYSICAL' && cls.offense === 'MAGIC') return false;
      return true;
    }
    return false;
  }

  // Perfil ofensivo (PHYSICAL / MAGIC / MIXED): coincide con tipo de daño y evita ítems puros de aura/soporte.
  if (profile.damageProfile === 'PHYSICAL' && cls.offense === 'MAGIC') return false;
  if (profile.damageProfile === 'MAGIC' && cls.offense === 'PHYSICAL') return false;
  if (cls.properties.includes('UTILITY') && cls.offense === 'NONE') return false;
  return true;
}

/** Score de adecuación semántica para desempatar entre candidatos de la misma necesidad y mismo nivel de evidencia. */
export function semanticNeedFitScore(cls: ItemClass, need: ItemNeed, profile: ChampionBuildProfile): number {
  let s = 0;
  const has = (p: ItemProperty) => cls.properties.includes(p);

  if (need === 'MAGIC_PEN' && has('MAGIC_PEN_PCT')) s += 20;
  if (need === 'ARMOR_PEN' && has('ARMOR_PEN_PCT')) s += 20;
  if (need === 'ANTI_HEAL' && has('ANTI_HEAL')) s += 15;
  if (need === 'ANTI_SHIELD' && has('ANTI_SHIELD')) s += 15;
  if (need === 'ARMOR' && has('ARMOR')) s += 12;
  if (need === 'MAGIC_RESIST' && has('MAGIC_RESIST')) s += 12;
  if (need === 'ANTI_CC' && has('ANTI_CC')) s += 12;

  if (profile.playstyle === 'UTILITY_TANK') {
    if (cls.isSupportOrTank) s += 14;
    if (has('UTILITY')) s += 6;
    if (has('SURVIVABILITY')) s += 6;
  } else {
    if (cls.offense === profile.damageProfile) s += 10;
    if (profile.damageProfile === 'MIXED' && cls.offense !== 'NONE') s += 6;
    if (has('SURVIVABILITY') && (need === 'ARMOR' || need === 'MAGIC_RESIST')) s += 6;
  }

  return s;
}
