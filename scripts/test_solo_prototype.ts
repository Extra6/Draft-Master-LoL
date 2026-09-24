import { getChampionCapabilities, ChampionCapabilities } from '../src/utils/championCapabilities';
import { getChampionLaneProfile, ChampionLaneProfile, LaneRating, EffectiveRangeTier } from '../src/utils/championLaneProfiles';

export type Role = 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT';

export interface InteractionFactor {
  impact: number;
  category: string;
  advantage?: string;
  disadvantage?: string;
  counterplay?: string;
}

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

function hasEngageOrPull(cap: ChampionCapabilities | null): boolean {
  if (!cap) return false;
  return Boolean(
    (cap.mobility.hasDashes && !cap.mobility.hasLinearCharge) ||
    cap.mobility.hasBlinks ||
    cap.crowdControl.hasHook
  );
}

// 1. Range & Spacing in Solo Lane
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
      return {
        impact: rangeDiff * 1.5,
        category: 'Minor Ranged Spacing Advantage',
        advantage: `${allyProfile.championId} has a slight range advantage over ${oppProfile.championId}.`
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
        advantage: `${allyProfile.championId} possesses superior effective range and defensive peel to deny ${oppProfile.championId}'s engage.`
      };
    } else if (oppHasEngage && !allyHasPeel) {
      const allyHasThreat = (allyCap?.mobility.hasDashes || allyRange >= 3) && ratingToLevel(allyProfile.earlyPower) >= 2;
      const oppHasKillThreat = ratingToLevel(oppProfile.allIn) >= 2 || ratingToLevel(oppProfile.earlyPower) >= 2;

      if (!allyHasThreat && oppHasKillThreat) {
        return {
          impact: -7.5,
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
      // Melee opponent without dashes/pulls (e.g. Garen, Sion, Cho'Gath, Nasus)
      // Check if ally has zero harass threat (e.g. unattached Yuumi with low poke & no power)
      const allyHasZeroHarassThreat = (ratingToLevel(allyProfile.poke) <= 1 && ratingToLevel(allyProfile.earlyPower) <= 1) || allyProfile.waveclear === 'NONE';

      if (allyHasZeroHarassThreat) {
        if (ratingToLevel(oppProfile.poke) >= 2) {
          return {
            impact: -6.5,
            category: 'Ranged Ability Harass vs Low Reach',
            disadvantage: `${oppProfile.championId}'s ranged abilities out-reach and out-damage ${allyProfile.championId}'s short basic attacks.`
          };
        } else if (ratingToLevel(oppProfile.laneSustain) >= 3 || ratingToLevel(oppProfile.laneNeutralization) >= 3) {
          return {
            impact: -5.5,
            category: 'Innate Sustain Absorbs Short Harass',
            disadvantage: `${oppProfile.championId}'s innate sustain and neutralization absorb ${allyProfile.championId}'s weak short-range harass completely.`
          };
        } else {
          return {
            impact: -4.0,
            category: 'Ineffective Spacing in Long Lane',
            disadvantage: `${allyProfile.championId} lacks the reach, mobility, and damage to prevent ${oppProfile.championId} from closing distance in a solo lane.`
          };
        }
      }

      return {
        impact: impact + 5.0,
        category: 'Uncontested Kiting & Spacing',
        advantage: `${allyProfile.championId} holds a dominant spacing advantage against an immobile melee opponent.`
      };
    }
  }

  // Symmetrically when opponent outranges ally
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
    const oppHasThreat = (oppCap?.mobility.hasDashes || oppRange >= 3) && ratingToLevel(oppProfile.earlyPower) >= 2;
    const allyHasKillThreat = ratingToLevel(allyProfile.allIn) >= 2 || ratingToLevel(allyProfile.earlyPower) >= 2;

    if (!oppHasThreat && allyHasKillThreat) {
      return {
        impact: 7.5,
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
    const oppHasZeroHarassThreat = (ratingToLevel(oppProfile.poke) <= 1 && ratingToLevel(oppProfile.earlyPower) <= 1) || oppProfile.waveclear === 'NONE';

    if (oppHasZeroHarassThreat) {
      if (ratingToLevel(allyProfile.poke) >= 2) {
        return {
          impact: 6.5,
          category: 'Ranged Ability Harass vs Low Reach',
          advantage: `${allyProfile.championId}'s ranged abilities out-reach and out-damage ${oppProfile.championId}'s short basic attacks.`
        };
      } else if (ratingToLevel(allyProfile.laneSustain) >= 3 || ratingToLevel(allyProfile.laneNeutralization) >= 3) {
        return {
          impact: 5.5,
          category: 'Innate Sustain Absorbs Short Harass',
          advantage: `${allyProfile.championId}'s innate sustain and neutralization absorb ${oppProfile.championId}'s weak short-range harass completely.`
        };
      } else {
        return {
          impact: 4.0,
          category: 'Long Lane Approach Dominance',
          advantage: `${oppProfile.championId} lacks the reach, mobility, and damage to prevent ${allyProfile.championId} from closing distance in a solo lane.`
        };
      }
    }

    return {
      impact: penalty - 5.0,
      category: 'Severe Kiting Mismatch',
      disadvantage: `${allyProfile.championId} cannot interact in lane without taking heavy attrition.`
    };
  }
}

// 2. Poke vs Sustain in Solo Lane
export function evaluatePokeVsSustainSolo(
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
  const allyCanApplyPokeSafely = allyPoke >= 3 && (allyRange >= oppRange || allyRange >= 2);
  const oppHasAllInCounter = ratingToLevel(oppProfile.allIn) >= 3 && (oppCap?.mobility.hasDashes || oppCap?.mobility.hasBlinks) && !hasDisengageOrPeelCapability(allyCap);

  if (allyCanApplyPokeSafely) {
    if (oppSustain <= 1) {
      impact += oppHasAllInCounter ? 3.5 : 6.0;
    } else if (oppSustain >= 3) {
      // High sustain mitigates poke, but if opponent has no engage or is mana-free poke (like Teemo), ally still retains lane priority
      impact += oppHasAllInCounter ? -2.0 : 1.5;
    }
  }

  const oppCanApplyPokeSafely = oppPoke >= 3 && (oppRange >= allyRange || oppRange >= 2);
  const allyHasAllInCounter = ratingToLevel(allyProfile.allIn) >= 3 && (allyCap?.mobility.hasDashes || allyCap?.mobility.hasBlinks) && !hasDisengageOrPeelCapability(oppCap);

  if (oppCanApplyPokeSafely) {
    if (allySustain <= 1) {
      impact -= allyHasAllInCounter ? 3.5 : 6.0;
    } else if (allySustain >= 3) {
      impact -= allyHasAllInCounter ? -2.0 : 1.5;
    }
  }

  if (Math.abs(impact) < 1.0) return null;

  return {
    impact,
    category: 'Poke vs Sustain Dynamic',
    advantage: impact > 0 ? `${allyProfile.championId} holds favorable poke vs sustain attrition.` : undefined,
    disadvantage: impact < 0 ? `${oppProfile.championId} holds favorable poke vs sustain attrition.` : undefined
  };
}

// 3. All-In & Kit Hard Counters
export function evaluateAllInAndCountersSolo(
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  let impact = 0;

  // Anti-dash zone
  const oppIsDashReliant = Boolean(oppCap?.mobility.hasDashes || oppCap?.mobility.dashIntensity === 'HIGH');
  const allyIsDashReliant = Boolean(allyCap?.mobility.hasDashes || allyCap?.mobility.dashIntensity === 'HIGH');

  if (allyCap?.crowdControl.createsAntiDashZone && oppIsDashReliant) impact += 7.0;
  if (oppCap?.crowdControl.createsAntiDashZone && allyIsDashReliant) impact -= 7.0;

  // Spell shield
  if (allyCap?.defensive.hasSpellShield && (oppCap?.crowdControl.hasHook || oppCap?.offensive.hasMajorProjectileUlt)) impact += 4.5;
  if (oppCap?.defensive.hasSpellShield && (allyCap?.crowdControl.hasHook || allyCap?.offensive.hasMajorProjectileUlt)) impact -= 4.5;

  // Basic attack immunity
  if (allyCap?.defensive.hasBasicAttackImmunity && !oppCap?.defensive.hasBasicAttackImmunity && oppCap?.offensive.isAutoAttackReliant) impact += 5.5;
  if (oppCap?.defensive.hasBasicAttackImmunity && !allyCap?.defensive.hasBasicAttackImmunity && allyCap?.offensive.isAutoAttackReliant) impact -= 5.5;

  // Projectile wall
  if (allyCap?.defensive.hasProjectileWall && !oppCap?.defensive.hasProjectileWall && oppCap?.offensive.hasMajorProjectileUlt) impact += 4.0;
  if (oppCap?.defensive.hasProjectileWall && !allyCap?.defensive.hasProjectileWall && allyCap?.offensive.hasMajorProjectileUlt) impact -= 4.0;

  // Shield break
  if (allyCap?.offensive.hasShieldBreak && oppCap?.defensive.hasPassiveShield) impact += 4.5;
  if (oppCap?.offensive.hasShieldBreak && allyCap?.defensive.hasPassiveShield) impact -= 4.5;

  // Point and click CC vs mobility
  if (allyCap?.crowdControl.hasPointAndClickCC && oppCap?.mobility.dashIntensity === 'HIGH') impact += 3.5;
  if (oppCap?.crowdControl.hasPointAndClickCC && allyCap?.mobility.dashIntensity === 'HIGH') impact -= 3.5;

  // Stat-check combat power in isolated 1v1
  const allyPower = ratingToLevel(allyProfile.earlyPower);
  const oppPower = ratingToLevel(oppProfile.earlyPower);
  const allyAllIn = ratingToLevel(allyProfile.allIn);
  const oppAllIn = ratingToLevel(oppProfile.allIn);

  const allyIsCombatant = allyPower >= 3 || allyAllIn >= 3;
  const oppIsNonCombatant = oppPower <= 1 && oppAllIn <= 1;
  const oppIsCombatant = oppPower >= 3 || oppAllIn >= 3;
  const allyIsNonCombatant = allyPower <= 1 && allyAllIn <= 1;

  if (allyIsCombatant && oppIsNonCombatant) {
    impact += 9.5;
  } else if (oppIsCombatant && allyIsNonCombatant) {
    impact -= 9.5;
  } else {
    const powerDiff = allyPower - oppPower;
    impact += powerDiff * 1.8;
  }

  if (Math.abs(impact) < 1.0) return null;

  return {
    impact: Math.max(-18, Math.min(18, impact)),
    category: 'All-In & Kit Counterplay',
    advantage: impact > 0 ? `${allyProfile.championId} holds decisive combat tool superiority.` : undefined,
    disadvantage: impact < 0 ? `${oppProfile.championId} holds decisive combat tool superiority.` : undefined
  };
}

// 4. Wave Control & Resource Management in Solo Lane
export function evaluateWaveAndPrioritySolo(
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
  const waveDiff = allyWave - oppWave;

  // Wave advantage (waveDiff >= 2 is decisive in solo lane)
  if (waveDiff >= 2) {
    const oppHasHarassThreat = (ratingToLevel(oppProfile.poke) >= 2 || ratingToLevel(oppProfile.earlyPower) >= 2) && oppRange >= 2;
    const allyCanPunishOrFreeze = (allyCap?.mobility.hasDashes || allyCap?.crowdControl.hasHook || allyRange > 0) && ratingToLevel(allyProfile.allIn) >= 2;

    if (allyRange === 0 && oppRange > 0 && oppHasHarassThreat) {
      impact += 2.0;
    } else if (allyCanPunishOrFreeze && waveDiff >= 2 && oppWave === 0) {
      // Complete freeze lockout & tower crash dive against 0 waveclear
      impact += 9.0;
    } else {
      impact += 5.5;
    }
  } else if (waveDiff <= -2) {
    const allyHasHarassThreat = (ratingToLevel(allyProfile.poke) >= 2 || ratingToLevel(allyProfile.earlyPower) >= 2) && allyRange >= 2;
    const oppCanPunishOrFreeze = (oppCap?.mobility.hasDashes || oppCap?.crowdControl.hasHook || oppRange > 0) && ratingToLevel(oppProfile.allIn) >= 2;

    if (oppRange === 0 && allyRange > 0 && allyHasHarassThreat) {
      impact -= 2.0;
    } else if (oppCanPunishOrFreeze && waveDiff <= -2 && allyWave === 0) {
      impact -= 9.0;
    } else {
      impact -= 5.5;
    }
  }

  // Resource dependence in solo lane
  if (allyProfile.resourceDependence === 'NONE' && oppProfile.resourceDependence === 'VERY_HIGH') {
    impact += 3.0;
  } else if (allyProfile.resourceDependence === 'VERY_HIGH' && oppProfile.resourceDependence === 'NONE') {
    impact -= 3.0;
  }

  if (Math.abs(impact) < 1.0) return null;

  return {
    impact: Math.max(-14, Math.min(14, impact)),
    category: 'Wave Control & Resource Management',
    advantage: impact > 0 ? `${allyProfile.championId} commands dominant wave management in solo lane.` : undefined,
    disadvantage: impact < 0 ? `${oppProfile.championId} commands dominant wave management in solo lane.` : undefined
  };
}

// 5. Contextual Non-Solo Kit Invalidation
export function evaluateContextualSoloViability(
  allyParticipant: { championId: string; role: Role },
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppParticipant: { championId: string; role: Role },
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  const isSoloRole = allyParticipant.role === 'TOP' || allyParticipant.role === 'MID';
  if (!isSoloRole) return null;

  let impact = 0;

  // Attached enchanter kit requiring an ally host (Yuumi)
  const allyIsAttachDependent = Boolean(
    allyParticipant.championId === 'Yuumi' || 
    (allyCap?.utility.lowMobilitySquishy && allyProfile.waveclear === 'NONE' && allyProfile.sideLanePressure === 'NONE')
  );
  const oppIsAttachDependent = Boolean(
    oppParticipant.championId === 'Yuumi' || 
    (oppCap?.utility.lowMobilitySquishy && oppProfile.waveclear === 'NONE' && oppProfile.sideLanePressure === 'NONE')
  );

  const oppCanExploitIsolation = ratingToLevel(oppProfile.allIn) >= 2 || ratingToLevel(oppProfile.earlyPower) >= 2 || ratingToLevel(oppProfile.waveclear) >= 2;
  const allyCanExploitIsolation = ratingToLevel(allyProfile.allIn) >= 2 || ratingToLevel(allyProfile.earlyPower) >= 2 || ratingToLevel(allyProfile.waveclear) >= 2;

  if (allyIsAttachDependent && !oppIsAttachDependent && oppCanExploitIsolation) {
    impact -= 9.0;
  } else if (oppIsAttachDependent && !allyIsAttachDependent && allyCanExploitIsolation) {
    impact += 9.0;
  }

  if (Math.abs(impact) < 1.0) return null;

  return {
    impact,
    category: 'Solo Lane Viability & Kit Isolation',
    advantage: impact > 0 ? `${allyParticipant.championId} fully exploits ${oppParticipant.championId}'s lack of solo lane functionality.` : undefined,
    disadvantage: impact < 0 ? `${allyParticipant.championId}'s kit requires an attached ally host, leaving them dysfunctional in isolated solo lane combat.` : undefined
  };
}

export function evaluatePrototypeSoloLane(
  ally: { championId: string; role: Role },
  opponent: { championId: string; role: Role }
) {
  const allyProfile = getChampionLaneProfile(ally.championId)!;
  const oppProfile = getChampionLaneProfile(opponent.championId)!;
  const allyCapRaw = getChampionCapabilities(ally.championId);
  const oppCapRaw = getChampionCapabilities(opponent.championId);

  const isAllySolo = ally.role === 'TOP' || ally.role === 'MID';
  const isOppSolo = opponent.role === 'TOP' || opponent.role === 'MID';

  // Contextual capability adaptation: an attached enchanter without an ally has no attach dash and is an exposed squishy
  const allyCap: ChampionCapabilities | null = allyCapRaw ? {
    ...allyCapRaw,
    mobility: {
      ...allyCapRaw.mobility,
      hasDashes: (isAllySolo && ally.championId === 'Yuumi') ? false : allyCapRaw.mobility.hasDashes
    },
    utility: {
      ...allyCapRaw.utility,
      lowMobilitySquishy: (isAllySolo && ally.championId === 'Yuumi') ? true : allyCapRaw.utility.lowMobilitySquishy
    }
  } : null;

  const oppCap: ChampionCapabilities | null = oppCapRaw ? {
    ...oppCapRaw,
    mobility: {
      ...oppCapRaw.mobility,
      hasDashes: (isOppSolo && opponent.championId === 'Yuumi') ? false : oppCapRaw.mobility.hasDashes
    },
    utility: {
      ...oppCapRaw.utility,
      lowMobilitySquishy: (isOppSolo && opponent.championId === 'Yuumi') ? true : oppCapRaw.utility.lowMobilitySquishy
    }
  } : null;

  const factors: InteractionFactor[] = [];

  const f1 = evaluateRangeAndSpacingSolo(allyProfile, allyCap, oppProfile, oppCap);
  if (f1) factors.push(f1);

  const f2 = evaluatePokeVsSustainSolo(allyProfile, allyCap, oppProfile, oppCap);
  if (f2) factors.push(f2);

  const f3 = evaluateAllInAndCountersSolo(allyProfile, allyCap, oppProfile, oppCap);
  if (f3) factors.push(f3);

  const f4 = evaluateWaveAndPrioritySolo(allyProfile, allyCap, oppProfile, oppCap);
  if (f4) factors.push(f4);

  const f5 = evaluateContextualSoloViability(ally, allyProfile, allyCap, opponent, oppProfile, oppCap);
  if (f5) factors.push(f5);

  let totalShift = 0;
  for (const f of factors) {
    totalShift += f.impact;
  }

  // Smooth anti-symmetric mapping: enables full 0-100 range when justified
  const dampenedShift = Math.tanh(totalShift / 18.0) * 50.0;
  const shift = symmetricRound(dampenedShift);
  const finalLaneValue = Math.max(0, Math.min(100, 50 + shift));

  return {
    totalShift,
    laneValue: finalLaneValue,
    factors
  };
}

// Test script execution
const rivals = [
  'Renekton', 'Darius', 'Camille', 'Fiora', 'Jax',
  'Garen', 'Ornn', 'Malphite', 'Gwen', 'Riven',
  'Aatrox', 'Mordekaiser', 'Sion', 'Shen', 'KSante',
  'Sett', 'Illaoi', 'ChoGath', 'Nasus', 'Tryndamere'
];

console.log('=== TEST PROTOTYPE SOLO LANE: YUUMI TOP VS TOP LANERS ===');
for (const r of rivals) {
  const fwd = evaluatePrototypeSoloLane({ championId: 'Yuumi', role: 'TOP' }, { championId: r, role: 'TOP' });
  const rev = evaluatePrototypeSoloLane({ championId: r, role: 'TOP' }, { championId: 'Yuumi', role: 'TOP' });
  console.log(`Yuumi vs ${r.padEnd(12)} => Fwd: ${fwd.laneValue.toString().padStart(2)}, Rev: ${rev.laneValue.toString().padStart(2)} (Sum: ${fwd.laneValue + rev.laneValue}) | Shift: ${fwd.totalShift.toFixed(1)}`);
}

console.log('\n=== TEST PROTOTYPE SOLO LANE: YUUMI VS OTHER ENCHANTER / NON-COMBATANT TOP ===');
const nonCombatants = ['Milio', 'Sona', 'Janna', 'Soraka', 'Yuumi'];
for (const nc of nonCombatants) {
  const fwd = evaluatePrototypeSoloLane({ championId: 'Yuumi', role: 'TOP' }, { championId: nc, role: 'TOP' });
  const rev = evaluatePrototypeSoloLane({ championId: nc, role: 'TOP' }, { championId: 'Yuumi', role: 'TOP' });
  console.log(`Yuumi vs ${nc.padEnd(12)} => Fwd: ${fwd.laneValue.toString().padStart(2)}, Rev: ${rev.laneValue.toString().padStart(2)} (Sum: ${fwd.laneValue + rev.laneValue}) | Shift: ${fwd.totalShift.toFixed(1)}`);
}

console.log('\n=== TEST PROTOTYPE SOLO LANE: STANDARD TOP MATCHUPS ===');
const standardMatchups = [
  ['Darius', 'Garen'],
  ['Renekton', 'Riven'],
  ['Fiora', 'Aatrox'],
  ['Jax', 'Camille'],
  ['Teemo', 'Garen'],
  ['Malphite', 'Jax'],
  ['Sion', 'ChoGath'],
  ['Shen', 'Renekton']
];

for (const [c1, c2] of standardMatchups) {
  const fwd = evaluatePrototypeSoloLane({ championId: c1, role: 'TOP' }, { championId: c2, role: 'TOP' });
  const rev = evaluatePrototypeSoloLane({ championId: c2, role: 'TOP' }, { championId: c1, role: 'TOP' });
  console.log(`${c1.padEnd(10)} vs ${c2.padEnd(10)} => Fwd: ${fwd.laneValue.toString().padStart(2)}, Rev: ${rev.laneValue.toString().padStart(2)} (Sum: ${fwd.laneValue + rev.laneValue}) | Shift: ${fwd.totalShift.toFixed(1)}`);
}
