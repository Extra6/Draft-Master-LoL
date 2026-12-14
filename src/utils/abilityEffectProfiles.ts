/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ALL_173_ABILITY_PROFILES } from './abilityProfilesData';

/**
 * Mechanical status effects and environmental states in League of Legends.
 */
export type MechanicalState =
  | 'SLOW'
  | 'ROOT'
  | 'STUN'
  | 'KNOCKUP'          // Airborne displacement
  | 'DISPLACEMENT'     // Hook, pull, knockback
  | 'SUPPRESSION'
  | 'SILENCE'
  | 'POLYMORPH'
  | 'FEAR'
  | 'CHARM'
  | 'TAUNT'
  | 'SLEEP'
  | 'GROUND'
  | 'BLIND'
  | 'POISON'
  | 'BLEED'
  | 'IMMOBILIZED'      // Collective state: root, stun, suppression, knockup
  | 'MARK'
  | 'ARMOR_REDUCTION'
  | 'MR_REDUCTION'
  | 'DAMAGE_AMPLIFICATION'
  | 'STEALTH'
  | 'ANTI_HEAL'
  | 'TRUE_DAMAGE'
  | 'PERCENT_HP_DAMAGE'
  | 'SHIELD';

export type ConditionalityType =
  | 'ALWAYS_ACTIVE'
  | 'MANUAL_ACTIVATION'
  | 'HIT_CONDITION'
  | 'PROXIMITY_CONDITION'
  | 'MARKED_TARGET_DEPENDENCE'
  | 'PRIOR_ABILITY_DEPENDENCE'
  | 'TRANSFORMATION_DEPENDENCE'
  | 'ENEMY_STATE_DEPENDENCE'
  | 'ULTIMATE_DEPENDENCE';

export interface MechanicalTraceability {
  sourceAbility: string;
  activationCondition: string;
  conditionality?: ConditionalityType;
  confidence: 'VERIFIED' | 'CONDITIONAL' | 'UNVERIFIED';
  interactionScope: 'LANE_LOCAL' | 'SKIRMISH' | 'TEAMFIGHT' | 'GLOBAL';
}

/**
 * Source of ability or attack generating the effect.
 */
export type AbilitySource =
  | 'BASIC_ATTACK'
  | 'PASSIVE'
  | 'ABILITY_Q'
  | 'ABILITY_W'
  | 'ABILITY_E'
  | 'ABILITY_R';

/**
 * Reliability and uptime profile of the effect.
 */
export type EffectReliability =
  | 'PERMANENT'       // Constant application (e.g. Ashe basic attacks, persistent toggles)
  | 'ON_HIT'          // Triggered on basic attack or steroid
  | 'SPAMMABLE'       // Low cooldown basic ability (<5s)
  | 'BASIC_ABILITY'   // Standard 6-14s cooldown ability
  | 'CONDITIONAL'     // Requires skillshot, stacks, or specific positioning
  | 'ULTIMATE';       // High-impact, long cooldown ultimate

/**
 * Concrete description of a state applied by a champion's ability or attacks.
 */
export interface StateApplication {
  state: MechanicalState;
  source: AbilitySource | string;
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R' | 'AA';
  abilityName: string;
  reliability: EffectReliability | string;
  areaOfEffect: boolean;
  description: string;
  conditionality?: ConditionalityType;
  form?: string;
  traceability?: MechanicalTraceability;
}

/**
 * Target condition or state trigger required for an ability to react.
 */
export type ReactionConditionType =
  | 'TARGET_HAS_STATE'
  | 'TARGET_IMMOBILIZED'
  | 'TARGET_AIRBORNE'
  | 'TARGET_POISONED'
  | 'TARGET_SLOWED'
  | 'TARGET_NEAR_TERRAIN'
  | 'ALLY_PROVIDES_DISPLACEMENT'
  | 'ALLY_CREATES_TERRAIN';

/**
 * An ability that explicitly reacts to a state applied by another champion.
 */
export interface StateReaction {
  requiredState: MechanicalState;
  conditionType: ReactionConditionType;
  source: AbilitySource | string;
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R' | 'AA';
  abilityName: string;
  description: string;
  resultingEffect: string;
  intensity: number; // 3-5
}

/**
 * Level 3 Mechanical Upgrade:
 * A specific ability that mutates or intensifies its effect when target has a state.
 * e.g., SLOW -> ROOT (Seraphine E), ROOT -> STUN (Seraphine E), POISON -> MASSIVE DAMAGE (Cassiopeia E).
 */
export interface ConditionalEffectUpgrade {
  triggerState: MechanicalState;
  source: AbilitySource | string;
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R' | 'AA';
  abilityName: string;
  baseEffect: string;
  upgradedEffect: MechanicalState;
  upgradeDescription: string;
  reliability: EffectReliability | string;
}

export type AbilityDeliveryType =
  | 'PROJECTILE'
  | 'BEAM'
  | 'AREA'
  | 'TARGETED'
  | 'MELEE'
  | 'CHANNEL';

export interface AbilityDeliveryProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R' | 'AA';
  abilityName: string;
  deliveryType: AbilityDeliveryType;
  isBlockableByProjectileWall: boolean;
  description?: string;
}

export interface PokeProfile {
  hasLongRangePoke: boolean;
  damageType: 'PHYSICAL' | 'MAGIC' | 'TRUE' | 'MIXED';
  primaryAbility: string;
  projectileAbilities?: string;
  nonProjectileAbilities?: string;
  deliveryType?: AbilityDeliveryType;
  effectiveRange: number;
}

export interface TerrainInteraction {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  description: string;
}

export interface SpellShieldProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  shieldType: 'SPELL_SHIELD' | 'BLACK_SHIELD';
  description: string;
}

export interface AntiAttackProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  type: 'BLIND' | 'DODGE' | 'AUTO_BLOCK' | 'BASIC_ATTACK_IMMUNITY';
  durationSeconds: number;
  description: string;
}

export interface CCImmunityProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  type: 'TOTAL_IMMUNITY' | 'SPELL_PARRY' | 'PASSIVE_ABSORPTION' | 'UNSTOPPABLE_DURING_CAST' | 'CLEANSE';
  blocksAirborne: boolean;
  description: string;
}

export interface AntiDashProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  type: 'GROUNDING' | 'ANTI_DASH_ZONE' | 'DASH_PUNISH';
  blocksDashes: boolean;
  blocksBlinks: boolean;
  description: string;
}

export interface ProjectileWallProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  type: 'WIND_WALL' | 'DAMAGE_ABSORPTION_SHIELD' | 'SPIN_INTERCEPTION';
  blocksProjectiles: boolean;
  description: string;
}

export interface InvulnerabilityProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  type: 'INVULNERABLE' | 'UNTARGETABLE' | 'DAMAGE_IMMUNITY' | 'DEATH_PREVENTION';
  durationSeconds: number;
  description: string;
}

export type TrueSightTriggerMode =
  | 'GLOBAL_ACTIVE'
  | 'PROXIMITY_REVEAL'
  | 'AOE_ACTIVE'
  | 'SKILLSHOT_HIT'
  | 'TARGETED_TETHER'
  | 'PASSIVE_TRAP'
  | 'PASSIVE_SENSE';

export interface TrueSightProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  revealsStealth: boolean;
  triggerMode?: TrueSightTriggerMode;
  requiresTargetVisible?: boolean;
  breaksCombatInvisibility?: boolean;
  isGlobal?: boolean;
  description: string;
}

export type ResistanceReductionType =
  | 'ARMOR_REDUCTION'
  | 'MR_REDUCTION'
  | 'TOTAL_RESISTANCE_REDUCTION'
  | 'RESISTANCE_STEAL'
  | 'ARMOR_PENETRATION'
  | 'MAGIC_PENETRATION';

export type ResistanceShredMechanism = ResistanceReductionType | 'ARMOR_SHRED' | 'MR_SHRED' | 'TOTAL_SHRED';

export interface ResistanceShredProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  type: ResistanceReductionType;
  shredType?: ResistanceShredMechanism;
  isPercentage: boolean;
  amountPercent?: number;
  description: string;
}

export type TankBustingMechanism =
  | 'PERCENT_MAX_HP_DAMAGE'
  | 'TRUE_DAMAGE'
  | 'TANK_BUSTING'
  | 'PERCENT_MAX_HP_TRUE_DAMAGE'
  | 'PERCENT_MAX_HP_MAGIC_DAMAGE'
  | 'PERCENT_MAX_HP_PHYSICAL_DAMAGE'
  | 'FLAT_TRUE_DAMAGE';

export interface TankBustingProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  mechanism: TankBustingMechanism;
  damageType?: 'PHYSICAL' | 'MAGIC' | 'TRUE' | 'MIXED';
  isPercentage: boolean;
  amountPercent?: number;
  description: string;
}

export interface ChanneledSpellProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  isUltimate: boolean;
  canBeInterruptedBySilence: boolean;
  canBeInterruptedByHardCC?: boolean;
  isDefensiveChannel?: boolean;
  description: string;
}

export interface ChannelInterruptProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  areaOfEffect?: boolean;
  description: string;
}

export interface GlobalInterventionProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  kind: 'GLOBAL_EXECUTE_CHANNEL' | 'GLOBAL_TEAM_HEAL' | 'GLOBAL_ALLY_SHIELD';
  description?: string;
}

export interface ShieldBreakProfile {
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R';
  abilityName: string;
  type: 'SHATTER' | 'REDUCTION';
  description: string;
}

export type ProfileCompleteness = 'EXPLICIT_COMPLETE' | 'EXPLICIT_PARTIAL' | 'NO_RELIABLE_DATA';

/**
 * Rich profile representing concrete ability effects and cross-state mechanics.
 */
export interface AbilityEffectProfile {
  championId: string;
  championName: string;
  profileCompleteness?: ProfileCompleteness;
  dataConfidence?: 'VERIFIED' | 'CONDITIONAL' | 'UNVERIFIED';
  appliesStates: StateApplication[];
  reactsToStates: StateReaction[];
  conditionalEffects: ConditionalEffectUpgrade[];
  abilityDeliveries?: AbilityDeliveryProfile[];
  pokeProfile?: PokeProfile;
  speedGate?: TerrainInteraction;
  terrainCreator?: TerrainInteraction;
  terrainExploiter?: TerrainInteraction;
  spellShield?: SpellShieldProfile;
  antiAttack?: AntiAttackProfile;
  ccImmunity?: CCImmunityProfile;
  antiDash?: AntiDashProfile;
  projectileWall?: ProjectileWallProfile;
  invulnerability?: InvulnerabilityProfile;
  trueSight?: TrueSightProfile;
  resistanceShred?: ResistanceShredProfile;
  tankBusting?: TankBustingProfile;
  channeledSpell?: ChanneledSpellProfile;
  interruptsChannel?: ChannelInterruptProfile[];
  globalIntervention?: GlobalInterventionProfile;
  shieldBreak?: ShieldBreakProfile;
  createsBrush?: boolean;
  benefitsFromBrush?: boolean;
  isBallDeliveryHost?: boolean;
  tetheredAbilityProxy?: boolean;
  grantsBonusRange?: boolean;
  rapidAttackConsumer?: boolean;
  onHitBuffProvider?: boolean;
  grantsAttackSpeed?: boolean;
  stackingProcAbility?: boolean;
  loversDuoPartner?: string;
  hasDeathDelay?: boolean;
  hijacksEnemyUlt?: boolean;
}

/**
 * Direct reference to the complete 173 canonical ability profiles database.
 */
export const CANONICAL_ABILITY_PROFILES: Record<string, AbilityEffectProfile> = ALL_173_ABILITY_PROFILES;

/**
 * Normalizes champion ID string
 */
export function normalizeId(id?: string): string {
  if (!id) return '';
  return id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

/**
 * Retrieves the complete factual ability effect profile for any of the 173 champions.
 * Reads directly from verified Riot Data Dragon records.
 * If champion is completely unknown, returns an empty profile without inventing mechanics.
 */
export function getAbilityEffectProfile(championId: string, championName?: string): AbilityEffectProfile {
  const normId = normalizeId(championId);
  const name = championName || championId;

  // 1. Look up from verified 173 factual profiles database
  if (ALL_173_ABILITY_PROFILES[normId]) {
    const profile = ALL_173_ABILITY_PROFILES[normId];
    return {
      ...profile,
      championName: championName || profile.championName
    };
  }

  // 2. Strict empty fallback for unknown champion IDs - NEVER invents synthetic mechanics
  return {
    championId: normId,
    championName: name,
    profileCompleteness: 'NO_RELIABLE_DATA',
    appliesStates: [],
    reactsToStates: [],
    conditionalEffects: []
  };
}
