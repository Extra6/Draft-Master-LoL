/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * CanonicalChampionIR — Capa canónica de conocimiento mecánico y estratégico (Stage 2).
 * Fuente única de verdad con procedencia verificable, estado de verificación,
 * conflictos explícitos y preservación estricta de UNKNOWN.
 */

import type { Role } from '../../types';
import type { LaneRating, EffectiveRangeTier, ProfileStatus } from '../../utils/championLaneProfiles';
import type { DamageCategory, AbilityDamageDetail } from '../../utils/championCapabilities';
import type { AbilityKey, DisplacementSpec, ZoneSpec } from '../interactions/types';

export type EvidenceSourceId =
  | 'DATA_DRAGON'
  | 'ABILITY_MODELS'
  | 'ABILITY_PROFILES'
  | 'CAPABILITY_REGISTRY'
  | 'LANE_PROFILES'
  | 'ROLE_PROFILES'
  | 'CURATED_MODELS'
  | 'DDRAGON_DISCREPANCIES';

export interface EvidenceSource {
  sourceId: EvidenceSourceId;
  version: string;
  ref: string;
  method: string;
  prop?: string;
  factConfidence?: 'ALTA' | 'MEDIA' | 'BAJA';
  factValidation?: 'CONFIRMADO_POR_DOS_FUENTES' | 'UNA_FUENTE' | 'NO_VERIFICADO';
  rawValue?: unknown;
  condition?: string;
}

export type VerificationStatus =
  | 'VERIFIED'
  | 'PARTIALLY_VERIFIED'
  | 'UNKNOWN'
  | 'CONFLICTING';

export type FieldConfidence = 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE';

export interface FieldConflict {
  fieldPath: string;
  sources: Array<{
    sourceId: EvidenceSourceId;
    ref: string;
    value: unknown;
  }>;
  resolutionRule: string;
}

export interface SourcedField<T> {
  value: T | 'UNKNOWN';
  status: VerificationStatus;
  confidence: FieldConfidence;
  sources: EvidenceSource[];
  conflicts?: FieldConflict[];
  notes?: string[];
}

export type MobilityKind =
  | 'DASH'
  | 'BLINK'
  | 'SPEED_SURGE'
  | 'UNSTOPPABLE_CHARGE'
  | 'TERRAIN_LEAP';

export type CCProtectionKind =
  | 'NONE'
  | 'SPELL_SHIELD'
  | 'CLEANSE'
  | 'SPELL_PARRY'
  | 'INVULNERABILITY'
  | 'UNTARGETABILITY'
  | 'PASSIVE_ABSORPTION'
  | 'UNSTOPPABLE_DURING_CAST'
  | 'TOTAL_IMMUNITY'
  | 'DEATH_PREVENTION';

export type TargetScope =
  | 'SELF'
  | 'ALLY'
  | 'ENEMY'
  | 'AREA'
  | 'TERRAIN'
  | 'MIXED';

export type AbilityDeliveryKind =
  | 'SKILLSHOT'
  | 'POINT_CLICK'
  | 'GROUND_AREA'
  | 'SELF'
  | 'PROJECTILE'
  | 'AREA'
  | 'AURA'
  | 'LINE'
  | 'TARGETED'
  | 'TRAP'
  | 'BEAM'
  | 'MELEE'
  | 'CHANNEL';

export type DamageCadence =
  | 'AUTO_ATTACK_SUSTAINED'
  | 'ON_HIT_HYPERCARRY'
  | 'SPELL_BURST_OR_ROTATION'
  | 'HYBRID';

export interface ConditionalAbilityEffect {
  conditionType: string;
  requiredState?: string;
  resultingEffect: string;
  confidence: FieldConfidence;
  sources: EvidenceSource[];
}

export interface CanonicalAbilityIR {
  key: AbilityKey;
  name: SourcedField<string>;
  officialRef: string | null;
  targetScope: SourcedField<TargetScope>;
  deliveryKinds: SourcedField<AbilityDeliveryKind[]>;
  rangeBurn: SourcedField<number[] | string | null>;
  cooldownBurn: SourcedField<number[] | null>;
  mobility: {
    kinds: SourcedField<MobilityKind[]>;
    interruptibleByAntiDash: SourcedField<boolean>;
    crossesTerrain: SourcedField<boolean>;
  };
  crowdControlApplied: {
    states: SourcedField<string[]>;
    appliesKnockup: SourcedField<boolean>;
    isAreaOfEffect: SourcedField<boolean>;
    reliable: SourcedField<boolean>;
    displacement: SourcedField<DisplacementSpec | null>;
    wallStun: SourcedField<boolean>;
    groundsTargets: SourcedField<boolean>;
    interceptsDashes: SourcedField<boolean>;
  };
  ccProtection: {
    kind: SourcedField<CCProtectionKind>;
    protectsAllies: SourcedField<boolean>;
    windowSeconds: SourcedField<number | null>;
    returnsStunToSource: SourcedField<boolean>;
  };
  channeling: {
    isChanneled: SourcedField<boolean>;
    canBeInterrupted: SourcedField<boolean>;
    isDefensiveChannel: SourcedField<boolean>;
    interruptsEnemyChannel: SourcedField<boolean>;
  };
  conditionalEffects: ConditionalAbilityEffect[];
  activationConditions: SourcedField<string[]>;
  damage: {
    types: SourcedField<('PHYSICAL' | 'MAGIC' | 'TRUE')[]>;
    percentMaxHp: SourcedField<boolean>;
    trueDamage: SourcedField<boolean>;
  };
  sustainAndMitigation: {
    healsSelf: SourcedField<boolean>;
    healsAllies: SourcedField<boolean>;
    shieldsSelf: SourcedField<boolean>;
    shieldsAllies: SourcedField<boolean>;
  };
  zone: SourcedField<ZoneSpec | null>;
  specialMechanics: {
    delaysDeath: SourcedField<{ savesOnTakedown: boolean } | null>;
    takedownReset: SourcedField<boolean>;
    recastable: SourcedField<boolean>;
    selfCostOrDamage: SourcedField<string | null>;
  };
}

export interface CanonicalChampionIR {
  championId: string;
  normalizedId: string;
  championName: string;
  title: string;
  tags: string[];
  resourceType: SourcedField<string>;
  attackProfile: {
    baseRange: SourcedField<number>;
    earlyRange: SourcedField<number>;
    teamfightRange: SourcedField<number>;
    isMeleeBase: SourcedField<boolean>;
    isMeleeEarly: SourcedField<boolean>;
    isMeleeTeamfight: SourcedField<boolean>;
  };
  abilities: Record<AbilityKey, CanonicalAbilityIR>;
  abilityMobilitySummary: {
    mobilityKindsPresent: SourcedField<MobilityKind[]>;
    stoppableDashKeys: SourcedField<AbilityKey[]>;
    unstoppableChargeKeys: SourcedField<AbilityKey[]>;
    blinkKeys: SourcedField<AbilityKey[]>;
    terrainLeapKeys: SourcedField<AbilityKey[]>;
    speedSurgeKeys: SourcedField<AbilityKey[]>;
    hasAnyStoppableDash: SourcedField<boolean>;
    hasAllDashesUnstoppable: SourcedField<boolean>;
    hasSustainedCCImmunity: SourcedField<boolean>;
    hasLinearCharge: SourcedField<boolean>;
    requiresAllyTarget: SourcedField<boolean>;
    dashIntensity: SourcedField<'NONE' | 'LOW' | 'MEDIUM' | 'HIGH'>;
    sustainedCCImmunityKeys: SourcedField<AbilityKey[]>;
    spellShieldKeys: SourcedField<AbilityKey[]>;
    cleanseKeys: SourcedField<AbilityKey[]>;
    parryKeys: SourcedField<AbilityKey[]>;
    invulnerabilityKeys: SourcedField<AbilityKey[]>;
    untargetabilityKeys: SourcedField<AbilityKey[]>;
    passiveAbsorptionKeys: SourcedField<AbilityKey[]>;
    allyProtectionKeys: SourcedField<AbilityKey[]>;
    selfOnlyProtectionKeys: SourcedField<AbilityKey[]>;
  };
  crowdControlSummary: {
    knockup: SourcedField<boolean>;
    suppression: SourcedField<boolean>;
    silence: SourcedField<boolean>;
    grounding: SourcedField<boolean>;
    hook: SourcedField<boolean>;
    wallStun: SourcedField<boolean>;
    perimeterStun: SourcedField<boolean>;
    banishToRealm: SourcedField<boolean>;
    disengagePeel: SourcedField<boolean>;
    antiDashZone: SourcedField<boolean>;
    pointAndClickCC: SourcedField<boolean>;
    blind: SourcedField<boolean>;
    channelInterrupt: SourcedField<boolean>;
    hardCcUlt: SourcedField<boolean>;
  };
  damageProfile: {
    primaryStyle: SourcedField<DamageCategory>;
    dealsPhysical: SourcedField<boolean>;
    dealsMagic: SourcedField<boolean>;
    dealsTrue: SourcedField<boolean>;
    sourcesByType: SourcedField<AbilityDamageDetail>;
    cadence: SourcedField<DamageCadence>;
    percentMaxHp: SourcedField<boolean>;
    trueDamageThreat: SourcedField<boolean>;
    resistanceShredOrSteal: SourcedField<boolean>;
    shieldBreak: SourcedField<boolean>;
    delayedExecute: SourcedField<boolean>;
    sustainedAntiTank: SourcedField<boolean>;
  };
  survivability: {
    inflatedResistancesTank: SourcedField<boolean>;
    lowMobilitySquishy: SourcedField<boolean>;
    selfHealing: SourcedField<boolean>;
    allyHealing: SourcedField<boolean>;
    selfShielding: SourcedField<boolean>;
    allyShielding: SourcedField<boolean>;
    passiveShield: SourcedField<boolean>;
    basicAttackImmunity: SourcedField<boolean>;
    projectileWall: SourcedField<boolean>;
    deathPrevention: SourcedField<boolean>;
    allyRescue: SourcedField<boolean>;
  };
  macroAndTemporal: {
    profileStatus: ProfileStatus;
    effectiveRange: SourcedField<EffectiveRangeTier>;
    earlyPower: SourcedField<LaneRating>;
    midPower: SourcedField<LaneRating>;
    latePower: SourcedField<LaneRating>;
    scaling: SourcedField<LaneRating>;
    earlyPressure: SourcedField<LaneRating>;
    waveclear: SourcedField<LaneRating>;
    lanePriority: SourcedField<LaneRating>;
    laneSustain: SourcedField<LaneRating>;
    poke: SourcedField<LaneRating>;
    allIn: SourcedField<LaneRating>;
    laneNeutralization: SourcedField<LaneRating>;
    sideLanePressure: SourcedField<LaneRating>;
    roamPressure: SourcedField<LaneRating>;
    resourceDependence: SourcedField<LaneRating>;
    cooldownDependence: SourcedField<LaneRating>;
  };
  roles: {
    primaryRole: SourcedField<Role>;
    plausibleRoles: SourcedField<Role[]>;
    isFlex: SourcedField<boolean>;
  };
  utility: {
    createsTerrain: SourcedField<boolean>;
    createsBrush: SourcedField<boolean>;
    trueSight: SourcedField<boolean>;
    stealth: SourcedField<boolean>;
    enchanterSteroid: SourcedField<boolean>;
    requiresAttachedHost: SourcedField<boolean>;
    hasAOEInitiation: SourcedField<boolean>;
    hasMajorProjectileUlt: SourcedField<boolean>;
    hijacksEnemyUlt: SourcedField<boolean>;
  };
  conflicts: FieldConflict[];
  verificationSummary: {
    compilerVersion: string;
    dataDragonVersion: string;
    versionManifest: {
      dataDragonVersion: string;
      capabilityRegistryVersion: string;
      laneProfilesVersion: string;
      roleProfilesVersion: string;
      empiricalTargetPatch: string;
      patchDriftDetected: boolean;
    };
    counts: Record<VerificationStatus, number>;
  };
}

export interface CanonicalCacheStats {
  size: number;
  hits: number;
  misses: number;
  compilations: number;
  lastFullCompileMs: number | null;
}
