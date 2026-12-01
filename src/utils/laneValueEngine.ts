/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getChampionCapabilities, ChampionCapabilities } from './championCapabilities';
import { ChampionLaneProfile, LaneRating, EffectiveRangeTier } from './championLaneProfiles';
import { getContextualLaneProfile, type LanePhase } from './contextualLaneProfile';

/** Fase con la que se leen los perfiles durante una evaluación (ver contextualLaneProfile). */
let activePhase: LanePhase = 'EARLY';
/** Peso de la fase media en el valor final: la línea decide la salida, pero los ítems core ya cuentan. */
const MID_PHASE_WEIGHT = 0.3;
const verdictOf = (v: number): LaneVerdict => (v >= 62 ? 'FAVORABLE' : v >= 54 ? 'SLIGHTLY_FAVORABLE' : v <= 38 ? 'UNFAVORABLE' : v <= 46 ? 'SLIGHTLY_UNFAVORABLE' : 'NEUTRAL');

function blendPhases(run: () => LaneValueAnalysis): LaneValueAnalysis {
  const prev = activePhase;
  try {
    activePhase = 'EARLY';
    const early = run();
    activePhase = 'MID';
    const mid = run();
    if (Math.abs(mid.laneValue - early.laneValue) < 0.5) return early;
    const blended = Math.round(((1 - MID_PHASE_WEIGHT) * early.laneValue + MID_PHASE_WEIGHT * mid.laneValue) * 100) / 100;
    const dir = mid.laneValue > early.laneValue ? 'mejora' : 'empeora';
    return {
      ...early,
      laneValue: blended,
      laneVerdict: verdictOf(blended),
      keyFactors: [...early.keyFactors, `Fase media: la línea ${dir} tras ítems core (${early.laneValue.toFixed(1)} → ${mid.laneValue.toFixed(1)})`],
    };
  } finally {
    activePhase = prev;
  }
}
import { getAbilityEffectProfile } from './abilityEffectProfiles';
import { ladderMatchupAdjustment, ladderBotDuo, ladderRoleField, ladderRoleWeight } from './ladderMeta';

export type Role = 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT';

export interface LaneParticipant {
  championId: string;
  role: Role;
}

export interface LaneMatchupInput {
  ally: LaneParticipant;
  opponent: LaneParticipant;
  // Bot lane 2v2 partner participants:
  allySupport?: LaneParticipant;
  opponentSupport?: LaneParticipant;
  allyAdc?: LaneParticipant;
  opponentAdc?: LaneParticipant;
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

export interface InteractionFactor {
  impact: number; // Positive favors Ally, negative favors Opponent (-15 to +15)
  category: string;
  advantage?: string;
  disadvantage?: string;
  counterplay?: string;
}

export interface DirectionalShift {
  shift: number;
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

function hasReliableGapClose(cap: ChampionCapabilities | null, prof: ChampionLaneProfile): boolean {
  if (!cap) return false;
  return Boolean(
    cap.mobility.hasBlinks ||
    (cap.mobility.hasDashes && cap.mobility.dashIntensity === 'HIGH') ||
    cap.crowdControl.hasHook ||
    (cap.isMelee && ratingToLevel(prof.allIn) >= 3 && cap.mobility.hasDashes)
  );
}

function hasDisengagePeel(cap: ChampionCapabilities | null): boolean {
  if (!cap) return false;
  return Boolean(
    cap.crowdControl.hasDisengagePeel ||
    cap.crowdControl.createsAntiDashZone ||
    cap.crowdControl.hasGrounding
  );
}

export function isPureEnchanterOrSupport(cap: ChampionCapabilities | null, prof: ChampionLaneProfile): boolean {
  if (!cap) return false;
  if (cap.utility.requiresAttachedHost) return true;
  if (cap.mobility.requiresAllyTarget && !cap.mobility.hasBlinks) return true;

  const hasAutonomousDPS = Boolean(
    cap.offensive.isAutoAttackReliant ||
    cap.offensive.hasPercentMaxHp ||
    cap.offensive.hasTrueDamage ||
    cap.offensive.isOnHitHypercarry
  );
  const hasWaveContestation = prof.waveclear === 'MEDIUM' || prof.waveclear === 'HIGH' || prof.waveclear === 'VERY_HIGH';
  const hasSoloBurst = prof.earlyPower === 'HIGH' || prof.earlyPower === 'VERY_HIGH';

  if (hasAutonomousDPS || hasWaveContestation || hasSoloBurst) {
    return false;
  }

  return Boolean(
    cap.utility.hasEnchanterSteroid ||
    cap.utility.inflatedResistancesTank ||
    cap.crowdControl.hasHook ||
    (cap.crowdControl.hasKnockup && prof.resourceDependence !== 'NONE') ||
    cap.defensive.hasAllyRescue
  );
}

// -----------------------------------------------------------------------------
// DIRECTIONAL EVALUATION FUNCTIONS (Compute A's directional edge over B)
// -----------------------------------------------------------------------------

function getDirectionalRangeShift(
  aProf: ChampionLaneProfile,
  aCap: ChampionCapabilities | null,
  bProf: ChampionLaneProfile,
  bCap: ChampionCapabilities | null
): DirectionalShift {
  let shift = 0;
  let adv: string | undefined;
  let disadv: string | undefined;

  const aRange = rangeTierToLevel(aProf.effectiveRange);
  const bRange = rangeTierToLevel(bProf.effectiveRange);

  // 1. Ranged vs Melee interaction
  if (aCap?.utility.requiresAttachedHost) {
    return { shift: 0 };
  }
  if (bCap?.utility.requiresAttachedHost) {
    shift += rangeTierToLevel(aProf.effectiveRange) * 3.0 + 8.0;
    adv = `${aProf.championId} holds absolute spacing and positioning control against ${bProf.championId}'s lack of an attached host.`;
    return { shift, advantage: adv };
  }

  if (aRange > 0 && bRange === 0) {
    const rangeDelta = aRange;
    const bHasGapClose = hasReliableGapClose(bCap, bProf);
    const aHasPeel = hasDisengagePeel(aCap);
    const bIsUntargetableOrBlinker = Boolean((bCap?.defensive.hasInvulnerability || bCap?.mobility.hasBlinks) && (ratingToLevel(bProf.allIn) >= 3 || ratingToLevel(bProf.earlyPower) >= 3));

    if (bIsUntargetableOrBlinker && aCap?.utility.lowMobilitySquishy) {
      // Untargetable / blinking burst assassins bypass ranged spacing
      shift -= 2.5;
      disadv = `${bProf.championId}'s gap-close and untargetability bypasses ${aProf.championId}'s spacing, threatening lethal burst.`;
    } else if (bHasGapClose && aHasPeel) {
      // Ranged with peel shuts down melee gap-close (e.g. Quinn vs Renekton)
      shift += rangeDelta * 3.0 + 4.5;
      const peelTool = aCap?.crowdControl.hasGrounding ? 'su anclaje (grounding)' : aCap?.crowdControl.createsAntiDashZone ? 'su zona anti-dash' : null;
      adv = peelTool
        ? `${aProf.championId} corta el gap-close de ${bProf.championId} con ${peelTool}, que cancela la entrada antes de llegar a rango melee.`
        : `${aProf.championId} gana espaciado genérico por rango frente al gap-close de ${bProf.championId} (sin herramienta específica de desenganche).`;
    } else if (bHasGapClose && !aHasPeel) {
      // Melee has gap-close on vulnerable ranged
      const bKillThreat = ratingToLevel(bProf.allIn) >= 3 && ratingToLevel(bProf.earlyPower) >= 2 && ratingToLevel(bProf.earlyPower) >= ratingToLevel(aProf.earlyPower);
      if (bKillThreat) {
        shift -= 5.5;
        disadv = `${bProf.championId}'s engage reach envelopes ${aProf.championId}'s attack range, turning spacing into lethal all-in angles.`;
      } else {
        shift += rangeDelta * 1.5 + 1.0;
        adv = `${aProf.championId} maintains range superiority and punishes ${bProf.championId}'s weak early engage reach.`;
      }
    } else {
      // Melee lacks gap-close: uncontested kiting
      const bHasRangedTools = bProf.effectiveRange !== 'MELEE' || ratingToLevel(bProf.poke) >= 3 || Boolean(bCap?.mobility.hasBlinks);
      if (bHasRangedTools) {
        shift += 3.0;
        adv = `${aProf.championId} holds attack range priority against ${bProf.championId}'s ability-based spacing.`;
      } else {
        shift += rangeDelta * 3.0 + 5.0;
        adv = `${aProf.championId} holds a massive spacing advantage against an immobile melee opponent, enabling one-sided trades on every CS.`;
      }
    }
  } else if (aRange > 0 && bRange > 0 && aRange !== bRange) {
    // Ranged vs Ranged tier disparity
    const rangeDelta = aRange - bRange;
    shift += rangeDelta * 2.0;
    adv = `${aProf.championId} holds an effective ability/attack range tier advantage over ${bProf.championId}.`;
  } else if (aRange === bRange && aCap && bCap) {
    // Same tier: check attack range delta
    const attackDelta = aCap.attackRange - bCap.attackRange;
    if (!aCap.isMelee && !bCap.isMelee && Math.abs(attackDelta) >= 25) {
      const rShift = attackDelta >= 100 ? 3.0 : (attackDelta >= 50 ? 2.0 : 1.0);
      shift += attackDelta > 0 ? rShift : -rShift;
      if (attackDelta > 0) adv = `${aProf.championId} commands an attack range advantage (${aCap.attackRange} vs ${bCap.attackRange}), enabling tethered auto-attack harass.`;
    } else if (aCap.isMelee && bCap.isMelee && Math.abs(attackDelta) >= 25) {
      const bHasGapClose = (bCap.mobility.hasDashes || bCap.mobility.hasBlinks) && (bCap.crowdControl.hasPointAndClickCC || bCap.crowdControl.hasKnockup || bCap.offensive.isAutoAttackReliant);
      if (!(attackDelta > 0 && bHasGapClose)) {
        const mShift = attackDelta >= 75 ? 2.0 : (attackDelta >= 50 ? 1.4 : 1.0);
        shift += attackDelta > 0 ? mShift : -mShift;
        if (attackDelta > 0) adv = `${aProf.championId} holds a melee reach advantage (${aCap.attackRange} vs ${bCap.attackRange}), permitting first-strike spacing in close trades.`;
      }
    }
  }

  return { shift, advantage: adv, disadvantage: disadv };
}

function getDirectionalPokeShift(
  aProf: ChampionLaneProfile,
  aCap: ChampionCapabilities | null,
  bProf: ChampionLaneProfile,
  bCap: ChampionCapabilities | null
): DirectionalShift {
  let shift = 0;
  let adv: string | undefined;
  let disadv: string | undefined;

  const aPoke = ratingToLevel(aProf.poke);
  const bSustain = ratingToLevel(bProf.laneSustain) + (ratingToLevel(bProf.laneNeutralization) >= 3 ? 1 : 0);
  const aRange = rangeTierToLevel(aProf.effectiveRange);
  const bRange = rangeTierToLevel(bProf.effectiveRange);

  if (aCap?.utility.requiresAttachedHost) {
    return { shift: 0 };
  }
  if (bCap?.utility.requiresAttachedHost) {
    shift += 6.0;
    adv = `${aProf.championId}'s poke lands uncontested against ${bProf.championId}'s vulnerable isolated position.`;
    return { shift, advantage: adv };
  }

  const aIsSupport = isPureEnchanterOrSupport(aCap, aProf);
  const bIsSupport = isPureEnchanterOrSupport(bCap, bProf);

  const bIsUntargetableAssassin = Boolean(bCap?.defensive.hasInvulnerability && (ratingToLevel(bProf.allIn) >= 3 || ratingToLevel(bProf.earlyPower) >= 3));
  const aCanPokeSafely = aPoke >= 3 && (aRange >= bRange || aRange >= 2) && !bIsUntargetableAssassin && !(aIsSupport && !bIsSupport);
  const bHasAllInCounter = ratingToLevel(bProf.allIn) >= 3 && (bCap?.mobility.hasDashes || bCap?.mobility.hasBlinks) && !hasDisengagePeel(aCap);

  if (aCanPokeSafely) {
    if (bSustain <= 1) {
      if (bHasAllInCounter) {
        shift += 3.5;
        adv = `${aProf.championId} can consistently whittle down ${bProf.championId}, but must maintain spacing against all-in threats.`;
      } else {
        shift += 6.0;
        adv = `${aProf.championId}'s poke reliably chunks ${bProf.championId}, who lacks innate sustain to absorb continuous damage.`;
      }
    } else if (bSustain >= 3) {
      shift += bHasAllInCounter ? -1.5 : 2.0;
      if (!bHasAllInCounter) {
        adv = `${aProf.championId} consistently chips away at ${bProf.championId}'s high sustain, maintaining lane priority.`;
      }
    } else {
      shift += bHasAllInCounter ? 1.5 : 3.0;
      adv = `${aProf.championId}'s poke gradually wears down ${bProf.championId}'s health bar.`;
    }
  }

  // Innate sustain attrition in prolonged laning
  const aSustain = ratingToLevel(aProf.laneSustain) + (ratingToLevel(aProf.laneNeutralization) >= 3 ? 1 : 0);
  const sustainDiff = aSustain - bSustain;
  const bHasBurst = ratingToLevel(bProf.earlyPower) >= 3 && ratingToLevel(bProf.allIn) >= 3;

  if (sustainDiff >= 2 && !bHasBurst) {
    shift += 3.0;
    adv = adv || `${aProf.championId}'s superior innate lane sustain allows them to naturally recover health between trade windows, winning the war of attrition against ${bProf.championId}.`;
  }

  return { shift, advantage: adv, disadvantage: disadv };
}

function getDirectionalAllInShift(
  aProf: ChampionLaneProfile,
  aCap: ChampionCapabilities | null,
  bProf: ChampionLaneProfile,
  bCap: ChampionCapabilities | null,
  isSoloLane = true
): DirectionalShift {
  let shift = 0;
  const advs: string[] = [];
  const disadvs: string[] = [];

  const aIsSupport = isPureEnchanterOrSupport(aCap, aProf);
  const bIsSupport = isPureEnchanterOrSupport(bCap, bProf);

  // 1. Projectile Wall vs Projectile kits
  const bReliesOnProjectiles = bCap?.offensive.hasMajorProjectileUlt || (bProf.effectiveRange !== 'MELEE' && !bCap?.offensive.isAutoAttackReliant);
  if (aCap?.defensive.hasProjectileWall && bReliesOnProjectiles) {
    shift += 4.5;
    advs.push(`${aProf.championId}'s projectile denial wall completely blocks ${bProf.championId}'s primary abilities and ranged damage.`);
  }

  // 2. Spell Shield vs Decisive Single Spell
  const bHasDecisiveSpell = Boolean(bCap?.crowdControl.hasHook || bCap?.crowdControl.hasKnockup || bCap?.crowdControl.hasSuppression);
  if (aCap?.defensive.hasSpellShield && bHasDecisiveSpell) {
    shift += 3.5;
    advs.push(`${aProf.championId}'s spell shield reliably absorbs ${bProf.championId}'s primary initiation or crowd control.`);
  }

  // 3. Basic Attack Immunity vs Autoattack-Reliant Champions
  if (aCap?.defensive.hasBasicAttackImmunity && bCap?.offensive.isAutoAttackReliant) {
    shift += 7.0;
    advs.push(`${aProf.championId}'s basic attack immunity completely shuts down ${bProf.championId}'s auto-attack damage engine and on-hit trades.`);
  }

  // 4. Disengage Peel vs Melee Dash Initiation (e.g. Quinn E vs Renekton E)
  if (aCap && bCap) {
    if (!aCap.isMelee && bCap.isMelee && aCap.crowdControl.hasDisengagePeel && (bCap.mobility.hasDashes || bCap.mobility.hasLinearCharge) && !bCap.defensive.hasInvulnerability) {
      shift += 4.5;
      advs.push(`${aProf.championId}'s targeted disengage peel reliably cancels ${bProf.championId}'s melee dash initiation, denying all-in trades.`);
    }
  }

  // 5. Point-and-Click CC vs High-Mobility Dashes (only if reachable!)
  const aCanReachBWithPointAndClick = !(aCap?.isMelee && bCap && !bCap.isMelee && bCap.crowdControl.hasDisengagePeel);
  if (aCap?.crowdControl.hasPointAndClickCC && bCap?.mobility.dashIntensity === 'HIGH' && aCanReachBWithPointAndClick) {
    shift += 3.0;
    advs.push(`${aProf.championId}'s point-and-click crowd control reliably locks down ${bProf.championId}'s evasive mobility.`);
  }

  // 6. Suppression (Warwick R, Malzahar R)
  if (aCap?.crowdControl.hasSuppression && !bCap?.defensive.hasCCImmunity) {
    shift += 3.0;
    advs.push(`${aProf.championId}'s suppression crowd control immobilizes ${bProf.championId}, bypassing standard cleanse.`);
  }

  // 7. Temporary Damage Immunity / Parry Frames (Fizz E, Vladimir W, Fiora W, Kayle R)
  if (aCap?.defensive.hasInvulnerability) {
    const isMageMatchup = bCap?.utility.lowMobilitySquishy && bProf.cooldownDependence === 'HIGH';
    const invulnShift = isMageMatchup ? 4.5 : 2.5;
    shift += invulnShift;
    advs.push(`${aProf.championId} commands temporary damage immunity / parry frames to absorb burst and dodge decisive abilities.`);
  }

  // 8. Recurring Passive Shield (Camille, Malphite, Yasuo, Sett)
  if (aCap?.defensive.hasPassiveShield && !bCap?.offensive.hasShieldBreak) {
    shift += 2.0;
    advs.push(`${aProf.championId}'s recurring passive shield absorbs trade damage and grants free effective health in short trades.`);
  }

  // 9. Grounding CC vs Mobility
  const bIsMobile = Boolean(bCap?.mobility.hasDashes || bCap?.mobility.hasBlinks);
  if (aCap?.crowdControl.hasGrounding && bIsMobile) {
    shift += 3.5;
    advs.push(`${aProf.championId}'s grounding zone disables ${bProf.championId}'s dash and blink mobility.`);
  }

  // 10. Hook Mechanics
  const bIsMeleeCombatant = bCap?.isMelee && (ratingToLevel(bProf.earlyPower) >= 2 || ratingToLevel(bProf.allIn) >= 2 || bCap?.offensive.isAutoAttackReliant);
  if (aCap?.crowdControl.hasHook) {
    if (isSoloLane && bIsMeleeCombatant) {
      shift -= 2.5;
      disadvs.push(`${aProf.championId}'s hook pulls ${bProf.championId} directly into lethal melee trade range, severely disadvantaging ${aProf.championId} in 1v1 combat.`);
    } else {
      shift += 2.0;
      advs.push(`${aProf.championId} possesses hook displacement to force aggressive trades.`);
    }
  }

  // 11. Channeled Ultimate Interruption (Level 6 Interaction)
  // Only applies to genuine combat channeled ultimates
  const aHasHardCC = Boolean(aCap?.crowdControl.hasKnockup || aCap?.crowdControl.hasSilence || aCap?.crowdControl.hasSuppression || aCap?.crowdControl.hasHook || aCap?.crowdControl.hasPointAndClickCC);
  if (bCap?.offensive.isChanneledUlt && aHasHardCC) {
    const isPureDefensiveChannel = Boolean(bCap?.offensive.isDefensiveChannelUlt);
    const ultShift = isPureDefensiveChannel ? 0.8 : 1.8;
    shift += ultShift;
    advs.push(`${aProf.championId} holds reliable crowd control to interrupt ${bProf.championId}'s post-6 channeled ultimate.`);
  }

  // 12. Percentage Max HP / True Damage vs high HP or tank sustain
  const aHpShred = Boolean((aCap?.offensive.hasPercentMaxHp || aCap?.offensive.hasTrueDamage) && (bProf.laneSustain === 'HIGH' || bProf.laneSustain === 'VERY_HIGH' || bCap?.utility.inflatedResistancesTank));
  if (aHpShred) {
    shift += 2.5;
    advs.push(`${aProf.championId}'s percentage maximum health or true damage cuts through ${bProf.championId}'s defensive durability.`);
  }

  // 13. Solo Combatant vs Non-Autonomous Support Dueling Power
  const aEffectivePower = (isSoloLane && aIsSupport) ? 1 : ratingToLevel(aProf.earlyPower);
  const bEffectivePower = (isSoloLane && bIsSupport) ? 1 : ratingToLevel(bProf.earlyPower);
  const powerDelta = aEffectivePower - bEffectivePower;
  if (powerDelta > 0) {
    shift += powerDelta * 1.8;
    advs.push(`${aProf.championId} possesses stronger early stat-check dueling power in direct trades.`);
  }

  return { shift, advantage: advs.join(' '), disadvantage: disadvs.join(' ') };
}

function getDirectionalWaveShift(
  aProf: ChampionLaneProfile,
  aCap: ChampionCapabilities | null,
  bProf: ChampionLaneProfile,
  bCap: ChampionCapabilities | null
): DirectionalShift {
  let shift = 0;
  let adv: string | undefined;
  let disadv: string | undefined;

  const aWave = ratingToLevel(aProf.waveclear);
  const bWave = ratingToLevel(bProf.waveclear);
  const aRange = rangeTierToLevel(aProf.effectiveRange);
  const bRange = rangeTierToLevel(bProf.effectiveRange);

  const waveDelta = aWave - bWave;
  if (waveDelta >= 2) {
    const bHasHarass = (ratingToLevel(bProf.poke) >= 2 || ratingToLevel(bProf.earlyPower) >= 2) && bRange >= 2;
    if (aRange === 0 && bRange > 0 && bHasHarass) {
      shift += 2.0;
      adv = `${aProf.championId} has waveclear tools, but must respect ${bProf.championId}'s ranged harass when stepping up to hit minion waves.`;
    } else {
      shift += 5.5;
      adv = `${aProf.championId} maintains dominant waveclear and push priority, dictating lane tempo and river rotations.`;
    }
  } else if (waveDelta === 1) {
    shift += 2.0;
    adv = `${aProf.championId} holds a slight waveclear advantage, granting faster level spikes and minion push tempo.`;
  }

  const priorityDelta = ratingToLevel(aProf.lanePriority) - ratingToLevel(bProf.lanePriority);
  if (priorityDelta >= 2) {
    shift += 1.8;
    adv = (adv ? adv + ' ' : '') + `${aProf.championId} establishes superior lane priority for early river and jungle skirmishes.`;
  }

  return { shift, advantage: adv, disadvantage: disadv };
}

function getDirectionalViabilityShift(
  aProf: ChampionLaneProfile,
  aCap: ChampionCapabilities | null,
  bProf: ChampionLaneProfile,
  bCap: ChampionCapabilities | null,
  isSoloLane = true
): DirectionalShift {
  if (!isSoloLane) return { shift: 0 };

  let shift = 0;
  let adv: string | undefined;
  let disadv: string | undefined;

  const aIsSupport = isPureEnchanterOrSupport(aCap, aProf);
  const bIsSupport = isPureEnchanterOrSupport(bCap, bProf);

  // Attached host dependency (Yuumi)
  if (aCap?.utility.requiresAttachedHost && !bCap?.utility.requiresAttachedHost) {
    shift -= 14.0;
    disadv = `${aProf.championId}'s kit fundamentally requires an attached host, leaving them completely dysfunctional in isolated solo lane combat.`;
  } else if (!aCap?.utility.requiresAttachedHost && bCap?.utility.requiresAttachedHost) {
    shift += 14.0;
    adv = `${aProf.championId} completely exploits ${bProf.championId}'s host-dependency, controlling every wave and trade in solo isolation.`;
  }

  // Pure Support facing a Solo Combatant
  if (aIsSupport && !bIsSupport) {
    const bHasSustainOrFarming = ratingToLevel(bProf.laneSustain) >= 3 || ratingToLevel(bProf.laneNeutralization) >= 3 || bCap?.offensive.isAutoAttackReliant;
    if (bHasSustainOrFarming) {
      shift -= 10.5;
      disadv = `${aProf.championId} lacks autonomous solo combat damage and waveclear to contest ${bProf.championId}. ${bProf.championId} secures completely uncontested minion farming, freely sustaining through trades and dictating lane freezes.`;
    } else {
      shift -= 8.5;
      disadv = `${aProf.championId} lacks autonomous solo combat agency and cannot contest minion waves against ${bProf.championId}'s combat profile.`;
    }
  } else if (!aIsSupport && bIsSupport) {
    const aHasSustainOrFarming = ratingToLevel(aProf.laneSustain) >= 3 || ratingToLevel(aProf.laneNeutralization) >= 3 || aCap?.offensive.isAutoAttackReliant;
    if (aHasSustainOrFarming) {
      shift += 10.5;
      adv = `${aProf.championId} secures completely uncontested minion farming and wave control against ${bProf.championId}'s non-combatant profile, sustaining freely through trades.`;
    } else {
      shift += 8.5;
      adv = `${aProf.championId} dominates wave control and trades against ${bProf.championId}'s lack of solo combat agency.`;
    }
  }

  // Zero waveclear freeze penalty
  if (aProf.waveclear === 'NONE' && bProf.waveclear !== 'NONE') {
    shift -= 6.0;
    disadv = (disadv ? disadv + ' ' : '') + `${bProf.championId} can permanently freeze minion waves against ${aProf.championId}'s lack of waveclear.`;
  } else if (bProf.waveclear === 'NONE' && aProf.waveclear !== 'NONE') {
    shift += 6.0;
    adv = (adv ? adv + ' ' : '') + `${aProf.championId} can freeze waves at will, completely starving ${bProf.championId} of gold and minion experience.`;
  }

  return { shift, advantage: adv, disadvantage: disadv };
}

// -----------------------------------------------------------------------------
// PUBLIC EVALUATION FACTOR FUNCTIONS (Strict Mathematical Anti-Symmetry)
// -----------------------------------------------------------------------------

export function evaluateRangeAndSpacing(
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  const fwd = getDirectionalRangeShift(allyProfile, allyCap, oppProfile, oppCap);
  const rev = getDirectionalRangeShift(oppProfile, oppCap, allyProfile, allyCap);
  const impact = (fwd.shift - rev.shift) / 2;

  if (Math.abs(impact) < 1.0) return null;
  const favorsAlly = impact > 0;

  return {
    impact,
    category: 'Range & Spacing Control',
    advantage: favorsAlly ? fwd.advantage : rev.disadvantage,
    disadvantage: !favorsAlly ? fwd.disadvantage : rev.advantage,
    counterplay: favorsAlly ? fwd.counterplay : rev.counterplay
  };
}

export function evaluatePokeVsSustain(
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  const fwd = getDirectionalPokeShift(allyProfile, allyCap, oppProfile, oppCap);
  const rev = getDirectionalPokeShift(oppProfile, oppCap, allyProfile, allyCap);
  const impact = (fwd.shift - rev.shift) / 2;

  if (Math.abs(impact) < 1.0) return null;
  const favorsAlly = impact > 0;

  return {
    impact,
    category: 'Poke vs Sustain Dynamic',
    advantage: favorsAlly ? fwd.advantage : rev.disadvantage,
    disadvantage: !favorsAlly ? fwd.disadvantage : rev.advantage,
    counterplay: favorsAlly ? fwd.counterplay : rev.counterplay
  };
}

export function evaluateAllInAndDefensiveTools(
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null,
  isSoloLane = true
): InteractionFactor | null {
  const fwd = getDirectionalAllInShift(allyProfile, allyCap, oppProfile, oppCap, isSoloLane);
  const rev = getDirectionalAllInShift(oppProfile, oppCap, allyProfile, allyCap, isSoloLane);
  const impact = (fwd.shift - rev.shift) / 2;

  if (Math.abs(impact) < 1.0) return null;
  const favorsAlly = impact > 0;

  return {
    impact,
    category: 'All-In & Kit Counterplay',
    advantage: favorsAlly ? fwd.advantage : rev.disadvantage,
    disadvantage: !favorsAlly ? fwd.disadvantage : rev.advantage,
    counterplay: favorsAlly ? fwd.counterplay : rev.counterplay
  };
}

export function evaluateWaveAndPriority(
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  const fwd = getDirectionalWaveShift(allyProfile, allyCap, oppProfile, oppCap);
  const rev = getDirectionalWaveShift(oppProfile, oppCap, allyProfile, allyCap);
  const impact = (fwd.shift - rev.shift) / 2;

  if (Math.abs(impact) < 1.0) return null;
  const favorsAlly = impact > 0;

  return {
    impact,
    category: 'Wave Control & Resource Management',
    advantage: favorsAlly ? fwd.advantage : rev.disadvantage,
    disadvantage: !favorsAlly ? fwd.disadvantage : rev.advantage
  };
}

export function evaluateContextualSoloViability(
  allyParticipant: LaneParticipant,
  allyProfile: ChampionLaneProfile,
  allyCap: ChampionCapabilities | null,
  oppParticipant: LaneParticipant,
  oppProfile: ChampionLaneProfile,
  oppCap: ChampionCapabilities | null
): InteractionFactor | null {
  const isSoloRole = allyParticipant.role === 'TOP' || allyParticipant.role === 'MID';
  if (!isSoloRole) return null;

  const fwd = getDirectionalViabilityShift(allyProfile, allyCap, oppProfile, oppCap, true);
  const rev = getDirectionalViabilityShift(oppProfile, oppCap, allyProfile, allyCap, true);
  const impact = (fwd.shift - rev.shift) / 2;

  if (Math.abs(impact) < 1.0) return null;
  const favorsAlly = impact > 0;

  return {
    impact,
    category: 'Solo Lane Viability & Kit Isolation',
    advantage: favorsAlly ? fwd.advantage : rev.disadvantage,
    disadvantage: !favorsAlly ? fwd.disadvantage : rev.advantage
  };
}

// -----------------------------------------------------------------------------
// UNIFIED ANTI-SYMMETRIC PROTOTYPE ENGINE
// -----------------------------------------------------------------------------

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
/**
 * Centrado por campeón. Auditoría contra Master+ (audit:lane): el valor medio de línea de cada campeón contra el campo
 * correlaciona NEGATIVO con su winrate en el rol (TOP -0.20, JUNGLE -0.24): el motor sobrevalora campeones de línea
 * fuertes en los primeros minutos (Jayce, Quinn, Varus) y subvalora escaladores, pero la señal específica de cada cruce
 * (valor − promedio de cada campeón) sí es positiva (+0.19). Se resta la ventaja "genérica" de cada campeón, conservando
 * lo específico del cruce. Antisimétrico: c(a,b) + c(b,a) = 100. Sin evidencia de ladder (no hay campo) no se centra.
 */
const LANE_CENTER_K = (() => { const e = typeof process !== 'undefined' ? Number(process.env?.DM_LANE_CENTER_K) : NaN; return Number.isFinite(e) ? e : 1; })();
const meanCache = new Map<string, number | null>();
function championLaneMean(id: string, role: Role): number | null {
  // Fuera de rol (no se juega ahí en ladder) no se "perdona" su debilidad genérica: se deja la del motor (referencia 50).
  const w = ladderRoleWeight(id, role); if (w <= 0) return 50;
  const key = `${role}|${id}`; if (meanCache.has(key)) return meanCache.get(key)!;
  meanCache.set(key, null); // evita recursión
  let s = 0, c = 0;
  for (const o of ladderRoleField(role)) {
    if (o === id) continue;
    try { s += blendPhases(() => evaluateSoloLaneValueAt({ championId: id, role }, { championId: o, role })).laneValue; c++; } catch { /* sin perfil */ }
  }
  const m = c >= 5 ? 50 + w * (s / c - 50) : null; meanCache.set(key, m); return m;
}
function centeredBase(ally: LaneParticipant, opponent: LaneParticipant, base: LaneValueAnalysis): LaneValueAnalysis {
  if (LANE_CENTER_K <= 0 || ally.role !== opponent.role || !['TOP', 'JUNGLE', 'MID'].includes(ally.role)) return base;
  const ma = championLaneMean(ally.championId, ally.role as Role), mb = championLaneMean(opponent.championId, opponent.role as Role);
  if (ma == null || mb == null) return base;
  const v = Math.round(Math.max(0, Math.min(100, base.laneValue - LANE_CENTER_K * (ma - mb))) * 100) / 100;
  return { ...base, laneValue: v, laneVerdict: verdictOf(v) };
}

export function evaluateSoloLaneValue(ally: LaneParticipant, opponent: LaneParticipant): LaneValueAnalysis {
  const base = centeredBase(ally, opponent, blendPhases(() => evaluateSoloLaneValueAt(ally, opponent)));
  // Evidencia empírica de ladder Master+ para este cruce exacto (si hay muestra).
  const adj = ladderMatchupAdjustment(ally.role, ally.championId, opponent.championId);
  if (!adj) return base;
  const v = Math.round(Math.max(0, Math.min(100, base.laneValue + adj.delta)) * 100) / 100;
  return {
    ...base, laneValue: v, laneVerdict: verdictOf(v),
    keyFactors: [...base.keyFactors, `Ladder Master+: ${(adj.winRate * 100).toFixed(0)}% de victorias en este cruce (${Math.round(adj.games)} partidas) → ${adj.delta > 0 ? '+' : ''}${adj.delta.toFixed(1)}`],
  };
}

function evaluateSoloLaneValueAt(
  ally: LaneParticipant,
  opponent: LaneParticipant
): LaneValueAnalysis {
  const allyProfile = getContextualLaneProfile(ally.championId, ally.role, activePhase);
  const oppProfile = getContextualLaneProfile(opponent.championId, opponent.role, activePhase);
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

  // Contextual capability adaptation: early transform lane range + solo-lane ally-targeted mobility guard
  const allyCap: ChampionCapabilities | null = allyCapRaw ? {
    ...allyCapRaw,
    attackRange: allyCapRaw.attackProfile?.earlyRange ?? allyCapRaw.attackRange,
    isMelee: allyCapRaw.attackProfile ? allyCapRaw.attackProfile.isMeleeEarly : allyCapRaw.isMelee,
    mobility: {
      ...allyCapRaw.mobility,
      hasDashes: (isAllySolo && allyCapRaw.mobility.requiresAllyTarget && !allyCapRaw.mobility.hasBlinks) ? false : allyCapRaw.mobility.hasDashes
    }
  } : null;

  const oppCap: ChampionCapabilities | null = oppCapRaw ? {
    ...oppCapRaw,
    attackRange: oppCapRaw.attackProfile?.earlyRange ?? oppCapRaw.attackRange,
    isMelee: oppCapRaw.attackProfile ? oppCapRaw.attackProfile.isMeleeEarly : oppCapRaw.isMelee,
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
  const pokeLevel = ratingToLevel(prof.poke);
  if (cap.offensive.isOnHitHypercarry) {
    return 1.0;
  }
  if (cap.offensive.isAutoAttackReliant) {
    // Pure AA carries / hypercarries without blink-poke spellcaster identity benefit heavily from AS/on-hit steroids
    if (!cap.mobility.hasBlinks && pokeLevel <= 3) {
      return 0.90;
    }
    // High-poke blink spellcasters (e.g. Ezreal) weave abilities more than sustained AA steroids
    if (cap.mobility.hasBlinks && pokeLevel >= 4) {
      return 0.55;
    }
    if (cap.mobility.hasDashes || cap.attackRange <= 525) {
      return 0.85;
    }
    if (cap.attackRange >= 600) {
      return 0.75;
    }
    return 0.70;
  }
  if (cap.mobility.dashIntensity === 'HIGH') {
    return 0.40;
  }
  return 0;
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
  const base = blendPhases(() => evaluateDuoLaneValueAt(allyAdc, allySupp, oppAdc, oppSupp));
  // Evidencia de ladder Master+: rendimiento de cada dúo (simétrico: solo si ambos tienen muestra), tope ±3.
  const x = ladderBotDuo(allyAdc.championId, allySupp.championId), y = ladderBotDuo(oppAdc.championId, oppSupp.championId);
  if (!x || !y) return base;
  const delta = Math.max(-3, Math.min(3, (x.edge - y.edge) * 100 * 0.6));
  if (Math.abs(delta) < 0.25) return base;
  const v = Math.round(Math.max(0, Math.min(100, base.laneValue + delta)) * 100) / 100;
  return {
    ...base, laneValue: v, laneVerdict: verdictOf(v),
    keyFactors: [...base.keyFactors, `Ladder Master+: dúo propio ${(x.winRate * 100).toFixed(0)}% vs rival ${(y.winRate * 100).toFixed(0)}% de victorias → ${delta > 0 ? '+' : ''}${delta.toFixed(1)}`],
  };
}

function evaluateDuoLaneValueAt(
  allyAdc: LaneParticipant,
  allySupp: LaneParticipant,
  oppAdc: LaneParticipant,
  oppSupp: LaneParticipant
): LaneValueAnalysis {
  const allyAdcProf = getContextualLaneProfile(allyAdc.championId, allyAdc.role, activePhase);
  const allySuppProf = getContextualLaneProfile(allySupp.championId, allySupp.role, activePhase);
  const oppAdcProf = getContextualLaneProfile(oppAdc.championId, oppAdc.role, activePhase);
  const oppSuppProf = getContextualLaneProfile(oppSupp.championId, oppSupp.role, activePhase);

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
    if (Math.abs(pokeDiff) >= 2) {
      const bonusCap = Math.abs(rawSpacingShift) >= 3.0 ? 0.55 : 1.0;
      const allyDoublePokeTempo = allyDoubleRanged && ratingToLevel(allyAdcProf.poke) >= 3 && ratingToLevel(allySuppProf.poke) >= 3 ? (oppTrueSustain <= 1 ? 1.5 : 0.7) : 0;
      const oppDoublePokeTempo = oppDoubleRanged && ratingToLevel(oppAdcProf.poke) >= 3 && ratingToLevel(oppSuppProf.poke) >= 3 ? (allyTrueSustain <= 1 ? 1.5 : 0.7) : 0;
      rawSpacingShift += pokeDiff * 1.15 * bonusCap + (allyDoublePokeTempo - oppDoublePokeTempo);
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
  // 3. ENCHANTER STEROID & RESCUE-TURNAROUND COMBAT AMPLIFICATION
  // =========================================================================
  const allySuppEff = getAbilityEffectProfile(allySupp.championId);
  const oppSuppEff = getAbilityEffectProfile(oppSupp.championId);
  const allyOnHitMult =
    (allySuppEff?.onHitBuffProvider || allySuppEff?.grantsAttackSpeed) && allyAdcCap?.offensive.isAutoAttackReliant
      ? 1.22
      : 1.0;
  const oppOnHitMult =
    (oppSuppEff?.onHitBuffProvider || oppSuppEff?.grantsAttackSpeed) && oppAdcCap?.offensive.isAutoAttackReliant
      ? 1.22
      : 1.0;

  const allySteroidFactor = allySuppCap?.utility.hasEnchanterSteroid ? calculateSteroidSynergyFactor(allyAdcCap, allyAdcProf) * allyOnHitMult : 0;
  const oppSteroidFactor = oppSuppCap?.utility.hasEnchanterSteroid ? calculateSteroidSynergyFactor(oppAdcCap, oppAdcProf) * oppOnHitMult : 0;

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

  // Rescue / Delivery & Counter-Turnaround 2v2 Duo Synergy (strictly anti-symmetric)
  const rescueTurnaroundScore = (
    adcCap: ChampionCapabilities | null,
    adcProf: ChampionLaneProfile,
    suppCap: ChampionCapabilities | null,
    suppProf: ChampionLaneProfile
  ): number => {
    const adcDelivers = Boolean(adcCap?.defensive.hasAllyRescue);
    const suppRescues = Boolean(suppCap?.defensive.hasAllyRescue);
    const adcAggressiveClose = !adcCap?.isMelee && (adcCap?.attackRange ?? 550) <= 550 && (ratingToLevel(adcProf.allIn) >= 3 || ratingToLevel(adcProf.earlyPower) >= 3);
    const suppTurnaroundKit = Boolean(
      suppCap?.utility.hasEnchanterSteroid &&
      (ratingToLevel(suppProf.poke) >= 2 || suppCap?.offensive.hasAOEInitiation || suppCap?.crowdControl.hasDisengagePeel || suppRescues)
    );
    if (adcDelivers && (suppTurnaroundKit || suppCap?.offensive.hasAOEInitiation || suppCap?.crowdControl.hasHook)) {
      return 2.6;
    }
    if (suppRescues && adcAggressiveClose) {
      return 2.0;
    }
    return 0;
  };
  const allyRescueSyn = rescueTurnaroundScore(allyAdcCap, allyAdcProf, allySuppCap, allySuppProf);
  const oppRescueSyn = rescueTurnaroundScore(oppAdcCap, oppAdcProf, oppSuppCap, oppSuppProf);
  const netRescueSyn = allyRescueSyn - oppRescueSyn;
  if (Math.abs(netRescueSyn) >= 0.8) {
    const favorsAlly = netRescueSyn > 0;
    ledger.recordInteraction({
      category: 'STEROID_AMPLIFICATION',
      interactionId: 'RESCUE_TURNAROUND_BOT_DUO',
      sourceKit: favorsAlly ? `${allyAdc.championId} + ${allySupp.championId}` : `${oppAdc.championId} + ${oppSupp.championId}`,
      targetKit: favorsAlly ? `${oppAdc.championId} + ${oppSupp.championId}` : `${allyAdc.championId} + ${allySupp.championId}`,
      causalEvent: favorsAlly
        ? `${allyAdc.championId} + ${allySupp.championId} chain rescue/delivery mechanics with aggressive 2v2 turnaround trading.`
        : `${oppAdc.championId} + ${oppSupp.championId} chain rescue/delivery mechanics with aggressive 2v2 turnaround trading.`,
      counterplay: 'Bait rescue or delivery cooldowns before committing full 2v2 all-ins.',
      netShift: netRescueSyn,
      keyFactor: favorsAlly ? 'Rescue-Delivery Turnaround Duo' : 'Opposing Rescue-Delivery Duo',
      advantage: favorsAlly ? `${allyAdc.championId} + ${allySupp.championId} enable aggressive all-in turnaround with safety net.` : undefined,
      disadvantage: !favorsAlly ? `${oppAdc.championId} + ${oppSupp.championId} enable aggressive turnaround all-ins.` : undefined,
    });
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
    const isDefensiveOnly = Boolean(oppSuppCap?.offensive.isDefensiveChannelUlt && !oppAdcCap?.offensive.isChanneledUlt);
    const ultShift = isDefensiveOnly ? 0.8 : 1.8;
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'ALLY_INTERRUPT_OPP_CHANNELED_ULT',
      sourceKit: `${allyAdc.championId} + ${allySupp.championId}`,
      targetKit: `${oppAdc.championId} + ${oppSupp.championId}`,
      causalEvent: `Allied crowd control provides reliable post-6 windows to interrupt enemy channeled ultimates.`,
      counterplay: `Enemy channeled ultimates must be held until allied crowd control cooldowns are exhausted.`,
      netShift: ultShift,
      keyFactor: 'Channeled Ultimate Interruption',
      advantage: `Allied crowd control reliably interrupts enemy channeled ultimates.`
    });
  }
  if (allyHasChanneledUlt && oppHasHardCC && !ledger.getEntries().some(e => e.interactionId === 'OPP_INTERRUPT_ALLY_CHANNELED_ULT')) {
    const isDefensiveOnly = Boolean(allySuppCap?.offensive.isDefensiveChannelUlt && !allyAdcCap?.offensive.isChanneledUlt);
    const ultShift = isDefensiveOnly ? 0.8 : 1.8;
    ledger.recordInteraction({
      category: 'MECHANICAL_NULLIFICATION',
      interactionId: 'OPP_INTERRUPT_ALLY_CHANNELED_ULT',
      sourceKit: `${oppAdc.championId} + ${oppSupp.championId}`,
      targetKit: `${allyAdc.championId} + ${allySupp.championId}`,
      causalEvent: `Enemy crowd control provides post-6 opportunities to interrupt allied channeled ultimates.`,
      counterplay: `Allied channeled abilities must be delayed until enemy crowd control is on cooldown.`,
      netShift: -ultShift,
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
  if (input.ally.role === 'SUPPORT' && input.allyAdc && input.opponentAdc) {
    return evaluateDuoLaneValue(
      input.allyAdc,
      input.ally,
      input.opponentAdc,
      input.opponent
    );
  }

  return evaluateSoloLaneValue(input.ally, input.opponent);
}
