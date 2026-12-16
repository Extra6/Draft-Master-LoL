/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Champion } from '../types';
import { getAbilityModels } from '../engines/interactions';
import { RelationCategory, RelationDetails, RelationContext, areSameLane, isDirectLaneCombat } from './relationshipEngine';
import {
  getAbilityEffectProfile,
  AbilityEffectProfile,
  MechanicalState,
  ConditionalEffectUpgrade,
  StateApplication,
  SpellShieldProfile,
  AntiAttackProfile,
  CCImmunityProfile,
  AntiDashProfile,
  ProjectileWallProfile,
  InvulnerabilityProfile,
  TrueSightProfile,
  ResistanceShredProfile,
  ChanneledSpellProfile
} from './abilityEffectProfiles';
import { getChampionCapabilities, ChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile } from './championLaneProfiles';

export type MechanicalClass =
  | 'CLEANSE'
  | 'CC_IMMUNITY'
  | 'UNSTOPPABLE'
  | 'SPELL_SHIELD'
  | 'DAMAGE_REDUCTION'
  | 'SHIELD'
  | 'DASH_INTERRUPT'
  | 'DASH_BLOCK_GROUNDING'
  | 'CHANNEL_INTERRUPT'
  | 'PROJECTILE_BLOCK'
  | 'INVULNERABILITY'
  | 'UNTARGETABILITY'
  | 'FORCED_DISPLACEMENT';

export type InteractionProvenance =
  | 'Official'
  | 'Ladder Diamante 4+ 26.23'
  | 'Third-party'
  | 'Verified Mechanical'
  | 'Engine Inference'
  | 'Manual';

export type StrategicInteractionCategory =
  | 'CONFIRMED_MECHANIC'
  | 'FUNCTIONAL_SYNERGY'
  | 'MATCHUP_ADVANTAGE'
  | 'SITUATIONAL_THREAT'
  | 'PARTIAL_COUNTERPLAY'
  | 'STRATEGIC_ADVANTAGE'
  | 'STRUCTURAL_COUNTER';

export interface MechanicalInteractionResult {
  category: RelationCategory;
  strategicCategory?: StrategicInteractionCategory;
  strategicRelevance?: 'HIGH' | 'MEDIUM' | 'LOW' | 'TRIVIAL';
  functionalImpact?: string;
  teamfightImpact?: string;
  intensity: number;
  description: string;
  advantagedChampId?: string;
  isConditional?: boolean;
  conditionalityDescription?: string;
  sourceAbility?: string;
  targetCapability?: string;
  originAbility?: string;
  responseAbility?: string;
  neutralizedComponent?: string;
  limitations?: string[];
  mechanicalClass?: MechanicalClass;
  provenance?: InteractionProvenance;
  confidence?: 'HIGH' | 'MEDIUM' | 'LOW';
  evidenceWeight?: number;
  directness?: 'DIRECT' | 'INDIRECT';
  phaseScope?: 'LANE' | 'SKIRMISH' | 'TEAMFIGHT' | 'ALL_PHASES';
  frequency?: 'CONSTANT' | 'ROTATIONAL' | 'ULTIMATE_CD';
  avoidability?: string;
  strategicWeight?: 'HIGH' | 'MODERATE' | 'LOW' | 'SITUATIONAL';
  interactionType:
    | 'MECHANICAL_UPGRADE'
    | 'STATE_REACTION'
    | 'TERRAIN_COMBO'
    | 'DUAL_POKE_SIEGE'
    | 'SPELL_SHIELD_COUNTER'
    | 'BASIC_ATTACK_DENIAL'
    | 'BLIND_ANTI_ATTACK'
    | 'CC_IMMUNITY_COUNTER'
    | 'CLEANSE_COUNTER'
    | 'UNSTOPPABLE_WINDOW_COUNTER'
    | 'DAMAGE_REDUCTION_MITIGATION'
    | 'SILENCE_CHANNEL_INTERRUPT'
    | 'SILENCE_LINEAR_CHARGE'
    | 'PERIMETER_STUN_VS_CHARGE'
    | 'ALLY_RESCUE_VS_SUPPRESSION'
    | 'RANGE_SPACING_ADVANTAGE'
    | 'GROUNDING_ANTI_DASH'
    | 'PROJECTILE_INTERCEPTION'
    | 'INVULNERABILITY_BURST_COUNTER'
    | 'UNTARGETABILITY_ACCESS'
    | 'TRUE_SIGHT_STEALTH_REVEAL'
    | 'RESISTANCE_SHRED_TANK'
    | 'PERCENT_TRUE_DAMAGE_COUNTER'
    | 'TANK_BUSTING_COUNTER'
    | 'ANTI_HEAL_COUNTER'
    | 'MOBILITY_RESET_INTERRUPTION'
    | 'BRUSH_CREATION_LEAP_SYNERGY'
    | 'BALL_DELIVERY_SYNERGY'
    | 'RAPID_ON_HIT_SYNERGY'
    | 'CONCUSSIVE_STACKING_SYNERGY'
    | 'RANGE_EXTENSION_SYNERGY'
    | 'RANGE_AMPLIFICATION_SYNERGY'
    | 'TETHERED_DELIVERY_SYNERGY'
    | 'DEATH_DELAY_CHAIN_SYNERGY'
    | 'ENCHANTER_HYPERCARRY_SYNERGY'
    | 'LOVERS_DUO_SYNERGY'
    | 'LOCK_AND_BURST_SYNERGY'
    | 'AOE_WOMBO_SYNERGY'
    | 'ULTIMATE_STEAL_THREAT'
    | 'POINT_CLICK_DIVE_THREAT'
    | 'POINT_CLICK_SKIRMISHER_LOCKDOWN'
    | 'MOBILITY_COUNTER'
    | 'CHANNEL_INTERRUPT'
    | 'SHIELD_BREAK_COUNTER'
    | 'BACKLINE_DIVE_THREAT'
    | 'GLOBAL_INTERVENTION_COUNTER';
}

/**
 * Discovers and returns ALL concrete Level 3 mechanical interactions,
 * Level 2 strategic synergies, and kit counters between two champions.
 * Ordered by scoring priority.
 */
export function evaluateAllMechanicalInteractions(
  champA: Champion,
  champB: Champion,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult[] {
  if (!champA || !champB || champA.id === champB.id) {
    return [];
  }

  const isAlly = context === 'ALLY' || (typeof context === 'object' && (
    context.relationshipType === 'ALLY' || (context.sideA && context.sideB && context.sideA === context.sideB)
  ));
  const isEnemy = context === 'ENEMY' || (typeof context === 'object' && (
    context.relationshipType === 'ENEMY' || (context.sideA && context.sideB && context.sideA !== context.sideB)
  ));

  const profileA = getAbilityEffectProfile(champA.id, champA.name);
  const profileB = getAbilityEffectProfile(champB.id, champB.name);

  // Helper to score interactions based on strategic relevance, intensity, and decisive abilities
  const scoreCandidate = (cand: MechanicalInteractionResult): number => {
    const ew = cand.evidenceWeight ?? (cand.confidence === 'LOW' ? 0.45 : cand.confidence === 'MEDIUM' ? 0.78 : 1.0);
    let score = cand.intensity * 100 * ew;
    // Decisive game-altering conditions (Ultimates, Suppressions, True CC immunity, etc.)
    if (
      cand.description.includes('definitiva') ||
      cand.description.includes('supresión') ||
      cand.mechanicalClass === 'CC_IMMUNITY' ||
      cand.mechanicalClass === 'SPELL_SHIELD'
    ) {
      score += 40 * ew;
    }
    // Hard mechanical invalidations & concrete Level 3 cross-ability mechanics
    if ([
      'MECHANICAL_UPGRADE',
      'STATE_REACTION',
      'TERRAIN_COMBO',
      'CONCUSSIVE_STACKING_SYNERGY',
      'RANGE_AMPLIFICATION_SYNERGY',
      'SPELL_SHIELD_COUNTER',
      'CC_IMMUNITY_COUNTER',
      'GROUNDING_ANTI_DASH',
      'PROJECTILE_INTERCEPTION',
      'TRUE_SIGHT_STEALTH_REVEAL',
      'RESISTANCE_SHRED_TANK',
      'PERCENT_TRUE_DAMAGE_COUNTER',
      'TANK_BUSTING_COUNTER',
      'INVULNERABILITY_BURST_COUNTER',
      'SILENCE_CHANNEL_INTERRUPT',
      'CHANNEL_INTERRUPT',
      'BASIC_ATTACK_DENIAL',
      'ANTI_HEAL_COUNTER',
      'SHIELD_BREAK_COUNTER',
      'BRUSH_CREATION_LEAP_SYNERGY',
      'BALL_DELIVERY_SYNERGY',
      'RAPID_ON_HIT_SYNERGY',
      'LOVERS_DUO_SYNERGY',
      'ULTIMATE_STEAL_THREAT'
    ].includes(cand.interactionType)) {
      score += 30;
    }
    if (!cand.isConditional) {
      score += 15;
    }
    return score;
  };

  const results: MechanicalInteractionResult[] = [];

  // =========================================================================
  // 1. ALLY CONTEXT: Level 3 Mechanical Upgrades & Cross-Ability Interactions
  // =========================================================================
  if (!isEnemy) {
    const allyCandidates: MechanicalInteractionResult[] = [];

    const testSynergy = (fn: (cA: Champion, pA: AbilityEffectProfile, cB: Champion, pB: AbilityEffectProfile) => MechanicalInteractionResult | null) => {
      const resAB = fn(champA, profileA, champB, profileB);
      if (resAB) allyCandidates.push(resAB);
      const resBA = fn(champB, profileB, champA, profileA);
      if (resBA) allyCandidates.push(resBA);
    };

    testSynergy(checkBrushSynergy);
    testSynergy(checkLoversDuoSynergy);
    testSynergy(checkBallDeliverySynergy);
    testSynergy(checkRapidAttackBuffSynergy);
    testSynergy(checkConcussiveStackingSynergy);
    testSynergy(checkRangeExtensionSynergy);
    testSynergy(checkTetheredStunSynergy);
    testSynergy(checkDeathPreventionChainSynergy);
    testSynergy(checkEnchanterHypercarrySynergy);
    testSynergy(checkLockAndBurstSynergy);
    testSynergy(checkConditionalEffectUpgrade);
    testSynergy(checkStateReactions);
    testSynergy(checkTerrainCombos);

    const aoeWombo = checkAOEWomboSynergy(champA, profileA, champB, profileB);
    if (aoeWombo) allyCandidates.push(aoeWombo);

    const pokeInteraction = checkDualPokeSiege(champA, profileA, champB, profileB);
    if (pokeInteraction) allyCandidates.push(pokeInteraction);

    results.push(...allyCandidates);
  }

  // =========================================================================
  // 2. ENEMY CONTEXT: Mechanical Counters & State Lockdowns
  // Generalized across all 17 factual mechanical families without champion pair lists
  // =========================================================================
  if (!isAlly) {
    const enemyCandidates: MechanicalInteractionResult[] = [];
    const enemyEvaluators = [
      checkSpellShieldCounter,
      checkSilenceChannelInterruption,
      checkCCImmunityCounter,
      checkDamageReductionMitigation,
      checkAntiAttackCounter,
      checkGroundingAntiDashCounter,
      checkProjectileInterceptionCounter,
      checkInvulnerabilityBurstCounter,
      checkUntargetabilityAccessCounter,
      checkTrueSightStealthCounter,
      checkResistanceShredTankCounter,
      checkTankBustingCounter,
      checkAntiHealSustainCounter,
      checkShieldBreakCounter,
      checkBacklineDiveAccessThreat,
      checkGlobalInterventionCounter,
      checkUltimateStealThreat,
      checkPointAndClickDiveThreat,
      checkPointAndClickCCSkirmisherThreat,
      checkSilenceLinearChargeCounter,
      checkPerimeterStunVsChargeCounter,
      checkAllyRescueVsSuppressionCounter
    ];

    for (const evalFn of enemyEvaluators) {
      const counterA = evalFn(champA, profileA, champB, profileB, context);
      if (counterA) enemyCandidates.push(counterA);
      const counterB = evalFn(champB, profileB, champA, profileA, context);
      if (counterB) enemyCandidates.push(counterB);
    }

    const rangeAdvantage = checkLaneRangeAdvantage(champA, profileA, champB, profileB, context);
    if (rangeAdvantage) enemyCandidates.push(rangeAdvantage);

    results.push(...enemyCandidates);
  }

  // Deduplicate by interactionType + advantagedChampId and enrich causal metadata + provenance
  const inferMechanicalClass = (it: MechanicalInteractionResult['interactionType']): MechanicalClass | undefined => {
    switch (it) {
      case 'CLEANSE_COUNTER': return 'CLEANSE';
      case 'CC_IMMUNITY_COUNTER': return 'CC_IMMUNITY';
      case 'UNSTOPPABLE_WINDOW_COUNTER': return 'UNSTOPPABLE';
      case 'SPELL_SHIELD_COUNTER': return 'SPELL_SHIELD';
      case 'DAMAGE_REDUCTION_MITIGATION': return 'DAMAGE_REDUCTION';
      case 'SHIELD_BREAK_COUNTER': return 'SHIELD';
      case 'GROUNDING_ANTI_DASH':
      case 'PERIMETER_STUN_VS_CHARGE':
        return 'DASH_BLOCK_GROUNDING';
      case 'SILENCE_CHANNEL_INTERRUPT':
      case 'CHANNEL_INTERRUPT':
      case 'SILENCE_LINEAR_CHARGE':
        return 'CHANNEL_INTERRUPT';
      case 'PROJECTILE_INTERCEPTION': return 'PROJECTILE_BLOCK';
      case 'INVULNERABILITY_BURST_COUNTER': return 'INVULNERABILITY';
      case 'UNTARGETABILITY_ACCESS': return 'UNTARGETABILITY';
      case 'ALLY_RESCUE_VS_SUPPRESSION': return 'FORCED_DISPLACEMENT';
      default: return undefined;
    }
  };

  const hasUnverifiedProfile =
    profileA.profileCompleteness === 'NO_RELIABLE_DATA' ||
    profileB.profileCompleteness === 'NO_RELIABLE_DATA' ||
    profileA.dataConfidence === 'UNVERIFIED' ||
    profileB.dataConfidence === 'UNVERIFIED';

  const seen = new Set<string>();
  const uniqueResults: MechanicalInteractionResult[] = [];
  for (const cand of results) {
    const key = `${cand.interactionType}_${cand.advantagedChampId || ''}_${cand.category}`;
    if (!seen.has(key)) {
      seen.add(key);
      if (!cand.strategicWeight) {
        cand.strategicWeight = cand.intensity >= 4 ? 'HIGH' : (cand.intensity === 3 ? 'MODERATE' : 'SITUATIONAL');
      }
      if (!cand.directness) {
        cand.directness = cand.category === 'MATCHUP' || cand.category === 'SYNERGY' ? 'DIRECT' : 'INDIRECT';
      }
      if (!cand.mechanicalClass) {
        cand.mechanicalClass = inferMechanicalClass(cand.interactionType);
      }
      if (!cand.responseAbility && cand.sourceAbility) {
        cand.responseAbility = cand.sourceAbility;
      }
      if (!cand.originAbility && cand.targetCapability) {
        cand.originAbility = cand.targetCapability;
      }
      if (!cand.provenance) {
        cand.provenance = hasUnverifiedProfile
          ? 'Engine Inference'
          : cand.isConditional
            ? 'Engine Inference'
            : 'Verified Mechanical';
      }
      if (!cand.confidence) {
        cand.confidence = hasUnverifiedProfile ? 'LOW' : cand.isConditional ? 'MEDIUM' : 'HIGH';
      }
      if (cand.evidenceWeight === undefined) {
        cand.evidenceWeight = cand.confidence === 'LOW' ? 0.45 : cand.confidence === 'MEDIUM' ? 0.78 : 1.0;
      }
      if (!cand.strategicCategory) {
        if (cand.category === 'SYNERGY') {
          cand.strategicCategory = cand.isConditional ? 'FUNCTIONAL_SYNERGY' : 'CONFIRMED_MECHANIC';
        } else if (cand.category === 'MATCHUP') {
          cand.strategicCategory = cand.intensity >= 4 && !cand.isConditional ? 'STRUCTURAL_COUNTER' : 'MATCHUP_ADVANTAGE';
        } else if (cand.category === 'THREAT') {
          cand.strategicCategory = cand.isConditional ? 'SITUATIONAL_THREAT' : 'STRATEGIC_ADVANTAGE';
        } else {
          cand.strategicCategory = 'CONFIRMED_MECHANIC';
        }
      }
      if (!cand.strategicRelevance) {
        cand.strategicRelevance =
          cand.intensity >= 4 && !cand.isConditional ? 'HIGH'
          : cand.intensity >= 3 ? 'MEDIUM'
          : cand.intensity === 2 ? 'LOW'
          : 'TRIVIAL';
      }
      if (!cand.functionalImpact) {
        cand.functionalImpact = cand.neutralizedComponent || cand.targetCapability || cand.description.split('.')[0];
      }
      if (!cand.teamfightImpact) {
        cand.teamfightImpact = cand.category === 'SYNERGY'
          ? 'Aumenta coordinación o seguimiento en escaramuzas/peleas 5v5.'
          : cand.directness === 'DIRECT'
            ? 'Condiciona intercambios directos en línea o duelos.'
            : 'Altera ventanas de posicionamiento o entrada en peleas grupales.';
      }
      uniqueResults.push(cand);
    }
  }

  uniqueResults.sort((a, b) => scoreCandidate(b) - scoreCandidate(a));
  return uniqueResults;
}

/**
 * Evaluates whether two champions have a concrete Level 3 mechanical interaction,
 * Level 2 strategic synergy, or kit counter.
 * Works symmetrically and returns the single most decisive interaction (for primary relation).
 */
export function evaluateMechanicalInteractions(
  champA: Champion,
  champB: Champion,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const all = evaluateAllMechanicalInteractions(champA, champB, context);
  return all.length > 0 ? all[0] : null;
}

/**
 * Checks if Champion A applies a state that directly triggers a conditional effect upgrade on Champion B.
 */
const RELIABILITY_PRIORITY: Record<string, number> = {
  PERMANENT: 6,
  ON_HIT: 5,
  SPAMMABLE: 4,
  BASIC_ABILITY: 3,
  CONDITIONAL: 2,
  ULTIMATE: 1,
};

function checkConditionalEffectUpgrade(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  for (const upgrade of profileB.conditionalEffects) {
    // Pick the most reliable matching applied state in Champion A's kit
    const matchingStates = profileA.appliesStates
      .filter(app => {
        if (app.state === upgrade.triggerState) return true;
        if (upgrade.triggerState === 'IMMOBILIZED' && ['ROOT', 'STUN', 'KNOCKUP', 'SUPPRESSION'].includes(app.state)) {
          return true;
        }
        return false;
      })
      .sort((a, b) => (RELIABILITY_PRIORITY[b.reliability] || 0) - (RELIABILITY_PRIORITY[a.reliability] || 0));

    const applied = matchingStates[0];

    if (applied) {
      const verb = applied.source === 'BASIC_ATTACK' ? 'aplican' : 'aplica';
      const sourceLabel = applied.source === 'BASIC_ATTACK'
        ? `Los ataques básicos de ${champA.name} (${applied.abilityName})`
        : `${applied.abilityName} (${applied.abilityKey}) de ${champA.name}`;

      const stateNames: Record<string, string> = {
        SLOW: 'ralentización (SLOW)',
        ROOT: 'inmovilización (ROOT)',
        STUN: 'aturdimiento (STUN)',
        KNOCKUP: 'derribo aéreo (KNOCKUP)',
        DISPLACEMENT: 'desplazamiento',
        SUPPRESSION: 'supresión (SUPPRESSION)',
        SILENCE: 'silencio (SILENCE)',
        GROUND: 'anclaje (GROUND)',
        POISON: 'veneno (POISON)'
      };

      const stateDisplay = stateNames[applied.state] || applied.state.toLowerCase();
      const isReliableContinuous = applied.reliability === 'PERMANENT' || applied.reliability === 'SPAMMABLE';
      const isConditional =
        applied.reliability === 'CONDITIONAL' ||
        applied.reliability === 'ULTIMATE' ||
        Boolean(applied.conditionality) ||
        upgrade.reliability === 'CONDITIONAL' ||
        upgrade.reliability === 'ULTIMATE' ||
        (upgrade.triggerState === 'SLOW' && !isReliableContinuous);

      const frequencyDesc = applied.reliability === 'PERMANENT'
        ? 'de forma continua'
        : isConditional
          ? 'de forma condicional o en ventana acotada'
          : 'en combate';
      const upgradedDisplay = upgrade.upgradedEffect === 'ROOT'
        ? 'inmovilización (ROOT)'
        : (upgrade.upgradedEffect === 'STUN'
            ? 'aturdimiento (STUN)'
            : (upgrade.upgradedEffect === 'DAMAGE_AMPLIFICATION'
                ? 'daño mágico potenciado y reducción de enfriamiento'
                : upgrade.upgradedEffect));

      const upgradePhrase = isConditional
        ? `puede potenciar ${upgrade.abilityName} (${upgrade.abilityKey}) de ${champB.name} de ${upgrade.baseEffect} a ${upgradedDisplay} si coincide en la ventana (${upgrade.upgradeDescription})`
        : `permite que ${upgrade.abilityName} (${upgrade.abilityKey}) de ${champB.name} se intensifique de ${upgrade.baseEffect} a ${upgradedDisplay} (${upgrade.upgradeDescription})`;

      return {
        category: 'SYNERGY',
        intensity: isConditional ? 3 : 4,
        interactionType: 'MECHANICAL_UPGRADE',
        isConditional,
        conditionalityDescription: isConditional
          ? `Activación dependiente de ventana o condición en ${applied.abilityName} (${applied.abilityKey}) de ${champA.name}.`
          : undefined,
        description: `Activación mecánica de control intensificado: ${sourceLabel} ${verb} ${stateDisplay} ${frequencyDesc} sobre el objetivo; esto ${upgradePhrase}.`
      };
    }
  }

  return null;
}

/**
 * Checks if Champion A applies a state that satisfies an ability prerequisite on Champion B.
 * e.g., Airborne (Knockup) -> Yasuo R; Poison -> Cassiopeia E; Displacement -> Taliyah E.
 */
function checkStateReactions(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  for (const reaction of profileB.reactsToStates) {
    // Artificial terrain wall-stun synergies are evaluated strictly in checkTerrainCombos
    // (requires actual terrainCreator + terrainExploiter, never arbitrary ally displacements).
    if (reaction.conditionType === 'ALLY_CREATES_TERRAIN') continue;

    const matchingStates = profileA.appliesStates.filter(app => {
      if (reaction.requiredState === 'KNOCKUP' && (app.state === 'KNOCKUP' || app.state === 'DISPLACEMENT')) return true;
      if (reaction.requiredState === 'POISON' && app.state === 'POISON') return true;
      if (reaction.requiredState === 'DISPLACEMENT' && (app.state === 'DISPLACEMENT' || app.state === 'KNOCKUP')) return true;
      if (reaction.requiredState === 'IMMOBILIZED' && ['ROOT', 'STUN', 'KNOCKUP', 'SUPPRESSION'].includes(app.state)) return true;
      return false;
    });
    // Prefer exact state match (KNOCKUP over generic DISPLACEMENT) before evaluating reliability
    matchingStates.sort((a, b) => {
      const aExact = a.state === reaction.requiredState ? 1 : 0;
      const bExact = b.state === reaction.requiredState ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;
      return (RELIABILITY_PRIORITY[b.reliability] || 0) - (RELIABILITY_PRIORITY[a.reliability] || 0);
    });
    const applied = matchingStates[0];

    if (!applied) continue;

    // Airborne execution (Yasuo R)
    if (reaction.conditionType === 'TARGET_AIRBORNE' && reaction.abilityKey === 'R') {
      const isDisplacementFallback = applied.state !== 'KNOCKUP';
      const requiresPrep = !isDisplacementFallback && (applied.reliability === 'CONDITIONAL' || Boolean(applied.conditionality));
      const isConditional = requiresPrep || isDisplacementFallback;
      const conditionalityDescription = isConditional
        ? `${applied.abilityName} (${applied.abilityKey}) de ${champA.name} puede proveer suspensión aérea condicionalmente (${isDisplacementFallback ? 'solo durante la breve ventana de desplazamiento' : 'sujeto a acumulación de cargas/preparación de habilidad'}), no de forma incondicional.`
        : `${applied.abilityName} (${applied.abilityKey}) de ${champA.name} provee derribo aéreo en impacto sin requisitos de acumulación previa.`;

      const prepNote = isDisplacementFallback
        ? ` (Aviso de condicionalidad: ${applied.abilityName} genera un desplazamiento breve en vez de suspensión vertical, por lo que la ventana de activación es condicional)`
        : requiresPrep
        ? ` (Aviso de condicionalidad: ${applied.abilityName} requiere preparación o acumulación previa para proyectar la suspensión, por lo que la habilitación es condicional)`
        : ` (Habilitación directa sin preparación de cargas)`;

      return {
        category: 'SYNERGY',
        intensity: isConditional ? 4 : (reaction.intensity || 5),
        interactionType: 'STATE_REACTION',
        isConditional,
        conditionalityDescription,
        description: `Habilitación mecánica de definitiva aérea: El derribo aéreo (${applied.abilityName} [${applied.abilityKey}]) de ${champA.name} puede habilitar la activación de ${reaction.abilityName} (${reaction.abilityKey}) de ${champB.name}, prolongando la suspensión en el aire y otorgando penetración de armadura.${prepNote}`
      };
    }

    // Poison trigger (Cassiopeia E)
    if (reaction.conditionType === 'TARGET_POISONED') {
      const sourceText = applied.source === 'BASIC_ATTACK'
        ? `Los ataques básicos de ${champA.name} (${applied.abilityName})`
        : `${applied.abilityName} (${applied.abilityKey}) de ${champA.name}`;

      return {
        category: 'SYNERGY',
        intensity: reaction.intensity || 4,
        interactionType: 'STATE_REACTION',
        isConditional: applied.reliability === 'CONDITIONAL',
        conditionalityDescription: `${applied.abilityName} aplica veneno para satisfacer el prerrequisito.`,
        description: `Sinergia de veneno cruzado: ${sourceText} envenena a los objetivos; esto permite a ${champB.name} ejecutar ${reaction.abilityName} (${reaction.abilityKey}) con daño mágico potenciado y enfriamiento reducido a 0.75s inmediatamente desde el inicio del combate sin depender de acertar su propia Q o W.`
      };
    }

    // Displacement trigger on ground traps (e.g. traps reacting to forced enemy movement)
    if (reaction.conditionType === 'ALLY_PROVIDES_DISPLACEMENT') {
      const capsA = getChampionCapabilities(champA.id);
      // Geometric Trajectory Discipline:
      // A displacement only interacts with an ally's ground zone if there is a validated trajectory
      // driving the target through the zone (e.g. directional vector shove/knockback).
      // Displacements that pull toward the caster (hooks/anchors) or vertical knockups in place
      // cannot guarantee trajectory through a ground hazard without dynamic map positioning.
      const isHookOrPull = Boolean(
        capsA?.crowdControl?.hasHook ||
        applied.description.toLowerCase().includes('hacia') ||
        applied.description.toLowerCase().includes('ancla') ||
        applied.description.toLowerCase().includes('arrastra')
      );
      const isVerticalKnockup = applied.state === 'KNOCKUP';

      // If trajectory cannot be geometrically determined, do NOT invent that displacement forces enemies through the zone
      if (isHookOrPull || isVerticalKnockup) {
        continue;
      }

      return {
        category: 'SYNERGY',
        intensity: reaction.intensity || 3,
        interactionType: 'STATE_REACTION',
        isConditional: true,
        conditionalityDescription: `Desplazamiento forzado sobre área condicionado a alineación geométrica favorable.`,
        description: `Detonación forzada de trampas: El empuje direccional de ${applied.abilityName} (${applied.abilityKey}) de ${champA.name} puede potencialmente desplazar a un rival hacia ${reaction.abilityName} (${reaction.abilityKey}) de ${champB.name} si el ángulo de impacto alinea la trayectoria con el área.`
      };
    }

    // General state reaction
    const isTrapReaction =
      reaction.resultingEffect === 'HEADSHOT_TRAP_COMBO' ||
      /tramp|trap/i.test(reaction.abilityName) ||
      /tramp|trap/i.test(reaction.description);
    const isConditional = applied.reliability === 'CONDITIONAL' || isTrapReaction;
    const rawIntensity = reaction.intensity || (isTrapReaction ? 3 : 4);
    const calibratedIntensity = isConditional ? Math.min(rawIntensity, 3) : rawIntensity;
    const conditionText = applied.reliability === 'CONDITIONAL'
      ? `puede proveer condicionalmente ${applied.state.toLowerCase()} (sujeto a acumulación de cargas o impacto)`
      : `aplica ${applied.state.toLowerCase()}`;
    const trapLimitations = isTrapReaction
      ? [
          'Depende de que el objetivo permanezca dentro del radio mientras arma la trampa (arming time).',
          'Mitigable o evitable mediante Tenacidad, Limpiar (Cleanse), Fajín (QSS), inmunidad a CC o alcance insuficiente.'
        ]
      : undefined;

    return {
      category: 'SYNERGY',
      intensity: calibratedIntensity,
      interactionType: 'STATE_REACTION',
      isConditional,
      limitations: trapLimitations,
      conditionalityDescription: isTrapReaction
        ? `${reaction.abilityName} (${reaction.abilityKey}) requiere alcance de colocación y tiempo de armado antes de que expire la inmovilización (sensible a Tenacidad y Limpiar/QSS).`
        : isConditional
          ? `${applied.abilityName} puede proveer ${applied.state} condicionalmente tras cumplir requisitos previos.`
          : `${applied.abilityName} aplica ${applied.state} directamente.`,
      description: `Sinergia mecánica de control de masas: ${applied.abilityName} (${applied.abilityKey}) de ${champA.name} ${conditionText}, facilitando la ejecución condicional de ${reaction.abilityName} (${reaction.abilityKey}) de ${champB.name} (${reaction.description}).`
    };
  }

  return null;
}

/**
 * Checks artificial terrain creator + terrain exploiter (wall stuns).
 */
function checkTerrainCombos(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  if (profileA.terrainCreator && profileB.terrainExploiter) {
    const creator = profileA.terrainCreator;
    const exploiter = profileB.terrainExploiter;

    return {
      category: 'SYNERGY',
      intensity: 4,
      interactionType: 'TERRAIN_COMBO',
      description: `Sinergia de terreno artificial y aturdimiento contra muro: ${creator.abilityName} (${creator.abilityKey}) de ${champA.name} genera una colisión de terreno artificial que ${exploiter.abilityName} (${exploiter.abilityKey}) de ${champB.name} utiliza para estampar y aturdir a objetivos en campo abierto o zonas de río donde normalmente no existen muros naturales.`
    };
  }

  return null;
}

/**
 * Checks dual long-range poke and Speed Gate acceleration synergy.
 */
function checkDualPokeSiege(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  const pokeA = profileA.pokeProfile;
  const pokeB = profileB.pokeProfile;

  if (pokeA?.hasLongRangePoke && pokeB?.hasLongRangePoke) {
    const isComplementary = (pokeA.damageType === 'PHYSICAL' && pokeB.damageType === 'MAGIC') ||
                            (pokeA.damageType === 'MAGIC' && pokeB.damageType === 'PHYSICAL');

    const hasSpeedGate = profileA.speedGate || profileB.speedGate;
    const speedGateChamp = profileA.speedGate ? champA : (profileB.speedGate ? champB : null);
    const speedGateObj = profileA.speedGate || profileB.speedGate;

    // Both long range (>= 1300) with complementary damage or speed gate
    if (pokeA.effectiveRange >= 1300 && pokeB.effectiveRange >= 1300 && (isComplementary || hasSpeedGate)) {
      let desc = `Núcleo de hostigamiento dual y asedio: ${champA.name} aporta desgaste ${pokeA.damageType === 'PHYSICAL' ? 'físico' : 'mágico'} de largo alcance (${pokeA.primaryAbility}) mientras ${champB.name} aporta proyectiles ${pokeB.damageType === 'MAGIC' ? 'mágicos' : 'físicos'} (${pokeB.primaryAbility}), impidiendo que la línea frontal rival itemice una sola resistencia para resistir el asedio en objetivos neutrales.`;

      if (hasSpeedGate && speedGateChamp && speedGateObj) {
        desc += ` Además, ${speedGateObj.abilityName} (${speedGateObj.abilityKey}) de ${speedGateChamp.name} potencia la velocidad de rotación y persecución del equipo.`;
      }

      return {
        category: 'SYNERGY',
        intensity: 4,
        interactionType: 'DUAL_POKE_SIEGE',
        description: desc
      };
    }
  }

  return null;
}

/**
 * Helper to determine MATCHUP (same lane or direct combat) vs THREAT (cross-lane strategic threat).
 */
function getEnemyRelationCategory(
  champA?: Champion,
  champB?: Champion,
  context?: RelationContext | 'ALLY' | 'ENEMY',
  isGlobal = false
): RelationCategory {
  if (isGlobal) {
    return 'THREAT';
  }
  if (champA && champB) {
    return isDirectLaneCombat(champA, champB, context) ? 'MATCHUP' : 'THREAT';
  }
  return 'MATCHUP';
}

/**
 * Evaluates whether Champion A has hard crowd control (Silence, Knockup/Displacement, Stun, Suppression)
 * that instantly interrupts and cancels Champion B's key channeled abilities or ultimates.
 */
export function checkChannelInterruption(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const capsA = getChampionCapabilities(champA.id);
  const capsB = getChampionCapabilities(champB.id);

  const ultStateSpell = profileB.appliesStates?.find(s => s.abilityKey === 'R');
  const channeled = profileB.channeledSpell || (capsB?.offensive?.isChanneledUlt ? {
    abilityKey: 'R' as const,
    abilityName: ultStateSpell?.abilityName || 'habilidad definitiva canalizada',
    isUltimate: true,
    canBeInterruptedBySilence: true,
    canBeInterruptedByHardCC: true,
    isDefensiveChannel: Boolean(capsB?.offensive?.isDefensiveChannelUlt),
    description: capsB?.offensive?.isDefensiveChannelUlt
      ? 'canalización defensiva continua'
      : 'canalización continua de definitiva'
  } : null);
  if (!channeled || (!channeled.canBeInterruptedBySilence && !channeled.canBeInterruptedByHardCC)) return null;

  // Cannot be interrupted if Champion B is totally immune or unstoppable during the specific channeled ability
  if (
    profileB.ccImmunity?.type === 'TOTAL_IMMUNITY' ||
    (profileB.ccImmunity?.type === 'UNSTOPPABLE_DURING_CAST' && profileB.ccImmunity.abilityKey === channeled.abilityKey)
  ) {
    return null;
  }

  // Look for hard CC and explicit channel-interrupt tools on Champion A
  const suppressionState = profileA.appliesStates?.find(s => s.state === 'SUPPRESSION');
  const silenceState = profileA.appliesStates?.find(s => s.state === 'SILENCE');
  const channelInterrupt = profileA.interruptsChannel?.[0];
  const knockupState = profileA.appliesStates?.find(s => s.state === 'KNOCKUP');
  const displacementState = profileA.appliesStates?.find(s => s.state === 'DISPLACEMENT');
  const stunState = profileA.appliesStates?.find(s => s.state === 'STUN');
  const sleepState = profileA.appliesStates?.find(s => s.state === 'SLEEP');
  const polymorphState = profileA.appliesStates?.find(s => s.state === 'POLYMORPH');

  let toolDesc: string | null = null;
  if (suppressionState) {
    toolDesc = `${suppressionState.abilityName} (${suppressionState.abilityKey}) [Supresión]`;
  } else if (silenceState) {
    toolDesc = `${silenceState.abilityName} (${silenceState.abilityKey}) [Silencio]`;
  } else if (channelInterrupt) {
    toolDesc = `${channelInterrupt.abilityName} (${channelInterrupt.abilityKey}) [Interrupción de canalizaciones]`;
  } else if (knockupState) {
    toolDesc = `${knockupState.abilityName} (${knockupState.abilityKey}) [Derribo aéreo]`;
  } else if (displacementState) {
    toolDesc = `${displacementState.abilityName} (${displacementState.abilityKey}) [Desplazamiento]`;
  } else if (stunState) {
    toolDesc = `${stunState.abilityName} (${stunState.abilityKey}) [Aturdimiento]`;
  } else if (polymorphState) {
    toolDesc = `${polymorphState.abilityName} (${polymorphState.abilityKey}) [Polimorfia]`;
  } else if (sleepState) {
    toolDesc = `${sleepState.abilityName} (${sleepState.abilityKey}) [Sueño]`;
  } else if (capsA?.crowdControl?.hasSuppression) {
    toolDesc = `Control de supresión (${champA.name})`;
  } else if (capsA?.crowdControl?.hasSilence) {
    toolDesc = `Silencio (${champA.name})`;
  } else if (capsA?.crowdControl?.hasChannelInterrupt) {
    toolDesc = `Interrupción de canalizaciones (${champA.name})`;
  } else if (capsA?.crowdControl?.hasKnockup) {
    toolDesc = `Derribo aéreo (${champA.name})`;
  } else if (capsA?.crowdControl?.hasHook) {
    toolDesc = `Gancho / Desplazamiento (${champA.name})`;
  } else if (capsA?.crowdControl?.hasPointAndClickCC) {
    toolDesc = `Control de masas directo (${champA.name})`;
  }

  if (!toolDesc) return null;

  const channelName = `${channeled.abilityName} (${channeled.abilityKey})`;
  const isUlt = channeled.isUltimate;

  const isDefensiveChannel = Boolean(
    channeled.isDefensiveChannel ||
    capsB?.offensive?.isDefensiveChannelUlt ||
    (!isUlt && (capsB?.defensive?.hasAllyRescue || /curaci[oó]n|reducci[oó]n de da[ñn]o/i.test(channeled.description || '')))
  );
  const isSuppressionChannel = Boolean(
    profileB.appliesStates?.some(s => s.abilityKey === channeled.abilityKey && s.state === 'SUPPRESSION')
  );

  const intensity = isUlt ? 4 : 3;
  const category = getEnemyRelationCategory(champA, champB, context);

  const cancelledOutcome = isDefensiveChannel
    ? isUlt
      ? 'cortando su curación sostenida en área y su herramienta defensiva de desenganche en peleas grupales.'
      : 'cortando su canalización defensiva de curación y mitigación.'
    : isSuppressionChannel
    ? 'liberando de inmediato al objetivo suprimido e interrumpiendo su control decisivo en peleas grupales.'
    : 'desarmando su principal condición de daño continuo en peleas grupales.';

  const impactDesc = isDefensiveChannel
    ? `Interrupción directa de canalización defensiva: ${toolDesc} de ${champA.name} cancela instantáneamente ${channelName} de ${champB.name}, ${cancelledOutcome}`
    : `Interrupción directa de canalización: ${toolDesc} de ${champA.name} cancela instantáneamente ${channelName} de ${champB.name}, ${cancelledOutcome}`;
  const counterplayDesc = ` No obstante, ${champB.name} puede demorar el inicio de su canalización hasta que ${champA.name} gaste sus recursos de interrupción en otro objetivo, o buscar posiciones de flanqueo desde la niebla de guerra fuera del alcance de interrupción.`;

  return {
    category,
    advantagedChampId: champA.id,
    intensity,
    interactionType: 'CHANNEL_INTERRUPT',
    description: impactDesc + counterplayDesc
  };
}

export const checkSilenceChannelInterruption = checkChannelInterruption;

/**
 * Evaluates whether Champion A has specialized Shield Break capabilities
 * that instantly destroy or shatter Champion B's key protective shields.
 */
export function checkShieldBreakCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const capsA = getChampionCapabilities(champA.id);
  const breaker = profileA.shieldBreak || (capsA?.offensive?.hasShieldBreak ? {
    abilityKey: 'Q' as const,
    abilityName: 'Ruptura de escudos',
    type: 'SHATTER' as const,
    description: 'Habilidad especializada que destruye por completo los escudos protectores del objetivo.'
  } : null);
  if (!breaker) return null;

  const capsB = getChampionCapabilities(champB.id);
  const hasKeyShield = Boolean(
    capsB?.defensive?.hasPassiveShield ||
    profileB.appliesStates?.some(s => s.description.toLowerCase().includes('escudo') || s.description.toLowerCase().includes('shield')) ||
    profileB.conditionalEffects?.some(c => c.upgradeDescription?.toLowerCase().includes('shield') || c.baseEffect?.toLowerCase().includes('shield'))
  );
  if (!hasKeyShield) return null;

  const intensity = 4;
  const category = getEnemyRelationCategory(champA, champB, context);
  const toolDesc = `${breaker.abilityName} (${breaker.abilityKey})`;

  const impactDesc = `Destrucción y anulación de escudos: ${toolDesc} de ${champA.name} destruye instantáneamente los escudos defensivos de ${champB.name}, eliminando su principal mecanismo de absorción de daño en intercambios y escaramuzas frontales.`;
  const counterplayDesc = ` No obstante, ${champB.name} puede demorar la activación de sus recursos de escudo hasta que ${champA.name} consuma su habilidad de ruptura, o coordinar con su equipo para forzar intercambios rápidos antes de que el efecto sea aplicado.`;

  return {
    category,
    advantagedChampId: champA.id,
    intensity,
    interactionType: 'SHIELD_BREAK_COUNTER',
    description: impactDesc + counterplayDesc
  };
}

/**
 * Evaluates whether Champion A has reliable backline access (stealth flank assassination
 * or long-range unstoppable charge) that threatens an immobile backline carry (Champion B).
 */
export function checkBacklineDiveAccessThreat(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  if (typeof context === 'object' && context?.relationshipType === 'ALLY') return null;

  const capsA = getChampionCapabilities(champA.id);
  const capsB = getChampionCapabilities(champB.id);
  if (!capsA || !capsB) return null;

  // Target must be a vulnerable backline carry:
  // Non-melee, non-tank, reliant on auto-attacks/hypercarry, with low defensive mobility
  const isVulnerableBacklineCarry = Boolean(
    !capsB.isMelee &&
    !capsB.utility?.inflatedResistancesTank &&
    (capsB.offensive?.isAutoAttackReliant || capsB.offensive?.isOnHitHypercarry || capsB.attackRange >= 600) &&
    !(capsB.mobility?.hasBlinks && capsB.mobility?.dashIntensity === 'HIGH') &&
    (capsB.utility?.lowMobilitySquishy || capsB.mobility?.dashIntensity === 'LOW' || capsB.mobility?.dashIntensity === 'NONE')
  );
  if (!isVulnerableBacklineCarry) return null;

  // Attacker must have reliable backline access:
  // 1. Stealth flank assassin with burst/execute (Evelynn, Rengar)
  const isStealthFlankAssassin = Boolean(
    capsA.isMelee &&
    capsA.utility?.hasStealth &&
    (capsA.offensive?.hasDelayedExecute || capsA.mobility?.hasDashes || capsA.mobility?.dashIntensity === 'HIGH')
  );

  // 2. Targeted long-range charge with spellshield (Nocturne)
  const isLongRangeTargetedCharge = Boolean(
    capsA.isMelee &&
    capsA.mobility?.hasLinearCharge &&
    capsA.defensive?.hasSpellShield
  );

  // 3. Shadow / blink dive assassin with delayed execute (Zed)
  const isShadowBlinkDiveAssassin = Boolean(
    capsA.isMelee &&
    capsA.mobility?.hasBlinks &&
    capsA.offensive?.hasDelayedExecute &&
    !capsA.utility?.inflatedResistancesTank
  );

  // 4. Catapult / long-range dive initiation with airborne CC on vanguard tank (Malphite, Zac)
  const isLongRangeInitiationDive = Boolean(
    capsA.offensive?.hasAOEInitiation &&
    capsA.crowdControl?.hasKnockup &&
    capsA.utility?.inflatedResistancesTank &&
    (capsA.mobility?.hasDashes || capsA.mobility?.hasLinearCharge || capsA.mobility?.dashIntensity === 'HIGH')
  );

  if (!isStealthFlankAssassin && !isLongRangeTargetedCharge && !isShadowBlinkDiveAssassin && !isLongRangeInitiationDive) {
    return null;
  }

  let diveDesc = 'iniciación de choque a larga distancia';
  if (isStealthFlankAssassin) {
    diveDesc = 'flanqueo en sigilo y ráfaga letal';
  } else if (isLongRangeTargetedCharge) {
    diveDesc = 'embestida global fijada con escudo de hechizos';
  } else if (isShadowBlinkDiveAssassin) {
    diveDesc = 'incursión de sombras y ejecución terminal';
  }

  const impactDesc = `Amenaza de acceso directo a retaguardia: La capacidad de ${diveDesc} de ${champA.name} sobrepasa la línea defensiva para impactar directamente sobre ${champB.name}, castigando severamente su reducida movilidad defensiva y dependencia de posicionamiento en peleas front-to-back.`;
  const counterplayDesc = ` No obstante, ${champB.name} puede mantener una posición retrasada fuera de la visión enemiga hasta que ${champA.name} se comprometa contra otro objetivo, apoyarse en centinelas de control / visión defensiva y depender de escudos de salvamento de sus aliados.`;

  return {
    category: 'THREAT',
    advantagedChampId: champA.id,
    intensity: 4,
    interactionType: 'BACKLINE_DIVE_THREAT',
    description: impactDesc + counterplayDesc
  };
}

/**
 * Evaluates strategic global interventions (global execution vs global rescue, or global shield vs burst execute).
 */
export function checkGlobalInterventionCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  if (typeof context === 'object' && context?.relationshipType === 'ALLY') return null;

  const capsA = getChampionCapabilities(champA.id);
  const capsB = getChampionCapabilities(champB.id);
  if (!capsA || !capsB) return null;

  // 1. Global channel execute (e.g. Karthus Requiem) vs Global team heal rescue (e.g. Soraka Wish)
  const globalExecute = profileA.globalIntervention?.kind === 'GLOBAL_EXECUTE_CHANNEL'
    ? profileA.globalIntervention
    : null;
  const globalRescueHeal = profileB.globalIntervention?.kind === 'GLOBAL_TEAM_HEAL'
    ? profileB.globalIntervention
    : null;

  if (globalExecute && globalRescueHeal) {
    const rescueSpell = `${globalRescueHeal.abilityName} (${globalRescueHeal.abilityKey})`;
    const executeSpell = `${globalExecute.abilityName} (${globalExecute.abilityKey})`;
    const impactDesc = `Rescate global frente a ejecución en área: ${rescueSpell} de ${champB.name} proporciona curación global instantánea a todo su equipo, contrarrestando el umbral de ejecución de ${executeSpell} de ${champA.name} y salvando simultáneamente a aliados en peligro en todo el mapa.`;
    const counterplayDesc = ` No obstante, ${champA.name} puede demorar el lanzamiento de ${executeSpell} hasta confirmar que ${globalRescueHeal.abilityName} se encuentre en enfriamiento, o canalizarla tras combates donde el equipo rival haya agotado sus recursos defensivos.`;

    return {
      category: 'THREAT',
      advantagedChampId: champB.id,
      intensity: 4,
      interactionType: 'GLOBAL_INTERVENTION_COUNTER',
      description: impactDesc + counterplayDesc
    };
  }

  // 2. Global targeted ally shield (e.g. Shen Stand United) vs single-target delayed execute burst (e.g. Zed)
  const isSingleTargetDelayedExecute = Boolean(
    capsA.offensive?.hasDelayedExecute &&
    capsA.isMelee &&
    (capsA.mobility?.hasDashes || capsA.mobility?.hasBlinks || capsA.mobility?.dashIntensity === 'HIGH')
  );
  const globalAllyShield = profileB.globalIntervention?.kind === 'GLOBAL_ALLY_SHIELD'
    ? profileB.globalIntervention
    : null;
  if (isSingleTargetDelayedExecute && globalAllyShield) {
    const shieldSpell = `${globalAllyShield.abilityName} (${globalAllyShield.abilityKey})`;
    const impactDesc = `Protección global frente a ejecución: ${shieldSpell} de ${champB.name} proyecta un escudo masivo y teletransporte global sobre el objetivo aliado marcado por ${champA.name}, absorbiendo la ráfaga de daño retardada e invalidando la ejecución.`;
    const counterplayDesc = ` No obstante, ${champA.name} puede aplicar control de masas para interrumpir la canalización de ${globalAllyShield.abilityName} si ${champB.name} se encuentra en el mismo carril, o cebar su activación antes de comprometer su definitiva.`;

    return {
      category: 'THREAT',
      advantagedChampId: champB.id,
      intensity: 4,
      interactionType: 'GLOBAL_INTERVENTION_COUNTER',
      description: impactDesc + counterplayDesc
    };
  }

  return null;
}

/**
 * Evaluates whether Champion A has CC Immunity, Unstoppable status, or CC cleanse
 * that invalidates or removes Champion B's key crowd control — strictly distinguishing
 * CLEANSE (single-activation non-airborne removal, never blocks KNOCKUP/DISPLACEMENT)
 * from CC_IMMUNITY and brief UNSTOPPABLE cast windows.
 */
export function checkCCImmunityCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const immunity = profileA.ccImmunity;
  if (!immunity) return null;
  if (!['TOTAL_IMMUNITY', 'SPELL_PARRY', 'PASSIVE_ABSORPTION', 'CLEANSE', 'UNSTOPPABLE_DURING_CAST'].includes(immunity.type)) {
    return null;
  }

  const capsB = getChampionCapabilities(champB.id);
  const excludeAirborne = !immunity.blocksAirborne;
  const targetAbility = findDecisiveBlockableAbility(profileB, capsB, { excludeAirborne });
  if (!targetAbility) return null;

  // Spell parry (Riposte) requires immobilizing or decisive initiation CC; cannot stun or counter on non-immobilizing basic debuffs
  if (immunity.type === 'SPELL_PARRY' && targetAbility.state === 'SILENCE') {
    return null;
  }

  const toolName = immunity.abilityName;
  const toolKey = immunity.abilityKey;
  const toolDesc = immunity.description;
  const category = getEnemyRelationCategory(champA, champB, context);
  const responseAbility = `${toolName} (${toolKey})`;
  const originAbility = `${targetAbility.abilityName} (${targetAbility.abilityKey})`;

  const directLaneCombat = isDirectLaneCombat(champA, champB, context);
  const explicitCrossLane = Boolean(
    typeof context === 'object' &&
    context?.roleA &&
    context?.roleB &&
    !areSameLane(context.roleA, context.roleB)
  );

  if (immunity.type === 'CLEANSE') {
    const isStrongNonAirborne = targetAbility.state === 'SUPPRESSION' || targetAbility.reliability === 'ULTIMATE' || targetAbility.abilityKey === 'R';
    if (!directLaneCombat && (explicitCrossLane || targetAbility.state !== 'SUPPRESSION')) {
      return null;
    }
    return {
      category,
      advantagedChampId: champA.id,
      intensity: isStrongNonAirborne ? 3 : 2,
      isConditional: true,
      interactionType: 'CLEANSE_COUNTER',
      mechanicalClass: 'CLEANSE',
      sourceAbility: responseAbility,
      targetCapability: originAbility,
      responseAbility,
      originAbility,
      neutralizedComponent: `Purificación puntual de ${targetAbility.state} activo al activar ${responseAbility}`,
      limitations: [
        'CLEANSE no otorga inmunidad frente a controles futuros ni durante el resto de la pelea.',
        'No bloquea ni interrumpe derribos aéreos (KNOCKUP) ni desplazamientos forzados (DISPLACEMENT).',
      ],
      provenance: 'Verified Mechanical',
      confidence: 'MEDIUM',
      evidenceWeight: 0.78,
      conditionalityDescription: `${responseAbility} solo limpia el control no aéreo ya aplicado al activarse; requiere timing reactivo y queda expuesta tras el casteo.`,
      description: `Purificación reactiva (CLEANSE): ${responseAbility} de ${champA.name} elimina de forma puntual el estado ${targetAbility.state} activo de ${originAbility} de ${champB.name} si está disponible al recibirlo. Limitación: no otorga inmunidad sostenida a controles posteriores ni bloquea derribos aéreos o desplazamientos forzados.`,
    };
  }

  if (immunity.type === 'UNSTOPPABLE_DURING_CAST') {
    if (!directLaneCombat) {
      return null;
    }
    return {
      category,
      advantagedChampId: champA.id,
      intensity: 2,
      isConditional: true,
      interactionType: 'UNSTOPPABLE_WINDOW_COUNTER',
      mechanicalClass: 'UNSTOPPABLE',
      sourceAbility: responseAbility,
      targetCapability: originAbility,
      responseAbility,
      originAbility,
      neutralizedComponent: `Inmunidad a interrupción de ${originAbility} únicamente durante la ventana de casteo/desplazamiento`,
      limitations: [
        'La condición Imparable solo cubre la animación del lanzamiento; no otorga inmunidad continua tras finalizarla.',
      ],
      provenance: 'Verified Mechanical',
      confidence: 'MEDIUM',
      evidenceWeight: 0.75,
      conditionalityDescription: `Requiere sincronizar la ventana de lanzamiento de ${responseAbility} exactamente sobre ${originAbility}.`,
      description: `Ventana imparable (UNSTOPPABLE): ${responseAbility} de ${champA.name} ignora la interrupción de ${originAbility} de ${champB.name} únicamente durante su animación de casteo. No obstante, ${champB.name} puede aplicar su control antes o después de esa ventana breve.`,
    };
  }

  const isDecisiveUlt = targetAbility.reliability === 'ULTIMATE' || targetAbility.abilityKey === 'R' || targetAbility.state === 'SUPPRESSION' || targetAbility.state === 'DISPLACEMENT';
  const intensity = isDecisiveUlt ? 4 : 3;

  const impactDesc = `Inmunidad frente a control decisivo: ${responseAbility} de ${champA.name} bloquea o anula el impacto de ${originAbility} de ${champB.name} (${toolDesc}), permitiéndole ignorar su bloqueo en esa ventana.`;
  const counterplayDesc = ` No obstante, ${champB.name} puede forzar el enfriamiento de ${responseAbility} mediante amenazas previas, kitear su duración, o castigar con daño directo y terreno sólido ya que no otorga inmunidad al daño.`;

  return {
    category,
    strategicCategory: directLaneCombat ? 'MATCHUP_ADVANTAGE' : 'PARTIAL_COUNTERPLAY',
    strategicRelevance: directLaneCombat ? 'HIGH' : 'MEDIUM',
    advantagedChampId: champA.id,
    intensity,
    isConditional: !directLaneCombat,
    frequency: immunity.abilityKey === 'R' ? 'ULTIMATE_CD' : 'ROTATIONAL',
    phaseScope: directLaneCombat ? 'ALL_PHASES' : 'TEAMFIGHT',
    interactionType: 'CC_IMMUNITY_COUNTER',
    mechanicalClass: 'CC_IMMUNITY',
    sourceAbility: responseAbility,
    targetCapability: originAbility,
    responseAbility,
    originAbility,
    neutralizedComponent: `Bloqueo puntual del estado ${targetAbility.state} de ${originAbility} durante la ventana activa`,
    limitations: [
      ...(immunity.blocksAirborne ? [] : ['No bloquea derribos aéreos (KNOCKUP) ni desplazamientos (DISPLACEMENT).']),
      `No bloquea daño directo ni terrenos, y depende del enfriamiento de ${responseAbility}.`,
    ],
    provenance: 'Verified Mechanical',
    confidence: 'HIGH',
    evidenceWeight: 1.0,
    description: impactDesc + counterplayDesc
  };
}

/**
 * Evaluates explicit percentage damage reduction windows against high-burst/DPS threats,
 * explicitly separating damage mitigation from crowd-control or airborne immunity.
 */
export function checkDamageReductionMitigation(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  _profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const imm = profileA.ccImmunity;
  const hasExplicitDamageReduction = Boolean(
    imm?.description &&
    /reduce.*daño|damage reduction|mitig/i.test(imm.description)
  );
  if (!imm || !hasExplicitDamageReduction) return null;

  const capsB = getChampionCapabilities(champB.id);
  const directLaneCombat = isDirectLaneCombat(champA, champB, context);
  const explicitCrossLane = Boolean(
    typeof context === 'object' &&
    context?.roleA &&
    context?.roleB &&
    !areSameLane(context.roleA, context.roleB)
  );
  if (!directLaneCombat && (explicitCrossLane || imm.abilityKey !== 'R' || !capsB?.offensive?.hasDelayedExecute)) {
    return null;
  }

  const isBurstOrDpsThreat = Boolean(
    capsB?.offensive?.hasDelayedExecute ||
    capsB?.offensive?.isAutoAttackReliant ||
    capsB?.offensive?.isOnHitHypercarry ||
    capsB?.damageProfile?.primaryStyle === 'PHYSICAL' ||
    capsB?.damageProfile?.primaryStyle === 'MAGIC'
  );
  if (!isBurstOrDpsThreat) return null;

  const category = getEnemyRelationCategory(champA, champB, context);
  const responseAbility = `${imm.abilityName} (${imm.abilityKey})`;
  return {
    category,
    advantagedChampId: champA.id,
    intensity: 2,
    isConditional: true,
    interactionType: 'DAMAGE_REDUCTION_MITIGATION',
    mechanicalClass: 'DAMAGE_REDUCTION',
    sourceAbility: responseAbility,
    targetCapability: `Ráfaga o daño sostenido (${champB.name})`,
    responseAbility,
    originAbility: `Daño directo de ${champB.name}`,
    neutralizedComponent: 'Porcentaje del daño físico/mágico recibido durante la duración activa',
    limitations: [
      'La reducción de daño no bloquea controles de masas futuros, derribos aéreos (KNOCKUP) ni desplazamientos forzados.',
      'No mitiga daño verdadero (TRUE DAMAGE).',
    ],
    provenance: 'Verified Mechanical',
    confidence: 'HIGH',
    evidenceWeight: 0.9,
    description: `Mitigación porcentual de daño: ${responseAbility} de ${champA.name} reduce un porcentaje elevado del daño entrante de ${champB.name} durante su ventana activa, absorbiendo foco frontal. Limitación: esta mitigación no impide derribos aéreos, desplazamientos ni controles posteriores.`,
  };
}

/**
 * Evaluates whether Champion A has Basic Attack Denial (Blind, Dodge, Auto-Block, Basic Attack Immunity)
 * against a Champion B whose damage output depends decisively on basic attacks and on-hit effects.
 */
export function checkAntiAttackCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const capsB = getChampionCapabilities(champB.id);

  const blindState = profileA.appliesStates?.find(s => s.state === 'BLIND');
  const antiAttack = profileA.antiAttack || (blindState ? {
    abilityKey: blindState.abilityKey as 'P' | 'Q' | 'W' | 'E' | 'R',
    abilityName: blindState.abilityName,
    type: 'BLIND' as const,
    durationSeconds: 2.5,
    description: blindState.description
  } : null);

  if (!antiAttack) return null;

  const isAAReliant = capsB?.offensive?.isAutoAttackReliant || capsB?.offensive?.isOnHitHypercarry;
  if (!isAAReliant) return null;

  const toolName = antiAttack.abilityName;
  const toolKey = antiAttack.abilityKey;

  let typeLabel = 'negación de ataques básicos';
  let impactVerb = `anula el 100% del daño por ataques básicos y efectos de impacto de ${champB.name}`;

  if (antiAttack.type === 'BLIND') {
    typeLabel = 'ceguera activa (Blind)';
    impactVerb = `hace que el 100% de los ataques básicos y efectos de impacto de ${champB.name} fallen por completo`;
  } else if (antiAttack.type === 'DODGE') {
    typeLabel = 'postura de evasión (Dodge)';
    impactVerb = `esquiva el 100% de los ataques básicos y efectos de impacto entrantes de ${champB.name}`;
  } else if (antiAttack.type === 'AUTO_BLOCK') {
    typeLabel = 'zona de bloqueo de ataques (Auto-Block)';
    impactVerb = `despliega un área que bloquea por completo todos los ataques básicos de ${champB.name} dirigidos a aliados en la zona`;
  } else if (antiAttack.type === 'BASIC_ATTACK_IMMUNITY') {
    typeLabel = 'velo de inmunidad a ataques básicos';
    impactVerb = `otorga inmunidad total contra los ataques básicos y efectos de impacto de ${champB.name}`;
  }

  const isMeleeAA = capsB?.isMelee && capsB?.offensive?.isAutoAttackReliant;
  const isHypercarryMarksman = !capsB?.isMelee && capsB?.offensive?.isAutoAttackReliant && (
    capsB?.offensive?.hasPercentMaxHp ||
    capsB?.offensive?.hasTrueDamage ||
    (capsB?.damageProfile?.dealsMagic === false && capsB?.damageProfile?.primaryStyle === 'PHYSICAL')
  );
  const isHypercarry = Boolean(isMeleeAA || isHypercarryMarksman);
  const intensity = isHypercarry ? 4 : 3;
  const category = getEnemyRelationCategory(champA, champB, context);

  const impactDesc = `Negación de ataques básicos: ${toolName} (${toolKey}) de ${champA.name} activa ${typeLabel} y ${impactVerb}, desarmando su principal condición de daño durante los intercambios frontales.`;
  const counterplayDesc = ` No obstante, ${champB.name} puede retroceder durante los ${antiAttack.durationSeconds}s de vigencia de la habilidad defensiva para evitar malgastar recursos, amagar sus potenciadores de ataque o castigar con daño mágico o físico de habilidades mientras ${toolName} se encuentra en su prolongado enfriamiento.`;

  return {
    category,
    advantagedChampId: champA.id,
    intensity,
    interactionType: 'BASIC_ATTACK_DENIAL',
    description: impactDesc + counterplayDesc
  };
}

/**
 * Evaluates whether Champion A has Grounding or Anti-Dash zone mechanics
 * that completely disable Champion B's high dash mobility.
 */
export function checkGroundingAntiDashCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const capsB = getChampionCapabilities(champB.id);

  const groundState = profileA.appliesStates?.find(s => s.state === 'GROUND');
  const antiDash = profileA.antiDash || (groundState ? {
    abilityKey: groundState.abilityKey as 'P' | 'Q' | 'W' | 'E' | 'R',
    abilityName: groundState.abilityName,
    type: 'GROUNDING' as const,
    blocksDashes: true,
    blocksBlinks: true,
    description: groundState.description
  } : null);

  if (!antiDash) return null;

  const blocksRelevantMobility = Boolean(
    (antiDash.blocksDashes && capsB?.mobility?.hasDashes) ||
    (antiDash.blocksBlinks && capsB?.mobility?.hasBlinks)
  );
  const dashIntensity = capsB?.mobility?.dashIntensity;
  if (!blocksRelevantMobility || dashIntensity === 'NONE') return null;

  const toolName = antiDash.abilityName;
  const toolKey = antiDash.abilityKey;
  const isGrounding = antiDash.type === 'GROUNDING';
  const isAntiDashZone = antiDash.type === 'ANTI_DASH_ZONE';

  let toolType = '';
  let impactDesc = '';
  let counterplayDesc = '';

  if (isGrounding) {
    toolType = 'anclaje directo (Grounding) que inhabilita el casteo de desplazamientos y destellos';
    impactDesc = `Anclaje e inhabilitación de movilidad: ${toolName} (${toolKey}) de ${champA.name} aplica ${toolType}, impidiendo que ${champB.name} active sus habilidades de deslizamiento o parpadeo mientras permanezca en la zona.`;
    counterplayDesc = ` No obstante, ${champB.name} puede salir a pie del área afectada o esperar a que ${toolName} expire antes de comprometer sus cargas de movilidad.`;
  } else if (isAntiDashZone) {
    toolType = 'perímetro defensivo activo que interrumpe e intercepta embestidas (no bloquea destellos/blinks)';
    impactDesc = `Interrupción perimetral de embestidas: ${toolName} (${toolKey}) de ${champA.name} despliega ${toolType}, deteniendo en seco a ${champB.name} si intenta cruzar el área mediante un dash.`;
    counterplayDesc = ` No obstante, ${champB.name} puede entrar por un ángulo fuera del perímetro, usar Flash/inmunidad a CC o esperar el enfriamiento de ${toolName}.`;
  } else {
    const isReactiveField = antiDash.type === 'DASH_PUNISH' && /roca|stone|unraveled/i.test(antiDash.description || '');
    if (isReactiveField) {
      // DASH_PUNISH (e.g. Unraveled Earth): Does NOT apply a grounding hazard; enemies CAN still cast dashes, but take conditional detonation damage and stun
      toolType = 'campo reactivo contra deslizamientos (Dash Punish)';
      impactDesc = `Castigo reactivo contra deslizamientos: ${toolName} (${toolKey}) de ${champA.name} no aplica un anclaje inmovilizador (GROUND), sino un campo reactivo que detona e inflige daño condicional masivo y aturdimiento si ${champB.name} ejecuta un deslizamiento que cruce la zona.`;
      counterplayDesc = ` No obstante, ${champB.name} puede conservar sus herramientas de movilidad o combatir a pie para no detonar las rocas reactivas.`;
    } else {
      const normalizedDetail = (antiDash.description || 'castiga el uso de desplazamientos cercanos')
        .replace(/\.$/, '')
        .replace(/^(.)/, m => m.toLowerCase());
      toolType = 'castigo reactivo contra deslizamientos';
      impactDesc = `Castigo reactivo contra deslizamientos: ${toolName} (${toolKey}) de ${champA.name} no aplica un anclaje inmovilizador (GROUND), sino que ${normalizedDetail} cuando ${champB.name} compromete un desplazamiento.`;
      counterplayDesc = ` No obstante, ${champB.name} puede espaciar sus desplazamientos o esperar a que ${toolName} esté en enfriamiento antes de entrar.`;
    }
  }

  const isExtreme = dashIntensity === 'HIGH';
  // Anti-dash zones have finite cooldown (~2s active ring) and do not block blinks/Flash/unstoppable/walk-in -> calibrate as partial counterplay
  const intensity = isAntiDashZone ? 3 : (isExtreme ? 4 : 3);
  const category = getEnemyRelationCategory(champA, champB, context);

  return {
    category,
    strategicCategory: isAntiDashZone ? 'PARTIAL_COUNTERPLAY' : (isExtreme ? 'STRUCTURAL_COUNTER' : 'MATCHUP_ADVANTAGE'),
    strategicRelevance: isAntiDashZone ? 'MEDIUM' : (isExtreme ? 'HIGH' : 'MEDIUM'),
    advantagedChampId: champA.id,
    intensity,
    isConditional: isAntiDashZone || !isExtreme,
    frequency: isAntiDashZone ? 'ROTATIONAL' : undefined,
    sourceAbility: `${toolName} (${toolKey})`,
    targetCapability: antiDash.blocksBlinks ? 'Dashes y blinks enemigos' : 'Dashes de entrada enemigos',
    limitations: isAntiDashZone
      ? [
          'Cobertura parcial: solo intercepta dashes dentro del perímetro activo (~2s) y posee enfriamiento finito.',
          'No bloquea destellos (Flash/blinks), habilidades imparables ni aproximaciones a pie desde flancos o ángulos escalonados.'
        ]
      : undefined,
    interactionType: 'GROUNDING_ANTI_DASH',
    description: impactDesc + counterplayDesc
  };
}

/**
 * Evaluates whether Champion A has a projectile wall/interception barrier (e.g. Yasuo W, Braum E, Samira W)
 * against Champion B whose ultimate or primary damage relies on blockable projectiles.
 */
export function checkProjectileInterceptionCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const wall = profileA.projectileWall;
  if (!wall) return null;

  const capsB = getChampionCapabilities(champB.id);

  const hasMajorProjUlt = capsB?.offensive?.hasMajorProjectileUlt;
  const isRangedMarksman = capsB?.offensive?.isAutoAttackReliant && !capsB?.isMelee;
  const poke = profileB.pokeProfile;
  const hasPoke = Boolean(poke?.hasLongRangePoke);

  // If champion explicitly has ability delivery declarations and NONE are blockable projectiles
  if (profileB.abilityDeliveries && profileB.abilityDeliveries.length > 0) {
    const hasBlockableDelivery = profileB.abilityDeliveries.some(d => d.isBlockableByProjectileWall);
    if (!hasBlockableDelivery && !isRangedMarksman && !hasMajorProjUlt) {
      return null;
    }
  }

  if (!hasMajorProjUlt && !isRangedMarksman && !hasPoke) return null;

  const toolName = wall.abilityName;
  const toolKey = wall.abilityKey;
  const toolType = wall.description;

  const intensity = hasMajorProjUlt ? 4 : 3;
  const category = getEnemyRelationCategory(champA, champB, context);

  let targetDesc = 'proyectiles y ataques a distancia';
  let beamClarification = '';

  if (hasMajorProjUlt) {
    targetDesc = `la definitiva de proyectil y recursos de daño a distancia (${champB.name})`;
  } else if (hasPoke) {
    const projDesc = poke?.projectileAbilities || poke?.primaryAbility || 'proyectiles de hostigamiento';
    targetDesc = `los proyectiles de hostigamiento (${projDesc})`;
    if (poke?.nonProjectileAbilities) {
      beamClarification = ` (Aviso mecánico: habilidades de haz o rayo continuo como ${poke.nonProjectileAbilities} no son proyectiles y atraviesan la barrera sin ser bloqueadas).`;
    }
  }

  const formatToolDesc = (d: string) => {
    const clean = (d || '').trim().replace(/\.+$/, '');
    return clean ? clean.charAt(0).toLowerCase() + clean.slice(1) : '';
  };
  const impactDesc = `Intercepción táctica de proyectiles: ${toolName} (${toolKey}) de ${champA.name} actúa como barrera defensiva (${formatToolDesc(toolType)}), con capacidad de bloquear o interceptar ${targetDesc} si estos colisionan con su trayectoria o área de cobertura, reduciendo la efectividad del cast frontal en escaramuzas.${beamClarification}`;
  const counterplayDesc = ` No obstante, la intercepción no es absoluta: ${champB.name} puede reposicionarse para buscar ángulos no cubiertos por la barrera, amagar habilidades clave forzando el extenso enfriamiento de ${toolName} (18-30s), o coordinar con aliados que apliquen daño cuerpo a cuerpo o habilidades que no sean proyectiles.`;

  return {
    category,
    advantagedChampId: champA.id,
    intensity,
    interactionType: 'PROJECTILE_INTERCEPTION',
    description: impactDesc + counterplayDesc
  };
}

/**
 * Evaluates whether Champion A has Invulnerability, Untargetability, or Death Prevention
 * that nullifies Champion B's delayed burst pop, execute threshold, or lethal dive.
 */
export function checkInvulnerabilityBurstCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const invuln = profileA.invulnerability;
  if (!invuln) return null;

  const capsB = getChampionCapabilities(champB.id);
  const hasExecute = capsB?.offensive?.hasDelayedExecute;
  if (!hasExecute) return null;

  const toolName = invuln.abilityName;
  const toolKey = invuln.abilityKey;
  const toolType = invuln.description;

  const intensity = 4;
  const category = getEnemyRelationCategory(champA, champB, context);

  const formatToolDesc = (d: string) => {
    const clean = (d || '').trim().replace(/\.+$/, '');
    return clean ? clean.charAt(0).toLowerCase() + clean.slice(1) : '';
  };
  const impactDesc = `Negación reactiva de ráfaga y ejecuciones: ${toolName} (${toolKey}) de ${champA.name} activa protección defensiva (${formatToolDesc(toolType)}), absorbiendo o invalidando el daño letal y el remate de ${champB.name}.`;
  const counterplayDesc = ` No obstante, ${champB.name} debe amagar su ráfaga terminal o esperar a que la ventana de protección de ${toolName} (${invuln.durationSeconds}s) finalice antes de comprometer su ejecución definitiva.`;

  return {
    category,
    advantagedChampId: champA.id,
    intensity,
    interactionType: 'INVULNERABILITY_BURST_COUNTER',
    description: impactDesc + counterplayDesc
  };
}

/**
 * Evaluates whether Champion A has True Sight / Stealth Reveal
 * against Champion B whose survivability or ambush reliance depends on stealth/invisibility.
 */
export function checkTrueSightStealthCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const sight = profileA.trueSight;
  if (!sight || sight.revealsStealth === false || sight.triggerMode === 'PASSIVE_SENSE') return null;

  const capsB = getChampionCapabilities(champB.id);
  const hasStealth = capsB?.utility?.hasStealth || profileB.appliesStates?.some(s => s.state === 'STEALTH');
  if (!hasStealth) return null;

  const toolName = sight.abilityName;
  const toolKey = sight.abilityKey;
  const toolType = sight.description;
  const mode = sight.triggerMode;

  const isGlobal = Boolean(sight.isGlobal) || mode === 'GLOBAL_ACTIVE';
  const isTrapOnly = mode === 'PASSIVE_TRAP';
  const requiresVisibleTarget = Boolean(sight.requiresTargetVisible) || mode === 'TARGETED_TETHER';
  const isSkillshotOrConditional = mode === 'SKILLSHOT_HIT' || mode === 'PROXIMITY_REVEAL' || isTrapOnly || requiresVisibleTarget;

  const intensity = isGlobal ? 4 : isTrapOnly ? 2 : 3;
  const category = getEnemyRelationCategory(champA, champB, context, isGlobal);

  let impactDesc: string;
  let counterplayDesc: string;
  let conditionalityDescription: string | undefined;

  const formatToolDesc = (d: string) => {
    const clean = (d || '').trim().replace(/\.+$/, '');
    return clean ? clean.charAt(0).toLowerCase() + clean.slice(1) : '';
  };
  const cleanToolDesc = formatToolDesc(toolType);

  if (isTrapOnly) {
    conditionalityDescription = `${toolName} (${toolKey}) solo revela si ${champB.name} pisa una trampa o recibe un proyectil lento; no disipa el sigilo a voluntad.`;
    impactDesc = `Revelación condicional por trampa/marca: ${toolName} (${toolKey}) de ${champA.name} aporta visión condicional (${cleanToolDesc}), pudiendo revelar a ${champB.name} únicamente si detona la trampa o recibe la marca de Caza.`;
    counterplayDesc = ` Sin embargo, no anula la invisibilidad proactivamente: ${champB.name} puede evitar las trampas visibles, usar ángulos limpios para flanquear o esperar a que expire la marca.`;
  } else if (requiresVisibleTarget) {
    conditionalityDescription = `${toolName} (${toolKey}) exige fijar a ${champB.name} mientras aún es visible antes de que entre en sigilo.`;
    impactDesc = `Revelación reactiva sobre objetivo fijado: ${toolName} (${toolKey}) de ${champA.name} aplica rastreo sobre el objetivo (${cleanToolDesc}), manteniendo visible a ${champB.name} si logra seleccionarlo antes de que active el sigilo.`;
    counterplayDesc = ` No obstante, ${champB.name} conserva la iniciativa si entra en invisibilidad fuera de alcance o antes de recibir la habilidad.`;
  } else if (mode === 'SKILLSHOT_HIT') {
    conditionalityDescription = `${toolName} (${toolKey}) exige acertar primero un disparo no teledirigido sobre ${champB.name}.`;
    impactDesc = `Revelación condicionada a impacto: ${toolName} (${toolKey}) de ${champA.name} proporciona revelación al impactar (${cleanToolDesc}), exponiendo a ${champB.name} durante la ventana si conecta el proyectil.`;
    counterplayDesc = ` No obstante, ${champB.name} puede esquivar la trayectoria o esperar a que la marca expire (2-4s) antes de re-entrar en combate.`;
  } else {
    impactDesc = `Revelación de sigilo y camuflaje: ${toolName} (${toolKey}) de ${champA.name} aporta visión verdadera (${cleanToolDesc}), delatando la posición invisible de ${champB.name} y dificultando sus rutas de emboscada o escape.`;
    counterplayDesc = ` No obstante, ${champB.name} puede demorar su activación de sigilo hasta que la ventana de visión verdadera expire o buscar ángulos fuera de su alcance.`;
  }

  return {
    category,
    advantagedChampId: champA.id,
    intensity,
    isConditional: isSkillshotOrConditional,
    conditionalityDescription,
    strategicWeight: isGlobal ? 'HIGH' : isTrapOnly ? 'SITUATIONAL' : 'MODERATE',
    interactionType: 'TRUE_SIGHT_STEALTH_REVEAL',
    description: impactDesc + counterplayDesc
  };
}

/**
 * Evaluates whether Champion A has Resistance Shred or Stat Steal (armor reduction, MR reduction,
 * total resistance reduction, resistance steal, armor penetration, magic penetration)
 * against Champion B whose durability budget is heavily invested in inflated armor and magic resistance.
 */
export function checkResistanceShredTankCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const shred = profileA.resistanceShred;
  if (!shred) return null;

  const capsB = getChampionCapabilities(champB.id);
  const isTank = capsB?.utility?.inflatedResistancesTank;
  if (!isTank) return null;

  const toolName = shred.abilityName;
  const toolKey = shred.abilityKey;
  const toolType = shred.description;

  const isSteal = shred.type === 'RESISTANCE_STEAL' || shred.shredType === 'RESISTANCE_STEAL';
  const intensity = isSteal ? 4 : 3;
  const category = getEnemyRelationCategory(champA, champB, context);

  let shredLabel = 'reducción de resistencias';
  if (shred.type === 'ARMOR_REDUCTION' || shred.shredType === 'ARMOR_SHRED') {
    shredLabel = 'destrucción y reducción de armadura';
  } else if (shred.type === 'MR_REDUCTION' || shred.shredType === 'MR_SHRED') {
    shredLabel = 'reducción de resistencia mágica';
  } else if (shred.type === 'TOTAL_RESISTANCE_REDUCTION' || shred.shredType === 'TOTAL_SHRED') {
    shredLabel = 'trituración dual de armadura y resistencia mágica';
  } else if (shred.type === 'RESISTANCE_STEAL') {
    shredLabel = 'robo directo de estadísticas defensivas';
  } else if (shred.type === 'ARMOR_PENETRATION') {
    shredLabel = 'penetración porcentual de armadura';
  } else if (shred.type === 'MAGIC_PENETRATION') {
    shredLabel = 'penetración porcentual de resistencia mágica';
  }

  const impactDesc = `Presión sobre resistencias acumuladas: ${toolName} (${toolKey}) de ${champA.name} aplica ${shredLabel} (${toolType}), castigando a ${champB.name} si permanece en combate frontal tras activar la habilidad.`;
  const counterplayDesc = ` No obstante, ${champB.name} puede priorizar vida plana y escudos en lugar de resistencias puras, o desenganchar durante los segundos del drenaje con movilidad y CC para evitar perder estadísticas en pelea larga.`;

  return {
    category,
    strategicCategory: isSteal ? 'STRATEGIC_ADVANTAGE' : 'MATCHUP_ADVANTAGE',
    strategicRelevance: isSteal ? 'HIGH' : 'MEDIUM',
    advantagedChampId: champA.id,
    intensity,
    isConditional: true,
    frequency: shred.abilityKey === 'R' ? 'ULTIMATE_CD' : 'ROTATIONAL',
    phaseScope: 'TEAMFIGHT',
    sourceAbility: `${toolName} (${toolKey})`,
    targetCapability: 'Resistencias acumuladas en primera línea',
    limitations: [
      shred.abilityKey === 'R'
        ? 'Efecto progresivo sobre la duración de la definitiva; pierde valor si el objetivo se desengancha o no arma resistencias puras.'
        : 'Requiere contacto o impacto sostenido para reducir resistencias.',
    ],
    interactionType: 'RESISTANCE_SHRED_TANK',
    description: impactDesc + counterplayDesc
  };
}

/**
 * Evaluates whether Champion A has Tank Busting (% Max HP Damage, True Damage, Hybrid Shred)
 * against Champion B whose primary defensive asset is a massive health pool and durability.
 */
export function checkTankBustingCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const buster = profileA.tankBusting;
  if (!buster) return null;

  // Local trading/combat mechanic: only applies in direct lane combat or shared competitive roles
  if (!isDirectLaneCombat(champA, champB, context)) {
    return null;
  }

  const capsB = getChampionCapabilities(champB.id);
  const isTank = capsB?.utility?.inflatedResistancesTank;
  if (!isTank) return null;

  const toolName = buster.abilityName;
  const toolKey = buster.abilityKey;
  const toolType = (buster.description || '').trim().replace(/\.+$/, '');

  const isTrueDamage = buster.damageType === 'TRUE' || buster.mechanism === 'TRUE_DAMAGE' || buster.mechanism === 'PERCENT_MAX_HP_TRUE_DAMAGE';
  const intensity = 4;
  const category = getEnemyRelationCategory(champA, champB, context);
  const interactionType = isTrueDamage ? 'PERCENT_TRUE_DAMAGE_COUNTER' : 'TANK_BUSTING_COUNTER';

  let damageLabel = 'daño porcentual por vida máxima';
  if (isTrueDamage) {
    damageLabel = 'daño verdadero porcentual de la vida máxima (que elude armadura y resistencia mágica)';
  } else if (buster.damageType === 'MAGIC') {
    damageLabel = 'daño mágico porcentual de la vida máxima';
  } else if (buster.mechanism === 'TANK_BUSTING' || buster.damageType === 'MIXED') {
    damageLabel = 'desgaste porcentual acelerado contra objetivos de alta vida';
  }

  const impactDesc = `Desgaste antitanke: ${toolName} (${toolKey}) de ${champA.name} inflige ${damageLabel} (${toolType}), desgastando velozmente la reserva de vida de ${champB.name} sin depender de reducir sus resistencias.`;
  const counterplayDesc = ` No obstante, ${champB.name} puede utilizar control de masas para frenar la cadencia de golpes de ${champA.name}, coordinar con asesinos aliados para eliminar a ${champA.name} en emboscadas rápidas o temporizar escudos defensivos para mitigar el daño continuado.`;

  return {
    category,
    advantagedChampId: champA.id,
    intensity,
    interactionType,
    description: impactDesc + counterplayDesc
  };
}

/**
 * Evaluates whether Champion A has a Spell Shield that reactively counters/mitigates
 * decisive crowd control or critical initiation abilities applied by Champion B.
 * 
 * FACTUAL BASIS:
 * - Uses AbilityEffectProfile.spellShield (or getChampionCapabilities fallback).
 * - Examines Champion B's applied states (appliesStates) for blockable hard CC/suppression/hooks.
 * - ZERO hardcoded champion IDs or name whitelists.
 * - Models explicit counterplay for the enemy (baiting duration, popping shield with low-cost spells/poke, switching targets, damage shield bursting).
 */
export function checkSpellShieldCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const shield = profileA.spellShield || getFallbackSpellShield(champA);
  if (!shield) return null;

  const capsB = getChampionCapabilities(champB.id);
  // Find the most decisive blockable hostile ability in Champ B's kit
  const targetAbility = findDecisiveBlockableAbility(profileB, capsB);
  if (!targetAbility) return null;

  const shieldDesc = `${shield.abilityName} (${shield.abilityKey})`;
  const enemySpellDesc = `${targetAbility.abilityName} (${targetAbility.abilityKey})`;

  const isHookOrDisplacement = targetAbility.state === 'DISPLACEMENT';
  const isDisengageDisplacement = Boolean(
    isHookOrDisplacement &&
    !capsB?.crowdControl?.hasHook &&
    (capsB?.crowdControl?.hasDisengagePeel || capsB?.utility?.hasEnchanterSteroid || capsB?.offensive?.isDefensiveChannelUlt)
  );

  // Format state in human-readable terms
  const ccTypeLabels: Record<string, string> = {
    SUPPRESSION: 'supresión total',
    CHARM: 'provocación/encanto (Charm)',
    TAUNT: 'provocación forzada (Taunt)',
    FEAR: 'miedo/terror (Fear)',
    SLEEP: 'sueño profundo (Sleep)',
    DISPLACEMENT: isDisengageDisplacement ? 'desplazamiento/desenganche' : 'desplazamiento/gancho',
    STUN: 'aturdimiento (Stun)',
    KNOCKUP: 'derribo aéreo (Knockup)',
    ROOT: 'inmovilización (Root)',
    SILENCE: 'silencio'
  };
  const ccLabel = ccTypeLabels[targetAbility.state] || targetAbility.state.toLowerCase();

  // Determine intensity and primary interaction narrative based on ability tier
  const isUlt = targetAbility.reliability === 'ULTIMATE' || targetAbility.abilityKey === 'R';
  const isSuppression = targetAbility.state === 'SUPPRESSION';

  let intensity = 3;
  let impactHeader = '';

  const isBlackShield = shield.shieldType === 'BLACK_SHIELD';

  if (isSuppression || (isUlt && ['STUN', 'KNOCKUP', 'CHARM', 'TAUNT', 'SLEEP'].includes(targetAbility.state))) {
    intensity = 4;
    if (isBlackShield) {
      impactHeader = `Inmunidad reactiva a definitiva de control decisiva: ${shieldDesc} de ${champA.name} otorga absorción de daño mágico e inmunidad a ${enemySpellDesc} de ${champB.name} (${ccLabel}), negando su principal condición de bloqueo y aislamiento mientras el escudo resista.`;
    } else {
      impactHeader = `Anulación reactiva de definitiva de control decisiva: ${shieldDesc} de ${champA.name} puede absorber el impacto de ${enemySpellDesc} de ${champB.name} (${ccLabel}), negando completamente su principal condición de bloqueo y aislamiento en escaramuzas o batallas grupales.`;
    }
  } else if (isDisengageDisplacement) {
    intensity = isUlt ? 4 : 3;
    if (isBlackShield) {
      impactHeader = `Inmunidad a desenganche y reposicionamiento: ${shieldDesc} de ${champA.name} otorga absorción de daño mágico e inmunidad a ${enemySpellDesc} de ${champB.name} (${ccLabel}), evitando que interrumpa o empuje la entrada mientras el escudo resista.`;
    } else {
      impactHeader = `Anulación reactiva de desenganche: ${shieldDesc} de ${champA.name} absorbe ${enemySpellDesc} de ${champB.name} (${ccLabel}), evitando que empuje o reinicie el avance en escaramuzas o peleas grupales.`;
    }
  } else if (isHookOrDisplacement) {
    intensity = 4;
    if (isBlackShield) {
      impactHeader = `Inmunidad a iniciaciones y ganchos: ${shieldDesc} de ${champA.name} neutraliza ${enemySpellDesc} de ${champB.name} (${ccLabel}), impidiendo aislamientos o cazadas mortales mientras persista la protección contra estados alterados.`;
    } else {
      impactHeader = `Inmunidad reactiva a iniciaciones y ganchos: ${shieldDesc} de ${champA.name} neutraliza ${enemySpellDesc} de ${champB.name} (${ccLabel}), impidiendo que fuerce aislamientos o cazadas mortales en fase de líneas o rotaciones.`;
    }
  } else {
    intensity = 3;
    if (isBlackShield) {
      impactHeader = `Protección reactiva contra control de masas: ${shieldDesc} de ${champA.name} bloquea ${enemySpellDesc} de ${champB.name} (${ccLabel}), desarmando el inicio de su rotación de control mientras el escudo mantenga salud mágica.`;
    } else {
      impactHeader = `Mitigación reactiva de control de masas: ${shieldDesc} de ${champA.name} intercepta ${enemySpellDesc} de ${champB.name} (${ccLabel}), desarmando el inicio de su rotación de control y protegiendo a ${champA.name} durante intercambios directos.`;
    }
  }

  // Counterplay analysis: evaluate secondary tools in Champ B's factual profile that can pop/bait the shield
  const secondarySpells: { name: string; key: string; type: string }[] = [];
  const seenKeys = new Set<string>([targetAbility.abilityKey, 'AA']);

  // A. Check other abilities in appliesStates
  if (profileB.appliesStates) {
    for (const s of profileB.appliesStates) {
      if (s.abilityKey && !seenKeys.has(s.abilityKey) && s.source !== 'BASIC_ATTACK') {
        seenKeys.add(s.abilityKey);
        secondarySpells.push({
          name: s.abilityName,
          key: s.abilityKey,
          type: 'habilidad con estado alterado'
        });
      }
    }
  }

  // B. Check pokeProfile
  if (profileB.pokeProfile?.hasLongRangePoke && profileB.pokeProfile.primaryAbility) {
    const pokeName = profileB.pokeProfile.primaryAbility;
    if (!secondarySpells.some(sp => pokeName.includes(sp.name)) && !pokeName.includes(targetAbility.abilityName)) {
      secondarySpells.push({
        name: pokeName,
        key: 'POKE',
        type: 'proyectil de hostigamiento a distancia'
      });
    }
  }

  // C. Check terrainCreator
  if (profileB.terrainCreator && profileB.terrainCreator.abilityKey !== targetAbility.abilityKey && !seenKeys.has(profileB.terrainCreator.abilityKey)) {
    secondarySpells.push({
      name: profileB.terrainCreator.abilityName,
      key: profileB.terrainCreator.abilityKey,
      type: 'creación de terreno'
    });
  }

  let counterplayDesc = '';
  const windowNote = isBlackShield
    ? 'o reposicionarse mientras expira la duración del escudo (5s) o agotar su salud mágica.'
    : 'o amagar su habilidad clave durante la breve ventana de activación (1.5s) del escudo para castigar durante su extenso enfriamiento.';

  if (secondarySpells.length > 1) {
    const toolsStr = secondarySpells.map(s => `${s.name}${s.key !== 'POKE' ? ` (${s.key})` : ''}`).join(', ');
    counterplayDesc = ` No obstante, ${champB.name} cuenta con múltiples herramientas para desgastar y consumir el escudo anticipadamente (${toolsStr}) antes de comprometer su ${targetAbility.abilityName}, ${windowNote}`;
  } else if (secondarySpells.length === 1) {
    const tool = secondarySpells[0];
    if (tool.key === 'POKE') {
      counterplayDesc = ` No obstante, ${champB.name} puede desgastar o forzar el escudo a distancia con proyectiles de hostigamiento (${tool.name}) antes de comprometer su ${targetAbility.abilityName}, o coordinar con aliados para remover la protección.`;
    } else {
      counterplayDesc = ` No obstante, ${champB.name} puede buscar activar el escudo anticipadamente utilizando ${tool.name} (${tool.key}) antes de comprometer su ${targetAbility.abilityName}, ${windowNote}`;
    }
  } else {
    counterplayDesc = ` Dado que en los perfiles mecánicos no se registran habilidades secundarias de bajo costo o proyectiles de hostigamiento para consumir o cebar el escudo antes de su ${targetAbility.abilityName}, sus oportunidades de iniciación frontal quedan severamente restringidas, obligándolo a buscar ángulos desde la niebla de guerra, coordinar con aliados para que remuevan la protección o redirigir su control hacia objetivos desprotegidos.`;
  }

  if (isBlackShield) {
    counterplayDesc += ` Además, el Escudo Negro puede ser quebrado mediante suficiente ráfaga de daño mágico concentrado antes de aplicar controles secundarios.`;
  }

  const category = getEnemyRelationCategory(champA, champB, context);

  return {
    category,
    advantagedChampId: champA.id,
    intensity,
    interactionType: 'SPELL_SHIELD_COUNTER',
    description: impactHeader + counterplayDesc
  };
}

/**
 * Fallback to check championCapabilities registry if AbilityEffectProfile has not yet been enriched.
 */
function getFallbackSpellShield(champ: Champion): SpellShieldProfile | null {
  try {
    const caps = getChampionCapabilities(champ.id);
    if (caps?.defensive?.hasSpellShield) {
      return {
        abilityKey: 'E',
        abilityName: 'Escudo de Habilidades',
        shieldType: 'SPELL_SHIELD',
        description: 'Barrera defensiva que absorbe o anula habilidades hostiles.'
      };
    }
  } catch {
    // Fail-safe
  }
  return null;
}

/**
 * Calculates a decisiveness score for a blockable enemy ability to ensure
 * strategic, game-altering abilities (like Ultimates, Suppressions, and Hooks)
 * are prioritized over minor secondary displacements or basic disruption.
 * 
 * FACTUAL ORDER:
 * 1. SUPPRESSION (Ultimate > Basic)
 * 2. ULTIMATE Hard CC & Displacements (STUN, KNOCKUP, CHARM, TAUNT, SLEEP, ROOT, FEAR, DISPLACEMENT)
 * 3. BASIC Hooks / Displacements (Initiation tools like Blitz Q, Thresh Q, Pyke Q, Singed E)
 * 4. BASIC Hard CC (STUN, CHARM, TAUNT, SLEEP)
 * 5. BASIC Disruptions (ROOT, FEAR, KNOCKUP)
 * 6. SILENCE & Secondary controls
 */
function getAbilityDecisivenessScore(s: StateApplication): number {
  const isUlt = s.reliability === 'ULTIMATE' || s.abilityKey === 'R';
  const state = s.state;

  // Maximum Priority: Suppression (Skarner R, Malzahar R, Warwick R, Urgot R)
  if (state === 'SUPPRESSION') {
    return isUlt ? 100 : 90;
  }

  // Next Priority: Ultimate Hard CC & Displacements
  if (isUlt) {
    if (['STUN', 'KNOCKUP', 'CHARM', 'TAUNT', 'SLEEP'].includes(state)) {
      return 85;
    }
    if (['DISPLACEMENT', 'ROOT', 'FEAR'].includes(state)) {
      return 80;
    }
    if (state === 'SILENCE') {
      return 60;
    }
    return 70;
  }

  // Next Priority: Basic Ability Initiations & Hard CC
  // Hooks & Displacements are top-tier basic initiations (Blitzcrank Q, Thresh Q, Singed E)
  if (state === 'DISPLACEMENT') {
    return 65;
  }
  if (['STUN', 'CHARM', 'TAUNT', 'SLEEP'].includes(state)) {
    return 60;
  }
  if (['ROOT', 'FEAR', 'KNOCKUP'].includes(state)) {
    return 55;
  }

  // Next Priority: Silence or other disruption
  if (state === 'SILENCE') {
    return 40;
  }

  return 20;
}

/**
 * Finds the highest-impact blockable crowd control or initiation spell in an enemy's kit.
 */
function findDecisiveBlockableAbility(
  profile: AbilityEffectProfile,
  caps?: ChampionCapabilities | null,
  opts?: { excludeAirborne?: boolean }
): StateApplication | null {
  if (!profile.appliesStates || profile.appliesStates.length === 0) {
    return null;
  }

  // Filter for hostile spells (exclude passive basic attacks without active spell component)
  const spellCandidates = profile.appliesStates.filter(s => {
    if (s.source === 'BASIC_ATTACK' || s.abilityKey === 'AA') return false;
    // Silence is an ability interruption handled specifically by checkSilenceInterruptionCounter, not a decisive hard CC/lockdown initiation
    if (s.state === 'SILENCE') return false;
    if (opts?.excludeAirborne && (s.state === 'KNOCKUP' || s.state === 'DISPLACEMENT')) {
      return false;
    }
    // Exclude enchanter conditional delayed basic zones (e.g. Soraka delayed Equinox root) where the champion has no primary hard initiation/hook/ultimate CC
    if (s.state === 'ROOT' && s.reliability !== 'ULTIMATE' && s.abilityKey !== 'R' && caps?.utility?.hasEnchanterSteroid && !caps?.crowdControl?.hasHook) {
      return false;
    }
    return [
      'SUPPRESSION',
      'CHARM',
      'TAUNT',
      'FEAR',
      'SLEEP',
      'DISPLACEMENT',
      'STUN',
      'KNOCKUP',
      'ROOT'
    ].includes(s.state);
  });

  if (spellCandidates.length === 0) return null;

  // Sort by mechanical decisiveness score descending, maintaining original stable order on ties
  const sorted = [...spellCandidates].sort((a, b) => {
    return getAbilityDecisivenessScore(b) - getAbilityDecisivenessScore(a);
  });

  return sorted[0];
}

/**
 * Evaluates brush creation + brush leap synergy (e.g. Ivern W + Rengar passive).
 */
export function checkBrushSynergy(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  if (profileA.createsBrush && profileB.benefitsFromBrush) {
    return {
      category: 'SYNERGY',
      intensity: 5,
      interactionType: 'BRUSH_CREATION_LEAP_SYNERGY',
      description: `Sinergia de maleza artificial: La creación de maleza de ${champA.name} genera arbustos tácticos en cualquier zona del mapa, permitiendo a ${champB.name} activar continuamente sus saltos pasivos de emboscada sin depender de la vegetación natural del terreno.`
    };
  }
  return null;
}

/**
 * Evaluates Ball Delivery vehicle synergy (e.g. Orianna E + diving AoE initiators).
 */
export function checkBallDeliverySynergy(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  if (profileA.isBallDeliveryHost) {
    const capsB = getChampionCapabilities(champB.id);
    const isDeliveryDiver = Boolean(
      capsB?.isMelee && capsB?.mobility?.hasDashes && (
        capsB?.offensive?.hasAOEInitiation ||
        capsB?.crowdControl?.hasKnockup ||
        capsB?.mobility?.hasLinearCharge
      )
    );
    if (isDeliveryDiver) {
      return {
        category: 'SYNERGY',
        intensity: 5,
        interactionType: 'BALL_DELIVERY_SYNERGY',
        description: `Portador de esfera e iniciación coordinada: ${champB.name} zambulle hacia la formación enemiga portando la esfera de ${champA.name} (Command: Protect), posicionando Command: Shockwave (R) en el epicentro de la pelea sin tiempo de reacción para el rival.`
      };
    }
  }
  return null;
}

/**
 * Evaluates rapid on-hit buff consumption (e.g. Nami E + Lucian passive double shot).
 */
export function checkRapidAttackBuffSynergy(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  if (profileA.onHitBuffProvider && profileB.rapidAttackConsumer) {
    return {
      category: 'SYNERGY',
      intensity: 5,
      interactionType: 'RAPID_ON_HIT_SYNERGY',
      description: `Descarga instantánea de bendición al impacto: ${champA.name} otorga potenciación mágica y ralentización por impacto; la pasiva de ataques dobles de ${champB.name} consume todas las cargas instantáneamente en un solo intercambio rápido.`
    };
  }
  return null;
}

/**
 * Evaluates Concussive Blows attack stacking synergy (e.g. Braum P + ranged attack carries).
 * Strictly distinguishes basic attack stack application from auxiliary stickiness (e.g. slows).
 */
export function checkConcussiveStackingSynergy(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  if (profileA.stackingProcAbility) {
    const capsB = getChampionCapabilities(champB.id);
    if (!capsB?.isMelee && capsB?.offensive?.isAutoAttackReliant) {
      const hasContinuousSlow = profileB.appliesStates?.some(s => s.state === 'SLOW');
      const stickinessNote = hasContinuousSlow
        ? ` Distinción causal: Son exclusivamente los ataques básicos de ${champB.name} los que aplican y acumulan marcas pasivas sobre el objetivo; su ralentización actúa únicamente como utilidad de espaciado y retención para mantener el rango de autoataque, pero NO genera marcas de forma autónoma.`
        : ` Son sus ataques básicos los que aplican y acumulan las 4 marcas requeridas para detonar el aturdimiento.`;

      return {
        category: 'SYNERGY',
        intensity: 4,
        interactionType: 'CONCUSSIVE_STACKING_SYNERGY',
        description: `Acumulación remota de marcas pasivas: Los ataques básicos a distancia de ${champB.name} aplican y acumulan marcas pasivas de ${champA.name} hasta completar las 4 acumulaciones de aturdimiento.${stickinessNote}`
      };
    }
  }
  return null;
}

/**
 * Evaluates range bonus enhancers on short-range or melee carries (e.g. Milio W + Nilah).
 */
export function checkRangeExtensionSynergy(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  if (profileA.grantsBonusRange) {
    const capsB = getChampionCapabilities(champB.id);
    if (capsB?.offensive?.isAutoAttackReliant && (capsB?.isMelee || capsB?.attackRange <= 525)) {
      return {
        category: 'SYNERGY',
        intensity: 4,
        interactionType: 'RANGE_EXTENSION_SYNERGY',
        description: `Ampliación de alcance en escaramuzas: Las fogatas de ${champA.name} incrementan el rango de ataque de ${champB.name}, superando su limitación de corto alcance y permitiéndole golpear con daño sostenido desde posiciones seguras.`
      };
    }
  }
  return null;
}

/**
 * Evaluates tethered ability delivery proxy (e.g. Taric W Bastion + Master Yi).
 */
export function checkTetheredStunSynergy(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  if (profileA.tetheredAbilityProxy) {
    const capsB = getChampionCapabilities(champB.id);
    if (capsB?.isMelee && capsB?.mobility?.dashIntensity === 'HIGH' && (capsB?.offensive?.isAutoAttackReliant || capsB?.offensive?.hasDelayedExecute)) {
      return {
        category: 'SYNERGY',
        intensity: 4,
        interactionType: 'TETHERED_DELIVERY_SYNERGY',
        description: `Aturdimiento anclado en zambullida veloz: El vínculo protector de ${champA.name} (Bastion) proyecta su aturdimiento canalizado directamente desde la posición de ${champB.name} mientras éste zambulle con máxima velocidad sobre la retaguardia enemiga.`
      };
    }
  }
  return null;
}

/**
 * Evaluates death prevention / death delay chaining (e.g. Kindred R + Renata Glasc W).
 */
export function checkDeathPreventionChainSynergy(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  const capsA = getChampionCapabilities(champA.id);
  if (capsA?.defensive?.hasDeathPrevention && profileB.hasDeathDelay) {
    return {
      category: 'SYNERGY',
      intensity: 4,
      interactionType: 'DEATH_DELAY_CHAIN_SYNERGY',
      description: `Cadena de supervivencia e inmunidad terminal: La zona de protección que impide la muerte de ${champA.name} (Lamb's Respite) combinada con el rescate de combate de ${champB.name} (Bailout) otorga ventanas dobles de supervivencia para reiniciar habilidades y revertir peleas desfavorables.`
    };
  }
  return null;
}

/**
 * Evaluates enchanter protective enhancement + hypercarry/marksman synergy.
 * Genuinely grounds descriptions in detected mechanical buffs (range extension, on-hit enhancement,
 * sustain, speed gate, disengage, shields) without asserting unverified attack speed steroids.
 */
export function checkEnchanterHypercarrySynergy(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  const capsA = getChampionCapabilities(champA.id);
  const capsB = getChampionCapabilities(champB.id);

  if (capsA?.utility?.hasEnchanterSteroid && !capsB?.isMelee && capsB?.offensive?.isAutoAttackReliant) {
    const lpA = getChampionLaneProfile(champA.id);
    const lpB = getChampionLaneProfile(champB.id);

    // Differentiate true late-game hypercarries from standard sustained-damage marksmen
    const isTrueHypercarry = Boolean(
      (lpB && lpB.latePower === 'VERY_HIGH' && (lpB.scaling === 'HIGH' || lpB.scaling === 'VERY_HIGH') && lpB.earlyPower !== 'VERY_HIGH') ||
      (capsB.offensive?.isOnHitHypercarry && lpB && (lpB.latePower === 'VERY_HIGH' || (lpB.latePower === 'HIGH' && lpB.earlyPower !== 'VERY_HIGH')))
    );

    // 1. Concrete offensive steroids factually present in Champion A
    const offensiveBuffs: string[] = [];
    if (profileA.grantsAttackSpeed) {
      offensiveBuffs.push('la potenciación de velocidad de ataque');
    }
    if (profileA.onHitBuffProvider) {
      offensiveBuffs.push('la potenciación de daño mágico al impacto');
    }
    if (profileA.grantsBonusRange) {
      offensiveBuffs.push('la ampliación de rango de ataque');
    }

    // 2. Concrete defensive / protective benefits factually present in Champion A
    const defensiveBuffs: string[] = [];
    if (profileA.speedGate) {
      defensiveBuffs.push('la aceleración de movimiento para kiting');
    }
    if (lpA?.laneSustain === 'HIGH' || lpA?.laneSustain === 'VERY_HIGH') {
      defensiveBuffs.push('el sostenimiento y curación continua');
    }
    if (capsA?.crowdControl?.hasDisengagePeel) {
      defensiveBuffs.push('las herramientas de disengage y control de espacio');
    }
    if (capsA?.defensive?.hasAllyRescue) {
      defensiveBuffs.push('el rescate directo de aliados');
    }
    if (profileA.hasDeathDelay) {
      defensiveBuffs.push('la postergación de muerte en combate');
    }
    // Default enchanter shielding/mitigation if enchanter
    if (defensiveBuffs.length === 0 || capsA.defensive?.hasPassiveShield || capsA.utility?.hasEnchanterSteroid) {
      if (!defensiveBuffs.includes('los escudos protectores y mitigación de daño')) {
        defensiveBuffs.push('los escudos protectores y mitigación de daño');
      }
    }

    const hasOffensiveSteroid = offensiveBuffs.length > 0;
    const targetDesc = isTrueHypercarry
      ? `al hipercarry de escalado tardío ${champB.name}`
      : `al tirador de daño sostenido ${champB.name}`;

    if (hasOffensiveSteroid) {
      const allBenefits = [...offensiveBuffs, ...defensiveBuffs].join(', ');
      const title = isTrueHypercarry
        ? 'Sinergia de habilitación ofensiva de hipercarry'
        : 'Sinergia de potenciación de daño sostenido';
      const intensity = isTrueHypercarry ? 5 : 4;
      return {
        category: 'SYNERGY',
        intensity,
        interactionType: 'ENCHANTER_HYPERCARRY_SYNERGY',
        description: `${title}: ${allBenefits.charAt(0).toUpperCase() + allBenefits.slice(1)} de ${champA.name} potencian la cadencia y protegen ${targetDesc}, maximizando su rendimiento ofensivo en peleas front-to-back.`
      };
    } else {
      // Strictly defensive protection - no offensive steroids or attack speed buffs invented
      const allDefensive = defensiveBuffs.join(', ');
      const title = isTrueHypercarry
        ? 'Sinergia de protección defensiva para hipercarry'
        : 'Sinergia de protección y preservación defensiva';
      const intensity = isTrueHypercarry ? 5 : 4;
      return {
        category: 'SYNERGY',
        intensity,
        interactionType: 'ENCHANTER_HYPERCARRY_SYNERGY',
        description: `${title}: ${allDefensive.charAt(0).toUpperCase() + allDefensive.slice(1)} de ${champA.name} blindan y protegen ${targetDesc}, asegurando su supervivencia y permanencia en combate sin depender de esteroides ofensivos directos.`
      };
    }
  }
  return null;
}

/**
 * Evaluates lovers duo coordinated synergy (Xayah & Rakan).
 */
export function checkLoversDuoSynergy(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  if (profileA.loversDuoPartner && profileA.loversDuoPartner === champB.id.toLowerCase()) {
    return {
      category: 'SYNERGY',
      intensity: 5,
      interactionType: 'LOVERS_DUO_SYNERGY',
      description: `Sinergia de dúo coordinado: Rakan posee rango de salto extendido hacia Xayah con Battle Dance, facilitando alinear plumas para Bladecaller y permitiendo una retirada conjunta sincronizada con Lover's Leap.`
    };
  }
  return null;
}

/**
 * Evaluates targeted lockdown initiator + burst follow-up synergy (e.g. Vi + Sylas).
 */
export function checkLockAndBurstSynergy(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  const capsA = getChampionCapabilities(champA.id);
  const capsB = getChampionCapabilities(champB.id);

  // Exclude low-dash defensive/rescue wardens lacking unconditional hard engage from offensive initiator role
  const isSlowDefensiveWardenA = Boolean(
    capsA?.mobility?.dashIntensity === 'LOW' &&
    !capsA?.offensive?.hasAOEInitiation &&
    !capsA?.crowdControl?.hasPointAndClickCC &&
    !capsA?.crowdControl?.hasHook &&
    (capsA?.defensive?.hasAllyRescue || capsA?.crowdControl?.createsAntiDashZone)
  );

  // Also ensure conditional suppression (e.g. requires 3 passive stacks + melee R) without gap-closer is not treated as reliable target lock
  const hasReliableSuppressionA = Boolean(
    capsA?.crowdControl?.hasSuppression &&
    !isSlowDefensiveWardenA &&
    (capsA?.mobility?.hasDashes || capsA?.mobility?.hasLinearCharge || !capsA?.isMelee || capsA?.offensive?.hasAOEInitiation)
  );

  const isOffensiveInitiatorA = Boolean(
    !capsA?.utility?.hasEnchanterSteroid &&
    !isSlowDefensiveWardenA &&
    (
      hasReliableSuppressionA ||
      (capsA?.crowdControl?.hasPointAndClickCC && (
        capsA?.mobility?.hasDashes ||
        capsA?.mobility?.hasLinearCharge ||
        capsA?.offensive?.hasAOEInitiation ||
        capsA?.crowdControl?.hasKnockup ||
        capsA?.crowdControl?.hasWallStun ||
        !capsA?.isMelee
      ))
    )
  );

  // Burst/dive follow-up requires genuine aggressive gap-closing mobility, NOT a low-dash ranged artillery/siege mage
  const hasAggressiveFollowupMobilityB = Boolean(
    capsB?.mobility?.dashIntensity === 'HIGH' ||
    capsB?.mobility?.hasBlinks ||
    (capsB?.isMelee && capsB?.mobility?.hasDashes)
  );

  const hasBurstFollowup = Boolean(
    !capsB?.utility?.hasEnchanterSteroid &&
    !capsB?.utility?.inflatedResistancesTank &&
    hasAggressiveFollowupMobilityB &&
    (capsB?.offensive?.hasDelayedExecute || capsB?.offensive?.hasPercentMaxHp || capsB?.damageProfile?.primaryStyle === 'MAGIC')
  );

  if (isOffensiveInitiatorA && hasBurstFollowup) {
    // Prefer unconditional lock spells; never promote conditional stack-gated basic spells as primary targeted lock
    const lockSpell = profileA.appliesStates?.find(s =>
      s.reliability !== 'CONDITIONAL' &&
      (s.state === 'SUPPRESSION' || s.state === 'KNOCKUP' || s.state === 'STUN' || s.state === 'ROOT')
    );
    if (!lockSpell && !hasReliableSuppressionA && !capsA?.crowdControl?.hasPointAndClickCC) {
      return null;
    }
    const spellLabel = lockSpell ? `${lockSpell.abilityName} (${lockSpell.abilityKey})` : 'control de objetivo directo';
    const controlNoun = lockSpell
      ? lockSpell.state === 'SUPPRESSION'
        ? 'supresión directa'
        : lockSpell.state === 'KNOCKUP'
        ? 'derribo y control focalizado'
        : 'control de objetivo directo'
      : hasReliableSuppressionA
      ? 'supresión directa'
      : capsA?.crowdControl?.hasKnockup
      ? 'derribo y control focalizado'
      : 'control de objetivo directo';
    return {
      category: 'SYNERGY',
      intensity: 4,
      interactionType: 'LOCK_AND_BURST_SYNERGY',
      description: `Iniciación focalizada y seguimiento coordinado: ${spellLabel} de ${champA.name} aporta ${controlNoun} sobre el objetivo prioritario, facilitando que ${champB.name} encadene su movilidad y daño sin margen de escape.`
    };
  }
  return null;
}

/**
 * Evaluates Sylas R Hijack against decisive, game-changing enemy teamfight ultimates.
 */
export function checkUltimateStealThreat(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  if (!profileA.hijacksEnemyUlt) return null;

  const capsB = getChampionCapabilities(champB.id);
  const isGameChangingUlt = Boolean(
    capsB?.offensive?.hasAOEInitiation ||
    (capsB?.crowdControl?.hasKnockup && capsB?.utility?.inflatedResistancesTank) ||
    capsB?.defensive?.hasCCImmunity
  );

  if (!isGameChangingUlt) return null;

  const category = getEnemyRelationCategory(champA, champB, context, true);
  return {
    category,
    advantagedChampId: champA.id,
    intensity: 5,
    interactionType: 'ULTIMATE_STEAL_THREAT',
    description: `Apropiación de definitiva decisiva: ${champA.name} convierte la mayor herramienta de ${champB.name} en su contra al robar su definitiva de combate y ejecutarla con altos escalados ofensivos, superando o neutralizando su impacto en peleas grupales.`
  };
}

/**
 * Evaluates targeted point-and-click / unstoppable dive threat against immobile marksmen (e.g. Vi, Blitz, Zac vs Jinx, Aphelios, Varus).
 */
export function checkPointAndClickDiveThreat(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const capsA = getChampionCapabilities(champA.id);
  const capsB = getChampionCapabilities(champB.id);

  const hasPointClickDive = Boolean(
    (capsA?.crowdControl?.hasPointAndClickCC || capsA?.crowdControl?.hasSuppression || capsA?.crowdControl?.hasHook) &&
    (capsA?.mobility?.hasDashes || capsA?.mobility?.hasLinearCharge || capsA?.crowdControl?.hasHook)
  );
  const isImmobileMarksman = Boolean(
    !capsB?.isMelee &&
    capsB?.offensive?.isAutoAttackReliant &&
    (capsB?.utility?.lowMobilitySquishy || capsB?.mobility?.dashIntensity === 'NONE')
  );

  if (!hasPointClickDive || !isImmobileMarksman) return null;

  const category = getEnemyRelationCategory(champA, champB, context, !isDirectLaneCombat(champA, champB, context));
  const toolName = capsA?.crowdControl?.hasHook ? 'iniciación con gancho directo' : 'iniciación y control punto por punto';
  return {
    category,
    advantagedChampId: champA.id,
    intensity: 4,
    interactionType: 'POINT_CLICK_DIVE_THREAT',
    description: `Iniciación focalizada sobre tirador inmóvil: La ${toolName} de ${champA.name} sobrepasa la primera línea para fijar a ${champB.name}, quien carece de herramientas de movilidad rápida para distanciarse antes de ser alcanzado.`
  };
}

/**
 * Evaluates point-and-click CC against high-mobility skirmishers (e.g. Renekton W vs Yasuo).
 */
export function checkPointAndClickCCSkirmisherThreat(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const capsA = getChampionCapabilities(champA.id);
  const capsB = getChampionCapabilities(champB.id);

  const hasPointClickCC = Boolean(capsA?.crowdControl?.hasPointAndClickCC);
  const isHighMobilitySkirmisher = Boolean(capsB?.isMelee && capsB?.mobility?.dashIntensity === 'HIGH');

  if (!hasPointClickCC || !isHighMobilitySkirmisher) return null;

  const category = getEnemyRelationCategory(champA, champB, context);
  return {
    category,
    advantagedChampId: champA.id,
    intensity: 4,
    interactionType: 'POINT_CLICK_SKIRMISHER_LOCKDOWN',
    sourceAbility: `Control de objetivo directo (${champA.name})`,
    targetCapability: `Movilidad por deslizamientos (${champB.name})`,
    directness: category === 'MATCHUP' ? 'DIRECT' : 'INDIRECT',
    phaseScope: 'ALL_PHASES',
    frequency: 'ROTATIONAL',
    strategicWeight: 'HIGH',
    description: `Bloqueo directo de movilidad en intercambios: El control de masas con objetivo directo de ${champA.name} frena en seco las secuencias de deslizamientos de ${champB.name}, asegurando intercambios favorables antes de que pueda reposicionarse.`
  };
}

/**
 * Evaluates native Healing Reduction (ANTI_HEAL / Grievous Wounds) against sustain-dependent champions.
 */
export function checkAntiHealSustainCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const antiHeal = profileA.appliesStates?.find(s => s.state === 'ANTI_HEAL');
  if (!antiHeal) return null;

  const lpB = getChampionLaneProfile(champB.id);
  const capsB = getChampionCapabilities(champB.id);
  const hasHeavySustain = Boolean(
    lpB && (lpB.laneSustain === 'VERY_HIGH' || (lpB.laneSustain === 'HIGH' && !capsB.utility?.lowMobilitySquishy))
  );
  if (!hasHeavySustain) return null;

  const category = getEnemyRelationCategory(champA, champB, context);
  const isUltOnly = antiHeal.reliability === 'ULTIMATE' || antiHeal.abilityKey === 'R';
  return {
    category,
    advantagedChampId: champA.id,
    intensity: isUltOnly ? 3 : 4,
    isConditional: true,
    interactionType: 'ANTI_HEAL_COUNTER',
    sourceAbility: `${antiHeal.abilityName} (${antiHeal.abilityKey})`,
    targetCapability: 'Sostenimiento y curación en combate',
    directness: category === 'MATCHUP' ? 'DIRECT' : 'INDIRECT',
    phaseScope: isUltOnly ? 'TEAMFIGHT' : 'ALL_PHASES',
    frequency: isUltOnly ? 'ULTIMATE_CD' : 'ROTATIONAL',
    avoidability: `${champB.name} puede espaciar sus curaciones o salir del área mientras ${antiHeal.abilityName} esté activa.`,
    conditionalityDescription: `Aplicado únicamente al impactar o permanecer dentro de ${antiHeal.abilityName} (${antiHeal.abilityKey}).`,
    strategicWeight: isUltOnly ? 'MODERATE' : 'HIGH',
    description: `Reducción nativa de curación: ${antiHeal.abilityName} (${antiHeal.abilityKey}) de ${champA.name} aplica Heridas Graves de forma condicional, mitigando la regeneración y robo de vida de ${champB.name} sin requerir inversión temprana de oro. No obstante, ${champB.name} puede salir de la zona o retrasar su curación hasta que el efecto expire.`
  };
}

/**
 * Evaluates Untargetability evading delayed executes, targeted single-spell lockdowns, or projectile ultimates.
 */
export function checkUntargetabilityAccessCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const capsA = getChampionCapabilities(champA.id);
  const capsB = getChampionCapabilities(champB.id);
  const modelUntargetable = !profileA.invulnerability && capsA?.defensive?.hasUntargetability
    ? getAbilityModels(champA.id).find(m => m.untargetable)
    : undefined;
  const untargetable: { abilityKey: string; abilityName: string } | null = profileA.invulnerability?.type === 'UNTARGETABLE'
    ? profileA.invulnerability
    : modelUntargetable
    ? { abilityKey: modelUntargetable.key, abilityName: modelUntargetable.name }
    : (capsA?.defensive?.hasUntargetability ? {
        abilityKey: '',
        abilityName: 'su ventana defensiva de intargetabilidad',
      } : null);

  if (!untargetable) return null;

  const hasTargetedThreat = Boolean(
    capsB?.offensive?.hasDelayedExecute ||
    capsB?.crowdControl?.hasPointAndClickCC ||
    capsB?.offensive?.hasMajorProjectileUlt
  );
  if (!hasTargetedThreat) return null;

  const abilityLabel = untargetable.abilityKey
    ? `${untargetable.abilityName} (${untargetable.abilityKey})`
    : untargetable.abilityName;
  const category = getEnemyRelationCategory(champA, champB, context);
  return {
    category,
    advantagedChampId: champA.id,
    intensity: 3,
    isConditional: true,
    interactionType: 'UNTARGETABILITY_ACCESS',
    sourceAbility: abilityLabel,
    targetCapability: 'Habilidades dirigidas / proyectiles clave / remates retardados',
    directness: category === 'MATCHUP' ? 'DIRECT' : 'INDIRECT',
    phaseScope: 'ALL_PHASES',
    frequency: 'ROTATIONAL',
    avoidability: `${champB.name} puede forzar primero la intargetabilidad antes de comprometer su habilidad principal.`,
    conditionalityDescription: 'Depende del reflejo y sincronización temporal durante el lanzamiento enemigo.',
    strategicWeight: 'MODERATE',
    description: `Evasión por intargetabilidad: ${abilityLabel} de ${champA.name} permite esquivar proyectiles decisivos, controles dirigidos o detonaciones de ${champB.name} si se sincroniza exactamente con su lanzamiento. No obstante, tras consumir esa ventana defensiva, ${champA.name} queda vulnerable durante el enfriamiento.`
  };
}

/**
 * Evaluates Silence vs Linear Charge (e.g. Soraka vs Nunu).
 */
export function checkSilenceLinearChargeCounter(
  champA: Champion,
  profileA: AbilityEffectProfile,
  champB: Champion,
  _profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const capsA = getChampionCapabilities(champA.id);
  const capsB = getChampionCapabilities(champB.id);
  if (!capsA?.crowdControl?.hasSilence || !capsB?.mobility?.hasLinearCharge) return null;

  const silenceState = profileA.appliesStates?.find(s => s.state === 'SILENCE');
  const category = getEnemyRelationCategory(champA, champB, context);
  return {
    category,
    advantagedChampId: champA.id,
    intensity: 3,
    isConditional: true,
    interactionType: 'SILENCE_LINEAR_CHARGE',
    sourceAbility: silenceState ? `${silenceState.abilityName} (${silenceState.abilityKey})` : `Silencio (${champA.name})`,
    targetCapability: 'Embestida / carga lineal',
    directness: category === 'MATCHUP' ? 'DIRECT' : 'INDIRECT',
    phaseScope: 'SKIRMISH',
    frequency: 'ROTATIONAL',
    avoidability: 'El iniciador puede rodear la zona de silencio o esperar su enfriamiento.',
    strategicWeight: 'MODERATE',
    description: `Interrupción de carga frontal: El silencio de ${champA.name} corta inmediatamente la aceleración y conducción de la embestida de ${champB.name}. El iniciador debe rodear la zona de control o esperar a que la habilidad defensiva sea gastada.`
  };
}

/**
 * Evaluates Perimeter Stun Cage vs Linear Charge (e.g. Veigar vs Hecarim).
 */
export function checkPerimeterStunVsChargeCounter(
  champA: Champion,
  _profileA: AbilityEffectProfile,
  champB: Champion,
  _profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const capsA = getChampionCapabilities(champA.id);
  const capsB = getChampionCapabilities(champB.id);
  if (!capsA?.crowdControl?.hasPerimeterStun || !capsB?.mobility?.hasLinearCharge) return null;

  const category = getEnemyRelationCategory(champA, champB, context);
  return {
    category,
    advantagedChampId: champA.id,
    intensity: 3,
    isConditional: true,
    interactionType: 'PERIMETER_STUN_VS_CHARGE',
    sourceAbility: `Perímetro de aturdimiento (${champA.name})`,
    targetCapability: 'Embestida lineal',
    directness: category === 'MATCHUP' ? 'DIRECT' : 'INDIRECT',
    phaseScope: 'TEAMFIGHT',
    frequency: 'ROTATIONAL',
    avoidability: 'Buscar flanqueo o activar inmunidad a desplazamientos (si posee) para cruzar el muro.',
    strategicWeight: 'MODERATE',
    description: `Barrera perimetral contra embestida: El perímetro de aturdimiento de ${champA.name} frena en seco las carreras lineales de ${champB.name}. El campeón de embestida debe buscar ángulos de flanqueo con visión o esperar a que la jaula sea colocada.`
  };
}

/**
 * Evaluates Ally Rescue vs Suppression (e.g. Tahm Kench vs Skarner / Malzahar).
 */
export function checkAllyRescueVsSuppressionCounter(
  champA: Champion,
  _profileA: AbilityEffectProfile,
  champB: Champion,
  _profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const capsA = getChampionCapabilities(champA.id);
  const capsB = getChampionCapabilities(champB.id);
  if (!capsA?.defensive?.hasAllyRescue || !capsB?.crowdControl?.hasSuppression) return null;

  const category = getEnemyRelationCategory(champA, champB, context);
  return {
    category,
    advantagedChampId: champA.id,
    intensity: 4,
    interactionType: 'ALLY_RESCUE_VS_SUPPRESSION',
    sourceAbility: `Rescate aliado (${champA.name})`,
    targetCapability: 'Supresión de objetivo único',
    directness: category === 'MATCHUP' ? 'DIRECT' : 'INDIRECT',
    phaseScope: 'ALL_PHASES',
    frequency: 'ROTATIONAL',
    avoidability: 'El supresor debe aislar primero al protector antes de comprometer la supresión.',
    strategicWeight: 'HIGH',
    description: `Rescate ante control terminal: La habilidad de absorción o rescate aliado de ${champA.name} permite extraer o blindar a un compañero atrapado por la supresión de ${champB.name}, neutralizando el aislamiento. El supresor debe intentar aislar al protector primero.`
  };
}

/**
 * Evaluates Dual AOE Wombo Combo Synergy (allies only).
 */
export function checkAOEWomboSynergy(
  champA: Champion,
  _profileA: AbilityEffectProfile,
  champB: Champion,
  _profileB: AbilityEffectProfile
): MechanicalInteractionResult | null {
  const capsA = getChampionCapabilities(champA.id);
  const capsB = getChampionCapabilities(champB.id);
  if (capsA?.offensive?.hasAOEInitiation && capsB?.offensive?.hasAOEInitiation && champA.id !== champB.id) {
    return {
      category: 'SYNERGY',
      intensity: 4,
      interactionType: 'AOE_WOMBO_SYNERGY',
      sourceAbility: 'Iniciación en área coordinada',
      targetCapability: 'Cadena de control y daño en área',
      directness: 'DIRECT',
      phaseScope: 'TEAMFIGHT',
      frequency: 'ULTIMATE_CD',
      strategicWeight: 'HIGH',
      description: `Iniciación y daño concentrado en área: Las capacidades de control e impacto masivo de ${champA.name} y ${champB.name} se complementan en peleas agrupadas para ejecutar una cadena de daño en área coordinada.`
    };
  }
  return null;
}

/**
 * Evaluates Meaningful Range Advantage in Lane, properly respecting transform profiles (attackProfile.earlyRange).
 */
export function checkLaneRangeAdvantage(
  champA: Champion,
  _profileA: AbilityEffectProfile,
  champB: Champion,
  _profileB: AbilityEffectProfile,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): MechanicalInteractionResult | null {
  const capA = getChampionCapabilities(champA.id);
  const capB = getChampionCapabilities(champB.id);

  const earlyRangeA = capA.attackProfile ? capA.attackProfile.earlyRange : capA.attackRange;
  const earlyRangeB = capB.attackProfile ? capB.attackProfile.earlyRange : capB.attackRange;
  const meleeEarlyA = capA.attackProfile ? capA.attackProfile.isMeleeEarly : capA.isMelee;
  const meleeEarlyB = capB.attackProfile ? capB.attackProfile.isMeleeEarly : capB.isMelee;

  if (meleeEarlyA || meleeEarlyB) return null;

  const isDifferentLane = typeof context === 'object' && context.roleA && context.roleB && !areSameLane(context.roleA, context.roleB);
  if (isDifferentLane) return null;

  const isAttachedOrDependent = Boolean(capA.mobility?.requiresAllyTarget || capB.mobility?.requiresAllyTarget);
  const roleA = typeof context === 'object' ? context.roleA?.toUpperCase() : undefined;
  const roleB = typeof context === 'object' ? context.roleB?.toUpperCase() : undefined;
  const isDuoCrossRole = (roleA === 'ADC' && roleB === 'SUPPORT') || (roleA === 'SUPPORT' && roleB === 'ADC');
  if (isAttachedOrDependent || isDuoCrossRole) return null;

  const higher = earlyRangeA > earlyRangeB ? champA : champB;
  const lower = earlyRangeA > earlyRangeB ? champB : champA;
  const higherRange = Math.max(earlyRangeA, earlyRangeB);
  const lowerRange = Math.min(earlyRangeA, earlyRangeB);
  const higherCap = earlyRangeA > earlyRangeB ? capA : capB;
  const lowerCap = earlyRangeA > earlyRangeB ? capB : capA;
  const rangeDiff = higherRange - lowerRange;

  if (rangeDiff < 100 || lowerRange > 550 || higher.id === lower.id) return null;

  const profileLower = getAbilityEffectProfile(lower.id);
  const hasLowerDynamicRangeExtension = Boolean(
    (lowerCap.attackProfile && lowerCap.attackProfile.teamfightRange >= higherRange) ||
    profileLower?.grantsBonusRange
  );
  if (hasLowerDynamicRangeExtension) return null;

  if (higherCap.crowdControl?.hasBlind || lowerCap.crowdControl?.hasBlind) return null;

  const higherLane = getChampionLaneProfile(higher.id);
  const lowerLane = getChampionLaneProfile(lower.id);

  const bothSpellcasters = !higherCap.offensive?.isAutoAttackReliant &&
    !lowerCap.offensive?.isAutoAttackReliant &&
    higherCap.damageProfile?.primaryStyle === 'MAGIC' &&
    lowerCap.damageProfile?.primaryStyle === 'MAGIC';

  const lowerHasEqualOrGreaterAbilityRange = bothSpellcasters && (
    lowerLane?.effectiveRange === 'LONG' ||
    lowerLane?.poke === 'HIGH' ||
    lowerLane?.poke === 'VERY_HIGH'
  );
  if (bothSpellcasters && lowerHasEqualOrGreaterAbilityRange) return null;

  const higherTradesWithBasicAttacks = Boolean(
    higherCap.offensive?.isAutoAttackReliant ||
    (higherRange >= 650 && higherLane?.poke !== 'NONE')
  );
  if (!higherTradesWithBasicAttacks) return null;

  return {
    category: 'MATCHUP',
    advantagedChampId: higher.id,
    intensity: 3,
    interactionType: 'RANGE_SPACING_ADVANTAGE',
    sourceAbility: `Alcance base en línea (${higherRange} vs ${lowerRange})`,
    targetCapability: 'Espaciado temprano en línea',
    directness: 'DIRECT',
    phaseScope: 'LANE',
    frequency: 'CONSTANT',
    strategicWeight: 'MODERATE',
    description: `Ventaja de rango y presión de hostigamiento: El mayor alcance de ataques básicos de ${higher.name} (${higherRange}) le permite desgastar y zonear a ${lower.name} (${lowerRange}) en fases tempranas. No obstante, ${lower.name} puede responder con all-in si ${higher.name} gasta sus recursos de desenganche.`
  };
}
