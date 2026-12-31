/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Clasificación semántica de objetos a partir de estadísticas estructuradas y descripción vigente
 * de Data Dragon (ignora `plaintext` obsoleto). Sin nombres de campeones ni listas de exclusión por rol.
 */
import type { ItemCatalog, ItemInfo } from './itemCatalog';

export type ItemNeed = 'ANTI_HEAL' | 'ANTI_SHIELD' | 'ARMOR' | 'MAGIC_RESIST' | 'ARMOR_PEN' | 'MAGIC_PEN' | 'ANTI_CC';

export type ItemProperty =
  | 'MAGIC_PEN_FLAT'
  | 'MAGIC_PEN_PCT'
  | 'LETHALITY'
  | 'ARMOR_PEN_PCT'
  | 'ANTI_HEAL'
  | 'ANTI_SHIELD'
  | 'ARMOR'
  | 'MAGIC_RESIST'
  | 'ANTI_CC'
  | 'UTILITY'
  | 'SURVIVABILITY'
  | 'DAMAGE_BURST';

export type ItemOffense = 'PHYSICAL' | 'MAGIC' | 'HYBRID' | 'NONE';

export interface ItemClass {
  needs: ItemNeed[];
  properties: ItemProperty[];
  offense: ItemOffense;
  completed: boolean;
  /** Componente situacional de utilidad táctica (ej. Oblivion Orb, Bramble Vest, Executioner's Calling). */
  situationalComponent: boolean;
  /** true cuando el ítem aporta principalmente utilidad/soporte o durabilidad frente a daño directo. */
  isSupportOrTank: boolean;
}

const stripHtml = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// Anti-curación: Data Dragon 16.x usa "Grievous Wounds" en títulos y "40% Wounds" en pasivas (Thornmail, Chempunk).
const ANTI_HEAL_RE = /\bgrievous wounds\b|\b\d+(?:\.\d+)?%\s+wounds\b/i;

// Anti-escudos: solo reducción real de escudos rivales; evita confundir escudos propios (Lifeline) o Spell Shield.
const ANTI_SHIELD_RE = /\bshield reaver\b|\b(?:reduces?|weakens?)\s+(?:the\s+\w+\s+of\s+)?(?:their\s+|enemy\s+)?shields?\b|\bshields?\s+(?:they gain|on them)\b/i;

// Penetración mágica porcentual vs plana (evita confundir Stormsurge/Shadowflame con Void Staff/Cryptbloom/Bloodletter).
const MAGIC_PEN_PCT_RE = /\b\d+(?:\.\d+)?%\s+(?:armor penetration(?:\s+and)?\s+)?magic penetration\b|\breduces?\s+(?:their|the target'?s?)\s+magic resist(?:ance)?\s+by\s+\d+(?:\.\d+)?%/i;
const MAGIC_PEN_FLAT_RE = /(?<![%\d.])\b\d+\s+magic penetration\b/i;

// Penetración de armadura porcentual vs letalidad plana.
const ARMOR_PEN_PCT_RE = /\b\d+(?:\.\d+)?%\s+armor penetration\b|\breduces?\s+(?:their|the target'?s?)\s+armor\s+by\s+\d+(?:\.\d+)?%/i;
const LETHALITY_RE = /\blethality\b/i;

// Anti-CC (tenacidad o limpieza de control).
const ANTI_CC_RE = /\btenacity\b|\bcleanses?\b|removes?\s+all\s+(?:crowd|cc)/i;

// Utilidad (soporte/aura/curación-escudo a aliados/regeneración de maná).
const UTILITY_RE = /heal and shield power|base mana regen|nearby allies|healing or shielding an ally|grants? you both|ally a\b.*\bshield/i;

// Bursts y efectos de daño explosivo.
const BURST_RE = /\bsquall\b|\bcinderbloom\b|executes?\s+champions|within\s+\d+(?:\.\d+)?s\s+applies|critical strike chance/i;

/**
 * Clasifica un ítem exclusivamente por sus estadísticas estructuradas y su `description` vigente.
 * No usa `plaintext` porque Data Dragon mantiene textos obsoletos (p. ej. Staff of Flowing Water).
 */
export function classifyItem(it: ItemInfo): ItemClass {
  const mainText = stripHtml(it.description ?? '');
  const s = it.stats ?? {};
  const properties: ItemProperty[] = [];
  const needs: ItemNeed[] = [];

  const hasAntiHeal = ANTI_HEAL_RE.test(mainText);
  if (hasAntiHeal) {
    properties.push('ANTI_HEAL');
    needs.push('ANTI_HEAL');
  }

  const hasAntiShield = !/spell shield/i.test(mainText) && ANTI_SHIELD_RE.test(mainText);
  if (hasAntiShield) {
    properties.push('ANTI_SHIELD');
    needs.push('ANTI_SHIELD');
  }

  const armor = s.FlatArmorMod ?? 0;
  const mr = s.FlatSpellBlockMod ?? 0;
  const hp = s.FlatHPPoolMod ?? 0;
  const ad = s.FlatPhysicalDamageMod ?? 0;
  const ap = s.FlatMagicDamageMod ?? 0;

  if (armor >= 30) {
    properties.push('ARMOR');
    needs.push('ARMOR');
  }
  if (mr >= 30) {
    properties.push('MAGIC_RESIST');
    needs.push('MAGIC_RESIST');
  }

  const hasMagicPenPct = MAGIC_PEN_PCT_RE.test(mainText);
  const hasMagicPenFlat = !hasMagicPenPct && MAGIC_PEN_FLAT_RE.test(mainText)
    || (hasMagicPenPct && /(?<![%\d.])\b\d+\s+magic penetration\b/i.test(mainText));
  if (hasMagicPenPct) {
    properties.push('MAGIC_PEN_PCT');
    needs.push('MAGIC_PEN');
  }
  if (hasMagicPenFlat) {
    properties.push('MAGIC_PEN_FLAT');
  }

  const hasArmorPenPct = ARMOR_PEN_PCT_RE.test(mainText);
  const hasLethality = LETHALITY_RE.test(mainText);
  if (hasArmorPenPct) {
    properties.push('ARMOR_PEN_PCT');
    needs.push('ARMOR_PEN');
  }
  if (hasLethality) {
    properties.push('LETHALITY');
  }

  if (ANTI_CC_RE.test(mainText)) {
    properties.push('ANTI_CC');
    needs.push('ANTI_CC');
  }

  const hasUtility = UTILITY_RE.test(mainText) || it.tags.includes('Aura');
  if (hasUtility) properties.push('UTILITY');

  const hasSurvivability = hp >= 200 || armor >= 25 || mr >= 25 || /\blifeline\b|\bspell shield\b|\bstasis\b/i.test(mainText);
  if (hasSurvivability) properties.push('SURVIVABILITY');

  // Stasis/revivir (Zhonya's, Guardian Angel) son defensivos aunque lleven AP/AD planos: no son "burst".
  const defensiveActive = /\bstasis\b|\brevive/i.test(mainText);
  const hasBurst = hasMagicPenFlat || hasLethality || BURST_RE.test(mainText) || (!defensiveActive && (ap >= 80 || ad >= 50));
  if (hasBurst) properties.push('DAMAGE_BURST');

  const isPhys = ad > 0 || hasLethality || hasArmorPenPct;
  const isMag = ap > 0 || hasMagicPenPct || hasMagicPenFlat;
  const offense: ItemOffense = isPhys && isMag
    ? 'HYBRID'
    : isPhys
      ? 'PHYSICAL'
      : isMag
        ? 'MAGIC'
        : 'NONE';

  // Ítems de velocidad de ataque / crítico (Runaan's, RFC, PD) son ofensivos, no utilidad/tanque.
  const isMarksmanCritAs = (s.PercentAttackSpeedMod ?? 0) >= 0.2 || (s.FlatCritChanceMod ?? 0) > 0;
  // Un ítem de utilidad/soporte o tanque: no tiene foco ofensivo puro, o prioriza HP/resistencias/aura sobre AD/AP.
  const isSupportOrTank = !isMarksmanCritAs && (
    offense === 'NONE'
    || (hasUtility && ap <= 65 && ad === 0)
    || ((armor >= 30 || mr >= 30 || hp >= 300) && ap <= 40 && ad <= 40 && !hasLethality && !hasMagicPenFlat && !hasMagicPenPct && !hasArmorPenPct)
  );

  const notSpecialSlot = !it.tags.includes('Boots') && !it.tags.includes('Consumable') && !it.tags.includes('Trinket') && !it.tags.includes('Jungle');
  const completed = it.purchasable && it.onSummonersRift && it.goldTotal >= 2200 && it.into.length === 0 && notSpecialSlot;
  const situationalComponent = it.purchasable && it.onSummonersRift && it.goldTotal >= 450 && it.goldTotal < 2200 && it.into.length > 0 && notSpecialSlot && hasAntiHeal;

  return { needs, properties, offense, completed, situationalComponent, isSupportOrTank };
}

/**
 * Grupo excluyente o de pasiva única no acumulable de un ítem (derivado de su texto oficial DDragon).
 * Permite evitar recomendaciones imposibles/redundantes (ej. LDR + Mortal Reminder, Maw + Sterak, Sunfire + Hollow Radiance).
 */
export function itemExclusiveGroup(it: ItemInfo): string | null {
  const desc = stripHtml(it.description).toLowerCase();
  const name = it.name.toLowerCase();
  if (it.tags.includes('Boots')) return 'BOOTS';
  if (/\blifeline\b/.test(desc)) return 'LIFELINE';
  if (/%?\s*armor penetration/.test(desc) && (name.includes('lord dominik') || name.includes('mortal reminder') || name.includes('serylda') || name.includes('terminus') || /last whisper/.test(desc))) return 'ARMOR_PEN_PCT';
  if (/%?\s*magic penetration/.test(desc) && (name.includes('void staff') || name.includes('cryptbloom') || /\bblight\b/.test(desc))) return 'MAGIC_PEN_PCT';
  if (/\bmanaflow\b|\bawe\b/.test(desc) || name.includes('archangel') || name.includes('manamune') || name.includes('fimbulwinter') || name.includes('muramana') || name.includes('seraph')) return 'TEAR';
  if (/\bcleave\b/.test(desc) && (name.includes('hydra') || name.includes('tiamat'))) return 'HYDRA';
  if (/\bimmolate\b/.test(desc) && (name.includes('sunfire') || name.includes('hollow radiance') || name.includes('bami'))) return 'IMMOLATE';
  if (/\bspellblade\b/.test(desc)) return 'SPELLBLADE';
  return null;
}

/**
 * Deduplica variantes con el mismo nombre dentro de un catálogo elegible, prefiriendo la entrada
 * con soporte estándar multi-mapa (`maps['453'] === true` / `maps['12'] === true`) o ID numérico menor.
 */
function dedupeByCanonicalName(items: ItemInfo[]): ItemInfo[] {
  const rank = (it: ItemInfo) => (it.maps?.['453'] === true ? 2 : 0) + (it.maps?.['12'] === true ? 1 : 0);
  const byName = new Map<string, ItemInfo>();
  for (const it of items) {
    const key = it.name.trim().toLowerCase();
    const prev = byName.get(key);
    if (!prev) {
      byName.set(key, it);
      continue;
    }
    const dr = rank(it) - rank(prev);
    if (dr > 0 || (dr === 0 && Number(it.id) < Number(prev.id))) {
      byName.set(key, it);
    }
  }
  return [...byName.values()];
}

/** Ítems completados elegibles de Summoner's Rift, deduplicados por nombre canónico. */
export function eligibleCompletedItems(catalog: ItemCatalog): { it: ItemInfo; cls: ItemClass }[] {
  const raw = catalog.items.filter((it) => classifyItem(it).completed);
  return dedupeByCanonicalName(raw).map((it) => ({ it, cls: classifyItem(it) }));
}

/** Componentes situacionales elegibles (p. ej. Oblivion Orb, Bramble Vest, Executioner's Calling). */
export function eligibleSituationalComponents(catalog: ItemCatalog): { it: ItemInfo; cls: ItemClass }[] {
  const raw = catalog.items.filter((it) => classifyItem(it).situationalComponent);
  return dedupeByCanonicalName(raw).map((it) => ({ it, cls: classifyItem(it) }));
}
