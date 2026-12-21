/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Builds inteligentes: dado tu campeón y el equipo rival, decide qué NECESIDADES tiene la partida
 * (anti-curación, anti-escudo, armadura/RM, penetración, anti-CC…) y elige ítems reales del parche
 * vigente que las cubren, clasificándolos por su texto oficial de Data Dragon.
 * Procedencia de cada línea:
 *  - DATA: texto/estadísticas oficiales (kit del rival en ddragonAbilityFacts, descripción del ítem).
 *  - READING: umbral de decisión de Draftmaster sobre esos datos (no es winrate de ítems).
 * No hay winrate por ítem en los datos Diamante 4+ actuales: no se inventa.
 */
import DD from '../data/ddragonAbilityFacts.json';
import { getChampionCapabilities, normalizeId } from '../utils/championCapabilities';
import type { Role } from '../types';
import type { ItemInfo } from './itemCatalog';

export type ItemNeed = 'ANTI_HEAL' | 'ANTI_SHIELD' | 'ARMOR' | 'MAGIC_RESIST' | 'ARMOR_PEN' | 'MAGIC_PEN' | 'ANTI_CC';
export type BuildProvenance = 'DATA' | 'READING';

export interface NeedReport { need: ItemNeed; weight: number; reason: string; provenance: BuildProvenance; champions: string[] }
export interface ItemPick { id: string; name: string; need: ItemNeed; score: number; why: string; goldTotal: number }
export interface BuildAdvice {
  champion: string;
  role: Role;
  patch: string;
  ownDamage: 'PHYSICAL' | 'MAGIC' | 'MIXED';
  needs: NeedReport[];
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

const strip = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

export interface ItemClass { needs: ItemNeed[]; offense: 'PHYSICAL' | 'MAGIC' | 'NONE'; completed: boolean }

/** Clasifica un ítem por su texto y estadísticas oficiales. Sin nombres fijos. */
export function classifyItem(it: ItemInfo): ItemClass {
  const text = strip(`${it.description} ${it.plaintext ?? ''}`);
  const s = it.stats;
  const needs: ItemNeed[] = [];
  if (/grievous wounds/i.test(text)) needs.push('ANTI_HEAL');
  if (/shield[^.]{0,70}(reduc|weaken)|(reduc|weaken)[^.]{0,70}shield/i.test(text) && !/spell shield/i.test(text)) needs.push('ANTI_SHIELD');
  if ((s.FlatArmorMod ?? 0) >= 30) needs.push('ARMOR');
  if ((s.FlatSpellBlockMod ?? 0) >= 30) needs.push('MAGIC_RESIST');
  if (/armor penetration|lethality|ignores? [^.]{0,20}armor|reduces? [^.]{0,30}armor/i.test(text)) needs.push('ARMOR_PEN');
  if (/magic penetration|reduces? [^.]{0,30}magic resist/i.test(text)) needs.push('MAGIC_PEN');
  if (/tenacity|cleanses?|removes? all (?:crowd|CC)/i.test(text)) needs.push('ANTI_CC');
  const offense = (s.FlatPhysicalDamageMod ?? 0) > 0 || /lethality|armor penetration/i.test(text) ? 'PHYSICAL'
    : (s.FlatMagicDamageMod ?? 0) > 0 || /magic penetration|ability power/i.test(text) ? 'MAGIC' : 'NONE';
  const completed = it.purchasable && it.onSummonersRift && it.goldTotal >= 2200 && it.into.length === 0
    && !it.tags.includes('Boots') && !it.tags.includes('Consumable') && !it.tags.includes('Trinket') && !it.tags.includes('Jungle');
  return { needs, offense, completed };
}

/**
 * Grupo excluyente o de pasiva única no acumulable de un ítem (derivado de su texto oficial DDragon).
 * Permite evitar recomendaciones imposibles/redundantes (ej. LDR + Mortal Reminder, Maw + Sterak, Sunfire + Hollow Radiance).
 */
export function itemExclusiveGroup(it: ItemInfo): string | null {
  const desc = strip(it.description).toLowerCase();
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

const NEED_ORDER: ItemNeed[] = ['ANTI_HEAL', 'ARMOR_PEN', 'MAGIC_PEN', 'ANTI_SHIELD', 'ARMOR', 'MAGIC_RESIST', 'ANTI_CC'];

/** Necesidades de la partida con su peso (0..1) y razón con procedencia. */
export function computeNeeds(ownDamage: 'PHYSICAL' | 'MAGIC' | 'MIXED', tr: EnemyTraits): NeedReport[] {
  const out: NeedReport[] = [];
  const healScore = tr.healers.reduce((a, h) => a + (h.slots >= 2 ? 1 : 0.5), 0);
  if (healScore >= 1) out.push({ need: 'ANTI_HEAL', weight: Math.min(1, healScore / 2.5), provenance: 'DATA', champions: tr.healers.map((h) => h.id),
    reason: `Curación en el kit de ${tr.healers.map((h) => h.id).join(', ')} (habilidades que curan según Data Dragon).` });
  const shieldScore = tr.shielders.reduce((a, h) => a + (h.slots >= 2 ? 1 : 0.5), 0);
  if (shieldScore >= 2) out.push({ need: 'ANTI_SHIELD', weight: Math.min(1, shieldScore / 4), provenance: 'DATA', champions: tr.shielders.map((h) => h.id),
    reason: `Varios escudos en el equipo rival (${tr.shielders.map((h) => h.id).join(', ')}).` });
  if (tr.tanks.length >= 2) {
    const w = Math.min(1, tr.tanks.length / 3);
    if (ownDamage !== 'MAGIC') out.push({ need: 'ARMOR_PEN', weight: w, provenance: 'READING', champions: tr.tanks, reason: `${tr.tanks.length} rivales de frontline (${tr.tanks.join(', ')}): la penetración de armadura rinde más que el daño bruto.` });
    if (ownDamage !== 'PHYSICAL') out.push({ need: 'MAGIC_PEN', weight: w, provenance: 'READING', champions: tr.tanks, reason: `${tr.tanks.length} rivales de frontline (${tr.tanks.join(', ')}): la penetración mágica rinde más que el daño bruto.` });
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

function fits(cls: ItemClass, own: 'PHYSICAL' | 'MAGIC' | 'MIXED'): boolean {
  if (cls.offense === 'NONE' || own === 'MIXED') return true;
  return cls.offense === own;
}

export function buildAdvice(championId: string, role: Role, enemyIds: string[], catalog: { version: string; items: ItemInfo[] }): BuildAdvice {
  const cap = getChampionCapabilities(championId);
  const style = cap.damageProfile.primaryStyle;
  const own: 'PHYSICAL' | 'MAGIC' | 'MIXED' = style === 'PHYSICAL' ? 'PHYSICAL' : style === 'MAGIC' ? 'MAGIC' : 'MIXED';
  const tr = enemyTraits(enemyIds);
  const needs = computeNeeds(own, tr);
  const classed = catalog.items.map((it) => ({ it, cls: classifyItem(it) })).filter((x) => x.cls.completed && fits(x.cls, own));
  const alternatives: Partial<Record<ItemNeed, ItemPick[]>> = {};
  for (const n of needs) {
    const cands = classed.filter((x) => x.cls.needs.includes(n.need))
      // Prefiere ítems que además coinciden con tu tipo de daño (ofensa) y cubren más necesidades activas.
      .map((x) => {
        const extra = x.cls.needs.filter((k) => k !== n.need && needs.some((m) => m.need === k)).length;
        const offense = x.cls.offense !== 'NONE' ? 1 : 0;
        return { it: x.it, score: n.weight * 100 + extra * 12 + offense * 8 - x.it.goldTotal / 1000 };
      })
      .sort((a, b) => b.score - a.score || a.it.name.localeCompare(b.it.name))
      .slice(0, 3);
    alternatives[n.need] = cands.map(({ it, score }) => ({ id: it.id, name: it.name, need: n.need, score: Math.round(score), goldTotal: it.goldTotal, why: n.reason }));
  }
  const seen = new Set<string>();
  const picks: ItemPick[] = [];
  for (const n of needs) {
    const first = (alternatives[n.need] ?? []).find((p) => !seen.has(p.id));
    if (first) { seen.add(first.id); picks.push(first); }
  }
  const summary = needs.length === 0
    ? 'Sin necesidades marcadas contra este equipo: usa tu build estándar.'
    : `Prioridades: ${needs.slice(0, 3).map((n) => n.need).join(' > ')}.`;
  return { champion: championId, role, patch: catalog.version, ownDamage: own, needs, picks, alternatives, summary };
}
