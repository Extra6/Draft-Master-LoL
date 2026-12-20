/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Shared CanonicalChampionIR & DraftBoardIR query helpers (Stage 2).
 * Single source of truth consumed across compositionDirectional.ts and compositionWinConditions.ts
 * without introducing circular imports into compositionValueEngine.ts.
 */

import type { DraftSlot, DraftState, Role, Side } from '../../types';
import type { LaneRating } from '../../utils/championLaneProfiles';
import type { AbilityKey } from '../interactions/types';
import type { TeamCompositionParticipant } from '../../utils/compositionValueTypes';
import { getCanonicalChampionIR, normKey } from './compiler';
import { compileDraftBoardIR } from './boardCompiler';
import type { CanonicalChampionIR, SourcedField } from './types';
import type { DraftBoardIR, DraftSideIR, DraftSlotIR } from './boardTypes';

const ABILITY_SLOTS: readonly AbilityKey[] = ['P', 'Q', 'W', 'E', 'R'];
const BOARD_SLOTS_ROLES: readonly Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const ROLE_CANONICAL_ORDER: Record<string, number> = {
  TOP: 0,
  JUNGLE: 1,
  MID: 2,
  ADC: 3,
  SUPPORT: 4,
  UNKNOWN: 5,
};

export function isFieldTrue(field: SourcedField<boolean> | undefined): boolean {
  return field !== undefined && field.value === true;
}

export function isFieldFalse(field: SourcedField<boolean> | undefined): boolean {
  return field !== undefined && field.value === false;
}

export function fieldNumOr(field: SourcedField<number> | undefined, fallback: number): number {
  return field !== undefined && field.value !== 'UNKNOWN' ? field.value : fallback;
}

export function laneRatingToLevel(rating?: LaneRating | 'UNKNOWN'): number {
  switch (rating) {
    case 'VERY_HIGH':
      return 4;
    case 'HIGH':
      return 3;
    case 'MEDIUM':
      return 2;
    case 'LOW':
      return 1;
    case 'NONE':
    case 'UNKNOWN':
    default:
      return 0;
  }
}

export function hasRegistryFalseDashConflict(field: SourcedField<unknown>): boolean {
  return (
    field.status === 'CONFLICTING' &&
    Boolean(
      field.conflicts?.some(c =>
        c.sources.some(s => s.sourceId === 'CAPABILITY_REGISTRY' && s.value === false)
      )
    )
  );
}

/**
 * Resolves a memoized CanonicalChampionIR lookup function backed by explicit
 * canonicalById overrides -> boardIR slot champions -> getCanonicalChampionIR cache.
 */
export function resolveCanonicalIRLookup(
  canonicalById?: Map<string, CanonicalChampionIR>,
  boardIR?: DraftBoardIR
): (championId: string) => CanonicalChampionIR {
  const local = new Map<string, CanonicalChampionIR>();
  if (canonicalById) {
    for (const [k, v] of canonicalById.entries()) {
      local.set(normKey(k), v);
    }
  }
  if (boardIR) {
    for (const s of [...boardIR.blue.slots, ...boardIR.red.slots]) {
      if (s.champion) {
        const nk = normKey(s.champion.championId);
        if (!local.has(nk)) local.set(nk, s.champion);
      }
    }
  }
  return (championId: string): CanonicalChampionIR => {
    const nk = normKey(championId);
    let ir = local.get(nk);
    if (!ir) {
      ir = getCanonicalChampionIR(championId);
      local.set(nk, ir);
    }
    return ir;
  };
}

// -----------------------------------------------------------------------------
// DraftBoardIR Resolution & Caching for Win-Condition / Composition Callers
// -----------------------------------------------------------------------------

const WC_BOARD_CACHE_LIMIT = 2000;
const wcParticipantBoardCache = new Map<string, DraftBoardIR>();
const wcDraftBoardCache = new Map<string, DraftBoardIR>();

export function clearWinConditionBoardCache(): void {
  wcParticipantBoardCache.clear();
  wcDraftBoardCache.clear();
}

type CanonicalParticipantRoleInput = {
  championId: string;
  role: Role | 'UNKNOWN';
  roleConfirmed?: boolean;
};

function participantCacheKey(team: readonly CanonicalParticipantRoleInput[]): string {
  return [...team]
    .map(p => `${normKey(p.championId)}@${p.role}${p.roleConfirmed === false ? '?' : ''}`)
    .sort()
    .join(',');
}

function buildSyntheticBoardSlots(team: readonly CanonicalParticipantRoleInput[]): DraftSlot[] {
  const sorted = [...team].sort(
    (a, b) =>
      (ROLE_CANONICAL_ORDER[a.role] ?? 5) - (ROLE_CANONICAL_ORDER[b.role] ?? 5) ||
      normKey(a.championId).localeCompare(normKey(b.championId))
  );
  const slots: Array<DraftSlot | null> = BOARD_SLOTS_ROLES.map(() => null);
  const overflow: DraftSlot[] = [];

  for (const p of sorted) {
    const isConfirmed = p.roleConfirmed !== false && p.role !== 'UNKNOWN';
    const slotObj: DraftSlot = {
      championId: p.championId,
      role: p.role === 'UNKNOWN' ? undefined : p.role,
      isAssigned: isConfirmed,
    };
    const preferredIdx = p.role === 'UNKNOWN' ? -1 : BOARD_SLOTS_ROLES.indexOf(p.role);
    if (isConfirmed && preferredIdx >= 0 && slots[preferredIdx] === null) {
      slots[preferredIdx] = slotObj;
    } else {
      const firstEmpty = slots.indexOf(null);
      if (firstEmpty >= 0) slots[firstEmpty] = slotObj;
      else overflow.push(slotObj);
    }
  }

  return [
    ...slots.map((s, idx) => s ?? { championId: null, role: BOARD_SLOTS_ROLES[idx], isAssigned: false }),
    ...overflow,
  ];
}

function quickDraftKey(d: DraftState): string {
  const fmt = (arr: DraftSlot[]) =>
    arr.map(s => `${s.championId ? normKey(s.championId) : '_'}:${s.role || '_'}:${s.isAssigned !== false ? 1 : 0}`).join(',');
  return `${d.turnIndex ?? 0}|${d.playerSide || 'BLUE'}|${fmt(d.bluePicks)}|${fmt(d.redPicks)}|${(d.blueBans || []).join(',')}|${(d.redBans || []).join(',')}`;
}

export function resolveBoardIRForTeamInputs(
  allyParticipants: readonly CanonicalParticipantRoleInput[],
  enemyParticipants: readonly CanonicalParticipantRoleInput[],
  options?: {
    boardIR?: DraftBoardIR;
    draft?: DraftState;
    allySide?: Side;
  }
): {
  boardIR: DraftBoardIR;
  allySide: Side;
  enemySide: Side;
  allySideIR: DraftSideIR;
  enemySideIR: DraftSideIR;
} {
  if (options?.boardIR) {
    const allySide: Side = options.allySide || options.boardIR.playerSide || 'BLUE';
    const enemySide: Side = allySide === 'BLUE' ? 'RED' : 'BLUE';
    return {
      boardIR: options.boardIR,
      allySide,
      enemySide,
      allySideIR: allySide === 'BLUE' ? options.boardIR.blue : options.boardIR.red,
      enemySideIR: enemySide === 'BLUE' ? options.boardIR.blue : options.boardIR.red,
    };
  }
  if (options?.draft) {
    const allySide: Side = options.allySide || options.draft.playerSide || 'BLUE';
    const enemySide: Side = allySide === 'BLUE' ? 'RED' : 'BLUE';
    const dKey = quickDraftKey(options.draft);
    let boardIR = wcDraftBoardCache.get(dKey);
    if (!boardIR) {
      boardIR = compileDraftBoardIR(options.draft);
      if (wcDraftBoardCache.size >= WC_BOARD_CACHE_LIMIT) wcDraftBoardCache.clear();
      wcDraftBoardCache.set(dKey, boardIR);
    }
    return {
      boardIR,
      allySide,
      enemySide,
      allySideIR: allySide === 'BLUE' ? boardIR.blue : boardIR.red,
      enemySideIR: enemySide === 'BLUE' ? boardIR.blue : boardIR.red,
    };
  }

  const allySide: Side = options?.allySide || 'BLUE';
  const enemySide: Side = allySide === 'BLUE' ? 'RED' : 'BLUE';
  const blueTeam = allySide === 'BLUE' ? allyParticipants : enemyParticipants;
  const redTeam = allySide === 'BLUE' ? enemyParticipants : allyParticipants;
  const key = `${allySide}|${participantCacheKey(blueTeam)}|${participantCacheKey(redTeam)}`;
  let boardIR = wcParticipantBoardCache.get(key);
  if (!boardIR) {
    const isFiveVFive = blueTeam.length >= 5 && redTeam.length >= 5;
    const syntheticDraft: DraftState = {
      bluePicks: buildSyntheticBoardSlots(blueTeam),
      redPicks: buildSyntheticBoardSlots(redTeam),
      blueBans: [],
      redBans: [],
      turnIndex: isFiveVFive ? 20 : Math.min(19, 6 + blueTeam.length + redTeam.length),
      playerSide: allySide,
    };
    boardIR = compileDraftBoardIR(syntheticDraft);
    if (wcParticipantBoardCache.size >= WC_BOARD_CACHE_LIMIT) wcParticipantBoardCache.clear();
    wcParticipantBoardCache.set(key, boardIR);
  }

  return {
    boardIR,
    allySide,
    enemySide,
    allySideIR: allySide === 'BLUE' ? boardIR.blue : boardIR.red,
    enemySideIR: enemySide === 'BLUE' ? boardIR.blue : boardIR.red,
  };
}

// -----------------------------------------------------------------------------
// Role & Epistemic Uncertainty Resolution
// -----------------------------------------------------------------------------

export interface CanonicalParticipantRoleInfo {
  confirmedRole: Role | null;
  determinedRole: Role | null;
  effectiveRole: Role | 'UNKNOWN';
  plausibleRoles: Role[];
  isConfirmed: boolean;
  isAmbiguousFlex: boolean;
  /** True when confirmed or all plausible roles fall strictly inside the checked subset. */
  isConfirmedOrAllPlausibleIn: (roles: readonly Role[]) => boolean;
  /** True when confirmed matches, determinedRole matches, or role appears in plausibleRoles. */
  couldFillRole: (role: Role) => boolean;
}

export function resolveParticipantRoleInfo(
  participant: { championId: string; role: Role | 'UNKNOWN'; roleConfirmed?: boolean },
  sideIR: DraftSideIR | undefined,
  ir: CanonicalChampionIR
): CanonicalParticipantRoleInfo {
  const isConfirmed = participant.roleConfirmed !== false && participant.role !== 'UNKNOWN';
  if (isConfirmed && participant.role !== 'UNKNOWN') {
    const r = participant.role;
    return {
      confirmedRole: r,
      determinedRole: r,
      effectiveRole: r,
      plausibleRoles: [r],
      isConfirmed: true,
      isAmbiguousFlex: false,
      isConfirmedOrAllPlausibleIn: roles => roles.includes(r),
      couldFillRole: role => role === r,
    };
  }

  const nk = normKey(participant.championId);
  const slot: DraftSlotIR | undefined = sideIR?.slots.find(
    s => s.occupancy === 'FILLED' && s.championId && normKey(s.championId) === nk
  );

  const determinedRole = slot?.roleAssignment.determinedRole ?? null;
  const slotPlausible = slot?.roleAssignment.plausibleRoles ?? [];
  const irPlausible = ir.roles.plausibleRoles.value !== 'UNKNOWN' ? ir.roles.plausibleRoles.value : [];
  const plausibleRoles = slotPlausible.length > 0 ? slotPlausible : irPlausible;
  const effectiveRole: Role | 'UNKNOWN' = determinedRole ?? 'UNKNOWN';
  const isAmbiguousFlex = !determinedRole && plausibleRoles.length > 1;

  return {
    confirmedRole: null,
    determinedRole,
    effectiveRole,
    plausibleRoles,
    isConfirmed: false,
    isAmbiguousFlex,
    isConfirmedOrAllPlausibleIn: roles => {
      if (determinedRole) return roles.includes(determinedRole);
      if (plausibleRoles.length === 0) return false;
      return plausibleRoles.every(r => roles.includes(r));
    },
    couldFillRole: role => {
      if (determinedRole) return determinedRole === role;
      return plausibleRoles.includes(role);
    },
  };
}

// -----------------------------------------------------------------------------
// Ability-Scoped Mobility & CC Protection Helpers
// -----------------------------------------------------------------------------

export function hasStoppablePhysicalDash(ir: CanonicalChampionIR): boolean {
  const mob = ir.abilityMobilitySummary;
  if (isFieldTrue(mob.requiresAllyTarget)) return false;

  const stopKeys = mob.stoppableDashKeys;
  if (stopKeys.value !== 'UNKNOWN' && stopKeys.value.length > 0) {
    if (stopKeys.status !== 'CONFLICTING' || !hasRegistryFalseDashConflict(stopKeys)) {
      return true;
    }
    return false;
  }

  if (
    stopKeys.status === 'CONFLICTING' &&
    !hasRegistryFalseDashConflict(stopKeys) &&
    isFieldTrue(mob.hasAnyStoppableDash)
  ) {
    return true;
  }
  return false;
}

export function hasAnyDashOrChargeMobility(ir: CanonicalChampionIR): boolean {
  const mob = ir.abilityMobilitySummary;
  if (hasStoppablePhysicalDash(ir)) return true;
  if (isFieldTrue(mob.hasLinearCharge)) return true;
  return mob.unstoppableChargeKeys.value !== 'UNKNOWN' && mob.unstoppableChargeKeys.value.length > 0;
}

export function hasBlinkAbility(ir: CanonicalChampionIR): boolean {
  const bk = ir.abilityMobilitySummary.blinkKeys;
  return bk.value !== 'UNKNOWN' && bk.value.length > 0;
}

export function hasAnyUnstoppableAbility(ir: CanonicalChampionIR): boolean {
  return ABILITY_SLOTS.some(k => {
    const ab = ir.abilities[k];
    const kind = ab.ccProtection.kind.value;
    const mobKinds = ab.mobility.kinds.value;
    return (
      kind === 'UNSTOPPABLE_DURING_CAST' ||
      kind === 'TOTAL_IMMUNITY' ||
      (mobKinds !== 'UNKNOWN' && mobKinds.includes('UNSTOPPABLE_CHARGE'))
    );
  });
}

export function hasSustainedCCImmunity(ir: CanonicalChampionIR): boolean {
  return isFieldTrue(ir.abilityMobilitySummary.hasSustainedCCImmunity);
}

export function hasAllDashesUnstoppable(ir: CanonicalChampionIR): boolean {
  return isFieldTrue(ir.abilityMobilitySummary.hasAllDashesUnstoppable);
}

export function hasAnySpellShield(ir: CanonicalChampionIR): boolean {
  const keys = ir.abilityMobilitySummary.spellShieldKeys;
  return keys.value !== 'UNKNOWN' && keys.value.length > 0;
}

export function hasAllySpellShield(ir: CanonicalChampionIR): boolean {
  return ABILITY_SLOTS.some(k => {
    const ab = ir.abilities[k];
    return (
      (ab.ccProtection.kind.value === 'SPELL_SHIELD' ||
        Boolean(ab.ccProtection.kind.notes?.some(n => n.includes('SPELL_SHIELD')))) &&
      isFieldTrue(ab.ccProtection.protectsAllies)
    );
  });
}

export function hasAllyProtectionAbility(ir: CanonicalChampionIR): boolean {
  const keys = ir.abilityMobilitySummary.allyProtectionKeys;
  return keys.value !== 'UNKNOWN' && keys.value.length > 0;
}

export function hasAllyInvulnerabilityAbility(ir: CanonicalChampionIR): boolean {
  return ABILITY_SLOTS.some(k => {
    const ab = ir.abilities[k];
    return ab.ccProtection.kind.value === 'INVULNERABILITY' && isFieldTrue(ab.ccProtection.protectsAllies);
  });
}

export function hasDeathPreventionAbility(ir: CanonicalChampionIR): boolean {
  if (isFieldTrue(ir.survivability.deathPrevention)) return true;
  return ABILITY_SLOTS.some(k => {
    const ab = ir.abilities[k];
    return (
      ab.ccProtection.kind.value === 'DEATH_PREVENTION' ||
      (ab.specialMechanics.delaysDeath.value !== null && ab.specialMechanics.delaysDeath.value !== 'UNKNOWN')
    );
  });
}

export function hasAllyDeathPreventionAbility(ir: CanonicalChampionIR): boolean {
  return ABILITY_SLOTS.some(k => {
    const ab = ir.abilities[k];
    if (!isFieldTrue(ab.ccProtection.protectsAllies)) return false;
    return (
      ab.ccProtection.kind.value === 'DEATH_PREVENTION' ||
      (ab.specialMechanics.delaysDeath.value !== null && ab.specialMechanics.delaysDeath.value !== 'UNKNOWN')
    );
  });
}

/**
 * Herramientas reales de rescate frente a dive letal o prevención de muerte aliada.
 * Mantiene estrictamente separados:
 *   - Rescate contra daño letal / prevención de muerte (hasAllyDiveRescueAbility, hasAllyDeathPreventionAbility)
 *   - Escudo de hechizos aliado (hasAllySpellShield, p.ej. Morgana E: NO previene burst físico)
 *   - Protección aliada general (hasAllyProtectionAbility)
 *   - Limpieza de CC (hasCleanseAbility, p.ej. Milio R)
 *   - Invulnerabilidad (hasInvulnerabilityAbility vs hasAllyInvulnerabilityAbility, excluyendo estasis neutral Bard R)
 *   - Intargetabilidad (hasUntargetabilityAbility)
 */
export function hasAllyDiveRescueAbility(ir: CanonicalChampionIR): boolean {
  if (isFieldTrue(ir.survivability.allyRescue)) return true;
  return hasAllyInvulnerabilityAbility(ir) || hasAllyDeathPreventionAbility(ir);
}

export function hasInvulnerabilityAbility(ir: CanonicalChampionIR): boolean {
  const keys = ir.abilityMobilitySummary.invulnerabilityKeys;
  return keys.value !== 'UNKNOWN' && keys.value.length > 0;
}

export function hasUntargetabilityAbility(ir: CanonicalChampionIR): boolean {
  const keys = ir.abilityMobilitySummary.untargetabilityKeys;
  return keys.value !== 'UNKNOWN' && keys.value.length > 0;
}

export function hasCleanseAbility(ir: CanonicalChampionIR): boolean {
  const keys = ir.abilityMobilitySummary.cleanseKeys;
  return keys.value !== 'UNKNOWN' && keys.value.length > 0;
}

export function hasParryAbility(ir: CanonicalChampionIR): boolean {
  const keys = ir.abilityMobilitySummary.parryKeys;
  return keys.value !== 'UNKNOWN' && keys.value.length > 0;
}

export function hasChanneledUlt(ir: CanonicalChampionIR): boolean {
  return isFieldTrue(ir.abilities.R.channeling.isChanneled);
}

/**
 * Distingue definitivas canalizadas ofensivas/de área en combo (MF, Katarina, Nunu, Karthus, Fiddlesticks, Vel'Koz...)
 * frente a canales puramente de rescate aliado (Shen R), desenganche defensivo puro de tanque (Poppy R),
 * montaje de movilidad fuera de combate (Quinn R) o supresión mono-objetivo (Warwick R).
 */
export function hasOffensiveWomboChanneledUlt(ir: CanonicalChampionIR): boolean {
  const r = ir.abilities.R;
  if (!isFieldTrue(r.channeling.isChanneled)) return false;
  if (r.targetScope.value === 'ALLY') return false;
  if (isFieldTrue(r.channeling.isDefensiveChannel)) return false;
  const isTank = isFieldTrue(ir.survivability.inflatedResistancesTank);
  const isPureDefensiveTankR =
    isTank && (isFieldTrue(ir.crowdControlSummary.disengagePeel) || isFieldTrue(ir.crowdControlSummary.antiDashZone));
  if (isPureDefensiveTankR) return false;
  if (isFieldTrue(ir.utility.enchanterSteroid)) return false;

  const rStates = r.crowdControlApplied.states.value;
  const isSingleSuppressionDash =
    r.targetScope.value === 'ENEMY' &&
    !isFieldTrue(r.crowdControlApplied.isAreaOfEffect) &&
    rStates !== 'UNKNOWN' &&
    rStates.includes('SUPPRESSION') &&
    ir.damageProfile.primaryStyle.value === 'PHYSICAL';
  if (isSingleSuppressionDash) return false;

  const isSingleTargetMarksmanSnipe =
    r.targetScope.value === 'ENEMY' &&
    !isFieldTrue(r.crowdControlApplied.isAreaOfEffect) &&
    !isFieldTrue(ir.utility.hasAOEInitiation) &&
    ir.damageProfile.primaryStyle.value === 'PHYSICAL' &&
    ir.damageProfile.cadence.value === 'AUTO_ATTACK_SUSTAINED' &&
    isFieldTrue(ir.crowdControlSummary.disengagePeel);
  if (isSingleTargetMarksmanSnipe) return false;

  return (
    isFieldTrue(r.crowdControlApplied.isAreaOfEffect) ||
    ir.damageProfile.primaryStyle.value === 'MAGIC' ||
    ir.damageProfile.primaryStyle.value === 'TRUE' ||
    isFieldTrue(ir.utility.hasMajorProjectileUlt) ||
    isFieldTrue(ir.utility.hasAOEInitiation)
  );
}

export function hasHardCcUlt(ir: CanonicalChampionIR): boolean {
  return isFieldTrue(ir.crowdControlSummary.hardCcUlt);
}

export function dashIntensityOf(ir: CanonicalChampionIR): 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'UNKNOWN' {
  return ir.abilityMobilitySummary.dashIntensity.value;
}

export function isPrimaryCarryKit(ir: CanonicalChampionIR): boolean {
  const isMelee = isFieldTrue(ir.attackProfile.isMeleeBase);
  const baseRange = fieldNumOr(ir.attackProfile.baseRange, 0);
  const cadence = ir.damageProfile.cadence.value;
  const enchanter = isFieldTrue(ir.utility.enchanterSteroid);
  return (
    cadence === 'ON_HIT_HYPERCARRY' ||
    (!isMelee && cadence === 'AUTO_ATTACK_SUSTAINED' && baseRange >= 525 && !enchanter)
  );
}

export function isDeployableSustainedZoneMage(ir: CanonicalChampionIR): boolean {
  return Boolean(
    isFieldFalse(ir.attackProfile.isMeleeBase) &&
      fieldNumOr(ir.attackProfile.baseRange, 0) >= 500 &&
      ir.macroAndTemporal.cooldownDependence.value === 'LOW' &&
      ir.macroAndTemporal.waveclear.value === 'VERY_HIGH' &&
      ir.macroAndTemporal.poke.value !== 'UNKNOWN' &&
      ir.macroAndTemporal.poke.value !== 'VERY_HIGH'
  );
}

/**
 * Evaluador canónico de peeler/protector dedicado usando estrictamente CanonicalChampionIR.
 * Separa autoprotección (Sivir E, Vayne Q) de protección/desenganche real hacia aliados.
 */
export function isCanonicalPeeler(ir: CanonicalChampionIR): boolean {
  if (isPrimaryCarryKit(ir)) return false;

  const isMelee = isFieldTrue(ir.attackProfile.isMeleeBase);
  const isTank = isFieldTrue(ir.survivability.inflatedResistancesTank);
  const enchanter = isFieldTrue(ir.utility.enchanterSteroid);
  const allyRescue = isFieldTrue(ir.survivability.allyRescue);
  const allyProt = hasAllyProtectionAbility(ir);

  if (isMelee && !isTank && !enchanter && !allyRescue && !allyProt) {
    return false;
  }

  const antiDashZone = isFieldTrue(ir.crowdControlSummary.antiDashZone);
  const protectiveInvuln = hasInvulnerabilityAbility(ir) && isTank;
  const protectiveWall = isFieldTrue(ir.survivability.projectileWall) && isTank;
  const dedicatedDisengage =
    isFieldTrue(ir.crowdControlSummary.disengagePeel) && (isTank || isFieldFalse(ir.attackProfile.isMeleeBase));

  return allyRescue || enchanter || antiDashZone || protectiveInvuln || protectiveWall || dedicatedDisengage;
}

/**
 * Evaluador canónico de split-pusher dedicado usando estrictamente CanonicalChampionIR.
 */
export function isCanonicalSplitPusher(ir: CanonicalChampionIR): boolean {
  if (isFieldTrue(ir.survivability.inflatedResistancesTank)) return false;
  if (!isFieldTrue(ir.attackProfile.isMeleeBase)) return false;

  const sidePressure = ir.macroAndTemporal.sideLanePressure.value;
  const isVeryHighSide = sidePressure === 'VERY_HIGH';
  const isHighSide = sidePressure === 'HIGH';
  if (!isVeryHighSide && !isHighSide) return false;

  const scaling = ir.macroAndTemporal.scaling.value;
  const latePower = ir.macroAndTemporal.latePower.value;
  const isScaling =
    scaling === 'HIGH' ||
    scaling === 'VERY_HIGH' ||
    latePower === 'HIGH' ||
    latePower === 'VERY_HIGH';
  if (!isScaling) return false;

  const cadence = ir.damageProfile.cadence.value;
  const isAutoReliant = cadence === 'AUTO_ATTACK_SUSTAINED' || cadence === 'ON_HIT_HYPERCARRY';
  const createsTerrain = isFieldTrue(ir.utility.createsTerrain);
  const dealsTrue = isFieldTrue(ir.damageProfile.dealsTrue);
  const percentHp = isFieldTrue(ir.damageProfile.percentMaxHp);
  const hasStructurePressure =
    isAutoReliant || createsTerrain || (isVeryHighSide && (dealsTrue || percentHp));
  if (!hasStructurePressure) return false;

  const aaImmune = isFieldTrue(ir.survivability.basicAttackImmunity);
  const deathPrev = isFieldTrue(ir.survivability.deathPrevention);
  const hasDedicatedSplitMechanics =
    aaImmune || deathPrev || createsTerrain || (isVeryHighSide && (dealsTrue || percentHp));

  if (isVeryHighSide && hasDedicatedSplitMechanics) return true;
  if (isHighSide && (aaImmune || deathPrev || createsTerrain)) return true;
  return false;
}

export interface EnemyBypassProfile {
  hasSustainedCCImmunity: boolean;
  sustainedImmunityKeys: AbilityKey[];
  hasAllDashesUnstoppable: boolean;
  unstoppableDashKeys: AbilityKey[];
  hasPunctualUnstoppableCast: boolean;
  punctualUnstoppableKeys: AbilityKey[];
  hasSpellShield: boolean;
  spellShieldKeys: AbilityKey[];
  allySpellShieldKeys: AbilityKey[];
  selfSpellShieldKeys: AbilityKey[];
  hasParry: boolean;
  parryKeys: AbilityKey[];
  hasCleanse: boolean;
  cleanseKeys: AbilityKey[];
  hasBlinks: boolean;
  blinkKeys: AbilityKey[];
}

export function getEnemyBypassProfileFromIR(ir: CanonicalChampionIR): EnemyBypassProfile {
  const mob = ir.abilityMobilitySummary;
  const sustainedImmunityKeys =
    hasSustainedCCImmunity(ir) && mob.sustainedCCImmunityKeys.value !== 'UNKNOWN'
      ? mob.sustainedCCImmunityKeys.value
      : [];
  const unstoppableDashKeys =
    hasAllDashesUnstoppable(ir) && mob.unstoppableChargeKeys.value !== 'UNKNOWN'
      ? mob.unstoppableChargeKeys.value
      : [];
  const punctualUnstoppableKeys = ABILITY_SLOTS.filter(k => {
    const ab = ir.abilities[k];
    return ab.ccProtection.kind.value === 'UNSTOPPABLE_DURING_CAST';
  });
  const spellShieldKeys =
    mob.spellShieldKeys.value !== 'UNKNOWN' ? mob.spellShieldKeys.value : [];
  const allySpellShieldKeys = spellShieldKeys.filter(k =>
    isFieldTrue(ir.abilities[k].ccProtection.protectsAllies)
  );
  const selfSpellShieldKeys = spellShieldKeys.filter(
    k => !isFieldTrue(ir.abilities[k].ccProtection.protectsAllies)
  );
  const parryKeys = mob.parryKeys.value !== 'UNKNOWN' ? mob.parryKeys.value : [];
  const cleanseKeys = mob.cleanseKeys.value !== 'UNKNOWN' ? mob.cleanseKeys.value : [];
  const blinkKeys = mob.blinkKeys.value !== 'UNKNOWN' ? mob.blinkKeys.value : [];

  return {
    hasSustainedCCImmunity: hasSustainedCCImmunity(ir),
    sustainedImmunityKeys,
    hasAllDashesUnstoppable: hasAllDashesUnstoppable(ir),
    unstoppableDashKeys,
    hasPunctualUnstoppableCast: punctualUnstoppableKeys.length > 0,
    punctualUnstoppableKeys,
    hasSpellShield: spellShieldKeys.length > 0,
    spellShieldKeys,
    allySpellShieldKeys,
    selfSpellShieldKeys,
    hasParry: parryKeys.length > 0,
    parryKeys,
    hasCleanse: cleanseKeys.length > 0,
    cleanseKeys,
    hasBlinks: blinkKeys.length > 0,
    blinkKeys,
  };
}

// -----------------------------------------------------------------------------
// Canonical Carry Protection Assessment
// -----------------------------------------------------------------------------

export interface CanonicalCarryThreatCoverage {
  id: 'DIVE' | 'LOCKDOWN';
  enemies: string[];
  coveredBy: string[];
  tools: string[];
  coveredFraction: number;
}

export interface CanonicalCarryProtectionResult {
  threats: CanonicalCarryThreatCoverage[];
  coverers: string[];
  coverage: number | null;
}

export function assessCanonicalCarryProtection<T extends { championId: string }>(
  hyper: T,
  allySquad: readonly T[],
  enemySquad: readonly T[],
  irOf: (p: T) => CanonicalChampionIR
): CanonicalCarryProtectionResult {
  const hyperIR = irOf(hyper);
  const divers = enemySquad.filter(b => {
    const bIR = irOf(b);
    return (
      isFieldTrue(bIR.attackProfile.isMeleeBase) &&
      (dashIntensityOf(bIR) === 'HIGH' || hasBlinkAbility(bIR)) &&
      !isFieldTrue(bIR.survivability.inflatedResistancesTank)
    );
  });
  const lockers = enemySquad.filter(b => {
    const bIR = irOf(b);
    return (
      isFieldTrue(bIR.crowdControlSummary.hook) ||
      isFieldTrue(bIR.crowdControlSummary.suppression) ||
      isFieldTrue(bIR.crowdControlSummary.banishToRealm)
    );
  });

  const allies = allySquad.filter(p => p !== hyper && p.championId !== hyper.championId);
  const threats: CanonicalCarryThreatCoverage[] = [];

  const isAllyProtectionProvider = (pIR: CanonicalChampionIR): boolean => {
    if (hasAllyDiveRescueAbility(pIR)) return true;
    if (isPrimaryCarryKit(pIR)) return false;
    if (
      isFieldTrue(pIR.attackProfile.isMeleeBase) &&
      !isFieldTrue(pIR.survivability.inflatedResistancesTank) &&
      !isFieldTrue(pIR.utility.enchanterSteroid)
    ) {
      return false;
    }
    return true;
  };

  if (divers.length > 0) {
    const zone = allies.filter(p => isFieldTrue(irOf(p).crowdControlSummary.antiDashZone));
    const hard = allies.filter(p => {
      const pIR = irOf(p);
      return (
        !isFieldTrue(pIR.crowdControlSummary.antiDashZone) &&
        isAllyProtectionProvider(pIR) &&
        (isFieldTrue(pIR.crowdControlSummary.disengagePeel) ||
          isFieldTrue(pIR.crowdControlSummary.pointAndClickCC) ||
          isFieldTrue(pIR.crowdControlSummary.suppression) ||
          hasAllyDiveRescueAbility(pIR)) &&
        (divers.length <= 1 || isFieldFalse(pIR.attackProfile.isMeleeBase))
      );
    });
    const selfCover =
      hasAnySpellShield(hyperIR) ||
      hasInvulnerabilityAbility(hyperIR) ||
      hasUntargetabilityAbility(hyperIR);
    const coverCount =
      zone.length > 0
        ? divers.length
        : Math.min(divers.length, hard.length + (selfCover ? 1 : 0));
    const coveredBy = (zone.length > 0 ? zone : hard).map(p => p.championId);
    const tools = [
      ...new Set([
        ...zone.map(() => 'createsAntiDashZone'),
        ...hard.map(p => {
          const pIR = irOf(p);
          return hasAllyDiveRescueAbility(pIR)
            ? 'hasAllyRescue'
            : isFieldTrue(pIR.crowdControlSummary.disengagePeel)
            ? 'hasDisengagePeel'
            : 'hardCC';
        }),
      ]),
    ];
    threats.push({
      id: 'DIVE',
      enemies: divers.map(d => d.championId),
      coveredBy,
      tools,
      coveredFraction: divers.length ? Math.min(1, coverCount / divers.length) : 0,
    });
  }

  if (lockers.length > 0) {
    const selfCover =
      hasAnySpellShield(hyperIR) ||
      hasInvulnerabilityAbility(hyperIR) ||
      hasUntargetabilityAbility(hyperIR) ||
      hasBlinkAbility(hyperIR);
    const cov = allies.filter(p => {
      const pIR = irOf(p);
      return (
        isAllyProtectionProvider(pIR) &&
        (isFieldTrue(pIR.survivability.projectileWall) ||
          hasAllyDiveRescueAbility(pIR) ||
          hasAllySpellShield(pIR) ||
          (isFieldFalse(pIR.attackProfile.isMeleeBase) &&
            (isFieldTrue(pIR.crowdControlSummary.pointAndClickCC) ||
              isFieldTrue(pIR.crowdControlSummary.suppression))))
      );
    });
    const covered = selfCover ? 1 : cov.length ? Math.min(1, cov.length / lockers.length) : 0;
    threats.push({
      id: 'LOCKDOWN',
      enemies: lockers.map(d => d.championId),
      coveredBy: cov.map(p => p.championId),
      tools: [
        ...new Set(
          cov.map(p => {
            const pIR = irOf(p);
            return isFieldTrue(pIR.survivability.projectileWall)
              ? 'hasProjectileWall'
              : hasAllyDiveRescueAbility(pIR)
              ? 'hasAllyRescue'
              : hasAllySpellShield(pIR)
              ? 'hasAllySpellShield'
              : 'rangedHardCC';
          })
        ),
      ],
      coveredFraction: covered,
    });
  }

  const coverers = [
    ...new Set(threats.flatMap(t => (t.coveredFraction > 0 ? t.coveredBy : []))),
  ];
  const coverage = threats.length
    ? threats.reduce((sum, t) => sum + t.coveredFraction, 0) / threats.length
    : null;
  return { threats, coverers, coverage };
}

// -----------------------------------------------------------------------------
// Shared Strategic-Mechanical Predicates (consumed across M3–M5)
// -----------------------------------------------------------------------------

export function isMajorTrueDamageThreatFromIR(ir: CanonicalChampionIR): boolean {
  return isFieldTrue(ir.damageProfile.trueDamageThreat);
}

export function isSustainedCarryDpsKitFromIR(ir: CanonicalChampionIR): boolean {
  if (isFieldTrue(ir.survivability.inflatedResistancesTank) || isFieldTrue(ir.utility.enchanterSteroid)) {
    return false;
  }
  const cadence = ir.damageProfile.cadence.value;
  const tfRange = fieldNumOr(
    ir.attackProfile.teamfightRange,
    fieldNumOr(ir.attackProfile.baseRange, 0)
  );
  if (isFieldFalse(ir.attackProfile.isMeleeTeamfight)) {
    if (
      tfRange >= 500 &&
      (cadence === 'ON_HIT_HYPERCARRY' || cadence === 'AUTO_ATTACK_SUSTAINED')
    ) {
      return true;
    }
    const cd = ir.macroAndTemporal.cooldownDependence.value;
    const late = ir.macroAndTemporal.latePower.value;
    const scaling = ir.macroAndTemporal.scaling.value;
    if (isDeployableSustainedZoneMage(ir)) return true;
    if (cd === 'LOW' && (late === 'VERY_HIGH' || scaling === 'VERY_HIGH')) return true;
    if (isFieldTrue(ir.utility.createsTerrain) && late === 'VERY_HIGH' && scaling === 'VERY_HIGH') {
      return true;
    }
    return false;
  }
  if (isFieldTrue(ir.attackProfile.isMeleeTeamfight)) {
    return Boolean(
      (cadence === 'ON_HIT_HYPERCARRY' || cadence === 'AUTO_ATTACK_SUSTAINED') &&
        (cadence === 'ON_HIT_HYPERCARRY' ||
          isFieldTrue(ir.damageProfile.percentMaxHp) ||
          isMajorTrueDamageThreatFromIR(ir))
    );
  }
  return false;
}

export function isHardDiveThreatFromIR(ir: CanonicalChampionIR): boolean {
  if (isFieldTrue(ir.survivability.inflatedResistancesTank)) return false;
  return (
    dashIntensityOf(ir) === 'HIGH' ||
    hasBlinkAbility(ir) ||
    isFieldTrue(ir.abilityMobilitySummary.hasLinearCharge)
  );
}

export function isHardEngageToolFromIR(ir: CanonicalChampionIR): boolean {
  const isSlowDefensiveWarden = Boolean(
    dashIntensityOf(ir) === 'LOW' &&
      !isFieldTrue(ir.utility.hasAOEInitiation) &&
      !isFieldTrue(ir.crowdControlSummary.pointAndClickCC) &&
      !isFieldTrue(ir.crowdControlSummary.hook) &&
      (hasAllyDiveRescueAbility(ir) || isFieldTrue(ir.crowdControlSummary.antiDashZone))
  );
  if (isSlowDefensiveWarden) return false;
  return Boolean(
    (isFieldTrue(ir.attackProfile.isMeleeBase) &&
      (isFieldTrue(ir.utility.hasAOEInitiation) ||
        isFieldTrue(ir.crowdControlSummary.knockup) ||
        isFieldTrue(ir.crowdControlSummary.suppression) ||
        (isFieldTrue(ir.crowdControlSummary.pointAndClickCC) && hasAnyDashOrChargeMobility(ir)))) ||
      isFieldTrue(ir.crowdControlSummary.hook) ||
      (isFieldFalse(ir.attackProfile.isMeleeBase) &&
        isFieldTrue(ir.utility.hasMajorProjectileUlt) &&
        hasHardCcUlt(ir))
  );
}

/**
 * Peel/desenganche DEDICADO DE EQUIPO (contracto consciente de rol):
 * exige `roleInfo` explícito para evitar que habilidades de auto-escape/kiting de carries
 * (Caitlyn E, Draven E, Quinn E, Tristana R, Vayne E, Jayce E, LeeSin R) se cuenten como peel de equipo.
 */
export function isTeamDisengageOrPeelToolFromIR(
  ir: CanonicalChampionIR,
  roleInfo: CanonicalParticipantRoleInfo
): boolean {
  return Boolean(
    isFieldTrue(ir.crowdControlSummary.antiDashZone) ||
      isFieldTrue(ir.crowdControlSummary.grounding) ||
      hasAllyDiveRescueAbility(ir) ||
      isCanonicalPeeler(ir) ||
      (isFieldTrue(ir.crowdControlSummary.disengagePeel) &&
        (roleInfo.isConfirmedOrAllPlausibleIn(['SUPPORT']) ||
          isFieldTrue(ir.survivability.inflatedResistancesTank) ||
          isFieldTrue(ir.utility.enchanterSteroid)))
  );
}

/**
 * Desenganche A NIVEL DE KIT (agnóstico de rol): incluye herramientas de auto-desenganche/self-peel
 * del propio campeón además del peel de equipo. No usar para cubrir déficits de peel del equipo.
 */
export function isKitSelfOrTeamDisengageFromIR(ir: CanonicalChampionIR): boolean {
  return Boolean(
    isFieldTrue(ir.crowdControlSummary.antiDashZone) ||
      isFieldTrue(ir.crowdControlSummary.grounding) ||
      hasAllyDiveRescueAbility(ir) ||
      isCanonicalPeeler(ir) ||
      isFieldTrue(ir.crowdControlSummary.disengagePeel)
  );
}

/**
 * Wrapper de compatibilidad pública: delega al contrato consciente de rol cuando se pasa `roleInfo`,
 * o explícitamente al contrato agnóstico de rol cuando se omite.
 */
export function isDisengageOrPeelToolFromIR(
  ir: CanonicalChampionIR,
  roleInfo?: CanonicalParticipantRoleInfo
): boolean {
  return roleInfo
    ? isTeamDisengageOrPeelToolFromIR(ir, roleInfo)
    : isKitSelfOrTeamDisengageFromIR(ir);
}

export function assessCanonicalCarryProtectionWithCapacity<T extends { championId: string }>(
  hyper: T,
  allySquad: readonly T[],
  enemySquad: readonly T[],
  irOf: (p: T) => CanonicalChampionIR
): CanonicalCarryProtectionResult & {
  singleAntiDashVsMultiDive: boolean;
  cleanseOnlyLimitedVsBurst: boolean;
  zoneBypassedByBlinkOrUnstoppable: boolean;
} {
  const base = assessCanonicalCarryProtection(hyper, allySquad, enemySquad, irOf);
  let coverage = base.coverage;
  let singleAntiDashVsMultiDive = false;
  let cleanseOnlyLimitedVsBurst = false;
  let zoneBypassedByBlinkOrUnstoppable = false;

  const diveThreat = base.threats.find(t => t.id === 'DIVE');
  if (diveThreat) {
    const allyZonePeelers = allySquad.filter(
      a => a !== hyper && isFieldTrue(irOf(a).crowdControlSummary.antiDashZone)
    );
    const allyHardDivePeelers = allySquad.filter(a => {
      if (a === hyper) return false;
      const aIR = irOf(a);
      if (isFieldTrue(aIR.crowdControlSummary.antiDashZone)) return false;
      return (
        isCanonicalPeeler(aIR) &&
        (isFieldTrue(aIR.crowdControlSummary.disengagePeel) ||
          isFieldTrue(aIR.crowdControlSummary.pointAndClickCC) ||
          isFieldTrue(aIR.crowdControlSummary.suppression) ||
          hasAllyDiveRescueAbility(aIR))
      );
    });

    if (allyZonePeelers.length > 0 && allyHardDivePeelers.length === 0) {
      const enemyById = new Map<string, CanonicalChampionIR>();
      for (const e of enemySquad) {
        enemyById.set(e.championId, irOf(e));
      }
      const bypassingDivers = diveThreat.enemies.filter(enemyId => {
        const eIR = enemyById.get(enemyId);
        if (!eIR) return false;
        return (
          !hasStoppablePhysicalDash(eIR) &&
          (hasBlinkAbility(eIR) || hasAllDashesUnstoppable(eIR) || hasSustainedCCImmunity(eIR))
        );
      });
      if (bypassingDivers.length > 0) {
        zoneBypassedByBlinkOrUnstoppable = true;
        const stoppableCoveredRatio =
          (diveThreat.enemies.length - bypassingDivers.length) / diveThreat.enemies.length;
        coverage = Math.min(coverage ?? stoppableCoveredRatio, stoppableCoveredRatio);
      }
    }

    if (
      diveThreat.enemies.length >= 2 &&
      allyZonePeelers.length === 1 &&
      allyHardDivePeelers.length === 0
    ) {
      singleAntiDashVsMultiDive = true;
      coverage = Math.min(coverage ?? 0.45, 0.45);
    }

    const peelers = allySquad.filter(a => a !== hyper && isCanonicalPeeler(irOf(a)));
    const cleanseOnlyPeelers = peelers.filter(a => {
      const aIR = irOf(a);
      return (
        hasCleanseAbility(aIR) &&
        !hasAllyDiveRescueAbility(aIR) &&
        !isFieldTrue(aIR.crowdControlSummary.antiDashZone)
      );
    });
    if (
      diveThreat.enemies.length >= 2 &&
      cleanseOnlyPeelers.length > 0 &&
      peelers.length === cleanseOnlyPeelers.length
    ) {
      cleanseOnlyLimitedVsBurst = true;
    }
  }

  return {
    ...base,
    coverage,
    singleAntiDashVsMultiDive,
    cleanseOnlyLimitedVsBurst,
    zoneBypassedByBlinkOrUnstoppable,
  };
}

