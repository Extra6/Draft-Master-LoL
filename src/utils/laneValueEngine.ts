/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getChampionCapabilities, ChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile, ChampionLaneProfile, LaneRating, EffectiveRangeTier } from './championLaneProfiles';

export type Role = 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT';

export interface LaneParticipant {
  championId: string;
  role: Role;
}

export interface LaneMatchupInput {
  ally: LaneParticipant;
  opponent: LaneParticipant;
  // Bot lane 2v2 support participants:
  allySupport?: LaneParticipant;
  opponentSupport?: LaneParticipant;
}

export type LaneVerdict = 
  | 'FAVORABLE' 
  | 'SLIGHTLY_FAVORABLE' 
  | 'NEUTRAL' 
  | 'SLIGHTLY_UNFAVORABLE' 
  | 'UNFAVORABLE';

export type LaneVolatility = 'LOW' | 'MEDIUM' | 'HIGH';

export interface LaneValueAnalysis {
  laneValue: number; // 0 to 100, neutral is ~50
  laneVerdict: LaneVerdict;
  laneVolatility: LaneVolatility;
  keyFactors: string[];
  advantages: string[];
  disadvantages: string[];
  counterplay: string[];
  matchupExplanation: string;
}

/**
 * Converts discrete LaneRating to a numeric intensity level (0 to 4).
 * Used STRICTLY as input to causal comparison functions, NEVER summed or averaged.
 */
function ratingToLevel(rating?: LaneRating): number {
  switch (rating) {
    case 'VERY_HIGH': return 4;
    case 'HIGH': return 3;
    case 'MEDIUM': return 2;
    case 'LOW': return 1;
    case 'NONE':
    default: return 0;
  }
}

/**
 * Converts discrete EffectiveRangeTier to a distance index (0 to 4).
 */
function rangeTierToLevel(tier?: EffectiveRangeTier): number {
  switch (tier) {
    case 'EXTREME': return 4;
    case 'LONG': return 3;
    case 'MEDIUM': return 2;
    case 'SHORT': return 1;
    case 'MELEE':
    default: return 0;
  }
}

interface InteractionFactor {
  impact: number; // Positive favors Ally, negative favors Opponent (-15 to +15)
  category: string;
  advantage?: string;
  disadvantage?: string;
  counterplay?: string;
}

/**
 * Determines whether a champion kit possesses factual disengage or peel mechanisms
 * to physically interrupt or deny approaching melee gap-closers.
 * Evaluated 100% from ChampionCapabilities without hardcoded champion names.
 */
function hasDisengageOrPeelCapability(cap: ChampionCapabilities | null): boolean {
  if (!cap) return false;
  return Boolean(
    cap.crowdControl.hasDisengagePeel ||
    cap.crowdControl.createsAntiDashZone ||
    cap.crowdControl.hasKnockup ||
    cap.crowdControl.hasWallStun ||
    cap.crowdControl.hasHook ||
    cap.crowdControl.hasSilence ||
    cap.crowdControl.hasGrounding
  );
}

/**
 * Evaluates the directional range, spacing, and kiting interaction between two champions.
 * Completely generalizable: no hardcoded champion names.
 */
function evaluateRangeAndSpacing(
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  const allyRange = rangeTierToLevel(allyProfile.effectiveRange);
  const oppRange = rangeTierToLevel(oppProfile.effectiveRange);
  const rangeDiff = allyRange - oppRange;

  if (rangeDiff === 0) {
    return null; // Symmetric range, spacing is neutral
  }

  // Check if this is a Ranged vs Melee mismatch or a Ranged vs Ranged spacing difference
  const isMeleeRangedMismatch = (allyRange > 0 && oppRange === 0) || (allyRange === 0 && oppRange > 0);

  // Ally has the range advantage
  if (rangeDiff > 0) {
    if (!isMeleeRangedMismatch) {
      // Ranged vs Ranged with minor tier difference (e.g. LONG 550-600 vs MEDIUM 500-525)
      const minorImpact = rangeDiff * 1.5;
      return {
        impact: minorImpact,
        category: 'Minor Ranged Spacing Advantage',
        advantage: `${allyProfile.championId} has a slight attack/ability range advantage over ${oppProfile.championId}, allowing slight spacing priority on neutral minions.`,
        disadvantage: `${oppProfile.championId} must respect the minor range margin during trade exchanges.`,
        counterplay: `${oppProfile.championId} can close the small range delta during minion last-hit animations.`
      };
    }

    // True Ranged vs Melee interaction
    let impact = rangeDiff * 3.0; // Base spacing advantage

    // Check gap-close mobility (excluding ultimate-only linear charges like Malphite R)
    const oppHasGapClose = (oppCap?.mobility.hasDashes && !oppCap?.mobility.hasLinearCharge) || oppCap?.mobility.hasBlinks;
    const allyHasPeelOrDisengage = hasDisengageOrPeelCapability(allyCap);

    if (oppHasGapClose && allyHasPeelOrDisengage) {
      // Opponent tries to jump in, but Ally has anti-gap close / peel
      impact += 4.5;
      return {
        impact,
        category: 'Range & Spacing Control',
        advantage: `${allyProfile.championId} possesses superior effective range (${allyProfile.effectiveRange}) and defensive peel/disengage to reliably deny ${oppProfile.championId}'s gap-close attempts.`,
        disadvantage: `${oppProfile.championId} is forced to take continuous minion-contested poke without guaranteed gap-close connection.`,
        counterplay: `${oppProfile.championId} must bait out ${allyProfile.championId}'s primary disengage tool or utilize brush/flash ambushes to close distance without eating free harass.`
      };
    } else if (oppHasGapClose && !allyHasPeelOrDisengage) {
      // Opponent has gap-close and Ally lacks hard disengage: advantage is heavily moderated
      impact = Math.max(1.5, impact - 4.5);
      return {
        impact,
        category: 'Range with Gap-Close Vulnerability',
        advantage: `${allyProfile.championId} has range superiority to harass during neutral wave states.`,
        disadvantage: `${oppProfile.championId} has reliable gap-close tools to bypass the range gap if ${allyProfile.championId} missteps.`,
        counterplay: `${oppProfile.championId} can aggressively trade whenever gap-close abilities are off cooldown.`
      };
    } else {
      // Opponent has no gap close: pure kiting mismatch
      impact += 5.0;
      return {
        impact,
        category: 'Uncontested Kiting & Spacing',
        advantage: `${allyProfile.championId} holds a massive spacing advantage against an immobile melee opponent, enabling one-sided trades on every CS.`,
        disadvantage: `${oppProfile.championId} lacks gap-close mobility to reach ${allyProfile.championId} without flash.`,
        counterplay: `${oppProfile.championId} must concede early push, rely on Doran's Shield/Second Wind, and coordinate with the jungler.`
      };
    }
  }

  // Opponent has the range advantage
  const oppRangeDiff = oppRange - allyRange;

  if (!isMeleeRangedMismatch) {
    const minorPenalty = -(oppRangeDiff * 1.5);
    return {
      impact: minorPenalty,
      category: 'Minor Ranged Spacing Disadvantage',
      advantage: `${oppProfile.championId} holds a slight range margin over ${allyProfile.championId}.`,
      disadvantage: `${allyProfile.championId} operates at a slight range disadvantage in basic spacing.`,
      counterplay: `${allyProfile.championId} can neutralize the small range delta through wave positioning.`
    };
  }

  // True Melee vs Ranged disadvantage
  let penalty = -(oppRangeDiff * 3.0);

  const allyHasGapClose = (allyCap?.mobility.hasDashes && !allyCap?.mobility.hasLinearCharge) || allyCap?.mobility.hasBlinks;
  const oppHasPeel = hasDisengageOrPeelCapability(oppCap);

  if (allyHasGapClose && oppHasPeel) {
    // Ally's gap-close is countered by Opponent's disengage
    penalty -= 4.5;
    return {
      impact: penalty,
      category: 'Range Disparity & Denied Gap-Close',
      advantage: `${oppProfile.championId} controls the spacing and can cancel or peel ${allyProfile.championId}'s approach tools.`,
      disadvantage: `${allyProfile.championId} is heavily restricted in melee range and risks taking one-sided damage when stepping up to last hit.`,
      counterplay: `${allyProfile.championId} must wait for ${oppProfile.championId} to burn their disengage skill, freeze near turret, or rely on jungle ganks.`
    };
  } else if (allyHasGapClose && !oppHasPeel) {
    // Ally can reach the ranged opponent
    penalty = Math.min(-1.5, penalty + 4.5);
    return {
      impact: penalty,
      category: 'Range vs Gap-Close Pressure',
      advantage: `${oppProfile.championId} has early range harass, but is vulnerable once ${allyProfile.championId} closes the distance.`,
      disadvantage: `${allyProfile.championId} absorbs harass at range before finding an engage window.`,
      counterplay: `${allyProfile.championId} can win trades decisively by holding gap-close for all-in commitments.`
    };
  } else {
    // Ally has no gap close against ranged
    penalty -= 5.0;
    return {
      impact: penalty,
      category: 'Severe Kiting Mismatch',
      advantage: `${oppProfile.championId} completely out-ranges ${allyProfile.championId} with zero threat of retaliation.`,
      disadvantage: `${allyProfile.championId} cannot interact in lane without taking heavy attrition.`,
      counterplay: `${allyProfile.championId} must maximize defensive sustain and farm under turret.`
    };
  }
}

/**
 * Evaluates poke attrition vs lane sustain, defensive neutralization, effective range, and all-in threat.
 * Causal & contextual: no unconditional poke bonuses.
 */
function evaluatePokeVsSustain(
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  const allyPoke = ratingToLevel(allyProfile.poke);
  const oppPoke = ratingToLevel(oppProfile.poke);
  const allyRange = rangeTierToLevel(allyProfile.effectiveRange);
  const oppRange = rangeTierToLevel(oppProfile.effectiveRange);

  const allySustain = ratingToLevel(allyProfile.laneSustain) + ratingToLevel(allyProfile.laneNeutralization) * 0.5;
  const oppSustain = ratingToLevel(oppProfile.laneSustain) + ratingToLevel(oppProfile.laneNeutralization) * 0.5;

  let impact = 0;
  let advText = '';
  let disadvText = '';
  let counterText = '';

  // Ally poke evaluation:
  // Poke is only effective if the champion has enough effective range to apply it without eating full counter-trades
  const allyCanApplyPokeSafely = allyPoke >= 3 && (allyRange >= oppRange || allyRange >= 2);
  const oppHasAllInCounter = ratingToLevel(oppProfile.allIn) >= 3 && (oppCap?.mobility.hasDashes || oppCap?.mobility.hasBlinks) && !hasDisengageOrPeelCapability(allyCap);

  if (allyCanApplyPokeSafely) {
    if (oppSustain <= 1) {
      if (oppHasAllInCounter) {
        // High poke against low sustain, but opponent threatens all-in counter
        impact += 3.5;
        advText = `${allyProfile.championId} possesses strong poke against ${oppProfile.championId}'s low sustain, but must respect ${oppProfile.championId}'s all-in threat if over-extending.`;
        disadvText = `${oppProfile.championId} absorbs heavy poke damage unless they find an all-in opening.`;
        counterText = `${oppProfile.championId} should look for all-ins before HP drops below the execution threshold.`;
      } else {
        // High poke against low sustain with minimal all-in threat: dominant attrition
        impact += 6.0;
        advText = `${allyProfile.championId}'s poke reliably chunks ${oppProfile.championId}, who lacks innate sustain to absorb continuous damage.`;
        disadvText = `${oppProfile.championId} will be forced into defensive recalls or lethal all-in thresholds.`;
        counterText = `${oppProfile.championId} must concede lane priority or rush early sustain items (Doran's Shield, Second Wind).`;
      }
    } else if (oppSustain >= 3) {
      // Strong poke absorbed by high sustain / neutralization
      impact -= 2.5; // Poke is inefficient, burns mana, and charges opponent sustain
      advText = `${allyProfile.championId} has ranged poke tools, but they are significantly mitigated by ${oppProfile.championId}'s innate sustain and neutralization.`;
      disadvText = `${allyProfile.championId} risks exhausting resources without achieving a kill threshold.`;
      counterText = `${oppProfile.championId} can comfortably neutralize the lane by sustaining through early harass.`;
    }
  }

  // Opponent poke evaluation:
  const oppCanApplyPokeSafely = oppPoke >= 3 && (oppRange >= allyRange || oppRange >= 2);
  const allyHasAllInCounter = ratingToLevel(allyProfile.allIn) >= 3 && (allyCap?.mobility.hasDashes || allyCap?.mobility.hasBlinks) && !hasDisengageOrPeelCapability(oppCap);

  if (oppCanApplyPokeSafely) {
    if (allySustain <= 1) {
      if (allyHasAllInCounter) {
        impact -= 3.5;
        disadvText = `${allyProfile.championId} takes continuous poke from ${oppProfile.championId}, but retains kill threat if an all-in engage is landed.`;
        counterText = `${allyProfile.championId} must trade aggressively before HP is whittled away.`;
      } else {
        impact -= 6.0;
        disadvText = `${allyProfile.championId} lacks the sustain to withstand ${oppProfile.championId}'s consistent poke attrition.`;
        counterText = `${allyProfile.championId} must minimize poke damage, avoid overstaying on low HP, and look for decisive engages.`;
      }
      advText = advText || `${oppProfile.championId} can establish high lane pressure through ranged harass.`;
    } else if (allySustain >= 3) {
      impact += 2.5;
      advText = advText || `${allyProfile.championId}'s sustain and neutralization absorb ${oppProfile.championId}'s poke effectively.`;
      counterText = counterText || `${allyProfile.championId} can outlast ${oppProfile.championId}'s mana pool by sustaining through trades.`;
    }
  }

  if (Math.abs(impact) < 1.0) {
    return null;
  }

  return {
    impact,
    category: 'Poke vs Sustain Dynamic',
    advantage: advText || undefined,
    disadvantage: disadvText || undefined,
    counterplay: counterText || undefined
  };
}

/**
 * Evaluates all-in lethality and factual mechanical kit hard-counters.
 * Fully generalized: operates on ChampionCapabilities flags (anti-dash zones, shield breaks, basic attack immunity, spell shields).
 */
function evaluateAllInAndDefensiveTools(
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  const allyPower = ratingToLevel(allyProfile.earlyPower);
  const oppPower = ratingToLevel(oppProfile.earlyPower);
  const allyRange = rangeTierToLevel(allyProfile.effectiveRange);
  const oppRange = rangeTierToLevel(oppProfile.effectiveRange);

  let impact = 0;
  const advs: string[] = [];
  const disadvs: string[] = [];
  const counters: string[] = [];

  // 1. Anti-Dash Zone vs Dashing Champions (e.g. Poppy W Steadfast Presence, Vex)
  const oppIsDashReliant = oppCap?.mobility.hasDashes || oppCap?.mobility.dashIntensity === 'HIGH';
  const allyIsDashReliant = allyCap?.mobility.hasDashes || allyCap?.mobility.dashIntensity === 'HIGH';

  if (allyCap?.crowdControl.createsAntiDashZone && oppIsDashReliant) {
    impact += 7.0;
    advs.push(`${allyProfile.championId}'s anti-dash zone actively blocks and grounds ${oppProfile.championId}'s dashes, interrupting their core mobility combo.`);
    counters.push(`${oppProfile.championId} must bait out the anti-dash zone before committing mobility spells.`);
  } else if (oppCap?.crowdControl.createsAntiDashZone && allyIsDashReliant) {
    impact -= 7.0;
    disadvs.push(`${oppProfile.championId}'s anti-dash zone counters ${allyProfile.championId}'s dash-reliant all-in.`);
    counters.push(`${allyProfile.championId} cannot use mobility spells while ${oppProfile.championId} holds their anti-dash zone.`);
  }

  // 2. Spell Shield vs single decisive hook/engage
  if (allyCap?.defensive.hasSpellShield && (oppCap?.crowdControl.hasHook || oppCap?.offensive.hasMajorProjectileUlt)) {
    impact += 4.5;
    advs.push(`${allyProfile.championId}'s spell shield absorbs ${oppProfile.championId}'s primary CC initiation.`);
    counters.push(`${oppProfile.championId} must pop the spell shield with secondary abilities before using primary CC.`);
  } else if (oppCap?.defensive.hasSpellShield && (allyCap?.crowdControl.hasHook || allyCap?.offensive.hasMajorProjectileUlt)) {
    impact -= 4.5;
    disadvs.push(`${oppProfile.championId}'s spell shield protects against ${allyProfile.championId}'s key engagement ability.`);
    counters.push(`${allyProfile.championId} must trigger the spell shield prior to firing primary crowd control.`);
  }

  // 3. Basic Attack Immunity (Jax E, Shen W, Nilah) vs autoattack-reliant champions
  if (allyCap?.defensive.hasBasicAttackImmunity && oppCap?.defensive.hasBasicAttackImmunity) {
    // Both champions possess basic attack immunity (e.g. Jax vs Shen): defensive tools neutralize each other
    advs.push(`${allyProfile.championId} and ${oppProfile.championId} both possess autoattack evasion tools that neutralize each other's basic attack bursts.`);
  } else if (allyCap?.defensive.hasBasicAttackImmunity && oppCap?.offensive.isAutoAttackReliant) {
    impact += 5.5;
    advs.push(`${allyProfile.championId}'s basic attack immunity completely negates ${oppProfile.championId}'s primary damage source during all-ins.`);
    counters.push(`${oppProfile.championId} must disengage during the defensive immunity window.`);
  } else if (oppCap?.defensive.hasBasicAttackImmunity && allyCap?.offensive.isAutoAttackReliant) {
    impact -= 5.5;
    disadvs.push(`${oppProfile.championId}'s basic attack immunity shuts down ${allyProfile.championId}'s autoattack trades.`);
    counters.push(`${allyProfile.championId} must kite backwards when ${oppProfile.championId} activates autoattack evasion.`);
  }

  // 4. Projectile Wall (Yasuo W, Samira W, Braum E) vs major projectiles
  if (allyCap?.defensive.hasProjectileWall && oppCap?.defensive.hasProjectileWall) {
    // Both have projectile walls: neutral
  } else if (allyCap?.defensive.hasProjectileWall && oppCap?.offensive.hasMajorProjectileUlt) {
    impact += 4.0;
    advs.push(`${allyProfile.championId}'s projectile wall neutralizes ${oppProfile.championId}'s ranged projectile threat.`);
  } else if (oppCap?.defensive.hasProjectileWall && allyCap?.offensive.hasMajorProjectileUlt) {
    impact -= 4.0;
    disadvs.push(`${oppProfile.championId}'s projectile wall can intercept ${allyProfile.championId}'s projectile abilities.`);
  }

  // 5. Shield Break & Point-and-Click CC vs Passive Shields & High-Mobility Skirmishers
  // (e.g. Renekton W, Blitzcrank R, Rell Q against Yasuo, Malphite, Camille, Rell, Sett)
  if (allyCap?.offensive.hasShieldBreak && oppCap?.defensive.hasPassiveShield) {
    impact += 4.5;
    advs.push(`${allyProfile.championId}'s shield break mechanic shatters ${oppProfile.championId}'s innate defensive shield.`);
    counters.push(`${oppProfile.championId} must respect the shield-break cooldown and avoid relying on shields in extended trades.`);
  } else if (oppCap?.offensive.hasShieldBreak && allyCap?.defensive.hasPassiveShield) {
    impact -= 4.5;
    disadvs.push(`${oppProfile.championId}'s shield-break tool destroys ${allyProfile.championId}'s defensive shield.`);
    counters.push(`${allyProfile.championId} must play defensively when ${oppProfile.championId} holds shield-break tools.`);
  }

  // Point-and-click CC is only decisive if the user is either ranged or not denied by ranged peel
  const isMeleeDeniedByRanged = 
    (allyRange === 0 && oppRange > 0 && oppCap?.crowdControl.hasDisengagePeel) ||
    (oppRange === 0 && allyRange > 0 && allyCap?.crowdControl.hasDisengagePeel);

  const allyCanApplyMeleeCC = allyRange > 0 || !isMeleeDeniedByRanged;
  const oppCanApplyMeleeCC = oppRange > 0 || !isMeleeDeniedByRanged;

  if (allyCap?.crowdControl.hasPointAndClickCC && oppCap?.mobility.dashIntensity === 'HIGH' && allyCanApplyMeleeCC) {
    impact += 3.5;
    advs.push(`${allyProfile.championId}'s point-and-click crowd control reliably locks down ${oppProfile.championId}'s evasive mobility.`);
  } else if (oppCap?.crowdControl.hasPointAndClickCC && allyCap?.mobility.dashIntensity === 'HIGH' && oppCanApplyMeleeCC) {
    impact -= 3.5;
    disadvs.push(`${oppProfile.championId}'s targeted crowd control restricts ${allyProfile.championId}'s freedom to dash and weave through waves.`);
  }

  if (!isMeleeDeniedByRanged) {
    const powerDiff = allyPower - oppPower;
    if (powerDiff !== 0) {
      impact += powerDiff * 1.8;
      if (powerDiff > 0) {
        advs.push(`${allyProfile.championId} possesses stronger early stat-check dueling power in direct trades.`);
        counters.push(`${oppProfile.championId} should avoid extended trades and rely on short hit-and-run interactions.`);
      } else {
        disadvs.push(`${oppProfile.championId} has superior base combat power in prolonged trades.`);
        counters.push(`${allyProfile.championId} must respect ${oppProfile.championId}'s early trade dominance and play around cooldowns.`);
      }
    }
  }

  if (Math.abs(impact) < 1.0) {
    return null;
  }

  return {
    impact: Math.max(-14, Math.min(14, impact)),
    category: 'All-In & Kit Counterplay',
    advantage: advs.length > 0 ? advs.join(' ') : undefined,
    disadvantage: disadvs.length > 0 ? disadvs.join(' ') : undefined,
    counterplay: counters.length > 0 ? counters.join(' ') : undefined
  };
}

/**
 * Evaluates wave management, lane priority, safe pushing vs dangerous overextension, and contextual resource management.
 * Contextual & causal: no automatic resource or waveclear bonuses.
 */
function evaluateWaveAndPriority(
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  const allyWave = ratingToLevel(allyProfile.waveclear);
  const oppWave = ratingToLevel(oppProfile.waveclear);
  const allyPrio = ratingToLevel(allyProfile.lanePriority);
  const oppPrio = ratingToLevel(oppProfile.lanePriority);
  const allyRange = rangeTierToLevel(allyProfile.effectiveRange);
  const oppRange = rangeTierToLevel(oppProfile.effectiveRange);

  let impact = 0;
  const advs: string[] = [];
  const disadvs: string[] = [];
  const counters: string[] = [];

  const waveDiff = allyWave - oppWave;
  const prioDiff = allyPrio - oppPrio;

  // Wave pushing and priority evaluation
  const isMeleeDeniedByRanged = 
    (allyRange === 0 && oppRange > 0 && oppCap?.crowdControl.hasDisengagePeel) ||
    (oppRange === 0 && allyRange > 0 && allyCap?.crowdControl.hasDisengagePeel);

  if (waveDiff >= 2 && prioDiff >= 1) {
    if (allyRange === 0 && oppRange > 0) {
      // Melee champion trying to push into a ranged opponent: taking damage to hit the wave
      impact += 1.0;
      advs.push(`${allyProfile.championId} has waveclear tools, but must take ${oppProfile.championId}'s ranged harass when stepping up to hit minion waves.`);
      counters.push(`${oppProfile.championId} can harass ${allyProfile.championId} whenever they approach the wave to clear.`);
    } else {
      // Check if pushing is safe or dangerous (e.g. immobile wave-pusher vs mobile all-in assassin/skirmisher, like Malzahar vs Yasuo)
      const allyIsImmobile = !allyCap?.mobility.hasDashes && !allyCap?.mobility.hasBlinks;
      const oppCanRideWaveOrAllIn = (oppCap?.mobility.hasDashes || oppCap?.mobility.dashIntensity === 'HIGH') && ratingToLevel(oppProfile.allIn) >= 3;

      if (allyIsImmobile && oppCanRideWaveOrAllIn) {
        // Pushing provides minion mobility vectors and exposes the pusher to extended all-ins
        impact += 1.5; // Heavily moderated advantage
        advs.push(`${allyProfile.championId} has superior waveclear, but pushing blindly provides ${oppProfile.championId} with minion mobility vectors and all-in angles.`);
        counters.push(`${allyProfile.championId} must avoid pushing past the midpoint without vision, or freeze near allied turret.`);
      } else {
        impact += 4.5;
        advs.push(`${allyProfile.championId} maintains dominant waveclear and push priority, dictating lane tempo and river rotations.`);
        disadvs.push(`${oppProfile.championId} is regularly forced under turret, losing priority for early neutral objectives.`);
        counters.push(`${oppProfile.championId} must thin incoming waves before they crash to prevent tower plate chip damage.`);
      }
    }
  } else if (waveDiff <= -2 && prioDiff <= -1) {
    if (oppRange === 0 && allyRange > 0) {
      impact -= 1.0;
      disadvs.push(`${oppProfile.championId} has waveclear tools, but must step into ${allyProfile.championId}'s range to touch the wave.`);
      counters.push(`${allyProfile.championId} can harass ${oppProfile.championId} whenever they commit to the wave.`);
    } else {
      const oppIsImmobile = !oppCap?.mobility.hasDashes && !oppCap?.mobility.hasBlinks;
      const allyCanRideWaveOrAllIn = (allyCap?.mobility.hasDashes || allyCap?.mobility.dashIntensity === 'HIGH') && ratingToLevel(allyProfile.allIn) >= 3;

      if (oppIsImmobile && allyCanRideWaveOrAllIn) {
        impact -= 1.5;
        disadvs.push(`${oppProfile.championId} pushes faster, but overextending grants ${allyProfile.championId} strong all-in engage angles.`);
        counters.push(`${allyProfile.championId} can set up safe freezes outside turret range to run down the overextended opponent.`);
      } else {
        impact -= 4.5;
        disadvs.push(`${allyProfile.championId} gets out-pushed by ${oppProfile.championId}'s superior waveclear, conceding lane priority.`);
        counters.push(`${allyProfile.championId} can set up safe freezes outside turret range to draw out the pushing opponent.`);
      }
    }
  }

  // Contextual Resource Management:
  // A resourceless champion only outlasts a mana champion IF they can actually contest the wave and absorb trades,
  // NOT if they are an out-ranged melee champion bullied and zoned away from the wave (e.g. Garen vs Cassiopeia).
  if (allyProfile.resourceDependence === 'NONE' && oppProfile.resourceDependence === 'VERY_HIGH') {
    const allyCanContestLane = allyRange >= oppRange || 
      (allyRange > 0 && ratingToLevel(allyProfile.laneSustain) >= 2 && ratingToLevel(allyProfile.laneNeutralization) >= 2);
    const oppIsManaChoked = ratingToLevel(oppProfile.poke) >= 2 || ratingToLevel(oppProfile.waveclear) >= 3;

    if (allyCanContestLane && oppIsManaChoked) {
      impact += 2.5;
      advs.push(`${allyProfile.championId}'s resourceless kit can outlast ${oppProfile.championId}'s heavy mana pool in sustained wave exchanges.`);
      counters.push(`${oppProfile.championId} must conserve mana for decisive trades rather than wave-clearing.`);
    }
  } else if (allyProfile.resourceDependence === 'VERY_HIGH' && oppProfile.resourceDependence === 'NONE') {
    const oppCanContestLane = oppRange >= allyRange || 
      (oppRange > 0 && ratingToLevel(oppProfile.laneSustain) >= 2 && ratingToLevel(oppProfile.laneNeutralization) >= 2);
    const allyIsManaChoked = ratingToLevel(allyProfile.poke) >= 2 || ratingToLevel(allyProfile.waveclear) >= 3;

    if (oppCanContestLane && allyIsManaChoked) {
      impact -= 2.5;
      disadvs.push(`${allyProfile.championId} is heavily mana-constrained while ${oppProfile.championId} has zero resource limitations.`);
      counters.push(`${allyProfile.championId} must prioritize mana-conservative last-hitting and back on Lost Chapter / Tear timings.`);
    }
  }

  // Cooldown punishment
  if (oppProfile.cooldownDependence === 'VERY_HIGH' && allyProfile.cooldownDependence !== 'VERY_HIGH') {
    impact += 2.5;
    advs.push(`${allyProfile.championId} can exploit long cooldown windows whenever ${oppProfile.championId} misses a key ability.`);
    counters.push(`${oppProfile.championId} must position defensively during key ability cooldowns.`);
  } else if (allyProfile.cooldownDependence === 'VERY_HIGH' && oppProfile.cooldownDependence !== 'VERY_HIGH') {
    impact -= 2.5;
    disadvs.push(`${allyProfile.championId} is bound by long cooldown windows, granting ${oppProfile.championId} trading opportunities when abilities are on CD.`);
  }

  if (Math.abs(impact) < 1.0) {
    return null;
  }

  return {
    impact: Math.max(-9, Math.min(9, impact)),
    category: 'Wave Control & Resource Management',
    advantage: advs.length > 0 ? advs.join(' ') : undefined,
    disadvantage: disadvs.length > 0 ? disadvs.join(' ') : undefined,
    counterplay: counters.length > 0 ? counters.join(' ') : undefined
  };
}

/**
 * Computes lane volatility (LOW, MEDIUM, HIGH) as an independent descriptive metric.
 * Volatility reflects dual kill pressure, all-in threat, and snowball potential without altering Lane Value.
 */
function calculateLaneVolatility(
  allyProfile: ChampionLaneProfile,
  oppProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppCap: ChampionCapabilities | null
): LaneVolatility {
  const allyAllIn = ratingToLevel(allyProfile.allIn);
  const oppAllIn = ratingToLevel(oppProfile.allIn);
  const allyBurst = ratingToLevel(allyProfile.earlyPower);
  const oppBurst = ratingToLevel(oppProfile.earlyPower);

  const combinedThreat = allyAllIn + oppAllIn + Math.max(allyBurst, oppBurst);
  const combinedSustain = 
    ratingToLevel(allyProfile.laneSustain) + 
    ratingToLevel(oppProfile.laneSustain) +
    ratingToLevel(allyProfile.laneNeutralization) + 
    ratingToLevel(oppProfile.laneNeutralization);

  // High all-in and burst on both sides with low sustain = volatile bloodbath (e.g. Draven vs Lucian, Riven vs Fiora)
  if (combinedThreat >= 9 && combinedSustain <= 4) {
    return 'HIGH';
  }

  // High sustain / high neutralization / low all-in on both sides = dormant farm lane (e.g. Sion vs Cho'Gath)
  if (combinedSustain >= 8 && combinedThreat <= 6) {
    return 'LOW';
  }

  return 'MEDIUM';
}

/**
 * Symmetric round to guarantee mathematical anti-symmetry (fwd + rev === 100).
 */
function symmetricRound(val: number): number {
  return val >= 0 ? Math.round(val) : -Math.round(-val);
}

/**
 * Computes 1v1 Solo Lane Value (Top, Mid, or isolated analysis).
 * Completely contextual, zero power score.
 */
export function evaluateSoloLaneValue(
  ally: LaneParticipant,
  opponent: LaneParticipant
): LaneValueAnalysis {
  const allyProfile = getChampionLaneProfile(ally.championId);
  const oppProfile = getChampionLaneProfile(opponent.championId);
  const allyCap = getChampionCapabilities(ally.championId);
  const oppCap = getChampionCapabilities(opponent.championId);

  // If profiles don't exist, return neutral fallback
  if (!allyProfile || !oppProfile) {
    return {
      laneValue: 50,
      laneVerdict: 'NEUTRAL',
      laneVolatility: 'MEDIUM',
      keyFactors: ['Insufficient profile data for exact lane interaction'],
      advantages: [],
      disadvantages: [],
      counterplay: [],
      matchupExplanation: `Matchup between ${ally.championId} and ${opponent.championId} is evaluated as neutral due to baseline profile defaults.`
    };
  }

  let totalShift = 0;
  const factors: InteractionFactor[] = [];

  // 1. Range and Spacing interaction
  const rangeFactor = evaluateRangeAndSpacing(allyProfile, allyCap, oppProfile, oppCap);
  if (rangeFactor) factors.push(rangeFactor);

  // 2. Poke vs Sustain & Neutralization
  const pokeFactor = evaluatePokeVsSustain(allyProfile, allyCap, oppProfile, oppCap);
  if (pokeFactor) factors.push(pokeFactor);

  // 3. All-In & Kit Hard Counters
  const allInFactor = evaluateAllInAndDefensiveTools(allyProfile, allyCap, oppProfile, oppCap);
  if (allInFactor) factors.push(allInFactor);

  // 4. Wave Management & Resource Punishment
  const waveFactor = evaluateWaveAndPriority(allyProfile, allyCap, oppProfile, oppCap);
  if (waveFactor) factors.push(waveFactor);

  // Accumulate causal impacts
  for (const factor of factors) {
    totalShift += factor.impact;
  }

  // Smooth sigmoidal compression:
  // Allows extreme convergent evidence to naturally exceed 80 or drop below 20 without artificial hard bounds
  const dampenedShift = Math.tanh(totalShift / 22.0) * 36.0;
  const shift = symmetricRound(dampenedShift);
  const finalLaneValue = Math.max(0, Math.min(100, 50 + shift));

  // Categorize verdict
  let verdict: LaneVerdict = 'NEUTRAL';
  if (finalLaneValue >= 62) verdict = 'FAVORABLE';
  else if (finalLaneValue >= 54) verdict = 'SLIGHTLY_FAVORABLE';
  else if (finalLaneValue <= 38) verdict = 'UNFAVORABLE';
  else if (finalLaneValue <= 46) verdict = 'SLIGHTLY_UNFAVORABLE';

  const volatility = calculateLaneVolatility(allyProfile, oppProfile, allyCap, oppCap);

  // Aggregate descriptive findings
  const keyFactors = factors.map(f => f.category);
  const advantages = factors.map(f => f.advantage).filter((x): x is string => Boolean(x));
  const disadvantages = factors.map(f => f.disadvantage).filter((x): x is string => Boolean(x));
  const counterplay = factors.map(f => f.counterplay).filter((x): x is string => Boolean(x));

  let matchupExplanation = '';
  if (verdict === 'FAVORABLE' || verdict === 'SLIGHTLY_FAVORABLE') {
    matchupExplanation = `${ally.championId} holds a tactical lane edge over ${opponent.championId} primarily through ${keyFactors.join(', ')}. ${advantages[0] || ''}`;
  } else if (verdict === 'UNFAVORABLE' || verdict === 'SLIGHTLY_UNFAVORABLE') {
    matchupExplanation = `${opponent.championId} presents a challenging lane matchup for ${ally.championId} due to ${keyFactors.join(', ')}. ${disadvantages[0] || ''}`;
  } else {
    matchupExplanation = `The lane interaction between ${ally.championId} and ${opponent.championId} is largely balanced or skill-dependent, with tools and trade windows neutralizing each other.`;
  }

  return {
    laneValue: finalLaneValue,
    laneVerdict: verdict,
    laneVolatility: volatility,
    keyFactors,
    advantages,
    disadvantages,
    counterplay,
    matchupExplanation
  };
}

/**
 * Identifies if a support poses an active engage, hook, or dive threat.
 * Evaluates factual capabilities: hooks, knockups with mobility/close-range, AOE initiation, point-and-click CC.
 */
function isEngageThreatSupport(cap: ChampionCapabilities | null, prof: ChampionLaneProfile): boolean {
  if (!cap) return false;
  if (cap.crowdControl.hasHook) return true;
  if (cap.crowdControl.hasKnockup && (cap.isMelee || cap.mobility.hasDashes || cap.attackRange <= 450)) return true;
  if (cap.offensive.hasAOEInitiation && (cap.isMelee || cap.mobility.hasDashes)) return true;
  if (cap.crowdControl.hasPointAndClickCC && cap.isMelee) return true;
  return false;
}

/**
 * Identifies if a support is a true long-range harass/siege enchanter or mage,
 * as opposed to a hook/melee engage support.
 */
function isTrueRangedHarassSupport(cap: ChampionCapabilities | null, prof: ChampionLaneProfile): boolean {
  if (!cap) return false;
  if (cap.isMelee || cap.attackRange < 450) return false;
  if (cap.crowdControl.hasHook) return false;
  return true;
}

/**
 * Contextual follow-up capacity of an ADC on support initiation.
 * Evaluates: how effectively the ADC converts the SPECIFIC engage window
 * (hook pull vs gap-close leap vs ranged CC), considering burst delivery,
 * gap-closing reach, CC chaining, and sustained damage.
 * Returns a conversion factor between 0.20 and 1.0.
 */
function calculateContextualAdcFollowUp(
  cap: ChampionCapabilities | null,
  prof: ChampionLaneProfile,
  initiatorCap: ChampionCapabilities | null
): { factor: number; reason: string } {
  if (!cap) return { factor: 0.5, reason: 'Standard baseline conversion' };

  let score = 0;
  const reasons: string[] = [];

  // 1. Target Proximity & Delivery Reach
  const isHookInitiation = Boolean(initiatorCap?.crowdControl.hasHook);
  if (isHookInitiation) {
    // Target is pulled directly into allied melee range; even short-range carries can burst immediately
    score += 0.25;
    reasons.push('Instant hook delivery access');
  } else if (cap.mobility.dashIntensity === 'HIGH' || cap.mobility.hasBlinks) {
    score += 0.25;
    reasons.push('Gap-close burst dive');
  } else if (cap.attackRange >= 600) {
    score += 0.20;
    reasons.push('Safe long-range reach');
  } else {
    score += 0.10;
  }

  // 2. Damage Delivery & Trading Intensity
  const earlyPowerLvl = ratingToLevel(prof.earlyPower);
  const allInLvl = ratingToLevel(prof.allIn);
  if (earlyPowerLvl >= 4 || allInLvl >= 4) {
    score += 0.35;
    reasons.push('Lethal duel burst');
  } else if (earlyPowerLvl >= 3 || allInLvl >= 3) {
    score += 0.25;
    reasons.push('Strong trading burst');
  } else if (earlyPowerLvl >= 2) {
    score += 0.15;
    reasons.push('Moderate trade output');
  } else {
    score += 0.05;
    reasons.push('Scaling late output');
  }

  // 3. Sustained DPS & Auto-Attack Reliance
  if (cap.offensive.isAutoAttackReliant) {
    score += 0.15;
    reasons.push('Reliable sustained DPS');
  }

  // 4. CC Chaining & Secondary Lockdown (traps, roots, slows)
  if (
    cap.crowdControl.hasKnockup ||
    cap.crowdControl.hasSuppression ||
    cap.crowdControl.hasWallStun ||
    cap.crowdControl.hasHook ||
    cap.crowdControl.hasPointAndClickCC ||
    cap.crowdControl.hasDisengagePeel
  ) {
    score += 0.15;
    reasons.push('CC chain lockdown');
  }

  const factor = Math.min(1.0, Math.max(0.20, score));
  return { factor, reason: reasons.join(', ') };
}

/**
 * Contextual Enchanter Steroid synergy.
 * Evaluates how effectively an ADC leverages attack enhancements (multi-hits, attack speed, mobility).
 * Non-auto-attackers (e.g. AP mages) gain zero benefit.
 */
function calculateSteroidSynergyFactor(cap: ChampionCapabilities | null, prof: ChampionLaneProfile): number {
  if (!cap) return 0;
  if (!cap.offensive.isAutoAttackReliant && cap.mobility.dashIntensity !== 'HIGH') {
    return 0; // AP mages (Ziggs, Karthus) gain no benefit from auto-attack steroids
  }

  // Rapid Multi-hit / Double-taps / Dash attacks (Lucian, Kai'Sa, Kalista, Kog'Maw)
  if (cap.mobility.dashIntensity === 'HIGH' && cap.offensive.isAutoAttackReliant) {
    return 1.0; // Maximum synergy
  }

  // High scaling auto-attackers with dashes or extreme attack speed
  if (cap.offensive.isAutoAttackReliant) {
    if (cap.mobility.hasDashes || cap.attackRange <= 525) {
      return 0.85; // Strong synergy (Vayne, Tristana, Kog'Maw)
    }
    if (cap.attackRange >= 600) {
      return 0.75; // Good synergy with range (Ashe, Caitlyn)
    }
    // Fixed attack speed / slow cadence (e.g. Jhin)
    return 0.60;
  }

  return 0.40;
}

/**
 * Computes bot lane 2v2 volatility independently of lane value.
 */
function calculateDuoLaneVolatility(
  allyAdcProf: ChampionLaneProfile,
  allySuppProf: ChampionLaneProfile,
  oppAdcProf: ChampionLaneProfile,
  oppSuppProf: ChampionLaneProfile
): LaneVolatility {
  const allyKillPotential = (ratingToLevel(allyAdcProf.allIn) + ratingToLevel(allySuppProf.allIn)) / 2;
  const oppKillPotential = (ratingToLevel(oppAdcProf.allIn) + ratingToLevel(oppSuppProf.allIn)) / 2;
  const allyBurst = ratingToLevel(allyAdcProf.earlyPower);
  const oppBurst = ratingToLevel(oppAdcProf.earlyPower);

  const combinedKill = allyKillPotential + oppKillPotential + Math.max(allyBurst, oppBurst);
  const combinedSustain = 
    ratingToLevel(allyAdcProf.laneSustain) + 
    ratingToLevel(allySuppProf.laneSustain) +
    ratingToLevel(oppAdcProf.laneSustain) + 
    ratingToLevel(oppSuppProf.laneSustain);

  if (combinedKill >= 7 && combinedSustain <= 4) {
    return 'HIGH';
  }
  if (combinedSustain >= 7 && combinedKill <= 4) {
    return 'LOW';
  }
  return 'MEDIUM';
}

/**
 * Causal Interaction Ledger Entry.
 * Every shift to Lane Value MUST originate from a concrete interaction between the kits,
 * with an explicit causal rationale and actionable counterplay.
 */
export interface InteractionLedgerEntry {
  category: 'SPACING_ATTRITION' | 'ENGAGE_ALL_IN' | 'STEROID_AMPLIFICATION' | 'MECHANICAL_NULLIFICATION' | 'WAVE_TEMPO';
  interactionId: string;
  sourceKit: string;
  targetKit: string;
  causalEvent: string;
  counterplay: string;
  netShift: number; // positive favors ally duo, negative favors opponent duo
  keyFactor?: string;
  advantage?: string;
  disadvantage?: string;
}

/**
 * Interaction Ledger to enforce anti-double-counting and causal traceability.
 */
export class BotLaneInteractionLedger {
  private entries: InteractionLedgerEntry[] = [];
  private registeredCategories = new Set<string>();

  public recordInteraction(entry: InteractionLedgerEntry): void {
    this.entries.push(entry);
    this.registeredCategories.add(entry.category);
  }

  public hasCategory(category: string): boolean {
    return this.registeredCategories.has(category);
  }

  public getEntries(): InteractionLedgerEntry[] {
    return this.entries;
  }

  public calculateTotalShift(): number {
    return this.entries.reduce((sum, e) => sum + e.netShift, 0);
  }
}

/**
 * Computes 2v2 Bot Lane Value (ADC + Support vs ADC + Support).
 * Evaluates the 2v2 as a genuine 4-way causal interaction through an Interaction Ledger:
 * 1. Spacing & Ranged Harass (Duo ↔ Duo Reach vs Engage Threat vs Sustain Mitigation)
 * 2. Engage Initiation & Execution (Support/ADC CC ↔ Target Vulnerability ↔ ADC Follow-Up vs Peel/SpellShield)
 * 3. Enchanter Steroid Combat Amplification (Buff Multipliers vs Attack Delivery Cadence)
 * 4. Direct Mechanical Kit Nullifications (Shield Shatter, AA Immunity, Projectile Walls)
 * 5. Emergent Wave Crash / Freeze Tempo (Guarded against double-counting with spacing)
 *
 * Fully generalizable: ZERO champion power rankings, ZERO hardcoded champion names.
 */
export function evaluateDuoLaneValue(
  allyAdc: LaneParticipant,
  allySupp: LaneParticipant,
  oppAdc: LaneParticipant,
  oppSupp: LaneParticipant
): LaneValueAnalysis {
  const allyAdcProf = getChampionLaneProfile(allyAdc.championId);
  const allySuppProf = getChampionLaneProfile(allySupp.championId);
  const oppAdcProf = getChampionLaneProfile(oppAdc.championId);
  const oppSuppProf = getChampionLaneProfile(oppSupp.championId);

  const allyAdcCap = getChampionCapabilities(allyAdc.championId);
  const allySuppCap = getChampionCapabilities(allySupp.championId);
  const oppAdcCap = getChampionCapabilities(oppAdc.championId);
  const oppSuppCap = getChampionCapabilities(oppSupp.championId);

  if (!allyAdcProf || !allySuppProf || !oppAdcProf || !oppSuppProf) {
    return evaluateSoloLaneValue(allyAdc, oppAdc);
  }

  const ledger = new BotLaneInteractionLedger();

  // Mechanical kit profiles
  const allyAdcRange = allyAdcCap?.attackRange ?? 550;
  const oppAdcRange = oppAdcCap?.attackRange ?? 550;
  const rawRangeDiff = allyAdcRange - oppAdcRange;

  const allySuppIsHarass = isTrueRangedHarassSupport(allySuppCap, allySuppProf);
  const oppSuppIsHarass = isTrueRangedHarassSupport(oppSuppCap, oppSuppProf);
  const allySuppIsEngage = isEngageThreatSupport(allySuppCap, allySuppProf);
  const oppSuppIsEngage = isEngageThreatSupport(oppSuppCap, oppSuppProf);

  const allyHasPeel = Boolean(
    allySuppCap?.crowdControl.hasDisengagePeel ||
    allySuppCap?.crowdControl.createsAntiDashZone ||
    allySuppCap?.defensive.hasProjectileWall ||
    allyAdcCap?.crowdControl.hasDisengagePeel ||
    (ratingToLevel(allySuppProf.laneNeutralization) >= 2 && allySuppCap?.crowdControl.hasKnockup)
  );
  const oppHasPeel = Boolean(
    oppSuppCap?.crowdControl.hasDisengagePeel ||
    oppSuppCap?.crowdControl.createsAntiDashZone ||
    oppSuppCap?.defensive.hasProjectileWall ||
    oppAdcCap?.crowdControl.hasDisengagePeel ||
    (ratingToLevel(oppSuppProf.laneNeutralization) >= 2 && oppSuppCap?.crowdControl.hasKnockup)
  );

  const allyTrueSustain = Math.max(ratingToLevel(allyAdcProf.laneSustain), ratingToLevel(allySuppProf.laneSustain));
  const oppTrueSustain = Math.max(ratingToLevel(oppAdcProf.laneSustain), ratingToLevel(oppSuppProf.laneSustain));

  const allyAdcIsImmobile = Boolean(allyAdcCap && !allyAdcCap.mobility.hasDashes && !allyAdcCap.mobility.hasBlinks);
  const allyAdcIsElusive = Boolean(allyAdcCap && (allyAdcCap.mobility.hasBlinks || allyAdcCap.mobility.dashIntensity === 'HIGH'));
  const oppAdcIsImmobile = Boolean(oppAdcCap && !oppAdcCap.mobility.hasDashes && !oppAdcCap.mobility.hasBlinks);
  const oppAdcIsElusive = Boolean(oppAdcCap && (oppAdcCap.mobility.hasBlinks || oppAdcCap.mobility.dashIntensity === 'HIGH'));

  const allySuppSquishy = Boolean(allySuppCap && !allySuppCap.utility.inflatedResistancesTank && !allySuppCap.isMelee);
  const allySuppImmobile = Boolean(allySuppCap && !allySuppCap.mobility.hasDashes && !allySuppCap.mobility.hasBlinks);
  const oppSuppSquishy = Boolean(oppSuppCap && !oppSuppCap.utility.inflatedResistancesTank && !oppSuppCap.isMelee);
  const oppSuppImmobile = Boolean(oppSuppCap && !oppSuppCap.mobility.hasDashes && !oppSuppCap.mobility.hasBlinks);

  const allyHasSpellShield = Boolean(allySuppCap?.defensive.hasSpellShield || allyAdcCap?.defensive.hasSpellShield);
  const oppHasSpellShield = Boolean(oppSuppCap?.defensive.hasSpellShield || oppAdcCap?.defensive.hasSpellShield);

  const allyHasPointAndClickPeel = Boolean(allySuppCap?.crowdControl.hasPointAndClickCC);
  const oppHasPointAndClickPeel = Boolean(oppSuppCap?.crowdControl.hasPointAndClickCC);

  // =========================================================================
  // 1. SPACING & RANGED ATTRITION (Duo ↔ Duo Reach vs Engage Threat vs Sustain)
  // Consolidates range, harass, and attrition into ONE non-double-counted ledger interaction.
  // =========================================================================
  let allySpacingSafety = 1.0;
  if (rawRangeDiff > 0) {
    if (oppSuppIsEngage && !allyHasPeel && !allyAdcCap?.mobility.hasDashes) {
      allySpacingSafety = 0.40; // Attempting to space/harass walks directly into lethal engage
    } else if (allySuppIsHarass && oppSuppIsHarass) {
      allySpacingSafety = 1.0;
    } else if (allySuppIsHarass && !oppSuppIsHarass) {
      allySpacingSafety = 1.20; // Double-ranged zoning against non-harass support
    }
  } else if (rawRangeDiff < 0) {
    if (allySuppIsEngage && !oppHasPeel && !oppAdcCap?.mobility.hasDashes) {
      allySpacingSafety = 0.40;
    } else if (allySuppIsHarass && oppSuppIsHarass) {
      allySpacingSafety = 1.0;
    } else if (!allySuppIsHarass && oppSuppIsHarass) {
      allySpacingSafety = 1.20;
    }
  }

  let rawSpacingShift = 0;
  if (rawRangeDiff >= 100) {
    rawSpacingShift = 3.2 * allySpacingSafety;
  } else if (rawRangeDiff <= -100) {
    rawSpacingShift = -3.2 * allySpacingSafety;
  } else if (rawRangeDiff >= 50) {
    rawSpacingShift = 1.3 * allySpacingSafety;
  } else if (rawRangeDiff <= -50) {
    rawSpacingShift = -1.3 * allySpacingSafety;
  }

  // Double-ranged lane pressure vs melee/low-threat support
  const allyDoubleRanged = allyAdcRange >= 500 && allySuppIsHarass;
  const oppDoubleRanged = oppAdcRange >= 500 && oppSuppIsHarass;

  const allyFollowUp = calculateContextualAdcFollowUp(allyAdcCap, allyAdcProf, allySuppCap);
  const oppFollowUp = calculateContextualAdcFollowUp(oppAdcCap, oppAdcProf, oppSuppCap);

  if (allyDoubleRanged && !oppSuppIsHarass) {
    if (oppSuppIsEngage) {
      if (oppFollowUp.factor <= 0.35) {
        rawSpacingShift += 4.5; // Opponent lacks burst follow-up to punish double-ranged poke
      } else if (allyHasPeel || Boolean(allyAdcCap?.mobility.hasBlinks)) {
        rawSpacingShift += 3.2; // Double-ranged harass backed by disengage safety
      } else {
        rawSpacingShift += 0.8; // Must respect lethal engage
      }
    } else {
      rawSpacingShift += 4.2; // Uncontested duo harass against melee non-engage
    }
  }

  if (oppDoubleRanged && !allySuppIsHarass) {
    if (allySuppIsEngage) {
      if (allyFollowUp.factor <= 0.35) {
        rawSpacingShift -= 4.5;
      } else if (oppHasPeel || Boolean(oppAdcCap?.mobility.hasBlinks)) {
        rawSpacingShift -= 3.2;
      } else {
        rawSpacingShift -= 0.8;
      }
    } else {
      rawSpacingShift -= 4.2;
    }
  }

  // Modulate spacing shift with true sustain mitigation
  if (rawSpacingShift > 0 && oppTrueSustain >= 2) {
    rawSpacingShift *= 0.65; // Opponent healing actively recovers poke attrition
  } else if (rawSpacingShift < 0 && allyTrueSustain >= 2) {
    rawSpacingShift *= 0.65;
  }

  if (Math.abs(rawSpacingShift) >= 0.8) {
    const favorsAlly = rawSpacingShift > 0;
    ledger.recordInteraction({
      category: 'SPACING_ATTRITION',
      interactionId: 'SPACING_HARASS_ATTRITION',
      sourceKit: favorsAlly ? `${allyAdc.championId} + ${allySupp.championId}` : `${oppAdc.championId} + ${oppSupp.championId}`,
      targetKit: favorsAlly ? `${oppAdc.championId} + ${oppSupp.championId}` : `${allyAdc.championId} + ${allySupp.championId}`,
      causalEvent: favorsAlly
        ? `${allyAdc.championId} and ${allySupp.championId} establish superior attack range and zone control, exerting ranged harass while controlling trading distance.`
        : `${oppAdc.championId} and ${oppSupp.championId} out-range and zone the allied duo, creating asymmetric trade windows.`,
      counterplay: favorsAlly
        ? `${oppAdc.championId} must concede contested minions and avoid taking unretaliated auto-attacks.`
        : `${allyAdc.championId} must preserve health and avoid walking up without wave cover.`,
      netShift: rawSpacingShift,
      keyFactor: favorsAlly ? 'Ranged Spacing & Zone Harass' : 'Opposing Ranged Zone Control',
      advantage: favorsAlly ? `${allyAdc.championId} + ${allySupp.championId} dictate trading distance via superior reach.` : undefined,
      disadvantage: !favorsAlly ? `${oppAdc.championId} + ${oppSupp.championId} command superior spacing and poke.` : undefined
    });
  }

  // =========================================================================
  // 2. ENGAGE INITIATION & ALL-IN EXECUTION (Initiator ↔ Target ↔ ADC Follow-Up vs Peel)
  // Evaluates lethal conversion and counterplay symmetrically.
  // =========================================================================
  // Ally Engage Initiation
  if (allySuppIsEngage) {
    const isHook = Boolean(allySuppCap?.crowdControl.hasHook);
    const oppHasProjectileBlock = Boolean(oppSuppCap?.defensive.hasProjectileWall || oppAdcCap?.defensive.hasProjectileWall);

    if (oppHasSpellShield) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'ALLY_ENGAGE_SPELL_SHIELDED',
        sourceKit: oppSupp.championId,
        targetKit: allySupp.championId,
        causalEvent: `${oppSupp.championId}'s spell shield completely nullifies ${allySupp.championId}'s primary crowd control engage.`,
        counterplay: `${allySupp.championId} must bait out the spell shield with secondary abilities before committing primary crowd control.`,
        netShift: -4.5,
        keyFactor: 'Spell Shield Neutralization of Engage',
        disadvantage: `${oppSupp.championId}'s defensive shield blocks ${allySupp.championId}'s initiation.`
      });
    } else if (isHook && oppHasProjectileBlock) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'ALLY_HOOK_WALL_BLOCKED',
        sourceKit: oppSupp.championId,
        targetKit: allySupp.championId,
        causalEvent: `Enemy projectile barrier intercepts and destroys ${allySupp.championId}'s hook mid-flight.`,
        counterplay: `${allySupp.championId} must wait out the projectile barrier or find orthogonal hook angles.`,
        netShift: -3.5,
        keyFactor: 'Projectile Barrier Block',
        disadvantage: `Enemy projectile barrier intercepts ${allySupp.championId}'s hook.`
      });
    } else if (!isHook && oppHasPointAndClickPeel && (allyAdcCap?.mobility.hasDashes || allyAdcCap?.isMelee)) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'ALLY_ENGAGE_POINT_CLICK_PEEL',
        sourceKit: oppSupp.championId,
        targetKit: allyAdc.championId,
        causalEvent: `${oppSupp.championId}'s targeted crowd control halts ${allyAdc.championId}'s all-in dive follow-up.`,
        counterplay: `${allyAdc.championId} must wait for ${oppSupp.championId} to burn defensive crowd control before dashing in.`,
        netShift: -3.0,
        keyFactor: 'Point-and-Click Peel Interruption',
        disadvantage: `${oppSupp.championId}'s targeted crowd control interrupts ${allyAdc.championId}'s dive.`
      });
    } else if (!isHook && oppHasPeel) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'ALLY_ENGAGE_DISENGAGED',
        sourceKit: oppSupp.championId,
        targetKit: allySupp.championId,
        causalEvent: `${oppSupp.championId}'s defensive peel tools reliably disrupt ${allySupp.championId}'s engage attempts.`,
        counterplay: `${allySupp.championId} must look for engage angles when ${oppSupp.championId}'s peel abilities are on cooldown.`,
        netShift: -2.0,
        keyFactor: 'Disengage Negation of All-In',
        disadvantage: `${oppSupp.championId}'s peel tools reset ${allySupp.championId}'s initiation.`
      });
    } else {
      const targetVulnerability = (oppAdcIsImmobile || (oppSuppSquishy && oppSuppImmobile)) ? 1.0 : oppAdcIsElusive ? 0.45 : 0.70;
      let engageVal = 6.0 * allyFollowUp.factor * targetVulnerability;
      if (isHook && oppHasPeel) {
        engageVal *= 0.80; // Hook connects, though defensive peel softens extended follow-up
      }
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'ALLY_ENGAGE_CONVERTED',
        sourceKit: `${allySupp.championId} + ${allyAdc.championId}`,
        targetKit: `${oppAdc.championId} + ${oppSupp.championId}`,
        causalEvent: `${allySupp.championId}'s hard engage directly threatens vulnerable enemy targets, enabling ${allyAdc.championId}'s follow-up (${allyFollowUp.reason}) to burst for lethal.`,
        counterplay: `${oppAdc.championId} and ${oppSupp.championId} must maintain strict wave positioning behind allied minions.`,
        netShift: engageVal,
        keyFactor: engageVal >= 3.0 ? 'Lethal All-In Conversion' : undefined,
        advantage: `${allySupp.championId}'s initiation provides lethal all-in kill threat paired with ${allyAdc.championId}'s follow-up.`
      });
    }
  }

  // Symmetrically evaluate Opponent Engage Initiation
  if (oppSuppIsEngage) {
    const isHook = Boolean(oppSuppCap?.crowdControl.hasHook);
    const allyHasProjectileBlock = Boolean(allySuppCap?.defensive.hasProjectileWall || allyAdcCap?.defensive.hasProjectileWall);

    if (allyHasSpellShield) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'OPP_ENGAGE_SPELL_SHIELDED',
        sourceKit: allySupp.championId,
        targetKit: oppSupp.championId,
        causalEvent: `${allySupp.championId}'s spell shield reliably blocks ${oppSupp.championId}'s crowd control engage.`,
        counterplay: `${oppSupp.championId} must bait out ${allySupp.championId}'s spell shield before committing key initiations.`,
        netShift: 4.5,
        keyFactor: 'Spell Shield Defense Against Engage',
        advantage: `${allySupp.championId}'s spell shield reliably nullifies ${oppSupp.championId}'s engage.`
      });
    } else if (isHook && allyHasProjectileBlock) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'OPP_HOOK_WALL_BLOCKED',
        sourceKit: allySupp.championId,
        targetKit: oppSupp.championId,
        causalEvent: `Allied projectile barrier intercepts and destroys ${oppSupp.championId}'s hook mid-flight.`,
        counterplay: `${oppSupp.championId} must wait out the projectile barrier or find orthogonal hook angles.`,
        netShift: 3.5,
        keyFactor: 'Projectile Barrier Defense',
        advantage: `Allied projectile barrier intercepts ${oppSupp.championId}'s hook.`
      });
    } else if (!isHook && allyHasPointAndClickPeel && (oppAdcCap?.mobility.hasDashes || oppAdcCap?.isMelee)) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'OPP_ENGAGE_POINT_CLICK_PEEL',
        sourceKit: allySupp.championId,
        targetKit: oppAdc.championId,
        causalEvent: `${allySupp.championId}'s targeted crowd control shuts down ${oppAdc.championId}'s all-in dive follow-up.`,
        counterplay: `${oppAdc.championId} must avoid diving into ${allySupp.championId}'s targeted crowd control.`,
        netShift: 3.0,
        keyFactor: 'Point-and-Click Peel Defense',
        advantage: `${allySupp.championId}'s targeted crowd control halts enemy dive follow-up.`
      });
    } else if (!isHook && allyHasPeel) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'OPP_ENGAGE_DISENGAGED',
        sourceKit: allySupp.championId,
        targetKit: oppSupp.championId,
        causalEvent: `${allySupp.championId}'s defensive tools reliably nullify ${oppSupp.championId}'s engage attempts.`,
        counterplay: `${oppSupp.championId} must wait for defensive cooldowns to expire.`,
        netShift: 2.0,
        keyFactor: 'Effective Disengage Against Enemy Hooks/Dives',
        advantage: `${allySupp.championId}'s defensive tools reliably interrupt enemy engage.`
      });
    } else {
      const targetVulnerability = (allyAdcIsImmobile || (allySuppSquishy && allySuppImmobile)) ? 1.0 : allyAdcIsElusive ? 0.45 : 0.70;
      let engageVal = 6.0 * oppFollowUp.factor * targetVulnerability;
      if (isHook && allyHasPeel) {
        engageVal *= 0.80;
      }
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'OPP_ENGAGE_CONVERTED',
        sourceKit: `${oppSupp.championId} + ${oppAdc.championId}`,
        targetKit: `${allyAdc.championId} + ${allySupp.championId}`,
        causalEvent: `${oppSupp.championId}'s hard engage directly threatens allied positioning, allowing ${oppAdc.championId}'s follow-up (${oppFollowUp.reason}) to burst for lethal.`,
        counterplay: `${allyAdc.championId} must play defensively behind the minion wave and avoid face-checking unwarded bushes.`,
        netShift: -engageVal,
        keyFactor: engageVal >= 3.0 ? 'Vulnerability to Enemy Kill Lane' : undefined,
        disadvantage: `${oppSupp.championId}'s initiation threatens lethal burst paired with ${oppAdc.championId}'s follow-up.`
      });
    }
  }

  // =========================================================================
  // 3. ENCHANTER STEROID COMBAT AMPLIFICATION
  // Evaluates attack enhancements matched with basic attack cadence.
  // =========================================================================
  const allySteroidFactor = allySuppCap?.utility.hasEnchanterSteroid ? calculateSteroidSynergyFactor(allyAdcCap, allyAdcProf) : 0;
  const oppSteroidFactor = oppSuppCap?.utility.hasEnchanterSteroid ? calculateSteroidSynergyFactor(oppAdcCap, oppAdcProf) : 0;

  if (allySteroidFactor > 0 || oppSteroidFactor > 0) {
    const steroidShift = 4.0 * (allySteroidFactor - oppSteroidFactor);
    if (Math.abs(steroidShift) >= 0.5) {
      const favorsAlly = steroidShift > 0;
      ledger.recordInteraction({
        category: 'STEROID_AMPLIFICATION',
        interactionId: 'ENCHANTER_STEROID_COMBAT',
        sourceKit: favorsAlly ? `${allySupp.championId} + ${allyAdc.championId}` : `${oppSupp.championId} + ${oppAdc.championId}`,
        targetKit: favorsAlly ? `${oppAdc.championId} + ${oppSupp.championId}` : `${allyAdc.championId} + ${allySupp.championId}`,
        causalEvent: favorsAlly
          ? `${allySupp.championId}'s enchanter enhancements heavily amplify ${allyAdc.championId}'s basic attack trades and burst potential.`
          : `${oppSupp.championId}'s enchanter enhancements amplify ${oppAdc.championId}'s basic attack trading burst.`,
        counterplay: favorsAlly
          ? `${oppAdc.championId} and ${oppSupp.championId} must disengage immediately when ${allyAdc.championId} activates empowered attack buffs.`
          : `${allyAdc.championId} must avoid extended trades against steroid-empowered auto-attacks.`,
        netShift: steroidShift,
        keyFactor: favorsAlly ? 'Empowered Attack Trade Synergy' : 'Opposing Enchanter Trade Amplification',
        advantage: favorsAlly ? `${allySupp.championId}'s steroid buffs amplify ${allyAdc.championId}'s damage.` : undefined,
        disadvantage: !favorsAlly ? `${oppSupp.championId}'s steroid buffs amplify ${oppAdc.championId}'s damage.` : undefined
      });
    }
  }

  // =========================================================================
  // 4. DIRECT MECHANICAL KIT NULLIFICATIONS (Shatters, Basic Attack Immunity)
  // =========================================================================
  if (allySuppCap?.offensive.hasShieldBreak && (oppSuppCap?.utility.hasEnchanterSteroid || oppSuppCap?.defensive.hasPassiveShield)) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'ALLY_SHIELD_BREAK',
      sourceKit: allySupp.championId,
      targetKit: oppSupp.championId,
      causalEvent: `${allySupp.championId}'s shield-breaking mechanics shatter ${oppSupp.championId}'s defensive barriers during combat.`,
      counterplay: `${oppSupp.championId} must withhold shields until after shield-breaking cooldowns are expended.`,
      netShift: 3.0,
      keyFactor: 'Shield Shatter Counterplay',
      advantage: `${allySupp.championId}'s shield-breaking tools dismantle enemy barriers.`
    });
  }
  if (oppSuppCap?.offensive.hasShieldBreak && (allySuppCap?.utility.hasEnchanterSteroid || allySuppCap?.defensive.hasPassiveShield)) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'OPP_SHIELD_BREAK',
      sourceKit: oppSupp.championId,
      targetKit: allySupp.championId,
      causalEvent: `${oppSupp.championId}'s shield-breaking tools dismantle allied shielding.`,
      counterplay: `${allySupp.championId} must withhold shields until after shield-breaking cooldowns are expended.`,
      netShift: -3.0,
      keyFactor: 'Opposing Shield Shatter',
      disadvantage: `${oppSupp.championId}'s shield-breaking tools dismantle allied shielding.`
    });
  }

  if (allySuppCap?.defensive.hasBasicAttackImmunity && oppAdcCap?.offensive.isAutoAttackReliant) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'ALLY_AA_IMMUNITY',
      sourceKit: allySupp.championId,
      targetKit: oppAdc.championId,
      causalEvent: `${allySupp.championId}'s basic attack immunity zone negates ${oppAdc.championId}'s auto-attack damage.`,
      counterplay: `${oppAdc.championId} must disengage and wait for basic attack immunity to dissipate.`,
      netShift: 2.5,
      keyFactor: 'Basic Attack Negation Zone',
      advantage: `${allySupp.championId}'s protection zone shuts down enemy auto-attacks.`
    });
  }
  if (oppSuppCap?.defensive.hasBasicAttackImmunity && allyAdcCap?.offensive.isAutoAttackReliant) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'OPP_AA_IMMUNITY',
      sourceKit: oppSupp.championId,
      targetKit: allyAdc.championId,
      causalEvent: `${oppSupp.championId}'s basic attack immunity zone shuts down ${allyAdc.championId}'s auto-attack trades.`,
      counterplay: `${allyAdc.championId} must disengage and wait for basic attack immunity to dissipate.`,
      netShift: -2.5,
      keyFactor: 'Opposing Basic Attack Negation',
      disadvantage: `${oppSupp.championId}'s protection zone shuts down allied auto-attacks.`
    });
  }

  // =========================================================================
  // 5. EMERGENT WAVE CRASH / FREEZE TEMPO
  // Guarded against double-counting: ONLY registers independent wave advantage
  // when spacing dominance has not already captured the lane push dynamic.
  // =========================================================================
  const spacingShift = ledger.getEntries().find(e => e.category === 'SPACING_ATTRITION')?.netShift ?? 0;
  if (Math.abs(spacingShift) < 4.0) {
    const allyWaveLvl = ratingToLevel(allyAdcProf.waveclear) + (ratingToLevel(allySuppProf.waveclear) >= 2 ? 0.5 : 0);
    const oppWaveLvl = ratingToLevel(oppAdcProf.waveclear) + (ratingToLevel(oppSuppProf.waveclear) >= 2 ? 0.5 : 0);
    const waveDiff = allyWaveLvl - oppWaveLvl;

    if (waveDiff >= 1.5) {
      if (oppSuppIsEngage && oppFollowUp.factor >= 0.6 && !allyHasPeel && !allyAdcCap?.mobility.hasDashes) {
        ledger.recordInteraction({
          category: 'WAVE_TEMPO',
          interactionId: 'PUSH_EXPOSURE_TO_ENGAGE',
          sourceKit: `${allyAdc.championId} + ${allySupp.championId}`,
          targetKit: `${oppAdc.championId} + ${oppSupp.championId}`,
          causalEvent: `${allyAdc.championId} + ${allySupp.championId} push waves quickly, but overextending without disengage exposes them to dangerous all-ins.`,
          counterplay: `${allyAdc.championId} should avoid pushing past the lane midpoint without river vision.`,
          netShift: 0.5
        });
      } else {
        ledger.recordInteraction({
          category: 'WAVE_TEMPO',
          interactionId: 'WAVE_PUSH_CRASH_TEMPO',
          sourceKit: `${allyAdc.championId} + ${allySupp.championId}`,
          targetKit: `${oppAdc.championId} + ${oppSupp.championId}`,
          causalEvent: `Superior combined waveclear allows ${allyAdc.championId} + ${allySupp.championId} to crash waves into turret, securing tempo and dragon lane priority.`,
          counterplay: `${oppAdc.championId} must thin incoming minion waves before they crash to protect turret plates.`,
          netShift: 2.0,
          keyFactor: 'Bot Lane Wave Control & Crash Pressure',
          advantage: `Superior waveclear allows ${allyAdc.championId} + ${allySupp.championId} to control wave tempo.`
        });
      }
    } else if (waveDiff <= -1.5) {
      if (allySuppIsEngage && allyFollowUp.factor >= 0.6 && !oppHasPeel && !oppAdcCap?.mobility.hasDashes) {
        ledger.recordInteraction({
          category: 'WAVE_TEMPO',
          interactionId: 'OPP_PUSH_EXPOSURE_TO_ENGAGE',
          sourceKit: `${oppAdc.championId} + ${oppSupp.championId}`,
          targetKit: `${allyAdc.championId} + ${allySupp.championId}`,
          causalEvent: `${oppAdc.championId} + ${oppSupp.championId} push waves faster, but overextending grants the allied duo engage angles.`,
          counterplay: `${allySupp.championId} can freeze waves outside allied turret to set up engage opportunities.`,
          netShift: -0.5
        });
      } else {
        ledger.recordInteraction({
          category: 'WAVE_TEMPO',
          interactionId: 'OPP_WAVE_PUSH_CRASH_TEMPO',
          sourceKit: `${oppAdc.championId} + ${oppSupp.championId}`,
          targetKit: `${allyAdc.championId} + ${allySupp.championId}`,
          causalEvent: `The opposing duo clears waves faster, pinning the allied lane under turret.`,
          counterplay: `${allyAdc.championId} must last hit carefully under turret.`,
          netShift: -2.0,
          keyFactor: 'Opposing Bot Lane Wave Shove',
          disadvantage: `The opposing duo commands superior waveclear, pinning the allied lane under turret.`
        });
      }
    }
  }

  // Aggregate ledger entries
  const totalShift = ledger.calculateTotalShift();

  // Strict anti-symmetric tanh dampening: tanh(-x) == -tanh(x)
  const dampenedShift = Math.tanh(totalShift / 22.0) * 36.0;
  const shift = symmetricRound(dampenedShift);
  const finalLaneValue = Math.max(0, Math.min(100, 50 + shift));

  let verdict: LaneVerdict = 'NEUTRAL';
  if (finalLaneValue >= 62) verdict = 'FAVORABLE';
  else if (finalLaneValue >= 54) verdict = 'SLIGHTLY_FAVORABLE';
  else if (finalLaneValue <= 38) verdict = 'UNFAVORABLE';
  else if (finalLaneValue <= 46) verdict = 'SLIGHTLY_UNFAVORABLE';

  const volatility = calculateDuoLaneVolatility(allyAdcProf, allySuppProf, oppAdcProf, oppSuppProf);

  const keyFactors: string[] = [];
  const advantages: string[] = [];
  const disadvantages: string[] = [];
  const counterplay: string[] = [];

  for (const entry of ledger.getEntries()) {
    if (entry.keyFactor && !keyFactors.includes(entry.keyFactor)) {
      keyFactors.push(entry.keyFactor);
    }
    if (entry.advantage && !advantages.includes(entry.advantage)) {
      advantages.push(entry.advantage);
    }
    if (entry.disadvantage && !disadvantages.includes(entry.disadvantage)) {
      disadvantages.push(entry.disadvantage);
    }
    if (entry.counterplay && !counterplay.includes(entry.counterplay)) {
      counterplay.push(entry.counterplay);
    }
  }

  let matchupExplanation = '';
  if (verdict === 'FAVORABLE' || verdict === 'SLIGHTLY_FAVORABLE') {
    matchupExplanation = `The allied bot duo (${allyAdc.championId} + ${allySupp.championId}) holds the tactical edge over (${oppAdc.championId} + ${oppSupp.championId}) driven by ${keyFactors.join(', ') || 'spacing and trade advantages'}.`;
  } else if (verdict === 'UNFAVORABLE' || verdict === 'SLIGHTLY_UNFAVORABLE') {
    matchupExplanation = `The opposing bot duo (${oppAdc.championId} + ${oppSupp.championId}) holds the tactical edge in lane against (${allyAdc.championId} + ${allySupp.championId}) via ${keyFactors.join(', ') || 'spacing and kill threat'}.`;
  } else {
    matchupExplanation = `The bot lane 2v2 between (${allyAdc.championId} + ${allySupp.championId}) and (${oppAdc.championId} + ${oppSupp.championId}) is a closely contested matchup determined by execution.`;
  }

  return {
    laneValue: finalLaneValue,
    laneVerdict: verdict,
    laneVolatility: volatility,
    keyFactors,
    advantages,
    disadvantages,
    counterplay,
    matchupExplanation
  };
}

/**
 * Universal Entry Point for the Lane Value Engine.
 * Automatically delegates to Solo Lane or 2v2 Bot Lane based on provided participants.
 */
export function calculateLaneValue(input: LaneMatchupInput): LaneValueAnalysis {
  if (input.ally.role === 'ADC' && input.allySupport && input.opponentSupport) {
    return evaluateDuoLaneValue(
      input.ally,
      input.allySupport,
      input.opponent,
      input.opponentSupport
    );
  }

  return evaluateSoloLaneValue(input.ally, input.opponent);
}
