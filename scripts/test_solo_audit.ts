import { getChampionCapabilities, ChampionCapabilities } from '../src/utils/championCapabilities';
import { getChampionLaneProfile, ChampionLaneProfile, LaneRating, EffectiveRangeTier } from '../src/utils/championLaneProfiles';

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

function symmetricRound(val: number): number {
  return val >= 0 ? Math.round(val) : -Math.round(-val);
}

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

// Check if champion has a hook/pull or gap-close that closes distance
function hasEngageOrPull(cap: ChampionCapabilities | null): boolean {
  if (!cap) return false;
  return Boolean(
    (cap.mobility.hasDashes && !cap.mobility.hasLinearCharge) ||
    cap.mobility.hasBlinks ||
    cap.crowdControl.hasHook
  );
}

interface InteractionFactor {
  impact: number;
  category: string;
  advantage?: string;
  disadvantage?: string;
  counterplay?: string;
}

export function evaluateRangeAndSpacingSolo(
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  const allyRange = rangeTierToLevel(allyProfile.effectiveRange);
  const oppRange = rangeTierToLevel(oppProfile.effectiveRange);
  const rangeDiff = allyRange - oppRange;

  if (rangeDiff === 0) return null;

  const isMeleeRangedMismatch = (allyRange > 0 && oppRange === 0) || (allyRange === 0 && oppRange > 0);

  if (rangeDiff > 0) {
    if (!isMeleeRangedMismatch) {
      const minorImpact = rangeDiff * 1.5;
      return {
        impact: minorImpact,
        category: 'Minor Ranged Spacing Advantage',
        advantage: `${allyProfile.championId} has a slight attack/ability range advantage over ${oppProfile.championId}.`
      };
    }

    // True Ranged vs Melee
    let impact = rangeDiff * 3.0;
    const oppHasEngage = hasEngageOrPull(oppCap);
    const allyHasPeel = hasDisengageOrPeelCapability(allyCap);

    if (oppHasEngage && allyHasPeel) {
      impact += 4.5;
      return {
        impact,
        category: 'Range & Spacing Control',
        advantage: `${allyProfile.championId} possesses superior effective range and defensive peel to deny ${oppProfile.championId}'s engage.`
      };
    } else if (oppHasEngage && !allyHasPeel) {
      // Opponent has engage/pull and Ally lacks peel
      // Does Ally have actual combat/poke power or long range?
      const allyHasThreat = ratingToLevel(allyProfile.poke) >= 2 || ratingToLevel(allyProfile.earlyPower) >= 2 || allyRange >= 3;
      const oppHasKillThreat = ratingToLevel(oppProfile.allIn) >= 3 || ratingToLevel(oppProfile.earlyPower) >= 3;

      if (!allyHasThreat && oppHasKillThreat) {
        // Vulnerable short squishy without peel facing lethal engage
        return {
          impact: -6.5,
          category: 'Range with Gap-Close Vulnerability',
          disadvantage: `${oppProfile.championId}'s engage reach envelopes ${allyProfile.championId}'s attack range, turning spacing into lethal all-in angles.`
        };
      } else {
        impact = Math.max(1.0, impact - 4.5);
        return {
          impact,
          category: 'Range with Gap-Close Vulnerability',
          advantage: `${allyProfile.championId} has range superiority, but must respect ${oppProfile.championId}'s engage window.`
        };
      }
    } else {
      // Opponent has no engage/pull
      // Can Ally actually kite? If Ally is low-range squishy with 0 peel and 0 damage, they cannot kite a high MS melee across a long lane
      const allyCanKite = allyRange >= 3 || allyCap?.mobility.hasDashes || ratingToLevel(allyProfile.poke) >= 2 || ratingToLevel(allyProfile.earlyPower) >= 2;
      if (!allyCanKite && (oppProfile.allIn === 'HIGH' || oppProfile.allIn === 'VERY_HIGH')) {
        return {
          impact: -3.5,
          category: 'Ineffective Spacing in Long Lane',
          disadvantage: `${allyProfile.championId} lacks the reach, mobility, and damage to prevent ${oppProfile.championId} from closing distance in a solo lane.`
        };
      }
      return {
        impact: impact + 5.0,
        category: 'Uncontested Kiting & Spacing',
        advantage: `${allyProfile.championId} holds a dominant spacing advantage against an immobile melee opponent.`
      };
    }
  }

  // Symmetrically for Opponent range > Ally range:
  const oppRangeDiff = oppRange - allyRange;
  if (!isMeleeRangedMismatch) {
    return {
      impact: -(oppRangeDiff * 1.5),
      category: 'Minor Ranged Spacing Disadvantage',
      disadvantage: `${allyProfile.championId} operates at a slight range disadvantage in basic spacing.`
    };
  }

  let penalty = -(oppRangeDiff * 3.0);
  const allyHasEngage = hasEngageOrPull(allyCap);
  const oppHasPeel = hasDisengageOrPeelCapability(oppCap);

  if (allyHasEngage && oppHasPeel) {
    return {
      impact: penalty - 4.5,
      category: 'Range Disparity & Denied Gap-Close',
      disadvantage: `${oppProfile.championId} controls spacing and denies ${allyProfile.championId}'s approach.`
    };
  } else if (allyHasEngage && !oppHasPeel) {
    const oppHasThreat = ratingToLevel(oppProfile.poke) >= 2 || ratingToLevel(oppProfile.earlyPower) >= 2 || oppRange >= 3;
    const allyHasKillThreat = ratingToLevel(allyProfile.allIn) >= 3 || ratingToLevel(allyProfile.earlyPower) >= 3;

    if (!oppHasThreat && allyHasKillThreat) {
      return {
        impact: 6.5,
        category: 'Engage Threat vs Vulnerable Ranged Target',
        advantage: `${allyProfile.championId}'s engage reach envelopes ${oppProfile.championId}'s attack range, turning spacing into lethal all-in angles.`
      };
    } else {
      return {
        impact: -Math.max(1.0, -penalty - 4.5),
        category: 'Range vs Gap-Close Pressure',
        disadvantage: `${allyProfile.championId} absorbs harass at range before finding an engage window.`
      };
    }
  } else {
    const oppCanKite = oppRange >= 3 || oppCap?.mobility.hasDashes || ratingToLevel(oppProfile.poke) >= 2 || ratingToLevel(oppProfile.earlyPower) >= 2;
    if (!oppCanKite && (allyProfile.allIn === 'HIGH' || allyProfile.allIn === 'VERY_HIGH')) {
      return {
        impact: 3.5,
        category: 'Long Lane Approach Dominance',
        advantage: `${oppProfile.championId} lacks the reach, mobility, and damage to prevent ${allyProfile.championId} from closing distance in a solo lane.`
      };
    }
    return {
      impact: penalty - 5.0,
      category: 'Severe Kiting Mismatch',
      disadvantage: `${allyProfile.championId} cannot interact in lane without taking heavy attrition.`
    };
  }
}
