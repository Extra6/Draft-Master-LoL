/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getChampionCapabilities, ChampionCapabilities } from '../src/utils/championCapabilities';
import { getChampionLaneProfile, ChampionLaneProfile, LaneRating, EffectiveRangeTier } from '../src/utils/championLaneProfiles';
import { calculateLaneValue, evaluateDuoLaneValue, evaluateSoloLaneValue, LaneMatchupInput } from '../src/utils/laneValueEngine';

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

function symmetricRound(val: number): number {
  return val >= 0 ? Math.round(val) : -Math.round(-val);
}

function isHardEngageSupport(cap: ChampionCapabilities | null, prof: ChampionLaneProfile): boolean {
  if (!cap) return false;
  if (cap.crowdControl.hasHook) return true;
  if (cap.crowdControl.hasKnockup && (cap.isMelee || cap.mobility.hasDashes || cap.attackRange <= 300)) return true;
  if (cap.offensive.hasAOEInitiation && (cap.isMelee || cap.mobility.hasDashes)) return true;
  if (cap.crowdControl.hasPointAndClickCC && cap.isMelee) return true;
  return false;
}

function isBurstFollowUpAdc(cap: ChampionCapabilities | null, prof: ChampionLaneProfile): boolean {
  if (ratingToLevel(prof.earlyPower) >= 3) return true;
  if (ratingToLevel(prof.allIn) >= 4) return true;
  if (cap && ratingToLevel(prof.earlyPower) >= 2 && cap.mobility.hasDashes && cap.offensive.isAutoAttackReliant) return true;
  return false;
}

// Instrumented evaluator that outputs step-by-step point contributions
export function traceDuoEvaluation(a1: string, s1: string, a2: string, s2: string, ablationBlock?: string) {
  const allyAdcProf = getChampionLaneProfile(a1)!;
  const allySuppProf = getChampionLaneProfile(s1)!;
  const oppAdcProf = getChampionLaneProfile(a2)!;
  const oppSuppProf = getChampionLaneProfile(s2)!;

  const allyAdcCap = getChampionCapabilities(a1)!;
  const allySuppCap = getChampionCapabilities(s1)!;
  const oppAdcCap = getChampionCapabilities(a2)!;
  const oppSuppCap = getChampionCapabilities(s2)!;

  const breakdown: Record<string, number> = {
    'ADC_ADC_Range': 0,
    'ADC_ADC_EarlyPower': 0,
    'DoubleRanged_Siege': 0,
    'Poke_Sustain': 0,
    'Engage_Ally': 0,
    'Engage_Opp': 0,
    'Synergy_Steroid': 0,
    'Support_ShieldBreak': 0,
    'Support_AttackImmunity': 0,
    'Wave_Control': 0
  };

  // 1. ADC ↔ ADC Direct Spacing & Early Trading Power
  if (ablationBlock !== 'ADC_ADC') {
    const adcRangeDiff = (allyAdcCap.attackRange ?? 550) - (oppAdcCap.attackRange ?? 550);
    if (adcRangeDiff >= 100) breakdown['ADC_ADC_Range'] += 3.5;
    else if (adcRangeDiff <= -100) breakdown['ADC_ADC_Range'] -= 3.5;
    else if (adcRangeDiff >= 50) breakdown['ADC_ADC_Range'] += 1.5;
    else if (adcRangeDiff <= -50) breakdown['ADC_ADC_Range'] -= 1.5;

    const adcEarlyPowerDiff = ratingToLevel(allyAdcProf.earlyPower) - ratingToLevel(oppAdcProf.earlyPower);
    if (adcEarlyPowerDiff >= 2) breakdown['ADC_ADC_EarlyPower'] += 2.5;
    else if (adcEarlyPowerDiff <= -2) breakdown['ADC_ADC_EarlyPower'] -= 2.5;
  }

  // 2. Double-Ranged Siege & Spacing vs Melee Support
  if (ablationBlock !== 'DoubleRanged') {
    const allyAdcRange = allyAdcCap.attackRange ?? 550;
    const oppAdcRange = oppAdcCap.attackRange ?? 550;
    const allySuppRange = allySuppCap.attackRange ?? 500;
    const oppSuppRange = oppSuppCap.attackRange ?? 500;

    const allyDoubleRanged = allyAdcRange >= 500 && allySuppRange >= 450;
    const oppDoubleRanged = oppAdcRange >= 500 && oppSuppRange >= 450;
    const allyMeleeSupp = Boolean(allySuppCap.isMelee || allySuppRange <= 250);
    const oppMeleeSupp = Boolean(oppSuppCap.isMelee || oppSuppRange <= 250);

    const allySuppHasHardEngage = isHardEngageSupport(allySuppCap, allySuppProf);
    const oppSuppHasHardEngage = isHardEngageSupport(oppSuppCap, oppSuppProf);

    const allyAdcBurst = isBurstFollowUpAdc(allyAdcCap, allyAdcProf);
    const oppAdcBurst = isBurstFollowUpAdc(oppAdcCap, oppAdcProf);

    const allyHasPeel = Boolean(
      allySuppCap.crowdControl.hasDisengagePeel ||
      allySuppCap.crowdControl.createsAntiDashZone ||
      allySuppCap.defensive.hasProjectileWall ||
      allyAdcCap.crowdControl.hasDisengagePeel ||
      (ratingToLevel(allySuppProf.laneNeutralization) >= 2 && allySuppCap.crowdControl.hasKnockup)
    );
    const oppHasPeel = Boolean(
      oppSuppCap.crowdControl.hasDisengagePeel ||
      oppSuppCap.crowdControl.createsAntiDashZone ||
      oppSuppCap.defensive.hasProjectileWall ||
      oppAdcCap.crowdControl.hasDisengagePeel ||
      (ratingToLevel(oppSuppProf.laneNeutralization) >= 2 && oppSuppCap.crowdControl.hasKnockup)
    );

    if (allyDoubleRanged && oppMeleeSupp) {
      if (!oppSuppHasHardEngage) breakdown['DoubleRanged_Siege'] += 5.0;
      else if (!oppAdcBurst) breakdown['DoubleRanged_Siege'] += 5.5;
      else if (allyHasPeel || Boolean(allyAdcCap.mobility.hasBlinks)) breakdown['DoubleRanged_Siege'] += 3.5;
      else breakdown['DoubleRanged_Siege'] += 1.0;
    } else if (oppDoubleRanged && allyMeleeSupp) {
      if (!allySuppHasHardEngage) breakdown['DoubleRanged_Siege'] -= 5.0;
      else if (!allyAdcBurst) breakdown['DoubleRanged_Siege'] -= 5.5;
      else if (oppHasPeel || Boolean(oppAdcCap.mobility.hasBlinks)) breakdown['DoubleRanged_Siege'] -= 3.5;
      else breakdown['DoubleRanged_Siege'] -= 1.0;
    }
  }

  // 3. Poke & Attrition vs Sustain & Shields
  if (ablationBlock !== 'Poke_Sustain') {
    const allyPoke = (ratingToLevel(allyAdcProf.poke) + ratingToLevel(allySuppProf.poke)) / 2;
    const oppPoke = (ratingToLevel(oppAdcProf.poke) + ratingToLevel(oppSuppProf.poke)) / 2;
    const allySustain = Math.max(ratingToLevel(allyAdcProf.laneSustain), ratingToLevel(allySuppProf.laneSustain)) +
      (allySuppCap.utility.hasEnchanterSteroid ? 1 : 0);
    const oppSustain = Math.max(ratingToLevel(oppAdcProf.laneSustain), ratingToLevel(oppSuppProf.laneSustain)) +
      (oppSuppCap.utility.hasEnchanterSteroid ? 1 : 0);

    if (allyPoke >= 2.5) {
      if (oppSustain >= 2) breakdown['Poke_Sustain'] += 1.0;
      else breakdown['Poke_Sustain'] += 4.5;
    }
    if (oppPoke >= 2.5) {
      if (allySustain >= 2) breakdown['Poke_Sustain'] -= 1.0;
      else breakdown['Poke_Sustain'] -= 4.5;
    }
  }

  // 4. Engage Initiation ↔ Target Vulnerability ↔ ADC Follow-Up
  if (ablationBlock !== 'Engage_FollowUp') {
    const oppAdcIsImmobile = Boolean(!oppAdcCap.mobility.hasDashes && !oppAdcCap.mobility.hasBlinks);
    const oppAdcIsElusive = Boolean(oppAdcCap.mobility.hasBlinks || oppAdcCap.mobility.dashIntensity === 'HIGH');
    const oppSuppSquishy = Boolean(!oppSuppCap.utility.inflatedResistancesTank && !oppSuppCap.isMelee);
    const oppSuppImmobile = Boolean(!oppSuppCap.mobility.hasDashes && !oppSuppCap.mobility.hasBlinks);

    const allyAdcIsImmobile = Boolean(!allyAdcCap.mobility.hasDashes && !allyAdcCap.mobility.hasBlinks);
    const allyAdcIsElusive = Boolean(allyAdcCap.mobility.hasBlinks || allyAdcCap.mobility.dashIntensity === 'HIGH');
    const allySuppSquishy = Boolean(!allySuppCap.utility.inflatedResistancesTank && !allySuppCap.isMelee);
    const allySuppImmobile = Boolean(!allySuppCap.mobility.hasDashes && !allySuppCap.mobility.hasBlinks);

    const allyAdcHasGapClose = Boolean(allyAdcCap.mobility.hasDashes || allyAdcCap.mobility.hasBlinks);
    const oppAdcHasGapClose = Boolean(oppAdcCap.mobility.hasDashes || oppAdcCap.mobility.hasBlinks);

    const allyHasSpellShield = Boolean(allySuppCap.defensive.hasSpellShield);
    const oppHasSpellShield = Boolean(oppSuppCap.defensive.hasSpellShield);

    const oppHasPointAndClickPeel = Boolean(oppSuppCap.crowdControl.hasPointAndClickCC);
    const allyHasPointAndClickPeel = Boolean(allySuppCap.crowdControl.hasPointAndClickCC);

    const allySuppHasHardEngage = isHardEngageSupport(allySuppCap, allySuppProf);
    const oppSuppHasHardEngage = isHardEngageSupport(oppSuppCap, oppSuppProf);

    const allyAdcBurst = isBurstFollowUpAdc(allyAdcCap, allyAdcProf);
    const oppAdcBurst = isBurstFollowUpAdc(oppAdcCap, oppAdcProf);

    const allyHasPeel = Boolean(
      allySuppCap.crowdControl.hasDisengagePeel ||
      allySuppCap.crowdControl.createsAntiDashZone ||
      allySuppCap.defensive.hasProjectileWall ||
      allyAdcCap.crowdControl.hasDisengagePeel ||
      (ratingToLevel(allySuppProf.laneNeutralization) >= 2 && allySuppCap.crowdControl.hasKnockup)
    );
    const oppHasPeel = Boolean(
      oppSuppCap.crowdControl.hasDisengagePeel ||
      oppSuppCap.crowdControl.createsAntiDashZone ||
      oppSuppCap.defensive.hasProjectileWall ||
      oppAdcCap.crowdControl.hasDisengagePeel ||
      (ratingToLevel(oppSuppProf.laneNeutralization) >= 2 && oppSuppCap.crowdControl.hasKnockup)
    );

    if (allySuppHasHardEngage) {
      if (oppHasSpellShield) breakdown['Engage_Ally'] -= 5.0;
      else if (oppHasPointAndClickPeel && allyAdcHasGapClose) breakdown['Engage_Ally'] -= 3.5;
      else if (oppHasPeel) breakdown['Engage_Ally'] -= 2.0;
      else {
        if (allyAdcBurst) {
          if (oppAdcIsImmobile || (oppSuppSquishy && oppSuppImmobile)) breakdown['Engage_Ally'] += 6.0;
          else if (oppAdcIsElusive) breakdown['Engage_Ally'] += 2.5;
        } else {
          breakdown['Engage_Ally'] += 0.5;
        }
      }
    }

    if (oppSuppHasHardEngage) {
      if (allyHasSpellShield) breakdown['Engage_Opp'] += 5.0;
      else if (allyHasPointAndClickPeel && oppAdcHasGapClose) breakdown['Engage_Opp'] += 3.5;
      else if (allyHasPeel) breakdown['Engage_Opp'] += 2.0;
      else {
        if (oppAdcBurst) {
          if (allyAdcIsImmobile || (allySuppSquishy && allySuppImmobile)) breakdown['Engage_Opp'] -= 6.0;
          else if (allyAdcIsElusive) breakdown['Engage_Opp'] -= 2.5;
        } else {
          breakdown['Engage_Opp'] -= 0.5;
        }
      }
    }
  }

  // 5. ADC-Support Synergy
  if (ablationBlock !== 'Synergy_Steroid') {
    const allyHasSteroidSynergy = Boolean(
      allyAdcCap &&
      (allyAdcCap.offensive.isAutoAttackReliant || allyAdcCap.mobility.dashIntensity === 'HIGH') &&
      allySuppCap.utility.hasEnchanterSteroid
    );
    const oppHasSteroidSynergy = Boolean(
      oppAdcCap &&
      (oppAdcCap.offensive.isAutoAttackReliant || oppAdcCap.mobility.dashIntensity === 'HIGH') &&
      oppSuppCap.utility.hasEnchanterSteroid
    );

    if (allyHasSteroidSynergy && !oppHasSteroidSynergy) breakdown['Synergy_Steroid'] += 3.5;
    else if (!allyHasSteroidSynergy && oppHasSteroidSynergy) breakdown['Synergy_Steroid'] -= 3.5;
  }

  // 6. Support Counters
  if (ablationBlock !== 'Support_Counters') {
    if (allySuppCap.offensive.hasShieldBreak && (oppSuppCap.utility.hasEnchanterSteroid || oppSuppCap.defensive.hasPassiveShield)) {
      breakdown['Support_ShieldBreak'] += 3.5;
    } else if (oppSuppCap.offensive.hasShieldBreak && (allySuppCap.utility.hasEnchanterSteroid || allySuppCap.defensive.hasPassiveShield)) {
      breakdown['Support_ShieldBreak'] -= 3.5;
    }

    if (allySuppCap.defensive.hasBasicAttackImmunity && oppAdcCap.offensive.isAutoAttackReliant) {
      breakdown['Support_AttackImmunity'] += 3.0;
    } else if (oppSuppCap.defensive.hasBasicAttackImmunity && allyAdcCap.offensive.isAutoAttackReliant) {
      breakdown['Support_AttackImmunity'] -= 3.0;
    }
  }

  // 7. Wave Control
  if (ablationBlock !== 'Wave_Control') {
    const allyCombinedWave = (ratingToLevel(allyAdcProf.waveclear) + ratingToLevel(allySuppProf.waveclear)) / 2;
    const oppCombinedWave = (ratingToLevel(oppAdcProf.waveclear) + ratingToLevel(oppSuppProf.waveclear)) / 2;
    const waveDiff = allyCombinedWave - oppCombinedWave;

    const allySuppHasHardEngage = isHardEngageSupport(allySuppCap, allySuppProf);
    const oppSuppHasHardEngage = isHardEngageSupport(oppSuppCap, oppSuppProf);
    const allyAdcBurst = isBurstFollowUpAdc(allyAdcCap, allyAdcProf);
    const oppAdcBurst = isBurstFollowUpAdc(oppAdcCap, oppAdcProf);

    const allyHasPeel = Boolean(
      allySuppCap.crowdControl.hasDisengagePeel ||
      allySuppCap.crowdControl.createsAntiDashZone ||
      allySuppCap.defensive.hasProjectileWall ||
      allyAdcCap.crowdControl.hasDisengagePeel ||
      (ratingToLevel(allySuppProf.laneNeutralization) >= 2 && allySuppCap.crowdControl.hasKnockup)
    );
    const oppHasPeel = Boolean(
      oppSuppCap.crowdControl.hasDisengagePeel ||
      oppSuppCap.crowdControl.createsAntiDashZone ||
      oppSuppCap.defensive.hasProjectileWall ||
      oppAdcCap.crowdControl.hasDisengagePeel ||
      (ratingToLevel(oppSuppProf.laneNeutralization) >= 2 && oppSuppCap.crowdControl.hasKnockup)
    );

    if (waveDiff >= 1.0) {
      if (oppSuppHasHardEngage && oppAdcBurst && !allyHasPeel && !allyAdcCap.mobility.hasDashes) {
        breakdown['Wave_Control'] += 0.5;
      } else {
        breakdown['Wave_Control'] += 3.0;
      }
    } else if (waveDiff <= -1.0) {
      if (allySuppHasHardEngage && allyAdcBurst && !oppHasPeel && !oppAdcCap.mobility.hasDashes) {
        breakdown['Wave_Control'] -= 0.5;
      } else {
        breakdown['Wave_Control'] -= 3.0;
      }
    }
  }

  let totalShift = 0;
  for (const v of Object.values(breakdown)) {
    totalShift += v;
  }

  const dampenedShift = Math.tanh(totalShift / 22.0) * 36.0;
  const shift = symmetricRound(dampenedShift);
  const finalLaneValue = Math.max(0, Math.min(100, 50 + shift));

  return {
    breakdown,
    totalShift,
    dampenedShift,
    finalLaneValue
  };
}
