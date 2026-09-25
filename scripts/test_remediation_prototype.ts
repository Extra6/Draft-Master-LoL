/**
 * Prototype testing for Phase 2.3.9
 */
import { getChampionLaneProfile, LANE_PROFILES_REGISTRY, ChampionLaneProfile } from '../src/utils/championLaneProfiles';
import { getChampionCapabilities, ChampionCapabilities } from '../src/utils/championCapabilities';
import { LaneParticipant, InteractionFactor } from '../src/utils/laneValueEngine';

function ratingToLevel(rating: string | undefined): number {
  switch (rating) {
    case 'VERY_HIGH': return 4;
    case 'HIGH': return 3;
    case 'MEDIUM': return 2;
    case 'LOW': return 1;
    default: return 0;
  }
}

function rangeTierToLevel(tier: string | undefined): number {
  switch (tier) {
    case 'EXTREME': return 4;
    case 'LONG': return 3;
    case 'MEDIUM': return 2;
    case 'SHORT': return 1;
    default: return 0;
  }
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

function symmetricRound(val: number): number {
  return val >= 0 ? Math.round(val) : -Math.round(-val);
}

export function mapShiftToLaneValue(totalShift: number, saturationThreshold = 36.0): number {
  if (totalShift === 0) return 50;
  const u = Math.max(-1.0, Math.min(1.0, totalShift / saturationThreshold));
  const g = 1.5 * u - 0.5 * Math.pow(u, 3);
  const dampenedShift = g * 50.0;
  const shift = symmetricRound(dampenedShift);
  return Math.max(0, Math.min(100, 50 + shift));
}

// -----------------------------------------------------------------------------
// DIRECTIONAL EVALUATION FUNCTIONS (Compute A's directional edge over B)
// -----------------------------------------------------------------------------

function getDirectionalRangeShift(
  aProf: ChampionLaneProfile,
  aCap: ChampionCapabilities | null,
  bProf: ChampionLaneProfile,
  bCap: ChampionCapabilities | null
): { shift: number; advantage?: string; disadvantage?: string } {
  let shift = 0;
  let adv: string | undefined;
  let disadv: string | undefined;

  const aRange = rangeTierToLevel(aProf.effectiveRange);
  const bRange = rangeTierToLevel(bProf.effectiveRange);

  // 1. Ranged vs Melee interaction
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
      adv = `${aProf.championId} possesses superior effective range (${aProf.effectiveRange}) and defensive peel to reliably deny ${bProf.championId}'s gap-close attempts.`;
    } else if (bHasGapClose && !aHasPeel) {
      // Melee has gap-close on vulnerable ranged
      const bKillThreat = ratingToLevel(bProf.allIn) >= 2 || ratingToLevel(bProf.earlyPower) >= 2;
      if (bKillThreat) {
        shift -= 5.5;
        disadv = `${bProf.championId}'s engage reach envelopes ${aProf.championId}'s attack range, turning spacing into lethal all-in angles.`;
      } else {
        shift += 1.5;
        adv = `${aProf.championId} maintains range superiority during neutral wave states.`;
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
): { shift: number; advantage?: string; disadvantage?: string } {
  let shift = 0;
  let adv: string | undefined;
  let disadv: string | undefined;

  const aPoke = ratingToLevel(aProf.poke);
  const bSustain = ratingToLevel(bProf.laneSustain) + (ratingToLevel(bProf.laneNeutralization) >= 3 ? 1 : 0);
  const aRange = rangeTierToLevel(aProf.effectiveRange);
  const bRange = rangeTierToLevel(bProf.effectiveRange);

  const bIsUntargetableAssassin = Boolean(bCap?.defensive.hasInvulnerability && (ratingToLevel(bProf.allIn) >= 3 || ratingToLevel(bProf.earlyPower) >= 3));
  const aCanPokeSafely = aPoke >= 3 && (aRange >= bRange || aRange >= 2) && !bIsUntargetableAssassin;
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
): { shift: number; advantage?: string; disadvantage?: string } {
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
    const isPureDefensiveChannel = bProf.championId.toLowerCase() === 'janna';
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
): { shift: number; advantage?: string; disadvantage?: string } {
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
): { shift: number; advantage?: string; disadvantage?: string } {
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
// UNIFIED ANTI-SYMMETRIC PROTOTYPE ENGINE
// -----------------------------------------------------------------------------

export function evaluateSoloLaneValuePrototype(
  ally: LaneParticipant,
  opponent: LaneParticipant
): { laneValue: number; totalShift: number; factors: string[]; adv: string[]; disadv: string[] } {
  const aProf = getChampionLaneProfile(ally.championId)!;
  const bProf = getChampionLaneProfile(opponent.championId)!;
  const aCap = getChampionCapabilities(ally.championId);
  const bCap = getChampionCapabilities(opponent.championId);

  // Range factor: anti-symmetric
  const rangeAB = getDirectionalRangeShift(aProf, aCap, bProf, bCap);
  const rangeBA = getDirectionalRangeShift(bProf, bCap, aProf, aCap);
  const rangeImpact = (rangeAB.shift - rangeBA.shift) / 2;

  // Poke factor: anti-symmetric
  const pokeAB = getDirectionalPokeShift(aProf, aCap, bProf, bCap);
  const pokeBA = getDirectionalPokeShift(bProf, bCap, aProf, aCap);
  const pokeImpact = (pokeAB.shift - pokeBA.shift) / 2;

  // All-In factor: anti-symmetric
  const allInAB = getDirectionalAllInShift(aProf, aCap, bProf, bCap, true);
  const allInBA = getDirectionalAllInShift(bProf, bCap, aProf, aCap, true);
  const allInImpact = (allInAB.shift - allInBA.shift) / 2;

  // Wave factor: anti-symmetric
  const waveAB = getDirectionalWaveShift(aProf, aCap, bProf, bCap);
  const waveBA = getDirectionalWaveShift(bProf, bCap, aProf, aCap);
  const waveImpact = (waveAB.shift - waveBA.shift) / 2;

  // Solo Viability factor: anti-symmetric
  const viabAB = getDirectionalViabilityShift(aProf, aCap, bProf, bCap, true);
  const viabBA = getDirectionalViabilityShift(bProf, bCap, aProf, aCap, true);
  const viabImpact = (viabAB.shift - viabBA.shift) / 2;

  const totalShift = rangeImpact + pokeImpact + allInImpact + waveImpact + viabImpact;
  const laneValue = mapShiftToLaneValue(totalShift, 36.0);

  const factors: string[] = [];
  const adv: string[] = [];
  const disadv: string[] = [];

  if (Math.abs(rangeImpact) >= 1.0) {
    factors.push('Range & Spacing Control');
    if (rangeAB.advantage) adv.push(rangeAB.advantage);
    if (rangeAB.disadvantage) disadv.push(rangeAB.disadvantage);
  }
  if (Math.abs(pokeImpact) >= 1.0) {
    factors.push('Poke vs Sustain Dynamic');
    if (pokeAB.advantage) adv.push(pokeAB.advantage);
    if (pokeAB.disadvantage) disadv.push(pokeAB.disadvantage);
  }
  if (Math.abs(allInImpact) >= 1.0) {
    factors.push('All-In & Kit Counterplay');
    if (allInAB.advantage) adv.push(allInAB.advantage);
    if (allInAB.disadvantage) disadv.push(allInAB.disadvantage);
  }
  if (Math.abs(waveImpact) >= 1.0) {
    factors.push('Wave Control & Resource Management');
    if (waveAB.advantage) adv.push(waveAB.advantage);
    if (waveAB.disadvantage) disadv.push(waveAB.disadvantage);
  }
  if (Math.abs(viabImpact) >= 1.0) {
    factors.push('Solo Lane Viability & Kit Isolation');
    if (viabAB.advantage) adv.push(viabAB.advantage);
    if (viabAB.disadvantage) disadv.push(viabAB.disadvantage);
  }

  return {
    laneValue,
    totalShift,
    factors,
    adv,
    disadv
  };
}

// -----------------------------------------------------------------------------
// TEST RUNNER
// -----------------------------------------------------------------------------
const testMatchups: [string, string, 'TOP' | 'MID'][] = [
  ['Alistar', 'Nasus', 'TOP'],
  ['Blitzcrank', 'Nasus', 'TOP'],
  ['Nautilus', 'Nasus', 'TOP'],
  ['Leona', 'Nasus', 'TOP'],
  ['Taric', 'Nasus', 'TOP'],
  ['Renekton', 'Quinn', 'TOP'],
  ['Irelia', 'Jax', 'TOP'],
  ['Syndra', 'Fizz', 'MID'],
  ['Anivia', 'Kassadin', 'MID'],
  ['Zed', 'Malzahar', 'MID'],
  ['Soraka', 'Janna', 'TOP'],
  ['Sona', 'Janna', 'TOP'],
  ['Sona', 'Soraka', 'TOP'],
  ['Teemo', 'Garen', 'TOP'],
  ['Vayne', 'Darius', 'TOP'],
  ['Poppy', 'Riven', 'TOP'],
  ['Singed', 'Fiora', 'TOP'],
  ['ChoGath', 'Vayne', 'TOP'],
  ['Kassadin', 'Pantheon', 'MID'],
  ['Kayle', 'Darius', 'TOP'],
  ['Yuumi', 'Darius', 'TOP']
];

console.log('Testing Prototype Remediation:\n');
for (const [a, b, r] of testMatchups) {
  const fwd = evaluateSoloLaneValuePrototype({ championId: a, role: r }, { championId: b, role: r });
  const rev = evaluateSoloLaneValuePrototype({ championId: b, role: r }, { championId: a, role: r });
  console.log(`${a.padEnd(11)} vs ${b.padEnd(11)} => ${fwd.laneValue.toString().padStart(3)} / ${rev.laneValue.toString().padStart(3)} (sum: ${fwd.laneValue + rev.laneValue}) | Factors: [${fwd.factors.join(', ')}]`);
}
