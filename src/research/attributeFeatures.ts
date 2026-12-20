/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * H1 + H3 — Features compactas y deterministas basadas en atributos canónicos
 * de equipo (CanonicalChampionIR).
 *
 * Pre-registro y criterios de falsación: ver docs/research_signals.md.
 * - Exactamente 20 features: 14 diferencias H1 (azul - rojo) + 6 interacciones H3 antisimétricas.
 * - Cero features de pares de campeones.
 * - Cero uso de gameDuration (evita fuga post-draft).
 * - Puro y determinista: sin red, sin aleatoriedad, sin efectos secundarios.
 */

import {
  getCanonicalChampionIR,
  hasAllyDeathPreventionAbility,
  hasAllyDiveRescueAbility,
  hasAllySpellShield,
  hasHardCcUlt,
  isCanonicalPeeler,
  isFieldTrue,
  isHardDiveThreatFromIR,
  isHardEngageToolFromIR,
  isMajorTrueDamageThreatFromIR,
  isPrimaryCarryKit,
  isSustainedCarryDpsKitFromIR,
  isTeamDisengageOrPeelToolFromIR,
  laneRatingToLevel,
  normKey,
  resolveParticipantRoleInfo,
  type CanonicalChampionIR,
} from '../engines/canonical';
import type { Role } from '../types';
import type { EffectiveRangeTier } from '../utils/championLaneProfiles';

export type ResearchSlotInput =
  | {
      championId: string | null | undefined;
      role?: Role | 'UNKNOWN' | string;
      isAssigned?: boolean;
    }
  | string
  | null
  | undefined;

export type CanonicalIRLookupSource =
  | ReadonlyMap<string, CanonicalChampionIR>
  | Record<string, CanonicalChampionIR>;

export interface AttributeFeatureMetadata {
  name: string;
  hypothesis: 'H1' | 'H3';
  expectedDirection: 'POSITIVE' | 'META_DEPENDENT' | 'WEAK_STANDALONE';
  summary: string;
}

export interface TeamAttributeVector {
  resolvedCount: number;
  missingCount: number;
  hardEngage: number;
  peelDisengage: number;
  frontlineTank: number;
  allyRescue: number;
  hardCcChain: number;
  physicalShare: number;
  magicShare: number;
  mixedDamageBalance: number;
  antiTankThreat: number;
  sustainedDps: number;
  diveAccess: number;
  effectiveRange: number;
  waveclear: number;
  poke: number;
  earlyPower: number;
  latePower: number;
  scalingLateMinusEarly: number;
  lateScalingGap: number;
  sustainNorm: number;
  squishyCarries: number;
}

export interface AttributeFeatureResult {
  names: string[];
  values: number[];
}

export interface AttributeFeatureDetails extends AttributeFeatureResult {
  blue: TeamAttributeVector;
  red: TeamAttributeVector;
}

export const ATTRIBUTE_FEATURE_METADATA: readonly AttributeFeatureMetadata[] = [
  // H1 — 14 team attribute differences (blue - red)
  {
    name: 'attr_diff_hard_engage',
    hypothesis: 'H1',
    expectedDirection: 'POSITIVE',
    summary: 'Diferencia en cantidad de herramientas confiables de iniciación dura.',
  },
  {
    name: 'attr_diff_peel_disengage',
    hypothesis: 'H1',
    expectedDirection: 'POSITIVE',
    summary: 'Diferencia en cantidad de campeones con peel o desenganche confiable.',
  },
  {
    name: 'attr_diff_frontline_tank',
    hypothesis: 'H1',
    expectedDirection: 'POSITIVE',
    summary: 'Diferencia en cantidad de tanques reales de primera línea.',
  },
  {
    name: 'attr_diff_ally_rescue',
    hypothesis: 'H1',
    expectedDirection: 'POSITIVE',
    summary: 'Diferencia en rescates aliados (dive rescue, spell shield o prevención de muerte).',
  },
  {
    name: 'attr_diff_hard_cc_chain',
    hypothesis: 'H1',
    expectedDirection: 'POSITIVE',
    summary: 'Diferencia en amplitud de CC duro (normalizado [0,1] por campeón).',
  },
  {
    name: 'attr_diff_physical_share',
    hypothesis: 'H1',
    expectedDirection: 'WEAK_STANDALONE',
    summary: 'Diferencia en proporción de campeones con perfil/daño físico principal.',
  },
  {
    name: 'attr_diff_magic_share',
    hypothesis: 'H1',
    expectedDirection: 'WEAK_STANDALONE',
    summary: 'Diferencia en proporción de campeones con perfil/daño mágico principal.',
  },
  {
    name: 'attr_diff_anti_tank_threat',
    hypothesis: 'H1',
    expectedDirection: 'POSITIVE',
    summary: 'Diferencia en amenazas anti-tanque (daño verdadero mayor, anti-tanque sostenido o shred).',
  },
  {
    name: 'attr_diff_sustained_dps',
    hypothesis: 'H1',
    expectedDirection: 'POSITIVE',
    summary: 'Diferencia en fuentes confiables de DPS sostenido.',
  },
  {
    name: 'attr_diff_dive_access',
    hypothesis: 'H1',
    expectedDirection: 'POSITIVE',
    summary: 'Diferencia en amenazas reales de dive a backline.',
  },
  {
    name: 'attr_diff_effective_range',
    hypothesis: 'H1',
    expectedDirection: 'POSITIVE',
    summary: 'Diferencia en alcance efectivo promedio normalizado a [0,4].',
  },
  {
    name: 'attr_diff_waveclear',
    hypothesis: 'H1',
    expectedDirection: 'POSITIVE',
    summary: 'Diferencia en limpieza de oleadas promedio (0..4).',
  },
  {
    name: 'attr_diff_poke',
    hypothesis: 'H1',
    expectedDirection: 'POSITIVE',
    summary: 'Diferencia en hostigamiento a distancia promedio (0..4).',
  },
  {
    name: 'attr_diff_scaling_late_minus_early',
    hypothesis: 'H1',
    expectedDirection: 'META_DEPENDENT',
    summary: 'Diferencia promedio en (latePower - earlyPower) en [-4, +4].',
  },
  // H3 — 6 antisymmetric cross-team attribute interactions
  {
    name: 'int_engage_vs_unpeeled',
    hypothesis: 'H3',
    expectedDirection: 'POSITIVE',
    summary: 'Iniciación dura contra falta de peel/disengage rival (antisimétrica).',
  },
  {
    name: 'int_dive_vs_unrescued_carries',
    hypothesis: 'H3',
    expectedDirection: 'POSITIVE',
    summary: 'Dive contra carries frágiles sin rescate aliado (antisimétrica).',
  },
  {
    name: 'int_mixed_damage_vs_frontline',
    hypothesis: 'H3',
    expectedDirection: 'POSITIVE',
    summary: 'Balance AD/AP mixto contra frontline tanque rival (antisimétrica).',
  },
  {
    name: 'int_anti_tank_vs_frontline',
    hypothesis: 'H3',
    expectedDirection: 'POSITIVE',
    summary: 'Amenaza anti-tanque contra frontline tanque rival (antisimétrica).',
  },
  {
    name: 'int_poke_vs_low_sustain_engage',
    hypothesis: 'H3',
    expectedDirection: 'POSITIVE',
    summary: 'Poke contra rivales con bajo sustain y sin iniciación dura (antisimétrica).',
  },
  {
    name: 'int_early_pressure_vs_late_scaling',
    hypothesis: 'H3',
    expectedDirection: 'META_DEPENDENT',
    summary: 'Presión temprana contra rival con brecha de escalado tardío (antisimétrica).',
  },
] as const;

export const ATTRIBUTE_FEATURE_NAMES: readonly string[] = ATTRIBUTE_FEATURE_METADATA.map(m => m.name);

function finiteOrZero(n: number): number {
  return Number.isFinite(n) ? n : 0;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= 1) return 1;
  return n;
}

function effectiveRangeTierToLevel(tier: EffectiveRangeTier | 'UNKNOWN' | undefined): number {
  switch (tier) {
    case 'EXTREME':
      return 4;
    case 'LONG':
      return 3;
    case 'MEDIUM':
      return 2;
    case 'SHORT':
      return 1;
    case 'MELEE':
    case 'UNKNOWN':
    default:
      return 0;
  }
}

/**
 * Convierte una clave de slot (por ejemplo "Aatrox|TOP") o un objeto parcial
 * en un descriptor normalizado sin lanzar errores.
 */
export function parseResearchSlot(input: ResearchSlotInput): {
  championId: string | null;
  role: string;
} {
  if (!input) return { championId: null, role: 'UNKNOWN' };
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return { championId: null, role: 'UNKNOWN' };
    const sep = trimmed.indexOf('|');
    if (sep >= 0) {
      const champ = trimmed.slice(0, sep).trim();
      const role = trimmed.slice(sep + 1).trim().toUpperCase();
      return {
        championId: champ.length > 0 ? champ : null,
        role: role.length > 0 ? role : 'UNKNOWN',
      };
    }
    return { championId: trimmed, role: 'UNKNOWN' };
  }
  const champ = typeof input.championId === 'string' ? input.championId.trim() : '';
  const role = typeof input.role === 'string' && input.role.trim().length > 0
    ? input.role.trim().toUpperCase()
    : 'UNKNOWN';
  return { championId: champ.length > 0 ? champ : null, role };
}

function buildLookupIndex(
  canonicalById?: CanonicalIRLookupSource
): Map<string, CanonicalChampionIR> | null {
  if (!canonicalById) return null;
  const idx = new Map<string, CanonicalChampionIR>();
  if (canonicalById instanceof Map) {
    for (const [k, v] of canonicalById.entries()) {
      if (v) idx.set(normKey(k), v);
    }
    return idx;
  }
  for (const [k, v] of Object.entries(canonicalById)) {
    if (v) idx.set(normKey(k), v);
  }
  return idx;
}

function resolveCanonicalSafe(
  championId: string,
  overrideIndex: Map<string, CanonicalChampionIR> | null
): CanonicalChampionIR | null {
  const nk = normKey(championId);
  if (!nk) return null;
  if (overrideIndex) {
    const found = overrideIndex.get(nk);
    if (found) return found;
  }
  try {
    const ir = getCanonicalChampionIR(championId);
    // Si el compilador devuelve un IR completamente desconocido sin tags ni nombre real
    // para un ID inexistente, verificar si contiene datos útiles.
    if (!ir || (!ir.championId && !ir.championName)) return null;
    if (ir.normalizedId === 'unknown' || ir.tags.length === 0) {
      // Comprobar si al menos algún campo macro o de perfil está verificado
      const hasAnyKnownField =
        ir.damageProfile.primaryStyle.value !== 'UNKNOWN' ||
        ir.survivability.inflatedResistancesTank.value !== 'UNKNOWN' ||
        ir.macroAndTemporal.effectiveRange.value !== 'UNKNOWN' ||
        ir.macroAndTemporal.earlyPower.value !== 'UNKNOWN' ||
        ir.attackProfile.teamfightRange.value !== 'UNKNOWN';
      if (!hasAnyKnownField) return null;
    }
    return ir;
  } catch {
    return null;
  }
}

function normalizeSlotRole(raw: string): Role | 'UNKNOWN' {
  switch (raw.trim().toUpperCase()) {
    case 'TOP':
      return 'TOP';
    case 'JUNGLE':
    case 'JGL':
    case 'JG':
      return 'JUNGLE';
    case 'MID':
    case 'MIDDLE':
      return 'MID';
    case 'ADC':
    case 'BOT':
    case 'BOTTOM':
      return 'ADC';
    case 'SUPPORT':
    case 'SUP':
    case 'UTILITY':
      return 'SUPPORT';
    default:
      return 'UNKNOWN';
  }
}

function computeHardCcBreadth(ir: CanonicalChampionIR): number {
  const cc = ir.crowdControlSummary;
  let score = 0;
  if (isFieldTrue(cc.knockup)) score += 1;
  if (isFieldTrue(cc.suppression)) score += 1;
  if (isFieldTrue(cc.hook)) score += 1;
  if (isFieldTrue(cc.wallStun)) score += 0.75;
  if (isFieldTrue(cc.perimeterStun)) score += 0.75;
  if (isFieldTrue(cc.pointAndClickCC)) score += 1;
  if (hasHardCcUlt(ir)) score += 1;
  // Normalizado a [0, 1] por campeón; saturación suave a partir de 3 fuentes.
  return clamp01(score / 3);
}

function computeEffectiveRangeProxy(ir: CanonicalChampionIR): number {
  const tierVal = effectiveRangeTierToLevel(
    ir.macroAndTemporal.effectiveRange.value === 'UNKNOWN'
      ? undefined
      : ir.macroAndTemporal.effectiveRange.value
  );
  const hasTier = ir.macroAndTemporal.effectiveRange.value !== 'UNKNOWN';
  const tfRange = ir.attackProfile.teamfightRange.value;
  const earlyRange = ir.attackProfile.earlyRange.value;
  const rawRange =
    typeof tfRange === 'number' && Number.isFinite(tfRange)
      ? tfRange
      : typeof earlyRange === 'number' && Number.isFinite(earlyRange)
        ? earlyRange
        : null;
  // Escala de rango de autoataque: 125 (melee) -> 0, 650+ (rango largo) -> 4.
  const attackRangeScaled =
    rawRange !== null ? Math.max(0, Math.min(4, ((rawRange - 125) / 525) * 4)) : null;

  if (hasTier && attackRangeScaled !== null) {
    return 0.65 * tierVal + 0.35 * attackRangeScaled;
  }
  if (hasTier) return tierVal;
  if (attackRangeScaled !== null) return attackRangeScaled;
  return 0;
}

function computeChampionSustainNorm(ir: CanonicalChampionIR): number {
  const laneSustainNorm =
    ir.macroAndTemporal.laneSustain.value === 'UNKNOWN'
      ? 0
      : laneRatingToLevel(ir.macroAndTemporal.laneSustain.value) / 4;
  const hasHeal =
    isFieldTrue(ir.survivability.selfHealing) || isFieldTrue(ir.survivability.allyHealing);
  const hasAllyShield = isFieldTrue(ir.survivability.allyShielding);
  return clamp01(0.5 * laneSustainNorm + (hasHeal ? 0.35 : 0) + (hasAllyShield ? 0.15 : 0));
}

function damageShareOf(ir: CanonicalChampionIR): { physical: number; magic: number } {
  const primary = ir.damageProfile.primaryStyle.value;
  switch (primary) {
    case 'PHYSICAL':
      return { physical: 1, magic: 0 };
    case 'MAGIC':
      return { physical: 0, magic: 1 };
    case 'MIXED':
      return { physical: 0.5, magic: 0.5 };
    case 'TRUE':
    case 'UNKNOWN':
    default:
      return { physical: 0, magic: 0 };
  }
}

/**
 * Resume un equipo (0..5 slots, parcial o completo) en un vector de atributos
 * canónicos. Nunca lanza excepciones si faltan campeones o IR.
 */
export function teamAttributeVector(
  slots: readonly ResearchSlotInput[],
  canonicalById?: CanonicalIRLookupSource
): TeamAttributeVector {
  const overrideIndex = buildLookupIndex(canonicalById);

  let resolvedCount = 0;
  let missingCount = 0;

  let hardEngage = 0;
  let peelDisengage = 0;
  let frontlineTank = 0;
  let allyRescue = 0;
  let hardCcChain = 0;
  let physicalCount = 0;
  let magicCount = 0;
  let antiTankThreat = 0;
  let sustainedDps = 0;
  let diveAccess = 0;
  let effectiveRangeSum = 0;
  let waveclearSum = 0;
  let pokeSum = 0;
  let earlyPowerSum = 0;
  let latePowerSum = 0;
  let sustainSum = 0;
  let squishyCarries = 0;

  for (const rawSlot of slots) {
    const parsed = parseResearchSlot(rawSlot);
    if (!parsed.championId) continue;

    const ir = resolveCanonicalSafe(parsed.championId, overrideIndex);
    if (!ir) {
      missingCount += 1;
      continue;
    }

    resolvedCount += 1;

    const roleInfo = resolveParticipantRoleInfo(
      {
        championId: parsed.championId,
        role: normalizeSlotRole(parsed.role),
        roleConfirmed: normalizeSlotRole(parsed.role) !== 'UNKNOWN',
      },
      undefined,
      ir
    );

    if (isHardEngageToolFromIR(ir)) hardEngage += 1;
    if (isCanonicalPeeler(ir) || isTeamDisengageOrPeelToolFromIR(ir, roleInfo)) peelDisengage += 1;
    if (isFieldTrue(ir.survivability.inflatedResistancesTank)) frontlineTank += 1;
    if (
      hasAllyDiveRescueAbility(ir) ||
      hasAllySpellShield(ir) ||
      hasAllyDeathPreventionAbility(ir)
    ) {
      allyRescue += 1;
    }

    hardCcChain += computeHardCcBreadth(ir);

    const dmgShare = damageShareOf(ir);
    physicalCount += dmgShare.physical;
    magicCount += dmgShare.magic;

    if (
      isMajorTrueDamageThreatFromIR(ir) ||
      isFieldTrue(ir.damageProfile.sustainedAntiTank) ||
      isFieldTrue(ir.damageProfile.resistanceShredOrSteal)
    ) {
      antiTankThreat += 1;
    }

    if (isSustainedCarryDpsKitFromIR(ir)) sustainedDps += 1;
    if (isHardDiveThreatFromIR(ir)) diveAccess += 1;

    effectiveRangeSum += computeEffectiveRangeProxy(ir);
    waveclearSum += laneRatingToLevel(ir.macroAndTemporal.waveclear.value);
    pokeSum += laneRatingToLevel(ir.macroAndTemporal.poke.value);
    earlyPowerSum += laneRatingToLevel(ir.macroAndTemporal.earlyPower.value);
    latePowerSum += laneRatingToLevel(ir.macroAndTemporal.latePower.value);
    sustainSum += computeChampionSustainNorm(ir);

    if (isFieldTrue(ir.survivability.lowMobilitySquishy) || isPrimaryCarryKit(ir)) {
      squishyCarries += 1;
    }
  }

  const denom = resolvedCount > 0 ? resolvedCount : 1;
  const physicalShare = resolvedCount > 0 ? physicalCount / denom : 0;
  const magicShare = resolvedCount > 0 ? magicCount / denom : 0;
  const mixedDamageBalance = clamp01(4 * physicalShare * magicShare);
  const earlyPower = resolvedCount > 0 ? earlyPowerSum / denom : 0;
  const latePower = resolvedCount > 0 ? latePowerSum / denom : 0;

  return {
    resolvedCount,
    missingCount,
    hardEngage: finiteOrZero(hardEngage),
    peelDisengage: finiteOrZero(peelDisengage),
    frontlineTank: finiteOrZero(frontlineTank),
    allyRescue: finiteOrZero(allyRescue),
    hardCcChain: finiteOrZero(hardCcChain),
    physicalShare: finiteOrZero(physicalShare),
    magicShare: finiteOrZero(magicShare),
    mixedDamageBalance: finiteOrZero(mixedDamageBalance),
    antiTankThreat: finiteOrZero(antiTankThreat),
    sustainedDps: finiteOrZero(sustainedDps),
    diveAccess: finiteOrZero(diveAccess),
    effectiveRange: finiteOrZero(resolvedCount > 0 ? effectiveRangeSum / denom : 0),
    waveclear: finiteOrZero(resolvedCount > 0 ? waveclearSum / denom : 0),
    poke: finiteOrZero(resolvedCount > 0 ? pokeSum / denom : 0),
    earlyPower: finiteOrZero(earlyPower),
    latePower: finiteOrZero(latePower),
    scalingLateMinusEarly: finiteOrZero(latePower - earlyPower),
    lateScalingGap: finiteOrZero(Math.max(0, latePower - earlyPower)),
    sustainNorm: finiteOrZero(resolvedCount > 0 ? sustainSum / denom : 0),
    squishyCarries: finiteOrZero(squishyCarries),
  };
}

/**
 * Calcula las 20 features antisimétricas pre-registradas (14 H1 + 6 H3)
 * comparando el equipo azul contra el rojo.
 * Garantiza: f(blue, red) = -f(red, blue).
 */
export function teamAttributeFeaturesWithDetails(
  blueSlots: readonly ResearchSlotInput[],
  redSlots: readonly ResearchSlotInput[],
  canonicalById?: CanonicalIRLookupSource
): AttributeFeatureDetails {
  const b = teamAttributeVector(blueSlots, canonicalById);
  const r = teamAttributeVector(redSlots, canonicalById);

  const rawValues: number[] = [
    // H1 — 14 diferencias lineales
    b.hardEngage - r.hardEngage,
    b.peelDisengage - r.peelDisengage,
    b.frontlineTank - r.frontlineTank,
    b.allyRescue - r.allyRescue,
    b.hardCcChain - r.hardCcChain,
    b.physicalShare - r.physicalShare,
    b.magicShare - r.magicShare,
    b.antiTankThreat - r.antiTankThreat,
    b.sustainedDps - r.sustainedDps,
    b.diveAccess - r.diveAccess,
    b.effectiveRange - r.effectiveRange,
    b.waveclear - r.waveclear,
    b.poke - r.poke,
    b.scalingLateMinusEarly - r.scalingLateMinusEarly,
    // H3 — 6 interacciones antisimétricas
    b.hardEngage * (1 - clamp01(r.peelDisengage / 2)) -
      r.hardEngage * (1 - clamp01(b.peelDisengage / 2)),
    b.diveAccess * r.squishyCarries * (1 - clamp01(r.allyRescue / 2)) -
      r.diveAccess * b.squishyCarries * (1 - clamp01(b.allyRescue / 2)),
    b.mixedDamageBalance * r.frontlineTank - r.mixedDamageBalance * b.frontlineTank,
    b.antiTankThreat * r.frontlineTank - r.antiTankThreat * b.frontlineTank,
    b.poke * (1 - r.sustainNorm) * (1 - clamp01(r.hardEngage / 2)) -
      r.poke * (1 - b.sustainNorm) * (1 - clamp01(b.hardEngage / 2)),
    b.earlyPower * r.lateScalingGap - r.earlyPower * b.lateScalingGap,
  ];

  return {
    names: [...ATTRIBUTE_FEATURE_NAMES],
    values: rawValues.map(finiteOrZero),
    blue: b,
    red: r,
  };
}

/**
 * Interfaz compacta E2: `teamAttributeFeatures(blueSlots, redSlots, canonicalById?) => { names, values }`.
 */
export function teamAttributeFeatures(
  blueSlots: readonly ResearchSlotInput[],
  redSlots: readonly ResearchSlotInput[],
  canonicalById?: CanonicalIRLookupSource
): AttributeFeatureResult {
  const { names, values } = teamAttributeFeaturesWithDetails(blueSlots, redSlots, canonicalById);
  return { names, values };
}

/**
 * Atajo para integrar directamente con `DraftLookups.keys` (0..4 azul, 5..9 rojo)
 * en `src/research/challengerEngines.ts` o `scripts/backtest_ladder.ts`.
 */
export function draftKeysAttributeFeatures(
  keys: readonly string[],
  canonicalById?: CanonicalIRLookupSource
): AttributeFeatureResult {
  return teamAttributeFeatures(keys.slice(0, 5), keys.slice(5, 10), canonicalById);
}
