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
 * Identifies whether a champion possesses forward engage mobility (dash/blink) or hook/pull.
 */
function hasEngageOrPull(cap: ChampionCapabilities | null): boolean {
  if (!cap) return false;
  return Boolean(
    (cap.mobility.hasDashes && !cap.mobility.hasLinearCharge) ||
    cap.mobility.hasBlinks ||
    cap.crowdControl.hasHook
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
    if (allyCap && oppCap) {
      const attackRangeDiff = allyCap.attackRange - oppCap.attackRange;
      // Ranged vs Ranged reach disparity (e.g. 550 vs 525, 550 vs 425, 650 vs 500)
      if (!allyCap.isMelee && !oppCap.isMelee && Math.abs(attackRangeDiff) >= 25) {
        const impact = attackRangeDiff >= 100 ? 3.0 : (attackRangeDiff <= -100 ? -3.0 : (attackRangeDiff >= 50 ? 1.8 : (attackRangeDiff <= -50 ? -1.8 : (attackRangeDiff > 0 ? 1.0 : -1.0))));
        const favorsAlly = impact > 0;
        return {
          impact,
          category: 'Attack Range Spacing Disparity',
          advantage: favorsAlly ? `${allyProfile.championId} commands an attack range advantage (${allyCap.attackRange} vs ${oppCap.attackRange}), creating safe auto-harass on minion last-hits.` : undefined,
          disadvantage: !favorsAlly ? `${oppProfile.championId} out-ranges ${allyProfile.championId} on basic attacks (${oppCap.attackRange} vs ${allyCap.attackRange}), pressuring every last hit.` : undefined,
          counterplay: favorsAlly ? `${oppProfile.championId} must use ability reach or wave cover to avoid free basic attack poke.` : `${allyProfile.championId} must use ability reach or wave cover.`
        };
      }
      // Melee vs Melee reach disparity (e.g. 150/175/200 vs 125)
      if (allyCap.isMelee && oppCap.isMelee && Math.abs(attackRangeDiff) >= 25) {
        const impact = attackRangeDiff >= 75 ? 2.0 : (attackRangeDiff <= -75 ? -2.0 : (attackRangeDiff >= 50 ? 1.4 : (attackRangeDiff <= -50 ? -1.4 : (attackRangeDiff > 0 ? 1.0 : -1.0))));
        const favorsAlly = impact > 0;
        return {
          impact,
          category: 'Melee Spacing & Tethering',
          advantage: favorsAlly ? `${allyProfile.championId} holds a melee reach advantage (${allyCap.attackRange} vs ${oppCap.attackRange}), permitting first-strike spacing in close trades.` : undefined,
          disadvantage: !favorsAlly ? `${oppProfile.championId} holds superior melee reach (${oppCap.attackRange} vs ${allyCap.attackRange}).` : undefined
        };
      }
    }
    return null;
  }

  const isMeleeRangedMismatch = (allyRange > 0 && oppRange === 0) || (allyRange === 0 && oppRange > 0);

  if (rangeDiff > 0) {
    if (!isMeleeRangedMismatch) {
      return {
        impact: rangeDiff * 1.5,
        category: 'Minor Ranged Spacing Advantage',
        advantage: `${allyProfile.championId} has a slight attack/ability range advantage over ${oppProfile.championId}, allowing slight spacing priority on neutral minions.`,
        disadvantage: `${oppProfile.championId} must respect the minor range margin during trade exchanges.`,
        counterplay: `${oppProfile.championId} can close the small range delta during minion last-hit animations.`
      };
    }

    let impact = rangeDiff * 3.0;
    const oppHasEngage = hasEngageOrPull(oppCap);
    const allyHasPeel = hasDisengageOrPeelCapability(allyCap);

    if (oppHasEngage && allyHasPeel) {
      impact += 4.5;
      return {
        impact,
        category: 'Range & Spacing Control',
        advantage: `${allyProfile.championId} possesses superior effective range (${allyProfile.effectiveRange}) and defensive peel/disengage to reliably deny ${oppProfile.championId}'s gap-close attempts.`,
        disadvantage: `${oppProfile.championId} is forced to take continuous minion-contested poke without guaranteed gap-close connection.`,
        counterplay: `${oppProfile.championId} must bait out ${allyProfile.championId}'s primary disengage tool or utilize brush/flash ambushes to close distance without eating free harass.`
      };
    } else if (oppHasEngage && !allyHasPeel) {
      const allyHasThreat = (allyCap?.mobility.hasDashes || allyRange >= 3) && ratingToLevel(allyProfile.earlyPower) >= 2;
      const oppHasKillThreat = ratingToLevel(oppProfile.allIn) >= 2 || ratingToLevel(oppProfile.earlyPower) >= 2;

      if (!allyHasThreat && oppHasKillThreat) {
        return {
          impact: -7.5,
          category: 'Range with Gap-Close Vulnerability',
          advantage: undefined,
          disadvantage: `${oppProfile.championId}'s engage reach envelopes ${allyProfile.championId}'s attack range, turning spacing into lethal all-in angles.`,
          counterplay: `${allyProfile.championId} cannot step forward to auto-attack without immediately entering ${oppProfile.championId}'s engage radius.`
        };
      } else {
        impact = Math.max(1.0, impact - 4.5);
        return {
          impact,
          category: 'Range with Gap-Close Vulnerability',
          advantage: `${allyProfile.championId} has range superiority to harass during neutral wave states.`,
          disadvantage: `${oppProfile.championId} has reliable gap-close tools to bypass the range gap if ${allyProfile.championId} missteps.`,
          counterplay: `${oppProfile.championId} can aggressively trade whenever gap-close abilities are off cooldown.`
        };
      }
    } else {
      const allyHasZeroHarassThreat = (ratingToLevel(allyProfile.poke) <= 1 && ratingToLevel(allyProfile.earlyPower) <= 1 && (allyCap?.attackRange ?? 0) < 500) || allyProfile.waveclear === 'NONE';

      if (allyHasZeroHarassThreat) {
        if (ratingToLevel(oppProfile.poke) >= 2) {
          return {
            impact: -6.5,
            category: 'Ranged Ability Harass vs Low Reach',
            disadvantage: `${oppProfile.championId}'s ranged abilities out-reach and out-damage ${allyProfile.championId}'s short basic attacks.`,
            counterplay: `${oppProfile.championId} can poke down ${allyProfile.championId} with zero fear of retaliation.`
          };
        } else if (ratingToLevel(oppProfile.laneSustain) >= 3 || ratingToLevel(oppProfile.laneNeutralization) >= 3) {
          return {
            impact: -5.5,
            category: 'Innate Sustain Absorbs Short Harass',
            disadvantage: `${oppProfile.championId}'s innate sustain and neutralization absorb ${allyProfile.championId}'s weak short-range harass completely.`,
            counterplay: `${oppProfile.championId} can sustain through any trade and walk down ${allyProfile.championId}.`
          };
        } else {
          return {
            impact: -4.0,
            category: 'Ineffective Spacing in Long Lane',
            disadvantage: `${allyProfile.championId} lacks the reach, mobility, and damage to prevent ${oppProfile.championId} from closing distance in a solo lane.`,
            counterplay: `${oppProfile.championId} can run down ${allyProfile.championId} across the long lane.`
          };
        }
      }

      return {
        impact: impact + 5.0,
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
    return {
      impact: -(oppRangeDiff * 1.5),
      category: 'Minor Ranged Spacing Disadvantage',
      advantage: `${oppProfile.championId} holds a slight range margin over ${allyProfile.championId}.`,
      disadvantage: `${allyProfile.championId} operates at a slight range disadvantage in basic spacing.`,
      counterplay: `${allyProfile.championId} can neutralize the small range delta through wave positioning.`
    };
  }

  let penalty = -(oppRangeDiff * 3.0);
  const allyHasEngage = hasEngageOrPull(allyCap);
  const oppHasPeel = hasDisengageOrPeelCapability(oppCap);

  if (allyHasEngage && oppHasPeel) {
    return {
      impact: penalty - 4.5,
      category: 'Range Disparity & Denied Gap-Close',
      advantage: `${oppProfile.championId} controls the spacing and can cancel or peel ${allyProfile.championId}'s approach tools.`,
      disadvantage: `${allyProfile.championId} is heavily restricted in melee range and risks taking one-sided damage when stepping up to last hit.`,
      counterplay: `${allyProfile.championId} must wait for ${oppProfile.championId} to burn their disengage skill, freeze near turret, or rely on jungle ganks.`
    };
  } else if (allyHasEngage && !oppHasPeel) {
    const oppHasThreat = (oppCap?.mobility.hasDashes || oppRange >= 3) && ratingToLevel(oppProfile.earlyPower) >= 2;
    const allyHasKillThreat = ratingToLevel(allyProfile.allIn) >= 2 || ratingToLevel(allyProfile.earlyPower) >= 2;

    if (!oppHasThreat && allyHasKillThreat) {
      return {
        impact: 7.5,
        category: 'Engage Threat vs Vulnerable Ranged Target',
        advantage: `${allyProfile.championId}'s engage reach envelopes ${oppProfile.championId}'s attack range, turning spacing into lethal all-in angles.`,
        disadvantage: undefined,
        counterplay: `${oppProfile.championId} cannot step forward to auto-attack without immediately entering ${allyProfile.championId}'s engage radius.`
      };
    } else {
      return {
        impact: -Math.max(1.0, -penalty - 4.5),
        category: 'Range vs Gap-Close Pressure',
        advantage: `${oppProfile.championId} has early range harass, but is vulnerable once ${allyProfile.championId} closes the distance.`,
        disadvantage: `${allyProfile.championId} absorbs harass at range before finding an engage window.`,
        counterplay: `${allyProfile.championId} can win trades decisively by holding gap-close for all-in commitments.`
      };
    }
  } else {
    const oppHasZeroHarassThreat = (ratingToLevel(oppProfile.poke) <= 1 && ratingToLevel(oppProfile.earlyPower) <= 1 && (oppCap?.attackRange ?? 0) < 500) || oppProfile.waveclear === 'NONE';

    if (oppHasZeroHarassThreat) {
      if (ratingToLevel(allyProfile.poke) >= 2) {
        return {
          impact: 6.5,
          category: 'Ranged Ability Harass vs Low Reach',
          advantage: `${allyProfile.championId}'s ranged abilities out-reach and out-damage ${oppProfile.championId}'s short basic attacks.`,
          counterplay: `${allyProfile.championId} can poke down ${oppProfile.championId} with zero fear of retaliation.`
        };
      } else if (ratingToLevel(allyProfile.laneSustain) >= 3 || ratingToLevel(allyProfile.laneNeutralization) >= 3) {
        return {
          impact: 5.5,
          category: 'Innate Sustain Absorbs Short Harass',
          advantage: `${allyProfile.championId}'s innate sustain and neutralization absorb ${oppProfile.championId}'s weak short-range harass completely.`,
          counterplay: `${allyProfile.championId} can sustain through any trade and walk down ${oppProfile.championId}.`
        };
      } else {
        return {
          impact: 4.0,
          category: 'Long Lane Approach Dominance',
          advantage: `${oppProfile.championId} lacks the reach, mobility, and damage to prevent ${allyProfile.championId} from closing distance in a solo lane.`,
          counterplay: `${allyProfile.championId} can run down ${oppProfile.championId} across the long lane.`
        };
      }
    }

    return {
      impact: penalty - 5.0,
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

  const allyCanApplyPokeSafely = allyPoke >= 3 && (allyRange >= oppRange || allyRange >= 2);
  const oppHasAllInCounter = ratingToLevel(oppProfile.allIn) >= 3 && (oppCap?.mobility.hasDashes || oppCap?.mobility.hasBlinks) && !hasDisengageOrPeelCapability(allyCap);

  if (allyCanApplyPokeSafely) {
    if (oppSustain <= 1) {
      if (oppHasAllInCounter) {
        impact += 3.5;
        advText = `${allyProfile.championId} possesses strong poke against ${oppProfile.championId}'s low sustain, but must respect ${oppProfile.championId}'s all-in threat if over-extending.`;
        disadvText = `${oppProfile.championId} absorbs heavy poke damage unless they find an all-in opening.`;
        counterText = `${oppProfile.championId} should look for all-ins before HP drops below the execution threshold.`;
      } else {
        impact += 6.0;
        advText = `${allyProfile.championId}'s poke reliably chunks ${oppProfile.championId}, who lacks innate sustain to absorb continuous damage.`;
        disadvText = `${oppProfile.championId} will be forced into defensive recalls or lethal all-in thresholds.`;
        counterText = `${oppProfile.championId} must concede lane priority or rush early sustain items (Doran's Shield, Second Wind).`;
      }
    } else if (oppSustain >= 3) {
      impact += oppHasAllInCounter ? -2.0 : 1.5;
      if (oppHasAllInCounter) {
        advText = `${allyProfile.championId} has ranged poke tools, but they are significantly mitigated by ${oppProfile.championId}'s innate sustain and neutralization.`;
        disadvText = `${allyProfile.championId} risks exhausting resources without achieving a kill threshold.`;
        counterText = `${oppProfile.championId} can comfortably neutralize the lane by sustaining through early harass.`;
      } else {
        advText = `${allyProfile.championId} consistently chips away at ${oppProfile.championId}'s high sustain, maintaining lane priority.`;
        counterText = `${oppProfile.championId} must conserve health under turret.`;
      }
    } else {
      // Intermediate sustain (1 < oppSustain < 3)
      impact += oppHasAllInCounter ? 1.5 : 3.0;
      advText = `${allyProfile.championId}'s continuous poke gradually strains ${oppProfile.championId}'s moderate sustain in extended laning.`;
      disadvText = `${oppProfile.championId} expends resources and defensive cooldowns to mitigate poke damage.`;
      counterText = `${oppProfile.championId} should look for proactive trades rather than absorbing free harass.`;
    }
  }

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
      impact -= allyHasAllInCounter ? -2.0 : 1.5;
      if (allyHasAllInCounter) {
        advText = advText || `${allyProfile.championId}'s sustain and neutralization absorb ${oppProfile.championId}'s poke effectively.`;
        counterText = counterText || `${allyProfile.championId} can outlast ${oppProfile.championId}'s mana pool by sustaining through trades.`;
      } else {
        disadvText = disadvText || `${oppProfile.championId} consistently chips away at ${allyProfile.championId}'s high sustain, maintaining lane priority.`;
        counterText = counterText || `${allyProfile.championId} must conserve health under turret.`;
      }
    } else {
      // Intermediate sustain (1 < allySustain < 3)
      impact -= allyHasAllInCounter ? 1.5 : 3.0;
      disadvText = `${allyProfile.championId} absorbs consistent poke damage from ${oppProfile.championId}, straining defensive resources.`;
      advText = advText || `${oppProfile.championId}'s poke gradually wears down ${allyProfile.championId}'s health bar.`;
      counterText = counterText || `${allyProfile.championId} must time trades around minion waves to minimize chip damage.`;
    }
  }

  // Moderate poke (level 2) vs low sustain (<= 1)
  if (!allyCanApplyPokeSafely && allyPoke === 2 && oppSustain <= 1 && (allyRange > oppRange || allyRange >= 2)) {
    impact += 2.0;
    advText = advText || `${allyProfile.championId} chips away with moderate ability poke against ${oppProfile.championId}'s lack of sustain.`;
    disadvText = disadvText || `${oppProfile.championId} absorbs incremental poke damage without innate recovery tools.`;
  }
  if (!oppCanApplyPokeSafely && oppPoke === 2 && allySustain <= 1 && (oppRange > allyRange || oppRange >= 2)) {
    impact -= 2.0;
    disadvText = disadvText || `${oppProfile.championId} chips away with moderate ability poke against ${allyProfile.championId}'s lack of sustain.`;
    advText = advText || `${oppProfile.championId} chips away with moderate ability poke.`;
  }

  // Attrition recovery disparity in prolonged laning when all-ins are not decisive
  const sustainDiff = allySustain - oppSustain;
  const allInDiff = ratingToLevel(allyProfile.allIn) - ratingToLevel(oppProfile.allIn);
  if (Math.abs(sustainDiff) >= 1.5 && Math.abs(allInDiff) <= 1 && Math.abs(impact) < 4.0) {
    const sustainImpact = sustainDiff > 0 ? 2.5 : -2.5;
    impact += sustainImpact;
    if (sustainImpact > 0) {
      advText = advText || `${allyProfile.championId}'s superior innate lane sustain allows them to naturally recover health between trade windows, winning the war of attrition against ${oppProfile.championId}.`;
      disadvText = disadvText || `${oppProfile.championId} lacks comparable sustain to recover from equal trades.`;
      counterText = counterText || `${oppProfile.championId} must rely on short, burst-heavy trades or all-ins rather than extended trade attrition.`;
    } else {
      disadvText = disadvText || `${allyProfile.championId} lacks comparable sustain, steadily losing HP advantage against ${oppProfile.championId}'s natural recovery.`;
      advText = advText || `${oppProfile.championId}'s superior sustain out-recovers damage taken in trades.`;
      counterText = counterText || `${allyProfile.championId} must avoid passive attrition and seek decisive all-in windows.`;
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
  const allyAllIn = ratingToLevel(allyProfile.allIn);
  const oppAllIn = ratingToLevel(oppProfile.allIn);

  let impact = 0;
  const advs: string[] = [];
  const disadvs: string[] = [];
  const counters: string[] = [];

  // 1. Anti-Dash Zone vs Dashing Champions (e.g. Poppy W Steadfast Presence, Vex)
  const oppIsDashReliant = Boolean(oppCap?.mobility.hasDashes || oppCap?.mobility.dashIntensity === 'HIGH');
  const allyIsDashReliant = Boolean(allyCap?.mobility.hasDashes || allyCap?.mobility.dashIntensity === 'HIGH');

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
    // neutral
  } else if (allyCap?.defensive.hasProjectileWall && oppCap?.offensive.hasMajorProjectileUlt) {
    impact += 4.0;
    advs.push(`${allyProfile.championId}'s projectile wall neutralizes ${oppProfile.championId}'s ranged projectile threat.`);
  } else if (oppCap?.defensive.hasProjectileWall && allyCap?.offensive.hasMajorProjectileUlt) {
    impact -= 4.0;
    disadvs.push(`${oppProfile.championId}'s projectile wall can intercept ${allyProfile.championId}'s projectile abilities.`);
  }

  // 5. Shield Break & Point-and-Click CC vs Passive Shields & High-Mobility Skirmishers
  if (allyCap?.offensive.hasShieldBreak && oppCap?.defensive.hasPassiveShield) {
    impact += 4.5;
    advs.push(`${allyProfile.championId}'s shield break mechanic shatters ${oppProfile.championId}'s innate defensive shield.`);
    counters.push(`${oppProfile.championId} must respect the shield-break cooldown and avoid relying on shields in extended trades.`);
  } else if (oppCap?.offensive.hasShieldBreak && allyCap?.defensive.hasPassiveShield) {
    impact -= 4.5;
    disadvs.push(`${oppProfile.championId}'s shield-break tool destroys ${allyProfile.championId}'s defensive shield.`);
    counters.push(`${allyProfile.championId} must play defensively when ${oppProfile.championId} holds shield-break tools.`);
  }

  if (allyCap?.crowdControl.hasPointAndClickCC && oppCap?.mobility.dashIntensity === 'HIGH') {
    impact += 3.5;
    advs.push(`${allyProfile.championId}'s point-and-click crowd control reliably locks down ${oppProfile.championId}'s evasive mobility.`);
  } else if (oppCap?.crowdControl.hasPointAndClickCC && allyCap?.mobility.dashIntensity === 'HIGH') {
    impact -= 3.5;
    disadvs.push(`${oppProfile.championId}'s targeted crowd control restricts ${allyProfile.championId}'s freedom to dash and weave through waves.`);
  }

  // 6. Suppression (Warwick R, Malzahar R) vs Cleanse/Un-cleansable lockdown
  const allyHasSupp = Boolean(allyCap?.crowdControl.hasSuppression && !oppCap?.defensive.hasCCImmunity);
  const oppHasSupp = Boolean(oppCap?.crowdControl.hasSuppression && !allyCap?.defensive.hasCCImmunity);
  if (allyHasSupp && !oppHasSupp) {
    impact += 3.0;
    advs.push(`${allyProfile.championId}'s suppression crowd control immobilizes ${oppProfile.championId}, bypassing standard cleanse.`);
  } else if (oppHasSupp && !allyHasSupp) {
    impact -= 3.0;
    disadvs.push(`${oppProfile.championId}'s suppression crowd control immobilizes ${allyProfile.championId}.`);
  }

  // 7. Defensive Resistance Steal (Trundle R) in 1v1 melee duels
  const allyHasResistSteal = Boolean(allyCap?.offensive.hasResistanceSteal);
  const oppHasResistSteal = Boolean(oppCap?.offensive.hasResistanceSteal);
  if (allyHasResistSteal && !oppHasResistSteal) {
    impact += 3.5;
    advs.push(`${allyProfile.championId} steals defensive resistances, weakening ${oppProfile.championId}'s durability while fortifying their own.`);
  } else if (oppHasResistSteal && !allyHasResistSteal) {
    impact -= 3.5;
    disadvs.push(`${oppProfile.championId} steals defensive resistances during all-ins.`);
  }

  // 8. Impassable Terrain Creation (Trundle E, Anivia W, Yorick W) vs Immobile Targets
  const allyCreatesTerr = Boolean(allyCap?.utility.createsTerrain && !oppCap?.mobility.hasBlinks && !oppCap?.mobility.hasDashes);
  const oppCreatesTerr = Boolean(oppCap?.utility.createsTerrain && !allyCap?.mobility.hasBlinks && !allyCap?.mobility.hasDashes);
  if (allyCreatesTerr && !oppCreatesTerr) {
    impact += 2.0;
    advs.push(`${allyProfile.championId}'s terrain creation restricts ${oppProfile.championId}'s pathing in the lane.`);
  } else if (oppCreatesTerr && !allyCreatesTerr) {
    impact -= 2.0;
    disadvs.push(`${oppProfile.championId}'s terrain creation restricts pathing.`);
  }

  // 9. CC Immunity (Warwick Q/R, Olaf R, Sion R, Fiora W) vs Heavy CC Opponents
  const oppHasHeavyCC = Boolean(oppCap?.crowdControl.hasKnockup || oppCap?.crowdControl.hasHook || oppCap?.crowdControl.hasSuppression);
  const allyHasHeavyCC = Boolean(allyCap?.crowdControl.hasKnockup || allyCap?.crowdControl.hasHook || allyCap?.crowdControl.hasSuppression);
  const allyHasCCImmuneAdv = Boolean(allyCap?.defensive.hasCCImmunity && oppHasHeavyCC);
  const oppHasCCImmuneAdv = Boolean(oppCap?.defensive.hasCCImmunity && allyHasHeavyCC);
  if (allyHasCCImmuneAdv && !oppHasCCImmuneAdv) {
    impact += 3.0;
    advs.push(`${allyProfile.championId}'s CC immunity can negate ${oppProfile.championId}'s primary crowd control abilities during duels.`);
  } else if (oppHasCCImmuneAdv && !allyHasCCImmuneAdv) {
    impact -= 3.0;
    disadvs.push(`${oppProfile.championId}'s CC immunity can negate ${allyProfile.championId}'s crowd control.`);
  }

  // 10. Instant Silence (Soraka E, Cho'Gath W, Garen Q, Malzahar Q) vs Spell-Reliant Casters
  const oppReliesOnSpells = oppProfile.cooldownDependence === 'HIGH' || !oppCap?.offensive.isAutoAttackReliant;
  const allyReliesOnSpells = allyProfile.cooldownDependence === 'HIGH' || !allyCap?.offensive.isAutoAttackReliant;
  const allySilenceAdv = Boolean(allyCap?.crowdControl.hasSilence && oppReliesOnSpells);
  const oppSilenceAdv = Boolean(oppCap?.crowdControl.hasSilence && allyReliesOnSpells);
  if (allySilenceAdv && !oppSilenceAdv) {
    impact += 2.5;
    advs.push(`${allyProfile.championId}'s silence interrupts ${oppProfile.championId}'s spell combos and ability rotations.`);
  } else if (oppSilenceAdv && !allySilenceAdv) {
    impact -= 2.5;
    disadvs.push(`${oppProfile.championId}'s silence halts ${allyProfile.championId}'s ability combos.`);
  }

  // 11. High Dash Intensity vs Skillshot reliance (dodging sweetspots)
  const allyDashAdv = Boolean(allyCap?.mobility.dashIntensity === 'HIGH' && oppProfile.cooldownDependence === 'HIGH' && !oppCap?.crowdControl.hasPointAndClickCC);
  const oppDashAdv = Boolean(oppCap?.mobility.dashIntensity === 'HIGH' && allyProfile.cooldownDependence === 'HIGH' && !allyCap?.crowdControl.hasPointAndClickCC);
  if (allyDashAdv && !oppDashAdv) {
    impact += 2.0;
    advs.push(`${allyProfile.championId}'s frequent dashes allow dodging ${oppProfile.championId}'s skillshot hitboxes.`);
  } else if (oppDashAdv && !allyDashAdv) {
    impact -= 2.0;
    disadvs.push(`${oppProfile.championId}'s high dash mobility enables dodging ${allyProfile.championId}'s skillshots.`);
  }

  // 12. Percentage Max HP / True Damage vs high HP or tank/juggernaut sustain
  const allyHpShred = Boolean((allyCap?.offensive.hasPercentMaxHp || allyCap?.offensive.hasTrueDamage) && (oppProfile.laneSustain === 'HIGH' || oppProfile.laneSustain === 'VERY_HIGH' || oppCap?.utility.inflatedResistancesTank));
  const oppHpShred = Boolean((oppCap?.offensive.hasPercentMaxHp || oppCap?.offensive.hasTrueDamage) && (allyProfile.laneSustain === 'HIGH' || allyProfile.laneSustain === 'VERY_HIGH' || allyCap?.utility.inflatedResistancesTank));
  if (allyHpShred && !oppHpShred) {
    impact += 2.5;
    advs.push(`${allyProfile.championId}'s percentage maximum health or true damage bypasses ${oppProfile.championId}'s defensive sustain and itemization.`);
  } else if (oppHpShred && !allyHpShred) {
    impact -= 2.5;
    disadvs.push(`${oppProfile.championId}'s percentage maximum health or true damage cuts through ${allyProfile.championId}'s durability.`);
  }

  // 13. Stealth Concealment & Target Drop (Akali, Shaco, Kha'Zix, Wukong, Teemo)
  const allyStealthAdv = Boolean(allyCap?.utility.hasStealth && !oppCap?.utility.hasTrueSight);
  const oppStealthAdv = Boolean(oppCap?.utility.hasStealth && !allyCap?.utility.hasTrueSight);
  if (allyStealthAdv && !oppStealthAdv) {
    const sImpact = oppCap?.offensive.isAutoAttackReliant ? 3.0 : 2.0;
    impact += sImpact;
    advs.push(`${allyProfile.championId}'s stealth concealment drops minion aggro, resets trade tempo, and denies targeted retaliation.`);
    counters.push(`${oppProfile.championId} must disengage or rely on ground-targeted abilities while ${allyProfile.championId} is cloaked.`);
  } else if (oppStealthAdv && !allyStealthAdv) {
    const sImpact = allyCap?.offensive.isAutoAttackReliant ? 3.0 : 2.0;
    impact -= sImpact;
    disadvs.push(`${oppProfile.championId}'s stealth concealment breaks target acquisition and drops minion aggro during trades.`);
    counters.push(`${allyProfile.championId} must disengage or rely on ground-targeted abilities.`);
  }

  // 14. True Sight Reveal vs Stealth
  const allyTrueSightAdv = Boolean(allyCap?.utility.hasTrueSight && oppCap?.utility.hasStealth);
  const oppTrueSightAdv = Boolean(oppCap?.utility.hasTrueSight && allyCap?.utility.hasStealth);
  if (allyTrueSightAdv && !oppTrueSightAdv) {
    impact += 2.5;
    advs.push(`${allyProfile.championId}'s true sight reveals ${oppProfile.championId}, nullifying stealth trade evasion.`);
  } else if (oppTrueSightAdv && !allyTrueSightAdv) {
    impact -= 2.5;
    disadvs.push(`${oppProfile.championId}'s true sight reveals stealth concealment.`);
  }

  // 15. Execute Finisher in close all-in duels
  const allyExecAdv = Boolean(allyCap?.offensive.hasDelayedExecute);
  const oppExecAdv = Boolean(oppCap?.offensive.hasDelayedExecute);
  if (allyExecAdv && !oppExecAdv) {
    impact += 2.0;
    advs.push(`${allyProfile.championId} possesses an execute finisher threshold in close all-in duels.`);
  } else if (oppExecAdv && !allyExecAdv) {
    impact -= 2.0;
    disadvs.push(`${oppProfile.championId} commands an execute finisher threshold in close all-ins.`);
  }

  // 16. Temporary Damage Immunity / Parry Frames (Fiora W, Fizz E, Vladimir W, Kayle R)
  const allyInvuln = Boolean(allyCap?.defensive.hasInvulnerability);
  const oppInvuln = Boolean(oppCap?.defensive.hasInvulnerability);
  if (allyInvuln && !oppInvuln) {
    impact += 2.5;
    advs.push(`${allyProfile.championId} commands temporary damage immunity / parry frames to absorb burst and dodge decisive abilities.`);
    counters.push(`${oppProfile.championId} must bait out the immunity window before committing decisive cooldowns.`);
  } else if (oppInvuln && !allyInvuln) {
    impact -= 2.5;
    disadvs.push(`${oppProfile.championId} commands temporary damage immunity / parry frames to absorb key burst during trades.`);
    counters.push(`${allyProfile.championId} must bait out the immunity window before committing decisive cooldowns.`);
  }

  // 17. Recurring Innate Passive Shield (Camille, Malphite, Yasuo, Galio, Blitzcrank, Sett)
  const allyPassiveShield = Boolean(allyCap?.defensive.hasPassiveShield && !oppCap?.offensive.hasShieldBreak);
  const oppPassiveShield = Boolean(oppCap?.defensive.hasPassiveShield && !allyCap?.offensive.hasShieldBreak);
  if (allyPassiveShield && !oppPassiveShield) {
    impact += 2.0;
    advs.push(`${allyProfile.championId}'s recurring passive shield absorbs trade damage and grants free effective health in short trades.`);
    counters.push(`${oppProfile.championId} should proc the passive shield with low-cost harass and wait for it to expire before committing.`);
  } else if (oppPassiveShield && !allyPassiveShield) {
    impact -= 2.0;
    disadvs.push(`${oppProfile.championId}'s recurring passive shield absorbs incoming trade damage.`);
    counters.push(`${allyProfile.championId} must break the passive shield before committing to an extended trade.`);
  }

  // 18. Grounding CC (Cassiopeia W, Singed W) vs Mobility
  const oppIsMobile = Boolean(oppCap?.mobility.hasDashes || oppCap?.mobility.hasBlinks);
  const allyIsMobile = Boolean(allyCap?.mobility.hasDashes || allyCap?.mobility.hasBlinks);
  if (allyCap?.crowdControl.hasGrounding && oppIsMobile) {
    impact += 3.5;
    advs.push(`${allyProfile.championId}'s grounding zone completely disables ${oppProfile.championId}'s dashes and blinks, denying their escape and gap-close.`);
    counters.push(`${oppProfile.championId} cannot use mobility spells while standing on grounded terrain.`);
  } else if (oppCap?.crowdControl.hasGrounding && allyIsMobile) {
    impact -= 3.5;
    disadvs.push(`${oppProfile.championId}'s grounding zone disables ${allyProfile.championId}'s dash and blink mobility.`);
    counters.push(`${allyProfile.championId} must immediately path out of grounded zones before attempting to dash.`);
  }

  // 19. Wall-Stun / Terrain Collision CC (Poppy E, Vayne E, Gnar R, Qiyana R) vs Melee Approach
  if (allyCap?.crowdControl.hasWallStun && oppCap?.isMelee) {
    impact += 2.0;
    advs.push(`${allyProfile.championId} commands wall-collision crowd control, creating lethal stun threats near lane walls and terrain.`);
    counters.push(`${oppProfile.championId} must maintain lane center positioning to avoid being pinned against walls.`);
  } else if (oppCap?.crowdControl.hasWallStun && allyCap?.isMelee) {
    impact -= 2.0;
    disadvs.push(`${oppProfile.championId} commands wall-stun CC, punishing approaches near lane boundary walls.`);
    counters.push(`${allyProfile.championId} must avoid fighting near walls.`);
  }

  // 20. Channeled Ultimate Interruption via Hard Crowd Control
  const oppHasHardCC = Boolean(oppCap?.crowdControl.hasKnockup || oppCap?.crowdControl.hasSilence || oppCap?.crowdControl.hasSuppression || oppCap?.crowdControl.hasHook || oppCap?.crowdControl.hasPointAndClickCC);
  const allyHasHardCC = Boolean(allyCap?.crowdControl.hasKnockup || allyCap?.crowdControl.hasSilence || allyCap?.crowdControl.hasSuppression || allyCap?.crowdControl.hasHook || allyCap?.crowdControl.hasPointAndClickCC);
  if (oppCap?.offensive.isChanneledUlt && allyHasHardCC) {
    impact += 3.0;
    advs.push(`${allyProfile.championId} holds reliable crowd control to interrupt ${oppProfile.championId}'s high-damage channeled ultimate.`);
    counters.push(`${oppProfile.championId} must wait for ${allyProfile.championId}'s CC abilities to be on cooldown before channeling.`);
  } else if (allyCap?.offensive.isChanneledUlt && oppHasHardCC) {
    impact -= 3.0;
    disadvs.push(`${oppProfile.championId} can easily interrupt ${allyProfile.championId}'s channeled ultimate with hard CC.`);
    counters.push(`${allyProfile.championId} must track ${oppProfile.championId}'s crowd control cooldowns before committing.`);
  }

  // 21. Isolated Death Realm Banish (Mordekaiser R)
  if (allyCap?.crowdControl.hasBanishToRealm && !oppCap?.defensive.hasSpellShield && !oppCap?.defensive.hasCCImmunity) {
    impact += 2.5;
    advs.push(`${allyProfile.championId}'s isolated realm banish forces an unavoidable 1v1 duel while siphoning core stats.`);
  } else if (oppCap?.crowdControl.hasBanishToRealm && !allyCap?.defensive.hasSpellShield && !allyCap?.defensive.hasCCImmunity) {
    impact -= 2.5;
    disadvs.push(`${oppProfile.championId}'s realm banish traps ${allyProfile.championId} in an isolated duel with stolen combat stats.`);
  }

  // 22. Hard Crowd Control Command vs Zero Crowd Control Opponents
  const allyHasHardCCDueling = Boolean(allyCap?.crowdControl.hasKnockup || allyCap?.crowdControl.hasPointAndClickCC || allyCap?.crowdControl.hasSuppression || allyCap?.crowdControl.hasHook);
  const oppHasHardCCDueling = Boolean(oppCap?.crowdControl.hasKnockup || oppCap?.crowdControl.hasPointAndClickCC || oppCap?.crowdControl.hasSuppression || oppCap?.crowdControl.hasHook);
  if (allyHasHardCCDueling && !oppHasHardCCDueling) {
    impact += 2.0;
    advs.push(`${allyProfile.championId} commands hard crowd control to initiate or disengage trade windows, whereas ${oppProfile.championId} lacks crowd control to halt enemy movement.`);
    counters.push(`${oppProfile.championId} must avoid fighting when ${allyProfile.championId}'s crowd control spells are ready.`);
  } else if (oppHasHardCCDueling && !allyHasHardCCDueling) {
    impact -= 2.0;
    disadvs.push(`${oppProfile.championId} commands hard crowd control to dictate trades, while ${allyProfile.championId} lacks crowd control.`);
    counters.push(`${allyProfile.championId} must track ${oppProfile.championId}'s crowd control cooldowns.`);
  }

  // 23. Unpunished Hyper-Scaling vs Low Kill Threat
  const allyScalesFreely = allyProfile.scaling === 'VERY_HIGH' && (oppPower <= 1 && oppAllIn <= 1) && (oppProfile.waveclear === 'NONE' || oppProfile.waveclear === 'LOW');
  const oppScalesFreely = oppProfile.scaling === 'VERY_HIGH' && (allyPower <= 1 && allyAllIn <= 1) && (allyProfile.waveclear === 'NONE' || allyProfile.waveclear === 'LOW');
  if (allyScalesFreely && !oppScalesFreely) {
    impact += 3.5;
    advs.push(`${allyProfile.championId}'s extreme late-game scaling proceeds completely unpunished against ${oppProfile.championId}'s negligible kill pressure.`);
    counters.push(`${oppProfile.championId} cannot generate enough lane threat to delay ${allyProfile.championId}'s power spikes.`);
  } else if (oppScalesFreely && !allyScalesFreely) {
    impact -= 3.5;
    disadvs.push(`${oppProfile.championId}'s extreme late-game scaling proceeds unpunished due to ${allyProfile.championId}'s lack of kill threat.`);
    counters.push(`${allyProfile.championId} must request jungle intervention to pressure ${oppProfile.championId}.`);
  }

  // Combatant vs Non-Combatant stat-check mismatch in solo lane
  const allyIsCombatant = allyPower >= 3 || allyAllIn >= 3;
  const oppIsCombatant = oppPower >= 3 || oppAllIn >= 3;
  const allyIsNonCombatant = (allyPower <= 1 && allyAllIn <= 1) && !allyCap?.offensive.isAutoAttackReliant && !allyCap?.offensive.hasPercentMaxHp && !allyCap?.offensive.hasTrueDamage;
  const oppIsNonCombatant = (oppPower <= 1 && oppAllIn <= 1) && !oppCap?.offensive.isAutoAttackReliant && !oppCap?.offensive.hasPercentMaxHp && !oppCap?.offensive.hasTrueDamage;

  if (allyIsCombatant && oppIsNonCombatant) {
    impact += 9.5;
    advs.push(`${allyProfile.championId} possesses overwhelming base combat and dueling power, completely out-stat-checking ${oppProfile.championId} in direct combat.`);
    counters.push(`${oppProfile.championId} must completely avoid direct combat engagements.`);
  } else if (oppIsCombatant && allyIsNonCombatant) {
    impact -= 9.5;
    disadvs.push(`${oppProfile.championId} commands overwhelming base combat and dueling power, completely out-stat-checking ${allyProfile.championId} in direct combat.`);
    counters.push(`${allyProfile.championId} must completely avoid direct combat engagements.`);
  } else {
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
    impact: Math.max(-18, Math.min(18, impact)),
    category: 'All-In & Kit Counterplay',
    advantage: advs.length > 0 ? advs.join(' ') : undefined,
    disadvantage: disadvs.length > 0 ? disadvs.join(' ') : undefined,
    counterplay: counters.length > 0 ? counters.join(' ') : undefined
  };
}

/**
 * Evaluates wave management, lane priority, freeze denial, and contextual resource management.
 */
function evaluateWaveAndPriority(
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  const allyWave = ratingToLevel(allyProfile.waveclear);
  const oppWave = ratingToLevel(oppProfile.waveclear);
  const allyRange = rangeTierToLevel(allyProfile.effectiveRange);
  const oppRange = rangeTierToLevel(oppProfile.effectiveRange);

  let impact = 0;
  const advs: string[] = [];
  const disadvs: string[] = [];
  const counters: string[] = [];

  const waveDiff = allyWave - oppWave;

  if (waveDiff >= 2) {
    const oppHasHarassThreat = (ratingToLevel(oppProfile.poke) >= 2 || ratingToLevel(oppProfile.earlyPower) >= 2) && oppRange >= 2;
    const allyCanPunishOrFreeze = (allyCap?.mobility.hasDashes || allyCap?.crowdControl.hasHook || allyRange > 0) && ratingToLevel(allyProfile.allIn) >= 2;

    if (allyRange === 0 && oppRange > 0 && oppHasHarassThreat) {
      impact += 2.0;
      advs.push(`${allyProfile.championId} has waveclear tools, but must respect ${oppProfile.championId}'s ranged harass when stepping up to hit minion waves.`);
      counters.push(`${oppProfile.championId} can harass ${allyProfile.championId} whenever they approach the wave to clear.`);
    } else if (allyCanPunishOrFreeze && waveDiff >= 2 && oppWave === 0) {
      impact += 9.0;
      advs.push(`Overwhelming waveclear disparity allows ${allyProfile.championId} to permanently freeze waves or execute devastating tower dives against ${oppProfile.championId}.`);
      disadvs.push(`${oppProfile.championId} possesses zero waveclear to break freezes or defend incoming turret crashes.`);
      counters.push(`${oppProfile.championId} requires continuous jungler intervention to break minion freezes.`);
    } else {
      impact += 5.5;
      advs.push(`${allyProfile.championId} maintains dominant waveclear and push priority, dictating lane tempo and river rotations.`);
      disadvs.push(`${oppProfile.championId} is regularly forced under turret, losing priority for early neutral objectives.`);
      counters.push(`${oppProfile.championId} must thin incoming waves before they crash to prevent tower plate chip damage.`);
    }
  } else if (waveDiff <= -2) {
    const allyHasHarassThreat = (ratingToLevel(allyProfile.poke) >= 2 || ratingToLevel(allyProfile.earlyPower) >= 2) && allyRange >= 2;
    const oppCanPunishOrFreeze = (oppCap?.mobility.hasDashes || oppCap?.crowdControl.hasHook || oppRange > 0) && ratingToLevel(oppProfile.allIn) >= 2;

    if (oppRange === 0 && allyRange > 0 && allyHasHarassThreat) {
      impact -= 2.0;
      disadvs.push(`${oppProfile.championId} has waveclear tools, but must step into ${allyProfile.championId}'s range to touch the wave.`);
      counters.push(`${allyProfile.championId} can harass ${oppProfile.championId} whenever they commit to the wave.`);
    } else if (oppCanPunishOrFreeze && waveDiff <= -2 && allyWave === 0) {
      impact -= 9.0;
      disadvs.push(`${oppProfile.championId} commands overwhelming waveclear, freezing the lane or diving ${allyProfile.championId} under turret with stacked waves.`);
      counters.push(`${allyProfile.championId} cannot break the minion freeze alone and must concede farm.`);
    } else {
      impact -= 5.5;
      disadvs.push(`${allyProfile.championId} gets out-pushed by ${oppProfile.championId}'s superior waveclear, conceding lane priority.`);
      counters.push(`${allyProfile.championId} can set up safe freezes outside turret range to draw out the pushing opponent.`);
    }
  } else if (waveDiff === 1) {
    // 1-tier waveclear advantage (e.g. LOW vs NONE, MEDIUM vs LOW, HIGH vs MEDIUM)
    impact += 2.0;
    advs.push(`${allyProfile.championId} holds a slight waveclear advantage, granting faster level spikes and minion push tempo.`);
    disadvs.push(`${oppProfile.championId} takes longer to clear incoming minions, conceding slight lane tempo.`);
    counters.push(`${oppProfile.championId} can utilize auto-attack resets to match minion push speed.`);
  } else if (waveDiff === -1) {
    impact -= 2.0;
    disadvs.push(`${allyProfile.championId} has slightly slower waveclear, yielding early minion push tempo to ${oppProfile.championId}.`);
    advs.push(`${oppProfile.championId} commands slightly faster waveclear, dictating early level timing.`);
    counters.push(`${allyProfile.championId} can utilize auto-attack resets to match minion push speed.`);
  }

  // Priority difference
  const priorityDiff = ratingToLevel(allyProfile.lanePriority) - ratingToLevel(oppProfile.lanePriority);
  if (priorityDiff >= 2) {
    impact += 1.8;
    advs.push(`${allyProfile.championId} establishes superior lane priority for early river and jungle skirmishes.`);
  } else if (priorityDiff <= -2) {
    impact -= 1.8;
    disadvs.push(`${oppProfile.championId} commands superior lane priority for early river rotations.`);
  }

  // Early pressure posturing on even minion waves
  const pressureDiff = ratingToLevel(allyProfile.earlyPressure) - ratingToLevel(oppProfile.earlyPressure);
  if (waveDiff === 0 && Math.abs(pressureDiff) >= 2) {
    const pImpact = pressureDiff > 0 ? 1.8 : -1.8;
    impact += pImpact;
    if (pImpact > 0) {
      advs.push(`${allyProfile.championId} asserts dominant early lane pressure, posturing aggressively on contested minion waves.`);
    } else {
      disadvs.push(`${oppProfile.championId} asserts dominant early lane pressure, denying minion contestation.`);
    }
  }

  // Contextual Resource Management:
  if (allyProfile.resourceDependence === 'NONE' && oppProfile.resourceDependence === 'VERY_HIGH') {
    impact += 3.0;
    advs.push(`${allyProfile.championId}'s resourceless kit can outlast ${oppProfile.championId}'s heavy mana pool in sustained wave exchanges.`);
    counters.push(`${oppProfile.championId} must conserve mana for decisive trades rather than wave-clearing.`);
  } else if (allyProfile.resourceDependence === 'VERY_HIGH' && oppProfile.resourceDependence === 'NONE') {
    impact -= 3.0;
    disadvs.push(`${allyProfile.championId} is heavily mana-constrained while ${oppProfile.championId} has zero resource limitations.`);
    counters.push(`${allyProfile.championId} must prioritize mana-conservative last-hitting and back on item timings.`);
  }

  if (Math.abs(impact) < 1.0) {
    return null;
  }

  return {
    impact: Math.max(-14, Math.min(14, impact)),
    category: 'Wave Control & Resource Management',
    advantage: advs.length > 0 ? advs.join(' ') : undefined,
    disadvantage: disadvs.length > 0 ? disadvs.join(' ') : undefined,
    counterplay: counters.length > 0 ? counters.join(' ') : undefined
  };
}

/**
 * Evaluates contextual viability in a solo lane (TOP or MID).
 * Causal & contextual: checks whether a champion's kit fundamentally requires an attached host,
 * relies on ally-targeted mobility that is absent in solo lane, or lacks solo lane survivability
 * against active combatants capable of freeze denial and turret dive execution.
 * Completely general: zero hardcoded champion IDs or class whitelist strings.
 */
function evaluateContextualSoloViability(
  allyParticipant: LaneParticipant,
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppParticipant: LaneParticipant,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  const isSoloRole = allyParticipant.role === 'TOP' || allyParticipant.role === 'MID';
  if (!isSoloRole) return null;

  let impact = 0;
  const advs: string[] = [];
  const disadvs: string[] = [];
  const counters: string[] = [];

  // Factual kit properties: attached host dependency or isolated enchanter with no combat tools
  const allyIsAttachDependent = Boolean(
    allyCap?.utility.requiresAttachedHost ||
    (allyCap?.mobility.requiresAllyTarget && !allyCap?.mobility.hasBlinks) ||
    (allyCap?.utility.hasEnchanterSteroid && allyCap?.utility.lowMobilitySquishy && allyProfile.waveclear === 'NONE' && allyProfile.sideLanePressure === 'NONE')
  );
  const oppIsAttachDependent = Boolean(
    oppCap?.utility.requiresAttachedHost ||
    (oppCap?.mobility.requiresAllyTarget && !oppCap?.mobility.hasBlinks) ||
    (oppCap?.utility.hasEnchanterSteroid && oppCap?.utility.lowMobilitySquishy && oppProfile.waveclear === 'NONE' && oppProfile.sideLanePressure === 'NONE')
  );

  const oppCanExploitIsolation = ratingToLevel(oppProfile.allIn) >= 2 || ratingToLevel(oppProfile.earlyPower) >= 2 || ratingToLevel(oppProfile.waveclear) >= 2;
  const allyCanExploitIsolation = ratingToLevel(allyProfile.allIn) >= 2 || ratingToLevel(allyProfile.earlyPower) >= 2 || ratingToLevel(allyProfile.waveclear) >= 2;

  // 1. Core kit isolation and lack of host/ally in solo lane
  if (allyIsAttachDependent && !oppIsAttachDependent) {
    if (oppCanExploitIsolation) {
      impact -= 9.0;
      disadvs.push(`${allyProfile.championId}'s kit relies on an allied champion host or ally targets, leaving them dysfunctional in isolated solo lane combat.`);
      counters.push(`${allyProfile.championId} cannot lane solo against active combat champions without immense disadvantage.`);
    } else {
      // Opponent is not an aggressive diver (e.g. Sona, Soraka, Janna), but is fully autonomous/self-sufficient
      impact -= 6.0;
      disadvs.push(`${allyProfile.championId}'s dependence on an attached host leaves them without core abilities in 1v1 laning against ${oppProfile.championId}'s autonomous kit.`);
      advs.push(`${oppProfile.championId} operates with fully autonomous kit tools, freely zoning and trading against ${allyProfile.championId}'s host-less isolation.`);
      counters.push(`${allyProfile.championId} cannot contest neutral minion trades in isolation.`);
    }
  } else if (oppIsAttachDependent && !allyIsAttachDependent) {
    if (allyCanExploitIsolation) {
      impact += 9.0;
      advs.push(`${allyProfile.championId} fully exploits ${oppProfile.championId}'s lack of solo lane functionality.`);
    } else {
      impact += 6.0;
      advs.push(`${allyProfile.championId} operates with fully autonomous kit tools, freely zoning and trading against ${oppProfile.championId}'s host-less isolation.`);
      disadvs.push(`${oppProfile.championId}'s dependence on an attached host leaves them without core abilities in 1v1 laning.`);
      counters.push(`${oppProfile.championId} cannot contest neutral minion trades in isolation.`);
    }
  }

  // 2. Permanent Minion Freeze & Experience Starvation in Solo Lane
  if (allyProfile.waveclear === 'NONE' && allyProfile.sideLanePressure === 'NONE' && oppProfile.waveclear !== 'NONE') {
    if (ratingToLevel(oppProfile.allIn) >= 2) {
      impact -= 6.0;
      disadvs.push(`${oppProfile.championId} can permanently freeze minion waves, completely denying farm and experience to ${allyProfile.championId} with zero waveclear to break it.`);
      counters.push(`${allyProfile.championId} cannot break minion freezes alone and requires jungler assistance.`);
    } else {
      // Even without combatant all-in, having waveclear vs NONE enables slow push wave crash and zone control
      impact -= 3.5;
      disadvs.push(`${oppProfile.championId}'s minion waveclear enables slow pushing and wave crashes, forcing ${allyProfile.championId} under turret.`);
      advs.push(`${oppProfile.championId} dictates wave state against ${allyProfile.championId}'s zero wave interaction.`);
      counters.push(`${allyProfile.championId} struggles to farm under turret with low base stats and zero waveclear.`);
    }
  } else if (oppProfile.waveclear === 'NONE' && oppProfile.sideLanePressure === 'NONE' && allyProfile.waveclear !== 'NONE') {
    if (ratingToLevel(allyProfile.allIn) >= 2) {
      impact += 6.0;
      advs.push(`${allyProfile.championId} can freeze waves at will, completely starving ${oppProfile.championId} of gold and minion experience.`);
    } else {
      impact += 3.5;
      advs.push(`${allyProfile.championId}'s minion waveclear enables slow pushing and wave crashes, forcing ${oppProfile.championId} under turret.`);
      disadvs.push(`${allyProfile.championId} dictates wave state against ${oppProfile.championId}'s zero wave interaction.`);
      counters.push(`${oppProfile.championId} struggles to farm under turret with low base stats and zero waveclear.`);
    }
  }

  // 3. Repeatable Turret Dive Execution on Crashed Waves
  const allyIsDiveVulnerable = allyProfile.waveclear === 'NONE' && Boolean(allyCap?.utility.lowMobilitySquishy) && !hasDisengageOrPeelCapability(allyCap) && !allyCap?.defensive.hasInvulnerability && !allyCap?.defensive.hasSpellShield;
  const oppHasDiveTools = ratingToLevel(oppProfile.waveclear) >= 2 && (ratingToLevel(oppProfile.allIn) >= 3 || ratingToLevel(oppProfile.earlyPower) >= 3) && hasEngageOrPull(oppCap);

  const oppIsDiveVulnerable = oppProfile.waveclear === 'NONE' && Boolean(oppCap?.utility.lowMobilitySquishy) && !hasDisengageOrPeelCapability(oppCap) && !oppCap?.defensive.hasInvulnerability && !oppCap?.defensive.hasSpellShield;
  const allyHasDiveTools = ratingToLevel(allyProfile.waveclear) >= 2 && (ratingToLevel(allyProfile.allIn) >= 3 || ratingToLevel(allyProfile.earlyPower) >= 3) && hasEngageOrPull(allyCap);

  if (allyIsDiveVulnerable && oppHasDiveTools) {
    impact -= 6.5;
    disadvs.push(`Stacked minion wave crashes allow ${oppProfile.championId} to execute lethal, repeatable turret dives against ${allyProfile.championId}.`);
    counters.push(`${allyProfile.championId} must abandon tower plates when large waves crash.`);
  } else if (oppIsDiveVulnerable && allyHasDiveTools) {
    impact += 6.5;
    advs.push(`Stacked minion wave crashes enable ${allyProfile.championId} to execute lethal turret dives under ${oppProfile.championId}'s tower.`);
  }

  if (Math.abs(impact) < 1.0) return null;

  return {
    impact,
    category: 'Solo Lane Viability & Kit Isolation',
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

  if (combinedThreat >= 9 && combinedSustain <= 4) {
    return 'HIGH';
  }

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
 * Smooth Hermite Saturation Mapping from cumulative causal shift to Lane Value [0, 100].
 * 
 * Properties:
 * 1. Strict mathematical anti-symmetry: f(-x) == -f(x), guaranteeing fwd + rev === 100 exactly.
 * 2. C^1 smooth everywhere: cubic Hermite transition smoothly meets saturation with zero derivative (g'(1) = 0).
 * 3. Reaches full spectrum [0, 100]: values 0 and 100 are fully legitimate and reachable when
 *    multi-system evidence converges beyond the decisive collapse threshold (saturationThreshold).
 * 4. Zero artificial clamping: NO Math.max(5, ...) or Math.min(95, ...).
 * 5. Monotonic & causal: proportional response across neutral, favorable, dominant, and collapse tiers.
 */
export function mapShiftToLaneValue(totalShift: number, saturationThreshold = 36.0): number {
  if (totalShift === 0) return 50;

  const u = Math.max(-1.0, Math.min(1.0, totalShift / saturationThreshold));
  const g = 1.5 * u - 0.5 * Math.pow(u, 3);
  const dampenedShift = g * 50.0;
  const shift = symmetricRound(dampenedShift);

  return Math.max(0, Math.min(100, 50 + shift));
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
  const allyCapRaw = getChampionCapabilities(ally.championId);
  const oppCapRaw = getChampionCapabilities(opponent.championId);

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

  const isAllySolo = ally.role === 'TOP' || ally.role === 'MID';
  const isOppSolo = opponent.role === 'TOP' || opponent.role === 'MID';

  // Contextual capability adaptation: ally-targeted mobility cannot be executed in solo isolation
  const allyCap: ChampionCapabilities | null = allyCapRaw ? {
    ...allyCapRaw,
    mobility: {
      ...allyCapRaw.mobility,
      hasDashes: (isAllySolo && allyCapRaw.mobility.requiresAllyTarget && !allyCapRaw.mobility.hasBlinks) ? false : allyCapRaw.mobility.hasDashes
    }
  } : null;

  const oppCap: ChampionCapabilities | null = oppCapRaw ? {
    ...oppCapRaw,
    mobility: {
      ...oppCapRaw.mobility,
      hasDashes: (isOppSolo && oppCapRaw.mobility.requiresAllyTarget && !oppCapRaw.mobility.hasBlinks) ? false : oppCapRaw.mobility.hasDashes
    }
  } : null;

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

  // 5. Contextual Solo Viability & Kit Isolation
  const viabilityFactor = evaluateContextualSoloViability(ally, allyProfile, allyCap, opponent, oppProfile, oppCap);
  if (viabilityFactor) factors.push(viabilityFactor);

  // Accumulate causal impacts
  for (const factor of factors) {
    totalShift += factor.impact;
  }

  // Smooth Hermite saturation mapping allowing full [0, 100] range when evidence converges
  const finalLaneValue = mapShiftToLaneValue(totalShift, 36.0);

  // Categorize verdict
  let verdict: LaneVerdict = 'NEUTRAL';
  if (finalLaneValue >= 62) verdict = 'FAVORABLE';
  else if (finalLaneValue >= 54) verdict = 'SLIGHTLY_FAVORABLE';
  else if (finalLaneValue <= 38) verdict = 'UNFAVORABLE';
  else if (finalLaneValue <= 46) verdict = 'SLIGHTLY_UNFAVORABLE';

  const volatility = calculateLaneVolatility(allyProfile, oppProfile, allyCap, oppCap);

  // Aggregate descriptive findings
  const keyFactors = factors.length > 0
    ? factors.map(f => f.category)
    : ['Mutual Kit Parity & Tool Neutralization'];
  const advantages = factors.map(f => f.advantage).filter((x): x is string => Boolean(x));
  const disadvantages = factors.map(f => f.disadvantage).filter((x): x is string => Boolean(x));
  const counterplay = factors.map(f => f.counterplay).filter((x): x is string => Boolean(x));
  if (counterplay.length === 0) {
    counterplay.push('Both champions possess symmetrical trade tools and wave tempo; maintain wave positioning and contest minion last-hits on cooldown windows.');
  }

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
 * Identifies if a support poses an active engage, hook, or dive threat in lane.
 * Evaluates factual capabilities: hooks, knockups/AOE initiation with kill commitment.
 */
function isEngageThreatSupport(cap: ChampionCapabilities | null, prof: ChampionLaneProfile): boolean {
  if (!cap) return false;
  if (cap.crowdControl.hasHook) return true;
  // Wardens and defensive peel supports (e.g. Tahm Kench with ally rescue, Braum, Taric) are not primary lane engagers
  if (cap.crowdControl.hasDisengagePeel && !cap.offensive.hasAOEInitiation) return false;
  if (cap.defensive.hasAllyRescue && !cap.offensive.hasAOEInitiation) return false;

  const hasEngageTool = (cap.crowdControl.hasKnockup && cap.mobility.dashIntensity === 'HIGH') || 
    cap.offensive.hasAOEInitiation || 
    (cap.crowdControl.hasPointAndClickCC && cap.isMelee && cap.mobility.dashIntensity === 'HIGH');
  const hasKillCommitment = ratingToLevel(prof.allIn) >= 3 || ratingToLevel(prof.earlyPressure) >= 3;
  return Boolean(hasEngageTool && hasKillCommitment);
}

/**
 * Identifies if a support is a true long-range harass/siege enchanter or mage.
 * Must possess genuine ranged poke capabilities or long effective range.
 */
function isTrueRangedHarassSupport(cap: ChampionCapabilities | null, prof: ChampionLaneProfile): boolean {
  if (!cap || cap.isMelee || cap.attackRange < 450) return false;
  if (ratingToLevel(prof.poke) >= 2) return true;
  if (prof.effectiveRange === 'LONG' || prof.effectiveRange === 'EXTREME') return true;
  if (ratingToLevel(prof.earlyPressure) >= 3 && cap.attackRange >= 525) return true;
  return false;
}

/**
 * Evaluates target vulnerability to engage CC and all-in initiation.
 * Distinguishes durable juggernauts/tanks from mobile carries and fragile squishies.
 */
function evaluateDuoTargetVulnerability(
  cap: ChampionCapabilities | null,
  prof: ChampionLaneProfile
): number {
  if (!cap) return 0.70;
  if (cap.isMelee && (cap.utility.inflatedResistancesTank || ratingToLevel(prof.allIn) >= 3 || ratingToLevel(prof.earlyPower) >= 3)) {
    return 0.30;
  }
  if (cap.mobility.hasBlinks || cap.mobility.dashIntensity === 'HIGH') {
    return 0.45;
  }
  if (cap.mobility.hasDashes && !cap.utility.lowMobilitySquishy && cap.attackRange >= 500) {
    return 0.60;
  }
  return 1.0;
}

/**
 * Contextual follow-up capacity of an ADC on support initiation.
 * Evaluates delivery reach, burst damage, sustained DPS, and CC chaining.
 */
function calculateContextualAdcFollowUp(
  cap: ChampionCapabilities | null,
  prof: ChampionLaneProfile,
  initiatorCap: ChampionCapabilities | null
): { factor: number; reason: string } {
  if (!cap) return { factor: 0.5, reason: 'Standard baseline conversion' };

  let score = 0;
  const reasons: string[] = [];

  const isHookInitiation = Boolean(initiatorCap?.crowdControl.hasHook);
  if (isHookInitiation) {
    if (cap.isMelee) {
      score += 0.35;
      reasons.push('Instant melee hook delivery access');
    } else {
      score += 0.25;
      reasons.push('Hook delivery access');
    }
  } else if (cap.mobility.dashIntensity === 'HIGH' || cap.mobility.hasBlinks) {
    score += 0.25;
    reasons.push('Gap-close burst dive');
  } else if (cap.attackRange >= 600) {
    score += 0.20;
    reasons.push('Safe long-range reach');
  } else if (!cap.isMelee) {
    score += 0.10;
    reasons.push('Standard ranged reach');
  } else {
    score += 0.05;
  }

  const earlyPowerLvl = ratingToLevel(prof.earlyPower);
  const allInLvl = ratingToLevel(prof.allIn);
  if (earlyPowerLvl >= 4 || allInLvl >= 4) {
    score += 0.40;
    reasons.push('Lethal duel burst');
  } else if (earlyPowerLvl >= 3 || allInLvl >= 3) {
    score += 0.25;
    reasons.push('Strong trading burst');
  } else if (earlyPowerLvl >= 2) {
    score += 0.15;
    reasons.push('Moderate trade output');
  } else {
    score += 0.05;
    reasons.push('Negligible early trade output');
  }

  if (cap.offensive.isAutoAttackReliant) {
    score += 0.15;
    reasons.push('Reliable sustained DPS');
  }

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

  // Non-combat carry check (e.g. passive enchanter in ADC role)
  if (earlyPowerLvl <= 1 && allInLvl <= 1 && !cap.offensive.isAutoAttackReliant) {
    return { factor: 0.08, reason: 'Negligible burst follow-up' };
  }

  const factor = Math.min(1.0, Math.max(0.15, score));
  return { factor, reason: reasons.join(', ') };
}

/**
 * Contextual Enchanter Steroid synergy.
 * Evaluates how effectively an ADC leverages attack enhancements (multi-hits, attack speed, mobility).
 */
function calculateSteroidSynergyFactor(cap: ChampionCapabilities | null, prof: ChampionLaneProfile): number {
  if (!cap) return 0;
  if (!cap.offensive.isAutoAttackReliant && cap.mobility.dashIntensity !== 'HIGH') {
    return 0;
  }
  if (cap.mobility.dashIntensity === 'HIGH' && cap.offensive.isAutoAttackReliant) {
    return 1.0;
  }
  if (cap.offensive.isAutoAttackReliant) {
    if (cap.mobility.hasDashes || cap.attackRange <= 525) {
      return 0.85;
    }
    if (cap.attackRange >= 600) {
      return 0.75;
    }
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
  category: 'SPACING_ATTRITION' | 'ENGAGE_ALL_IN' | 'STEROID_AMPLIFICATION' | 'MECHANICAL_NULLIFICATION' | 'WAVE_TEMPO' | 'ROLE_VIABILITY' | 'EARLY_BURST_TEMPO' | 'SUSTAIN_ATTRITION';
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
 * 1. Spacing & Ranged Harass (Duo Reach vs Engage Threat vs Sustain Mitigation)
 * 2. Engage Initiation & Execution (CC ↔ Target Vulnerability ↔ ADC Follow-Up vs Peel/SpellShield/Counter-Hazard)
 * 3. Enchanter Steroid Combat Amplification (Buff Multipliers vs Attack Delivery Cadence)
 * 4. Direct Mechanical Kit Nullifications (Shield Shatter, AA Immunity, Projectile Walls vs Ults)
 * 5. Emergent Wave Crash / Freeze Tempo (Guarded against double-counting with spacing)
 * 6. Melee Juggernaut Stat-Check Supremacy vs Non-Carries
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
  const allySuppRange = allySuppCap?.attackRange ?? (allySuppCap?.isMelee ? 150 : 500);
  const oppSuppRange = oppSuppCap?.attackRange ?? (oppSuppCap?.isMelee ? 150 : 500);

  const allySuppIsHarass = isTrueRangedHarassSupport(allySuppCap, allySuppProf);
  const oppSuppIsHarass = isTrueRangedHarassSupport(oppSuppCap, oppSuppProf);
  const allySuppIsEngage = isEngageThreatSupport(allySuppCap, allySuppProf);
  const oppSuppIsEngage = isEngageThreatSupport(oppSuppCap, oppSuppProf);

  const allyHasPeel = Boolean(
    allySuppCap?.crowdControl.hasDisengagePeel ||
    allySuppCap?.crowdControl.createsAntiDashZone ||
    allySuppCap?.defensive.hasProjectileWall ||
    allyAdcCap?.crowdControl.hasDisengagePeel ||
    (allySuppCap?.isMelee && allySuppCap?.crowdControl.hasPointAndClickCC)
  );
  const oppHasPeel = Boolean(
    oppSuppCap?.crowdControl.hasDisengagePeel ||
    oppSuppCap?.crowdControl.createsAntiDashZone ||
    oppSuppCap?.defensive.hasProjectileWall ||
    oppAdcCap?.crowdControl.hasDisengagePeel ||
    (oppSuppCap?.isMelee && oppSuppCap?.crowdControl.hasPointAndClickCC)
  );

  const allyTrueSustain = Math.max(ratingToLevel(allyAdcProf.laneSustain), ratingToLevel(allySuppProf.laneSustain));
  const oppTrueSustain = Math.max(ratingToLevel(oppAdcProf.laneSustain), ratingToLevel(oppSuppProf.laneSustain));

  const allyHasSpellShield = Boolean(allySuppCap?.defensive.hasSpellShield || allyAdcCap?.defensive.hasSpellShield);
  const oppHasSpellShield = Boolean(oppSuppCap?.defensive.hasSpellShield || oppAdcCap?.defensive.hasSpellShield);

  const allyHasPointAndClickPeel = Boolean(allySuppCap?.crowdControl.hasPointAndClickCC);
  const oppHasPointAndClickPeel = Boolean(oppSuppCap?.crowdControl.hasPointAndClickCC);

  // Target vulnerability to all-in engagement
  const isAllyAdcCounterHazard = Boolean(
    allyAdcCap?.isMelee &&
    (ratingToLevel(allyAdcProf.allIn) >= 3 || ratingToLevel(allyAdcProf.earlyPower) >= 3 || allyAdcCap?.utility.inflatedResistancesTank)
  );
  const isOppAdcCounterHazard = Boolean(
    oppAdcCap?.isMelee &&
    (ratingToLevel(oppAdcProf.allIn) >= 3 || ratingToLevel(oppAdcProf.earlyPower) >= 3 || oppAdcCap?.utility.inflatedResistancesTank)
  );

  const allyAdcVuln = evaluateDuoTargetVulnerability(allyAdcCap, allyAdcProf);
  const oppAdcVuln = evaluateDuoTargetVulnerability(oppAdcCap, oppAdcProf);
  const allySuppVuln = evaluateDuoTargetVulnerability(allySuppCap, allySuppProf);
  const oppSuppVuln = evaluateDuoTargetVulnerability(oppSuppCap, oppSuppProf);

  const allyTargetVuln = Math.max(allyAdcVuln, allySuppVuln);
  const oppTargetVuln = Math.max(oppAdcVuln, oppSuppVuln);

  const allyFollowUp = calculateContextualAdcFollowUp(allyAdcCap, allyAdcProf, allySuppCap);
  const oppFollowUp = calculateContextualAdcFollowUp(oppAdcCap, oppAdcProf, oppSuppCap);

  // =========================================================================
  // 1. SPACING & RANGED ATTRITION (Strictly Anti-Symmetric)
  // Evaluates reach, poke frequency, engage deterrence, and sustain recovery.
  // =========================================================================
  const allyAdcIsRanged = Boolean(!allyAdcCap?.isMelee && allyAdcRange >= 450);
  const oppAdcIsRanged = Boolean(!oppAdcCap?.isMelee && oppAdcRange >= 450);
  const allySuppIsRanged = Boolean(!allySuppCap?.isMelee && allySuppRange >= 450);
  const oppSuppIsRanged = Boolean(!oppSuppCap?.isMelee && oppSuppRange >= 450);

  const allyDoubleMelee = Boolean(allyAdcCap?.isMelee && (allySuppCap?.isMelee || allySuppRange <= 250));
  const oppDoubleMelee = Boolean(oppAdcCap?.isMelee && (oppSuppCap?.isMelee || oppSuppRange <= 250));

  const allyDoubleRanged = allyAdcIsRanged && allySuppIsRanged;
  const oppDoubleRanged = oppAdcIsRanged && oppSuppIsRanged;

  const allyHasHarassReach = (allyAdcIsRanged && (ratingToLevel(allyAdcProf.poke) >= 2 || allyAdcCap?.offensive.isAutoAttackReliant || ratingToLevel(allyAdcProf.earlyPower) >= 2)) || allySuppIsHarass;
  const oppHasHarassReach = (oppAdcIsRanged && (ratingToLevel(oppAdcProf.poke) >= 2 || oppAdcCap?.offensive.isAutoAttackReliant || ratingToLevel(oppAdcProf.earlyPower) >= 2)) || oppSuppIsHarass;

  let rawSpacingShift = 0;

  if (allyDoubleRanged && oppDoubleMelee && allyHasHarassReach) {
    if (oppSuppIsEngage) {
      if (allyHasPeel || Boolean(allyAdcCap?.mobility.hasBlinks)) {
        rawSpacingShift += 6.5;
      } else {
        rawSpacingShift += 2.5;
      }
    } else {
      rawSpacingShift += 12.0;
    }
  } else if (oppDoubleRanged && allyDoubleMelee && oppHasHarassReach) {
    if (allySuppIsEngage) {
      if (oppHasPeel || Boolean(oppAdcCap?.mobility.hasBlinks)) {
        rawSpacingShift -= 6.5;
      } else {
        rawSpacingShift -= 2.5;
      }
    } else {
      rawSpacingShift -= 12.0;
    }
  } else {
    const rawRangeDiff = allyAdcRange - oppAdcRange;
    let allySpacingSafety = 1.0;
    let oppSpacingSafety = 1.0;

    if (oppSuppIsEngage && !allyHasPeel && !allyAdcCap?.mobility.hasDashes) {
      allySpacingSafety = 0.35;
    } else if (allySuppIsHarass && !oppSuppIsHarass) {
      allySpacingSafety = 1.25;
    }

    if (allySuppIsEngage && !oppHasPeel && !oppAdcCap?.mobility.hasDashes) {
      oppSpacingSafety = 0.35;
    } else if (oppSuppIsHarass && !allySuppIsHarass) {
      oppSpacingSafety = 1.25;
    }

    if (rawRangeDiff > 0 && allyHasHarassReach) {
      if (rawRangeDiff >= 100) rawSpacingShift += 3.5 * allySpacingSafety;
      else if (rawRangeDiff >= 50) rawSpacingShift += 1.5 * allySpacingSafety;
    } else if (rawRangeDiff < 0 && oppHasHarassReach) {
      if (rawRangeDiff <= -100) rawSpacingShift -= 3.5 * oppSpacingSafety;
      else if (rawRangeDiff <= -50) rawSpacingShift -= 1.5 * oppSpacingSafety;
    }

    if (allyDoubleRanged && allyHasHarassReach && !oppSuppIsRanged) {
      if (oppSuppIsEngage) {
        if (oppFollowUp.factor <= 0.35) rawSpacingShift += 4.5;
        else if (allyHasPeel || Boolean(allyAdcCap?.mobility.hasBlinks)) rawSpacingShift += 3.5;
        else rawSpacingShift += 1.0;
      } else {
        rawSpacingShift += 4.5;
      }
    } else if (oppDoubleRanged && oppHasHarassReach && !allySuppIsRanged) {
      if (allySuppIsEngage) {
        if (allyFollowUp.factor <= 0.35) rawSpacingShift -= 4.5;
        else if (oppHasPeel || Boolean(oppAdcCap?.mobility.hasBlinks)) rawSpacingShift -= 3.5;
        else rawSpacingShift -= 1.0;
      } else {
        rawSpacingShift -= 4.5;
      }
    }

    const allyDuoPoke = ratingToLevel(allyAdcProf.poke) + ratingToLevel(allySuppProf.poke);
    const oppDuoPoke = ratingToLevel(oppAdcProf.poke) + ratingToLevel(oppSuppProf.poke);
    const pokeDiff = allyDuoPoke - oppDuoPoke;
    if (Math.abs(pokeDiff) >= 2 && Math.abs(rawSpacingShift) < 3.0) {
      rawSpacingShift += pokeDiff * 1.2;
    }
  }

  // Modulate spacing shift with true sustain recovery
  if (rawSpacingShift > 0 && oppTrueSustain >= 2) {
    rawSpacingShift *= 0.65;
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
        ? `${allyAdc.championId} and ${allySupp.championId} establish superior attack reach and zone presence, creating favorable poke windows while controlling trading distance.`
        : `${oppAdc.championId} and ${oppSupp.championId} out-range and pressure the allied duo, creating asymmetric trade windows.`,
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
  // 2. ENGAGE INITIATION & ALL-IN EXECUTION
  // Evaluates initiator CC ↔ target vulnerability ↔ follow-up vs peel / defensive shields.
  // =========================================================================
  if (allySuppIsEngage) {
    const isHook = Boolean(allySuppCap?.crowdControl.hasHook);
    const oppHasProjectileBlock = Boolean(oppSuppCap?.defensive.hasProjectileWall || oppAdcCap?.defensive.hasProjectileWall);

    if (oppHasSpellShield) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'ALLY_ENGAGE_SPELL_SHIELDED',
        sourceKit: oppSupp.championId,
        targetKit: allySupp.championId,
        causalEvent: `${oppSupp.championId}'s spell shield absorbs ${allySupp.championId}'s primary crowd control engage.`,
        counterplay: `${allySupp.championId} must bait out the spell shield with secondary abilities before committing key initiations.`,
        netShift: -5.0,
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
        netShift: -4.0,
        keyFactor: 'Projectile Barrier Block',
        disadvantage: `Enemy projectile barrier intercepts ${allySupp.championId}'s hook.`
      });
    } else if (!isHook && oppHasPointAndClickPeel && (allyAdcCap?.mobility.hasDashes || allyAdcCap?.isMelee)) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'ALLY_ENGAGE_POINT_CLICK_PEEL',
        sourceKit: oppSupp.championId,
        targetKit: allyAdc.championId,
        causalEvent: `${oppSupp.championId}'s targeted crowd control halts ${allyAdc.championId}'s dive follow-up.`,
        counterplay: `${allyAdc.championId} must wait for ${oppSupp.championId} to burn defensive crowd control before dashing in.`,
        netShift: -3.5,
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
        netShift: -2.5,
        keyFactor: 'Disengage Negation of All-In',
        disadvantage: `${oppSupp.championId}'s peel tools reset ${allySupp.championId}'s initiation.`
      });
    } else if (isOppAdcCounterHazard && !isHook) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'ALLY_ENGAGE_INTO_JUGGERNAUT_HAZARD',
        sourceKit: oppAdc.championId,
        targetKit: allySupp.championId,
        causalEvent: `Engaging onto ${oppAdc.championId} initiates close combat against a resilient melee combatant, favoring the opposing duo in extended trading.`,
        counterplay: `${allySupp.championId} should avoid diving onto high-durability melee carries without significant health advantages.`,
        netShift: -4.0,
        keyFactor: 'Counter-Engage Hazard',
        disadvantage: `Diving ${oppAdc.championId} triggers dangerous close-quarters retaliatory trades.`
      });
    } else {
      let engageLethality = isHook ? 13.5 : 11.0;
      if (isHook && oppHasPeel) engageLethality *= 0.85;
      const engageVal = engageLethality * allyFollowUp.factor * oppTargetVuln;
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'ALLY_ENGAGE_CONVERTED',
        sourceKit: `${allySupp.championId} + ${allyAdc.championId}`,
        targetKit: `${oppAdc.championId} + ${oppSupp.championId}`,
        causalEvent: `${allySupp.championId}'s hard engage directly threatens vulnerable enemy targets, enabling ${allyAdc.championId}'s follow-up (${allyFollowUp.reason}) to create lethal burst threat.`,
        counterplay: `${oppAdc.championId} and ${oppSupp.championId} must maintain strict wave positioning behind allied minions.`,
        netShift: engageVal,
        keyFactor: engageVal >= 4.0 ? 'Lethal All-In Conversion' : undefined,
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
        causalEvent: `${allySupp.championId}'s spell shield absorbs ${oppSupp.championId}'s crowd control engage.`,
        counterplay: `${oppSupp.championId} must bait out ${allySupp.championId}'s spell shield before committing key initiations.`,
        netShift: 5.0,
        keyFactor: 'Spell Shield Defense Against Engage',
        advantage: `${allySupp.championId}'s spell shield reliably negates ${oppSupp.championId}'s engage.`
      });
    } else if (isHook && allyHasProjectileBlock) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'OPP_HOOK_WALL_BLOCKED',
        sourceKit: allySupp.championId,
        targetKit: oppSupp.championId,
        causalEvent: `Allied projectile barrier intercepts and destroys ${oppSupp.championId}'s hook mid-flight.`,
        counterplay: `${oppSupp.championId} must wait out the projectile barrier or find orthogonal hook angles.`,
        netShift: 4.0,
        keyFactor: 'Projectile Barrier Defense',
        advantage: `Allied projectile barrier intercepts ${oppSupp.championId}'s hook.`
      });
    } else if (!isHook && allyHasPointAndClickPeel && (oppAdcCap?.mobility.hasDashes || oppAdcCap?.isMelee)) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'OPP_ENGAGE_POINT_CLICK_PEEL',
        sourceKit: allySupp.championId,
        targetKit: oppAdc.championId,
        causalEvent: `${allySupp.championId}'s targeted crowd control shuts down ${oppAdc.championId}'s dive follow-up.`,
        counterplay: `${oppAdc.championId} must avoid diving into ${allySupp.championId}'s targeted crowd control.`,
        netShift: 3.5,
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
        netShift: 2.5,
        keyFactor: 'Effective Disengage Against Enemy Hooks/Dives',
        advantage: `${allySupp.championId}'s defensive tools reliably interrupt enemy engage.`
      });
    } else if (isAllyAdcCounterHazard && !isHook) {
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'OPP_ENGAGE_INTO_JUGGERNAUT_HAZARD',
        sourceKit: allyAdc.championId,
        targetKit: oppSupp.championId,
        causalEvent: `Enemy engage onto ${allyAdc.championId} initiates close combat against a resilient melee combatant, favoring the allied duo in extended trading.`,
        counterplay: `${oppSupp.championId} should avoid diving onto high-durability melee carries without significant health advantages.`,
        netShift: 4.0,
        keyFactor: 'Counter-Engage Hazard',
        advantage: `Enemy diving ${allyAdc.championId} triggers dangerous close-quarters retaliatory trades.`
      });
    } else {
      let engageLethality = isHook ? 13.5 : 11.0;
      if (isHook && allyHasPeel) engageLethality *= 0.85;
      const engageVal = engageLethality * oppFollowUp.factor * allyTargetVuln;
      ledger.recordInteraction({
        category: 'ENGAGE_ALL_IN',
        interactionId: 'OPP_ENGAGE_CONVERTED',
        sourceKit: `${oppSupp.championId} + ${oppAdc.championId}`,
        targetKit: `${allyAdc.championId} + ${allySupp.championId}`,
        causalEvent: `${oppSupp.championId}'s hard engage directly threatens allied positioning, allowing ${oppAdc.championId}'s follow-up (${oppFollowUp.reason}) to create lethal burst threat.`,
        counterplay: `${allyAdc.championId} must play defensively behind the minion wave and avoid face-checking unwarded bushes.`,
        netShift: -engageVal,
        keyFactor: engageVal >= 4.0 ? 'Vulnerability to Enemy Kill Lane' : undefined,
        disadvantage: `${oppSupp.championId}'s initiation threatens lethal burst paired with ${oppAdc.championId}'s follow-up.`
      });
    }
  }

  // =========================================================================
  // 3. ENCHANTER STEROID COMBAT AMPLIFICATION
  // =========================================================================
  const allySteroidFactor = allySuppCap?.utility.hasEnchanterSteroid ? calculateSteroidSynergyFactor(allyAdcCap, allyAdcProf) : 0;
  const oppSteroidFactor = oppSuppCap?.utility.hasEnchanterSteroid ? calculateSteroidSynergyFactor(oppAdcCap, oppAdcProf) : 0;

  if (allySteroidFactor > 0 || oppSteroidFactor > 0) {
    const steroidShift = 4.5 * (allySteroidFactor - oppSteroidFactor);
    if (Math.abs(steroidShift) >= 0.5) {
      const favorsAlly = steroidShift > 0;
      ledger.recordInteraction({
        category: 'STEROID_AMPLIFICATION',
        interactionId: 'ENCHANTER_STEROID_COMBAT',
        sourceKit: favorsAlly ? `${allySupp.championId} + ${allyAdc.championId}` : `${oppSupp.championId} + ${oppAdc.championId}`,
        targetKit: favorsAlly ? `${oppAdc.championId} + ${oppSupp.championId}` : `${allyAdc.championId} + ${allySupp.championId}`,
        causalEvent: favorsAlly
          ? `${allySupp.championId}'s enchanter enhancements amplify ${allyAdc.championId}'s basic attack trades and burst potential.`
          : `${oppSupp.championId}'s enchanter enhancements amplify ${oppAdc.championId}'s basic attack trading burst.`,
        counterplay: favorsAlly
          ? `${oppAdc.championId} and ${oppSupp.championId} must disengage when ${allyAdc.championId} activates empowered attack buffs.`
          : `${allyAdc.championId} must avoid extended trades against steroid-empowered auto-attacks.`,
        netShift: steroidShift,
        keyFactor: favorsAlly ? 'Empowered Attack Trade Synergy' : 'Opposing Enchanter Trade Amplification',
        advantage: favorsAlly ? `${allySupp.championId}'s steroid buffs amplify ${allyAdc.championId}'s damage.` : undefined,
        disadvantage: !favorsAlly ? `${oppSupp.championId}'s steroid buffs amplify ${oppAdc.championId}'s damage.` : undefined
      });
    }
  }

  // =========================================================================
  // 3b. EARLY TRADING BURST & DUO COMBAT POWER ASYMMETRY
  // Evaluates short trade burst disparity between carries and lane-dominant supports.
  // =========================================================================
  const allyEarlyPower = ratingToLevel(allyAdcProf.earlyPower) + ratingToLevel(allySuppProf.earlyPower);
  const oppEarlyPower = ratingToLevel(oppAdcProf.earlyPower) + ratingToLevel(oppSuppProf.earlyPower);
  const earlyPowerDiff = allyEarlyPower - oppEarlyPower;

  if (Math.abs(earlyPowerDiff) >= 2) {
    const burstShift = earlyPowerDiff * 1.4;
    const favorsAlly = burstShift > 0;
    ledger.recordInteraction({
      category: 'EARLY_BURST_TEMPO',
      interactionId: favorsAlly ? 'ALLY_EARLY_BURST_ADVANTAGE' : 'OPP_EARLY_BURST_ADVANTAGE',
      sourceKit: favorsAlly ? `${allyAdc.championId} + ${allySupp.championId}` : `${oppAdc.championId} + ${oppSupp.championId}`,
      targetKit: favorsAlly ? `${oppAdc.championId} + ${oppSupp.championId}` : `${allyAdc.championId} + ${allySupp.championId}`,
      causalEvent: favorsAlly
        ? `${allyAdc.championId} + ${allySupp.championId} command superior early trading power and burst damage, winning short trade exchanges in early wave states.`
        : `${oppAdc.championId} + ${oppSupp.championId} possess superior early trade burst, forcing defensive spacing.`,
      counterplay: favorsAlly
        ? `${oppAdc.championId} and ${oppSupp.championId} must concede short trades and scale toward their mid-game power spikes.`
        : `${allyAdc.championId} must avoid trading health in early levels and farm conservatively.`,
      netShift: burstShift,
      keyFactor: favorsAlly ? 'Early Trade Burst Dominance' : 'Opposing Early Trade Burst',
      advantage: favorsAlly ? `${allyAdc.championId} + ${allySupp.championId} win short trade exchanges via superior early burst.` : undefined,
      disadvantage: !favorsAlly ? `${oppAdc.championId} + ${oppSupp.championId} command superior early trade burst.` : undefined
    });
  }

  // =========================================================================
  // 3c. SUSTAIN & SHIELD ATTRITION IN EXTENDED LANING
  // Evaluates recovery disparity between sustain/shield duos vs non-sustain duos.
  // =========================================================================
  const allySustainTotal = ratingToLevel(allySuppProf.laneSustain) + ratingToLevel(allySuppProf.laneNeutralization) * 0.5 + ratingToLevel(allyAdcProf.laneSustain) * 0.5;
  const oppSustainTotal = ratingToLevel(oppSuppProf.laneSustain) + ratingToLevel(oppSuppProf.laneNeutralization) * 0.5 + ratingToLevel(oppAdcProf.laneSustain) * 0.5;
  const sustainDiff = allySustainTotal - oppSustainTotal;

  if (Math.abs(sustainDiff) >= 1.5 && Math.abs(rawSpacingShift) < 4.0) {
    const sustainShift = sustainDiff * 1.2;
    const favorsAlly = sustainShift > 0;
    ledger.recordInteraction({
      category: 'SUSTAIN_ATTRITION',
      interactionId: favorsAlly ? 'ALLY_SUSTAIN_ATTRITION_ADVANTAGE' : 'OPP_SUSTAIN_ATTRITION_ADVANTAGE',
      sourceKit: favorsAlly ? `${allySupp.championId}` : `${oppSupp.championId}`,
      targetKit: favorsAlly ? `${oppAdc.championId} + ${oppSupp.championId}` : `${allyAdc.championId} + ${allySupp.championId}`,
      causalEvent: favorsAlly
        ? `${allySupp.championId}'s active sustain and neutralization absorb trade damage over time, winning the resource war of attrition.`
        : `${oppSupp.championId}'s active sustain recovers chip damage, outlasting allied resources.`,
      counterplay: favorsAlly
        ? `${oppAdc.championId} must look for all-in commit windows rather than attrition trades.`
        : `${allyAdc.championId} must seek decisive all-in angles before being whittled down.`,
      netShift: sustainShift,
      keyFactor: favorsAlly ? 'Sustain & Shield War of Attrition' : 'Opposing Sustain Recovery',
      advantage: favorsAlly ? `${allySupp.championId}'s sustain absorbs trade damage over time.` : undefined,
      disadvantage: !favorsAlly ? `${oppSupp.championId}'s sustain outlasts allied health resources.` : undefined
    });
  }

  // =========================================================================
  // 4. DIRECT MECHANICAL KIT NULLIFICATIONS
  // =========================================================================
  if (allySuppCap?.offensive.hasShieldBreak && (oppSuppCap?.utility.hasEnchanterSteroid || oppSuppCap?.defensive.hasPassiveShield)) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'ALLY_SHIELD_BREAK',
      sourceKit: allySupp.championId,
      targetKit: oppSupp.championId,
      causalEvent: `${allySupp.championId}'s shield-breaking mechanics shatter ${oppSupp.championId}'s defensive barriers during combat.`,
      counterplay: `${oppSupp.championId} must withhold shields until after shield-breaking cooldowns are expended.`,
      netShift: 3.5,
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
      netShift: -3.5,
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
      netShift: 3.0,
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
      netShift: -3.0,
      keyFactor: 'Opposing Basic Attack Negation',
      disadvantage: `${oppSupp.championId}'s protection zone shuts down allied auto-attacks.`
    });
  }

  // Projectile barrier blocking projectile ultimate
  if (allySuppCap?.defensive.hasProjectileWall && oppAdcCap?.offensive.hasMajorProjectileUlt) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'ALLY_WALL_NULLIFIES_ULT',
      sourceKit: allySupp.championId,
      targetKit: oppAdc.championId,
      causalEvent: `${allySupp.championId}'s projectile barrier intercepts and eliminates ${oppAdc.championId}'s projectile ultimate.`,
      counterplay: `${oppAdc.championId} must hold key ultimate abilities until the projectile barrier expires.`,
      netShift: 3.5,
      keyFactor: 'Projectile Ultimate Interception',
      advantage: `${allySupp.championId}'s projectile wall intercepts ${oppAdc.championId}'s ultimate.`
    });
  }
  if (oppSuppCap?.defensive.hasProjectileWall && allyAdcCap?.offensive.hasMajorProjectileUlt) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'OPP_WALL_NULLIFIES_ULT',
      sourceKit: oppSupp.championId,
      targetKit: allyAdc.championId,
      causalEvent: `${oppSupp.championId}'s projectile barrier intercepts and eliminates ${allyAdc.championId}'s projectile ultimate.`,
      counterplay: `${allyAdc.championId} must hold key ultimate abilities until the projectile barrier expires.`,
      netShift: -3.5,
      keyFactor: 'Opposing Projectile Ultimate Block',
      disadvantage: `${oppSupp.championId}'s projectile barrier intercepts ${allyAdc.championId}'s ultimate.`
    });
  }

  // Point-and-Click Crowd Control / Targeted Disarm vs Auto-Attack Reliant ADC
  if (allySuppCap?.crowdControl.hasPointAndClickCC && oppAdcCap?.offensive.isAutoAttackReliant) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'ALLY_POINT_CLICK_DISARM',
      sourceKit: allySupp.championId,
      targetKit: oppAdc.championId,
      causalEvent: `${allySupp.championId}'s targeted crowd control directly shuts down ${oppAdc.championId}'s basic attack trading windows.`,
      counterplay: `${oppAdc.championId} must wait out ${allySupp.championId}'s targeted crowd control before stepping up to trade.`,
      netShift: 2.5,
      keyFactor: 'Targeted Crowd Control Trade Disarm',
      advantage: `${allySupp.championId}'s targeted crowd control neutralizes ${oppAdc.championId}'s basic attack trades.`
    });
  }
  if (oppSuppCap?.crowdControl.hasPointAndClickCC && allyAdcCap?.offensive.isAutoAttackReliant) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'OPP_POINT_CLICK_DISARM',
      sourceKit: oppSupp.championId,
      targetKit: allyAdc.championId,
      causalEvent: `${oppSupp.championId}'s targeted crowd control shuts down ${allyAdc.championId}'s auto-attack trading.`,
      counterplay: `${allyAdc.championId} must respect ${oppSupp.championId}'s targeted crowd control.`,
      netShift: -2.5,
      keyFactor: 'Opposing Targeted Crowd Control Disarm',
      disadvantage: `${oppSupp.championId}'s targeted crowd control shuts down ${allyAdc.championId}'s auto-attack trades.`
    });
  }

  // Channeled Ultimate Interruption in 2v2
  const oppHasChanneledUlt = Boolean(oppAdcCap?.offensive.isChanneledUlt || oppSuppCap?.offensive.isChanneledUlt);
  const allyHasChanneledUlt = Boolean(allyAdcCap?.offensive.isChanneledUlt || allySuppCap?.offensive.isChanneledUlt);
  const allyHasHardCC = Boolean(
    allySuppCap?.crowdControl.hasKnockup || allySuppCap?.crowdControl.hasSilence || allySuppCap?.crowdControl.hasSuppression || allySuppCap?.crowdControl.hasHook || allySuppCap?.crowdControl.hasPointAndClickCC ||
    allyAdcCap?.crowdControl.hasKnockup || allyAdcCap?.crowdControl.hasDisengagePeel
  );
  const oppHasHardCC = Boolean(
    oppSuppCap?.crowdControl.hasKnockup || oppSuppCap?.crowdControl.hasSilence || oppSuppCap?.crowdControl.hasSuppression || oppSuppCap?.crowdControl.hasHook || oppSuppCap?.crowdControl.hasPointAndClickCC ||
    oppAdcCap?.crowdControl.hasKnockup || oppAdcCap?.crowdControl.hasDisengagePeel
  );
  if (oppHasChanneledUlt && allyHasHardCC && !ledger.getEntries().some(e => e.interactionId === 'ALLY_INTERRUPT_OPP_CHANNELED_ULT')) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'ALLY_INTERRUPT_OPP_CHANNELED_ULT',
      sourceKit: `${allyAdc.championId} + ${allySupp.championId}`,
      targetKit: `${oppAdc.championId} + ${oppSupp.championId}`,
      causalEvent: `Allied crowd control reliably interrupts enemy channeled ultimates, cancelling their full damage/heal channel.`,
      counterplay: `Enemy channeled ultimates must be held until allied crowd control cooldowns are exhausted.`,
      netShift: 3.0,
      keyFactor: 'Channeled Ultimate Interruption',
      advantage: `Allied crowd control reliably interrupts enemy channeled ultimates.`
    });
  }
  if (allyHasChanneledUlt && oppHasHardCC && !ledger.getEntries().some(e => e.interactionId === 'OPP_INTERRUPT_ALLY_CHANNELED_ULT')) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'OPP_INTERRUPT_ALLY_CHANNELED_ULT',
      sourceKit: `${oppAdc.championId} + ${oppSupp.championId}`,
      targetKit: `${allyAdc.championId} + ${allySupp.championId}`,
      causalEvent: `Enemy crowd control reliably interrupts allied channeled ultimates.`,
      counterplay: `Allied channeled abilities must be delayed until enemy crowd control is on cooldown.`,
      netShift: -3.0,
      keyFactor: 'Opposing Channeled Ultimate Interruption',
      disadvantage: `Enemy crowd control reliably interrupts allied channeled ultimates.`
    });
  }

  // =========================================================================
  // 5. EMERGENT WAVE CRASH / FREEZE TEMPO
  // Guarded against double-counting with spacing dominance.
  // =========================================================================
  const spacingShift = ledger.getEntries().find(e => e.category === 'SPACING_ATTRITION')?.netShift ?? 0;
  const allyWaveLvl = ratingToLevel(allyAdcProf.waveclear) + ratingToLevel(allySuppProf.waveclear) * 0.5;
  const oppWaveLvl = ratingToLevel(oppAdcProf.waveclear) + ratingToLevel(oppSuppProf.waveclear) * 0.5;
  const waveDiff = allyWaveLvl - oppWaveLvl;

  if (Math.abs(spacingShift) < 5.0) {
    if (waveDiff >= 1.0) {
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
      } else if (allySuppIsEngage && oppTargetVuln >= 0.8 && !oppHasPeel) {
        ledger.recordInteraction({
          category: 'WAVE_TEMPO',
          interactionId: 'WAVE_FREEZE_DENIAL',
          sourceKit: `${allyAdc.championId} + ${allySupp.championId}`,
          targetKit: `${oppAdc.championId} + ${oppSupp.championId}`,
          causalEvent: `Superior combined waveclear and lethal engage threat allows ${allyAdc.championId} + ${allySupp.championId} to freeze the lane, severely denying experience and minion access.`,
          counterplay: `${oppAdc.championId} must concede lane priority and call for jungle assistance to break the minion freeze.`,
          netShift: 4.5,
          keyFactor: 'Freeze Control & Experience Denial',
          advantage: `Superior waveclear and engage threat allows ${allyAdc.championId} + ${allySupp.championId} to deny farm and freeze the lane.`
        });
      } else {
        ledger.recordInteraction({
          category: 'WAVE_TEMPO',
          interactionId: 'WAVE_PUSH_CRASH_TEMPO',
          sourceKit: `${allyAdc.championId} + ${allySupp.championId}`,
          targetKit: `${oppAdc.championId} + ${oppSupp.championId}`,
          causalEvent: `Superior combined waveclear allows ${allyAdc.championId} + ${allySupp.championId} to crash waves into turret, securing tempo and dragon lane priority.`,
          counterplay: `${oppAdc.championId} must thin incoming minion waves before they crash to protect turret plates.`,
          netShift: 2.5,
          keyFactor: 'Bot Lane Wave Control & Crash Pressure',
          advantage: `Superior waveclear allows ${allyAdc.championId} + ${allySupp.championId} to control wave tempo.`
        });
      }
    } else if (waveDiff <= -1.0) {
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
      } else if (oppSuppIsEngage && allyTargetVuln >= 0.8 && !allyHasPeel) {
        ledger.recordInteraction({
          category: 'WAVE_TEMPO',
          interactionId: 'OPP_WAVE_FREEZE_DENIAL',
          sourceKit: `${oppAdc.championId} + ${oppSupp.championId}`,
          targetKit: `${allyAdc.championId} + ${allySupp.championId}`,
          causalEvent: `Enemy waveclear paired with lethal engage threat enables ${oppAdc.championId} + ${oppSupp.championId} to freeze the lane, severely restricting allied experience access.`,
          counterplay: `${allyAdc.championId} must stay patient and wait for wave resets or jungle assistance.`,
          netShift: -4.5,
          keyFactor: 'Opposing Minion Freeze & Zone Denial',
          disadvantage: `The opposing duo commands waveclear and kill threat to freeze the minion wave.`
        });
      } else {
        ledger.recordInteraction({
          category: 'WAVE_TEMPO',
          interactionId: 'OPP_WAVE_PUSH_CRASH_TEMPO',
          sourceKit: `${oppAdc.championId} + ${oppSupp.championId}`,
          targetKit: `${allyAdc.championId} + ${allySupp.championId}`,
          causalEvent: `The opposing duo clears waves faster, pinning the allied lane under turret.`,
          counterplay: `${allyAdc.championId} must last hit carefully under turret.`,
          netShift: -2.5,
          keyFactor: 'Opposing Bot Lane Wave Shove',
          disadvantage: `The opposing duo commands superior waveclear, pinning the allied lane under turret.`
        });
      }
    }
  }

  // =========================================================================
  // 6. MELEE CLOSE-COMBAT STAT-CHECK SUPREMACY VS NON-CARRIES
  // Evaluates high-durability melee juggernaut dominance against non-damage carries.
  // =========================================================================
  if (
    allyAdcCap?.isMelee &&
    ratingToLevel(allyAdcProf.allIn) >= 4 &&
    ratingToLevel(oppAdcProf.earlyPower) <= 1 &&
    ratingToLevel(oppAdcProf.allIn) <= 1 &&
    !oppAdcCap?.offensive.isAutoAttackReliant
  ) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'ALLY_JUGGERNAUT_STAT_CHECK',
      sourceKit: allyAdc.championId,
      targetKit: oppAdc.championId,
      causalEvent: `${allyAdc.championId}'s close-combat resilience and base combat statistics decisively overwhelm low-damage non-carries in direct trades.`,
      counterplay: `${oppAdc.championId} and ${oppSupp.championId} must avoid entering close-quarters melee combat.`,
      netShift: 4.5,
      keyFactor: 'Close-Quarters Combat Supremacy',
      advantage: `${allyAdc.championId} decisively out-trades the enemy carry in direct combat.`
    });
  }
  if (
    oppAdcCap?.isMelee &&
    ratingToLevel(oppAdcProf.allIn) >= 4 &&
    ratingToLevel(allyAdcProf.earlyPower) <= 1 &&
    ratingToLevel(allyAdcProf.allIn) <= 1 &&
    !allyAdcCap?.offensive.isAutoAttackReliant
  ) {
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'OPP_JUGGERNAUT_STAT_CHECK',
      sourceKit: oppAdc.championId,
      targetKit: allyAdc.championId,
      causalEvent: `${oppAdc.championId}'s close-combat resilience and base combat statistics decisively overwhelm low-damage non-carries in direct trades.`,
      counterplay: `${allyAdc.championId} and ${allySupp.championId} must avoid entering close-quarters melee combat.`,
      netShift: -4.5,
      keyFactor: 'Opposing Close-Quarters Combat Supremacy',
      disadvantage: `${oppAdc.championId} decisively out-trades the allied carry in direct combat.`
    });
  }

  // =========================================================================
  // 7. BOT LANE TURRET DIVE EXECUTION ON CRASHED WAVES
  // Evaluates lethal dive pressure when crashing stacked waves against fragile, peel-less carries.
  // =========================================================================
  const allyAdcHasEscape = Boolean(allyAdcCap?.mobility.hasBlinks || (allyAdcCap?.mobility.hasDashes && !allyAdcCap?.mobility.requiresAllyTarget));
  const oppAdcHasEscape = Boolean(oppAdcCap?.mobility.hasBlinks || (oppAdcCap?.mobility.hasDashes && !oppAdcCap?.mobility.requiresAllyTarget));

  const allyCanCrashDive = (allySuppIsEngage || ratingToLevel(allyAdcProf.allIn) >= 3) &&
    allyFollowUp.factor >= 0.6 &&
    (waveDiff >= 1.0 || spacingShift >= 4.0 || rawSpacingShift >= 4.0) &&
    oppAdcVuln >= 0.8 &&
    !oppHasPeel &&
    !oppAdcHasEscape &&
    !oppAdcCap?.defensive.hasInvulnerability;

  const oppCanCrashDive = (oppSuppIsEngage || ratingToLevel(oppAdcProf.allIn) >= 3) &&
    oppFollowUp.factor >= 0.6 &&
    (waveDiff <= -1.0 || spacingShift <= -4.0 || rawSpacingShift <= -4.0) &&
    allyAdcVuln >= 0.8 &&
    !allyHasPeel &&
    !allyAdcHasEscape &&
    !allyAdcCap?.defensive.hasInvulnerability;

  if (allyCanCrashDive && !oppCanCrashDive) {
    ledger.recordInteraction({
      category: 'WAVE_TEMPO',
      interactionId: 'ALLY_BOT_DIVE_CRASH',
      sourceKit: `${allyAdc.championId} + ${allySupp.championId}`,
      targetKit: `${oppAdc.championId} + ${oppSupp.championId}`,
      causalEvent: `Crashing stacked waves under enemy turret allows ${allyAdc.championId} + ${allySupp.championId} to execute lethal, repeatable dives against an immobile, peel-less backline.`,
      counterplay: `${oppAdc.championId} must concede turret plates and retreat when massive waves crash.`,
      netShift: 4.5,
      keyFactor: 'Turret Dive Crash Threat',
      advantage: `${allyAdc.championId} + ${allySupp.championId} can execute lethal tower dives on wave crashes.`
    });
  } else if (oppCanCrashDive && !allyCanCrashDive) {
    ledger.recordInteraction({
      category: 'WAVE_TEMPO',
      interactionId: 'OPP_BOT_DIVE_CRASH',
      sourceKit: `${oppAdc.championId} + ${oppSupp.championId}`,
      targetKit: `${allyAdc.championId} + ${allySupp.championId}`,
      causalEvent: `Crashing stacked waves under allied turret allows ${oppAdc.championId} + ${oppSupp.championId} to execute lethal dives against an immobile allied backline.`,
      counterplay: `${allyAdc.championId} must back off and concede the turret plate when large waves crash.`,
      netShift: -4.5,
      keyFactor: 'Opposing Turret Dive Crash Threat',
      disadvantage: `${oppAdc.championId} + ${oppSupp.championId} command dive lethal pressure on crashed waves.`
    });
  }

  // =========================================================================
  // 8. CONTEXTUAL ADC ROLE VIABILITY
  // Evaluates whether an ADC pick lacks basic carry DPS, auto-attack capability, and wave presence.
  // =========================================================================
  const allyAdcUnviable = Boolean(
    allyAdcCap?.utility.requiresAttachedHost ||
    (allyAdcProf.waveclear === 'NONE' && !allyAdcCap?.offensive.isAutoAttackReliant && ratingToLevel(allyAdcProf.earlyPower) <= 1 && ratingToLevel(allyAdcProf.allIn) <= 1)
  );
  const oppAdcUnviable = Boolean(
    oppAdcCap?.utility.requiresAttachedHost ||
    (oppAdcProf.waveclear === 'NONE' && !oppAdcCap?.offensive.isAutoAttackReliant && ratingToLevel(oppAdcProf.earlyPower) <= 1 && ratingToLevel(oppAdcProf.allIn) <= 1)
  );

  const oppHasBotCombatThreat = oppSuppIsEngage || ratingToLevel(oppAdcProf.earlyPower) >= 2 || ratingToLevel(oppAdcProf.allIn) >= 2;
  const allyHasBotCombatThreat = allySuppIsEngage || ratingToLevel(allyAdcProf.earlyPower) >= 2 || ratingToLevel(allyAdcProf.allIn) >= 2;

  if (allyAdcUnviable && !oppAdcUnviable && oppHasBotCombatThreat) {
    ledger.recordInteraction({
      category: 'ROLE_VIABILITY',
      interactionId: 'ALLY_ADC_ROLE_INVIABILITY',
      sourceKit: oppAdc.championId,
      targetKit: allyAdc.championId,
      causalEvent: `${allyAdc.championId} lacks carry DPS, basic auto-attack trades, and waveclear tools, collapsing under standard 2v2 bot lane pressure.`,
      counterplay: `${allyAdc.championId} requires extensive jungle babysitting to survive bot lane.`,
      netShift: -6.0,
      keyFactor: 'ADC Role Viability Deficit',
      disadvantage: `${allyAdc.championId} cannot contest farm or lane presence in the carry position.`
    });
  } else if (oppAdcUnviable && !allyAdcUnviable && allyHasBotCombatThreat) {
    ledger.recordInteraction({
      category: 'ROLE_VIABILITY',
      interactionId: 'OPP_ADC_ROLE_INVIABILITY',
      sourceKit: allyAdc.championId,
      targetKit: oppAdc.championId,
      causalEvent: `${oppAdc.championId} lacks carry DPS and waveclear, conceding complete bot lane dominance to the allied duo.`,
      counterplay: `${oppAdc.championId} must avoid 2v2 combat commitments entirely.`,
      netShift: 6.0,
      keyFactor: 'Opposing ADC Role Deficit',
      advantage: `${allyAdc.championId} exploits ${oppAdc.championId}'s complete lack of carry damage and wave tools.`
    });
  }

  // Aggregate ledger entries
  const totalShift = ledger.calculateTotalShift();

  // Smooth Hermite saturation mapping allowing full [0, 100] range when evidence converges
  const finalLaneValue = mapShiftToLaneValue(totalShift, 36.0);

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

  if (keyFactors.length === 0) {
    keyFactors.push('Mutual Duo Neutralization & Tool Symmetry');
    counterplay.push('Both duos share balanced trading reach and wave push tools; lane priority is decided by brush control and cooldown tracking.');
  }

  let matchupExplanation = '';
  if (verdict === 'FAVORABLE' || verdict === 'SLIGHTLY_FAVORABLE') {
    matchupExplanation = `The allied bot duo (${allyAdc.championId} + ${allySupp.championId}) holds a tactical edge over (${oppAdc.championId} + ${oppSupp.championId}) driven by ${keyFactors.join(', ') || 'spacing and trade advantages'}.`;
  } else if (verdict === 'UNFAVORABLE' || verdict === 'SLIGHTLY_UNFAVORABLE') {
    matchupExplanation = `The opposing bot duo (${oppAdc.championId} + ${oppSupp.championId}) holds a tactical edge in lane against (${allyAdc.championId} + ${allySupp.championId}) via ${keyFactors.join(', ') || 'spacing and kill threat'}.`;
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
