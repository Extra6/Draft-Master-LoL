/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Reglas direccionales A→B de composición, por bloque (extraído de compositionValueEngine.ts, sin cambios de comportamiento).
 */

import { isGeneralizedSplitPusher, isPeelerChampion } from './relationshipEngine';
import { getAbilityModels, getAbilityMobilityGuardProfile } from '../engines/interactions';

import type { EvaluatedParticipant } from './compositionValueEngine';
import { CompositionLedger, assessCarryProtection, hasHardCcUlt, isMajorTrueDamageThreat, ratingToLevel } from './compositionValueEngine';

export interface DirectionalCtx {
  allySquad: EvaluatedParticipant[];
  enemySquad: EvaluatedParticipant[];
  ledger: CompositionLedger;
  allyCommittedSplitPushers: Map<string, { duelist: EvaluatedParticipant; waveclearStaller: EvaluatedParticipant }>;
  enemyCommittedSplitPushers: Map<string, { duelist: EvaluatedParticipant; waveclearStaller: EvaluatedParticipant }>;
  enemySquishies: EvaluatedParticipant[];
  primaryEnemyCarry: EvaluatedParticipant;
  mitigateInitiation: (shift: number) => number;
  allySquishies: EvaluatedParticipant[];
  primaryAllyCarry: EvaluatedParticipant;
  antiDashCredits?: Map<string, number>;
}

/** Diminishing marginal shifts when one anti-dash zone threatens multiple separate dash vectors on finite cooldown (~2s). */
const ANTI_DASH_DECAY_SHIFTS = [-3.5, -1.75, -1.0] as const;

export function directionalSection1(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger, enemySquishies, primaryEnemyCarry, mitigateInitiation, allySquishies } = ctx;
  // ---------------------------------------------------------------------------
  // 1. ENGAGE VS DISENGAGE & DEFENSIVE INTERCEPTION
  // ---------------------------------------------------------------------------
  for (const a of allySquad) {
    const hasPhysicalDash = Boolean(a.cap.mobility.hasDashes && !a.cap.mobility.requiresAllyTarget);
    const hasLinearCharge = Boolean(a.cap.mobility.hasLinearCharge && !a.cap.mobility.requiresAllyTarget);
    const hasBlink = Boolean(a.cap.mobility.hasBlinks && !a.cap.mobility.hasDashes && !a.cap.mobility.hasLinearCharge);
    const isHook = Boolean(a.cap.crowdControl.hasHook);
    const isTargetedCC = Boolean(a.cap.crowdControl.hasPointAndClickCC);
    const mobGuard = getAbilityMobilityGuardProfile(a.championId);
    const isUnstoppable = Boolean(mobGuard.hasAllDashesUnstoppable || mobGuard.hasSustainedCCImmunity);

    const isDedicatedPeeler = (b: EvaluatedParticipant) => isPeelerChampion(b.championId);
    // Dedicated displacement resetter: peelers with displacement peel that aren't primarily frontline engage vanguards unless they have an explicit displacement/rescue tool
    const isDisplacementResetPeeler = (b: EvaluatedParticipant) => Boolean(
      isDedicatedPeeler(b) &&
      b.cap.crowdControl.hasDisengagePeel &&
      (!b.cap.offensive.hasAOEInitiation || b.cap.utility.hasEnchanterSteroid || b.cap.defensive.hasAllyRescue || b.cap.offensive.hasMajorProjectileUlt)
    );

    // 1. Forward Physical Dash Initiate (excludes defensive low-dash rescue/anti-dash wardens lacking unconditional hard engage)
    const isDefensiveLowDashWarden = Boolean(
      a.cap.mobility.dashIntensity === 'LOW' &&
      !a.cap.offensive.hasAOEInitiation &&
      !a.cap.crowdControl.hasPointAndClickCC &&
      !a.cap.crowdControl.hasHook &&
      (a.cap.defensive.hasAllyRescue || a.cap.crowdControl.createsAntiDashZone)
    );
    const isPhysicalDashInitiate = Boolean(
      a.cap.isMelee &&
      hasPhysicalDash &&
      !isDefensiveLowDashWarden && (
        a.cap.offensive.hasAOEInitiation ||
        a.cap.crowdControl.hasSuppression ||
        (a.cap.utility.inflatedResistancesTank && (
          a.cap.crowdControl.hasKnockup ||
          isTargetedCC ||
          a.cap.crowdControl.hasWallStun
        )) ||
        (a.cap.crowdControl.hasKnockup && isTargetedCC)
      )
    );

    // 2. Linear Charge Initiate (strictly requires linear charge capability, e.g. Sion, Kled, Hecarim)
    const isLinearChargeInitiate = Boolean(
      !hasPhysicalDash && hasLinearCharge && (
        a.cap.offensive.hasAOEInitiation ||
        a.cap.crowdControl.hasKnockup ||
        a.cap.crowdControl.hasSuppression ||
        isTargetedCC ||
        a.cap.isMelee
      )
    );

    // 3. Instant Blink Initiate (instantaneous teleportation, e.g. Lissandra, Kassadin)
    const isBlinkInitiate = Boolean(
      hasBlink && (
        a.cap.offensive.hasAOEInitiation ||
        a.cap.crowdControl.hasKnockup ||
        a.cap.crowdControl.hasSuppression ||
        isTargetedCC
      )
    );

    // 4. Long-Range Projectile / Ranged AoE Pick Initiate (e.g. Ashe R, Varus R, Seraphine R, Sona R)
    const hasRangedHardCc = Boolean(
      a.cap.crowdControl.hasKnockup ||
      a.cap.crowdControl.hasSuppression ||
      a.cap.crowdControl.hasPerimeterStun ||
      hasHardCcUlt(a.championId)
    );
    const isRangedInitiate = Boolean(
      !a.cap.isMelee &&
      !hasPhysicalDash &&
      !hasLinearCharge &&
      !hasBlink &&
      !isHook &&
      (a.cap.offensive.hasMajorProjectileUlt || a.cap.offensive.hasAOEInitiation) &&
      hasRangedHardCc
    );

    // 5. Melee Walk-in Initiate without dashes/charges/blinks (e.g. Udyr, Darius)
    const isMeleeWalkInitiate = Boolean(
      a.cap.isMelee &&
      !hasPhysicalDash &&
      !hasLinearCharge &&
      !hasBlink &&
      a.cap.offensive.hasAOEInitiation
    );

    // --- Execution: Physical Dash Initiate ---
    if (isPhysicalDashInitiate) {
      if (isUnstoppable) {
        // Unstoppable dash initiate ignores anti-dash grounding, but post-impact displacement can reset spacing
        const bDisplacement = enemySquad.find(b => isDisplacementResetPeeler(b));
        if (bDisplacement) {
          ledger.record({
            mechanicalEventId: `POST_IMPACT_DISPLACEMENT_RESETS_UNSTOPPABLE_${a.championId}_VS_${bDisplacement.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bDisplacement.championId],
            sourceMechanics: ['hasDisengagePeel'],
            targetChampions: [a.championId],
            targetMechanics: ['hasCCImmunity', 'hasDashes'],
            context: { formationContext: 'Post-impact spacing reset' },
            counterplay: { available: true, mechanics: ['Spread disengage vectors to isolate displaced targets'] },
            immediateConsequence: `Enemy displacement peel (${bDisplacement.championId}) knocks back unstoppable initiator ${a.championId} after impact`,
            strategicConsequence: `Allied unstoppable initiation follow-up is reset by enemy displacement peel`,
            netShift: -2.0
          });
        } else {
          ledger.record({
            mechanicalEventId: `UNSTOPPABLE_INITIATE_FORCES_FIGHT_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasCCImmunity', 'hasDashes'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'unprotectedPositioning'],
            context: { formationContext: 'Forward 5v5 engage' },
            counterplay: { available: true, mechanics: ['Flash', "Zhonya's Hourglass", 'Defensive tether spacing'] },
            immediateConsequence: `Allied unstoppable initiation (${a.championId}) cannot be interrupted mid-flight, reliably forcing 5v5 fight starts on ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied unstoppable initiation guarantees fight starts on enemy formations`,
            netShift: 3.5
          });
        }
      } else {
        // Stoppable Dash Initiate — track single-peeler capacity so 1 peeler cannot simultaneously reset 3 separate dashes at full value
        const bAntiDash = enemySquad.find(b => b.cap.crowdControl.createsAntiDashZone);
        const alreadyCreditedPeeler = ledger.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('DISPLACEMENT_RESETS_DASH_'));
        const bDisplacement = enemySquad.find(b => b !== bAntiDash && isDisplacementResetPeeler(b) && (
          !alreadyCreditedPeeler || !ledger.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('DISPLACEMENT_RESETS_DASH_') && e.sourceChampions.includes(b.championId))
        ));

        if (bAntiDash) {
          const antiDashCredits = ctx.antiDashCredits ?? (ctx.antiDashCredits = new Map<string, number>());
          const priorAntiDashHits = antiDashCredits.get(bAntiDash.championId) ?? 0;
          antiDashCredits.set(bAntiDash.championId, priorAntiDashHits + 1);
          const antiDashShift = ANTI_DASH_DECAY_SHIFTS[Math.min(priorAntiDashHits, ANTI_DASH_DECAY_SHIFTS.length - 1)];
          ledger.record({
            mechanicalEventId: `ANTI_DASH_INTERRUPTS_DASH_${a.championId}_VS_${bAntiDash.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bAntiDash.championId],
            sourceMechanics: ['createsAntiDashZone'],
            targetChampions: [a.championId],
            targetMechanics: ['hasDashes'],
            context: { formationContext: priorAntiDashHits === 0 ? 'Mid-dash collision' : 'Secondary dash angle vs finite anti-dash cooldown' },
            counterplay: { available: true, mechanics: ['Bait single anti-dash cooldown (~2s active ring) or enter from staggered flank angles / Flash'] },
            immediateConsequence: priorAntiDashHits === 0
              ? `Enemy anti-dash zone (${bAntiDash.championId}) grounds and cancels ${a.championId}'s forward dash initiation mid-flight`
              : `${bAntiDash.championId}'s single anti-dash cooldown also threatens ${a.championId}'s dash, though staggered angles or Flash/blinks limit simultaneous coverage`,
            strategicConsequence: `Allied forward dash initiation faces conditional interruption by enemy anti-dash zone`,
            netShift: antiDashShift
          });
        }
        if (bDisplacement) {
          ledger.record({
            mechanicalEventId: `DISPLACEMENT_RESETS_DASH_${a.championId}_VS_${bDisplacement.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bDisplacement.championId],
            sourceMechanics: ['hasDisengagePeel'],
            targetChampions: [a.championId],
            targetMechanics: ['hasDashes'],
            context: { formationContext: 'Forward leap / dash engage' },
            counterplay: { available: true, mechanics: ['Bait enemy displacement cooldown before ultimate commitment'] },
            immediateConsequence: `Enemy displacement peel (${bDisplacement.championId}) knocks back ${a.championId} mid-dash, resetting distance`,
            strategicConsequence: `Allied forward initiation is reliably reset by enemy displacement peel`,
            netShift: -3.0
          });
        }
        if (!bAntiDash && !bDisplacement) {
          const priorUnobstructed = ledger.getAcceptedEvents().filter(e => e.mechanicalEventId.startsWith('UNOBSTRUCTED_FORWARD_DASH_ENGAGE_')).length;
          const baseShift = priorUnobstructed >= 1 ? 2.2 : 3.5;
          ledger.record({
            mechanicalEventId: `UNOBSTRUCTED_FORWARD_DASH_ENGAGE_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasDashes', a.cap.offensive.hasAOEInitiation ? 'hasAOEInitiation' : 'targetedEngage'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'standardSpacing'],
            context: { formationContext: 'Open river engage' },
            counterplay: { available: true, mechanics: ['Maintain deep defensive tether spacing and ward flank choke points'] },
            immediateConsequence: `Allied initiation (${a.championId}) commands unobstructed forward gap-close onto ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied forward initiation reliably dictates 5v5 fight starts against enemy formations`,
            netShift: mitigateInitiation(baseShift)
          });
        }
      }
    }

    // --- Execution: Linear Charge Initiate ---
    if (isLinearChargeInitiate) {
      if (isUnstoppable) {
        const bDisplacement = enemySquad.find(b => isDedicatedPeeler(b) && b.cap.crowdControl.hasDisengagePeel);
        if (bDisplacement) {
          ledger.record({
            mechanicalEventId: `POST_IMPACT_DISPLACEMENT_RESETS_UNSTOPPABLE_CHARGE_${a.championId}_VS_${bDisplacement.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bDisplacement.championId],
            sourceMechanics: ['hasDisengagePeel'],
            targetChampions: [a.championId],
            targetMechanics: ['hasCCImmunity', 'hasLinearCharge'],
            context: { formationContext: 'Post-impact spacing reset' },
            counterplay: { available: true, mechanics: ['Spread disengage vectors to isolate displaced targets'] },
            immediateConsequence: `Enemy displacement peel (${bDisplacement.championId}) knocks back unstoppable charging initiator ${a.championId} after impact`,
            strategicConsequence: `Allied unstoppable charge follow-up is reset by enemy displacement peel`,
            netShift: -2.0
          });
        } else {
          ledger.record({
            mechanicalEventId: `UNSTOPPABLE_LINEAR_CHARGE_FORCES_FIGHT_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasCCImmunity', 'hasLinearCharge'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'unprotectedPositioning'],
            context: { formationContext: 'Linear lane charge' },
            counterplay: { available: true, mechanics: ['Step perpendicular out of the linear charge trajectory'] },
            immediateConsequence: `Allied unstoppable charge (${a.championId}) cannot be interrupted, forcing fight starts onto ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied linear charge guarantees heavy fight collapse onto enemy formations`,
            netShift: 3.5
          });
        }
      } else {
        const bAntiDash = enemySquad.find(b => b.cap.crowdControl.createsAntiDashZone);
        const bDisplacement = enemySquad.find(b => b !== bAntiDash && isDedicatedPeeler(b) && b.cap.crowdControl.hasDisengagePeel);

        if (bAntiDash) {
          ledger.record({
            mechanicalEventId: `ANTI_DASH_INTERRUPTS_CHARGE_${a.championId}_VS_${bAntiDash.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bAntiDash.championId],
            sourceMechanics: ['createsAntiDashZone'],
            targetChampions: [a.championId],
            targetMechanics: ['hasLinearCharge'],
            context: { formationContext: 'Charge interception' },
            counterplay: { available: true, mechanics: ['Avoid charging into grounded or anti-dash zones'] },
            immediateConsequence: `Enemy anti-dash zone (${bAntiDash.championId}) grounds and halts ${a.championId}'s linear charge initiation`,
            strategicConsequence: `Allied linear charge initiation is halted by enemy anti-dash zones`,
            netShift: -3.5
          });
        }
        if (bDisplacement) {
          ledger.record({
            mechanicalEventId: `DISPLACEMENT_RESETS_CHARGE_${a.championId}_VS_${bDisplacement.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bDisplacement.championId],
            sourceMechanics: ['hasDisengagePeel'],
            targetChampions: [a.championId],
            targetMechanics: ['hasLinearCharge'],
            context: { formationContext: 'Mid-charge collision' },
            counterplay: { available: true, mechanics: ['Angle charge away from peelers'] },
            immediateConsequence: `Enemy displacement peel (${bDisplacement.championId}) knocks back ${a.championId} during linear charge, resetting distance`,
            strategicConsequence: `Allied linear charge initiation is reliably reset by enemy displacement peel`,
            netShift: -3.0
          });
        }
        if (!bAntiDash && !bDisplacement) {
          ledger.record({
            mechanicalEventId: `UNOBSTRUCTED_LINEAR_CHARGE_ENGAGE_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasLinearCharge', 'hasAOEInitiation'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'standardSpacing'],
            context: { formationContext: 'Open field charge' },
            counterplay: { available: true, mechanics: ['Sidestep charge vector'] },
            immediateConsequence: `Allied linear charge (${a.championId}) charges through open ground onto ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied linear charge commands decisive initiation onto enemy formations`,
            netShift: 3.5
          });
        }
      }
    }

    // --- Execution: Blink Initiate ---
    if (isBlinkInitiate) {
      // Blinks bypass travel paths and anti-dash zones completely (Poppy W does not stop blinks)
      const bTargeted = enemySquad.find(b => isDedicatedPeeler(b) && b.cap.crowdControl.hasPointAndClickCC);
      const bDisplacement = enemySquad.find(b => isDedicatedPeeler(b) && b.cap.crowdControl.hasDisengagePeel);

      if (bTargeted) {
        ledger.record({
          mechanicalEventId: `POINT_AND_CLICK_LOCKS_DOWN_BLINK_ENGAGE_${a.championId}_VS_${bTargeted.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [bTargeted.championId],
          sourceMechanics: ['hasPointAndClickCC'],
          targetChampions: [a.championId],
          targetMechanics: ['hasBlinks'],
          context: { formationContext: 'Post-blink arrival' },
          counterplay: { available: true, mechanics: ['Wait for targeted CC to be used on frontline before blinking'] },
          immediateConsequence: `Enemy targeted lockdown (${bTargeted.championId}) neutralizes ${a.championId}'s instant blink initiation upon arrival`,
          strategicConsequence: `Allied instant blink initiation is immediately controlled by enemy point-and-click crowd control`,
          netShift: -3.0
        });
      } else if (bDisplacement) {
        ledger.record({
          mechanicalEventId: `POST_BLINK_DISPLACEMENT_RESETS_${a.championId}_VS_${bDisplacement.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [bDisplacement.championId],
          sourceMechanics: ['hasDisengagePeel'],
          targetChampions: [a.championId],
          targetMechanics: ['hasBlinks'],
          context: { formationContext: 'Post-blink arrival' },
          counterplay: { available: true, mechanics: ['Blink from unexpected flank angles'] },
          immediateConsequence: `Enemy displacement peel (${bDisplacement.championId}) pushes away ${a.championId} immediately after their blink arrival`,
          strategicConsequence: `Allied blink engagement spacing is rapidly reset by enemy displacement peel`,
          netShift: -2.5
        });
      } else {
        ledger.record({
          mechanicalEventId: `UNOBSTRUCTED_BLINK_ENGAGE_${a.championId}_ON_${primaryEnemyCarry.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [a.championId],
          sourceMechanics: ['hasBlinks', 'hasAOEInitiation'],
          targetChampions: [primaryEnemyCarry.championId],
          targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'standardSpacing'],
          context: { formationContext: 'Instantaneous gap-close' },
          counterplay: { available: true, mechanics: ['Predict blink arrival zone and flash defensively'] },
          immediateConsequence: `Allied instant blink initiation (${a.championId}) bypasses frontline screening, instantly closing onto ${primaryEnemyCarry.championId}`,
          strategicConsequence: `Allied instant blink engage commands direct access onto enemy carries`,
          netShift: 3.5
        });
      }
    }

    // B. Hook / Grab Pick Initiate (Blitzcrank, Thresh, Nautilus, Pyke)
    if (isHook) {
      const bWall = enemySquad.find(b => b.cap.defensive.hasProjectileWall);
      const bSpellShield = enemySquad.find(b => b.cap.defensive.hasSpellShield && enemySquishies.some(s => s.championId === b.championId));
      const bFrontline = enemySquad.find(b => b.cap.utility.inflatedResistancesTank);

      // Causal Counterproductive Check:
      // Hooking an enemy lethal diver/tank into an allied backline lacking peel is counterproductive!
      const enemyDivers = enemySquad.filter(b => b.cap.utility.inflatedResistancesTank || (b.cap.isMelee && b.cap.mobility.dashIntensity === 'HIGH'));
      const allyPeelers = allySquad.filter(p => p !== a && (p.cap.crowdControl.hasDisengagePeel || p.cap.crowdControl.createsAntiDashZone || p.cap.defensive.hasAllyRescue));

      if (enemyDivers.length > 0 && allyPeelers.length === 0 && allySquishies.length > 0) {
        const threat = enemyDivers[0];
        const carry = allySquishies[0];
        ledger.record({
          mechanicalEventId: `HOOK_COUNTERPRODUCTIVE_PULLS_THREAT_${a.championId}_PULLS_${threat.championId}_INTO_${carry.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [threat.championId],
          sourceMechanics: ['hasBurstPressure', 'hasInflatedResistances'],
          targetChampions: [a.championId, carry.championId],
          targetMechanics: ['projectileHook', 'lowMobilitySquishy'],
          context: { formationContext: 'Defending against hard dive' },
          counterplay: { available: true, mechanics: ['Hook champion must hold grab ability strictly for isolated targets'] },
          immediateConsequence: `Pulling lethal enemy threat (${threat.championId}) directly into allied peel-less backline (${carry.championId}) gifts free gap-close`,
          strategicConsequence: `Grab initiation risks pulling lethal enemy divers directly onto vulnerable allied carries`,
          netShift: -2.5
        });
      } else if (bWall) {
        ledger.record({
          mechanicalEventId: `PROJECTILE_WALL_BLOCKS_HOOK_${a.championId}_VS_${bWall.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [bWall.championId],
          sourceMechanics: ['hasProjectileWall'],
          targetChampions: [a.championId],
          targetMechanics: ['hasHook'],
          context: { formationContext: 'Defensive projectile wall deployed' },
          counterplay: { available: true, mechanics: ['Hook initiators must position along flank corridors outside wall arcs'] },
          immediateConsequence: `Enemy projectile wall (${bWall.championId}) intercepts and destroys incoming grab skillshot from ${a.championId}`,
          strategicConsequence: `Allied projectile pick tools are intercepted by enemy defensive walls`,
          netShift: -3.0
        });
      } else if (bSpellShield) {
        ledger.record({
          mechanicalEventId: `SPELL_SHIELD_ABSORBS_HOOK_${a.championId}_VS_${bSpellShield.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [bSpellShield.championId],
          sourceMechanics: ['hasSpellShield'],
          targetChampions: [a.championId],
          targetMechanics: ['hasHook'],
          context: { formationContext: 'Target carry spell shield reaction' },
          counterplay: { available: true, mechanics: ['Pop spell shield with secondary ability before committing primary hook'] },
          immediateConsequence: `Target carry (${bSpellShield.championId}) absorbs ${a.championId}'s grab with Spell Shield, neutralizing the pick attempt`,
          strategicConsequence: `Allied grab pick is absorbed by targeted spell shield`,
          netShift: -2.5
        });
      } else if (bFrontline) {
        // Point-and-click follow-up (e.g. Nautilus R) or multiple ally forward engages bypass single-tank hook screening
        const hasTargetedBypass = Boolean(a.cap.crowdControl.hasPointAndClickCC || a.cap.crowdControl.hasKnockup);
        const frontlineCount = enemySquad.filter(b => b.cap.utility.inflatedResistancesTank).length;
        const hookPenalty = (hasTargetedBypass && frontlineCount <= 1) ? -0.75 : -2.0;
        ledger.record({
          mechanicalEventId: `FRONTLINE_BODYBLOCKS_HOOK_${a.championId}_VS_${bFrontline.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [bFrontline.championId],
          sourceMechanics: ['hasInflatedResistances'],
          targetChampions: [a.championId],
          targetMechanics: ['hasHook'],
          context: { formationContext: 'Frontline screening' },
          counterplay: { available: true, mechanics: ['Hook champions must seek extreme flank angles or wait for enemy tank commitment'] },
          immediateConsequence: `Enemy frontline anchor (${bFrontline.championId}) safely absorbs and bodyblocks incoming grab skillshot from ${a.championId}`,
          strategicConsequence: `Allied grab skillshots are heavily screened by durable enemy frontline anchors`,
          netShift: hookPenalty
        });
      } else {
        ledger.record({
          mechanicalEventId: `HOOK_CREATES_UNOBSTRUCTED_PICK_${a.championId}_ON_${primaryEnemyCarry.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [a.championId],
          sourceMechanics: ['hasHook'],
          targetChampions: [primaryEnemyCarry.championId],
          targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'unscreenedPositioning'],
          context: { formationContext: 'Unscreened river corridor' },
          counterplay: { available: true, mechanics: ['Carries must remain behind minions and avoid unwarded river brushes'] },
          immediateConsequence: `Allied projectile hook (${a.championId}) creates continuous pick threat onto ${primaryEnemyCarry.championId}`,
          strategicConsequence: `Allied projectile hooks command lethal pick threats into enemy river corridors`,
          netShift: mitigateInitiation(3.5)
        });
      }
    }

    // D. Long-Range Projectile / Ranged AoE Pick Initiate (e.g. Ashe R, Varus R, Jhin R, Seraphine R, Sona R)
    if (isRangedInitiate) {
      const bWall = enemySquad.find(b => b.cap.defensive.hasProjectileWall);
      const bSpellShield = enemySquad.find(b => b.cap.defensive.hasSpellShield && enemySquishies.some(s => s.championId === b.championId));

      if (a.cap.offensive.hasMajorProjectileUlt && hasRangedHardCc) {
        if (bWall) {
          ledger.record({
            mechanicalEventId: `PROJECTILE_WALL_BLOCKS_RANGED_PICK_${a.championId}_VS_${bWall.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bWall.championId],
            sourceMechanics: ['hasProjectileWall'],
            targetChampions: [a.championId],
            targetMechanics: ['hasMajorProjectileUlt'],
            context: { formationContext: 'Long-range arrow / projectile flight' },
            counterplay: { available: true, mechanics: ['Hold ultimate until projectile wall shield expires'] },
            immediateConsequence: `Enemy projectile wall (${bWall.championId}) blocks ${a.championId}'s long-range pick ultimate mid-flight`,
            strategicConsequence: `Allied ranged pick initiates are intercepted by defensive projectile wall`,
            netShift: -2.5
          });
        } else if (bSpellShield) {
          ledger.record({
            mechanicalEventId: `SPELL_SHIELD_BLOCKS_RANGED_PICK_${a.championId}_VS_${bSpellShield.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bSpellShield.championId],
            sourceMechanics: ['hasSpellShield'],
            targetChampions: [a.championId],
            targetMechanics: ['hasMajorProjectileUlt'],
            context: { formationContext: 'Ranged pick reaction' },
            counterplay: { available: true, mechanics: ['Bait spell shield before firing long-range ultimate'] },
            immediateConsequence: `Enemy carry (${bSpellShield.championId}) negates ${a.championId}'s long-range pick with Spell Shield`,
            strategicConsequence: `Allied ranged pick is absorbed cleanly by spell shield`,
            netShift: -2.0
          });
        } else {
          ledger.record({
            mechanicalEventId: `LONG_RANGE_PICK_CATCHES_CARRY_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasMajorProjectileUlt', a.cap.crowdControl.hasKnockup ? 'hasKnockup' : 'hasAOEInitiation'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'openRiverSpacing'],
            context: { formationContext: 'Cross-lane / objective pick' },
            counterplay: { available: true, mechanics: ['Cleanse / Quicksilver Sash or deep defensive positioning'] },
            immediateConsequence: `Allied long-range projectile ultimate (${a.championId}) isolates and locks down ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied long-range crowd control generates decisive catch potential onto enemy carries`,
            netShift: 3.5
          });
        }
      } else {
        if (bSpellShield) {
          ledger.record({
            mechanicalEventId: `SPELL_SHIELD_ABSORBS_RANGED_AOE_${a.championId}_VS_${bSpellShield.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bSpellShield.championId],
            sourceMechanics: ['hasSpellShield'],
            targetChampions: [a.championId],
            targetMechanics: ['hasAOEInitiation'],
            context: { formationContext: 'Ranged area initiation reaction' },
            counterplay: { available: true, mechanics: ['Trigger spell shield with auxiliary abilities before firing primary initiation'] },
            immediateConsequence: `Enemy carry (${bSpellShield.championId}) negates ${a.championId}'s ranged area initiation with Spell Shield`,
            strategicConsequence: `Allied ranged area initiation is safely absorbed by target spell shield`,
            netShift: -2.0
          });
        } else {
          ledger.record({
            mechanicalEventId: `RANGED_AOE_INITIATE_CATCHES_CARRY_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasAOEInitiation'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'openRiverSpacing'],
            context: { formationContext: 'Ranged area control' },
            counterplay: { available: true, mechanics: ['Maintain spread defensive formation to avoid clustered initiation'] },
            immediateConsequence: `Allied ranged area initiation (${a.championId}) zones and locks down ${primaryEnemyCarry.championId} from safe distance`,
            strategicConsequence: `Allied ranged area control commands fight initiation without placing initiator into melee danger`,
            netShift: 3.5
          });
        }
      }
    }

    // E. Melee Walk-in Initiate without dashes/charges/blinks (e.g. Udyr, Darius)
    if (isMeleeWalkInitiate) {
      const bPeel = enemySquad.find(b => isDedicatedPeeler(b) && b.cap.crowdControl.hasDisengagePeel);
      if (bPeel) {
        ledger.record({
          mechanicalEventId: `DISENGAGE_PEEL_DENIES_WALKING_ENGAGE_${a.championId}_VS_${bPeel.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [bPeel.championId],
          sourceMechanics: ['hasDisengagePeel'],
          targetChampions: [a.championId],
          targetMechanics: ['isMelee', 'hasAOEInitiation'],
          context: { formationContext: 'Frontline walking advance' },
          counterplay: { available: true, mechanics: ['Flank through fog of war or commit secondary gap-closers'] },
          immediateConsequence: `Enemy displacement peel (${bPeel.championId}) pushes back ${a.championId}, neutralizing their walking melee engage attempt`,
          strategicConsequence: `Allied melee walking engage is easily repelled by enemy disengage tools`,
          netShift: -2.5
        });
      } else {
        ledger.record({
          mechanicalEventId: `FRONTLINE_WALK_IN_COLLAPSE_${a.championId}_ON_${primaryEnemyCarry.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [a.championId],
          sourceMechanics: ['isMelee', 'hasAOEInitiation'],
          targetChampions: [primaryEnemyCarry.championId],
          targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'standardSpacing'],
          context: { formationContext: 'Uncontested frontline collapse' },
          counterplay: { available: true, mechanics: ['Tether backwards and kite using crowd control'] },
          immediateConsequence: `Allied frontline initiator (${a.championId}) walks into enemy formation to deliver area initiation onto ${primaryEnemyCarry.championId}`,
          strategicConsequence: `Allied melee area initiation collapses onto unpeeled enemy formation`,
          netShift: 3.0
        });
      }
    }
  }

}

export function directionalSection2(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger, allyCommittedSplitPushers, primaryEnemyCarry } = ctx;
  // ---------------------------------------------------------------------------
  // 2. BACKLINE DIVE ACCESS VS TARGETED CARRY PROTECTION
  // ---------------------------------------------------------------------------
  const usedPeelers = new Set<string>();

  for (const diver of allySquad) {
    const isFlankDiver = Boolean(
      diver.cap.isMelee &&
      (diver.cap.mobility.dashIntensity === 'HIGH' || diver.cap.mobility.hasBlinks || diver.cap.utility.hasStealth) &&
      !diver.cap.utility.inflatedResistancesTank &&
      (diver.cap.offensive.hasDelayedExecute ||
       diver.cap.offensive.hasPercentMaxHp ||
       diver.cap.offensive.hasTrueDamage ||
       diver.cap.offensive.isOnHitHypercarry ||
       diver.cap.crowdControl.hasPointAndClickCC)
    );

    if (!isFlankDiver || allyCommittedSplitPushers.has(diver.championId)) continue;

    const targetCarry = primaryEnemyCarry;

    // Check specific enemy counter-tools protecting that carry
    const isHardPeeler = (b: EvaluatedParticipant) => isPeelerChampion(b.championId);

    const antiDashPeeler = enemySquad.find(b => b.cap.crowdControl.createsAntiDashZone);
    const targetedPeeler = enemySquad.find(b => isHardPeeler(b) && b.cap.crowdControl.hasPointAndClickCC && !usedPeelers.has(b.championId));
    const rescuePeeler = enemySquad.find(b => b.cap.defensive.hasAllyRescue && !usedPeelers.has(b.championId));
    const displacementPeeler = enemySquad.find(b => isHardPeeler(b) && b.cap.crowdControl.hasDisengagePeel && !usedPeelers.has(b.championId));
    const wardenPeeler = enemySquad.find(b => isHardPeeler(b) && b.cap.defensive.hasProjectileWall && !usedPeelers.has(b.championId));
    const selfPeelCarry = targetCarry.cap.defensive.hasSpellShield ||
      targetCarry.cap.defensive.hasInvulnerability ||
      targetCarry.cap.defensive.hasUntargetability ||
      targetCarry.cap.mobility.hasBlinks;

    if (antiDashPeeler && diver.cap.mobility.hasDashes) {
      if (diver.cap.defensive.hasSpellShield) {
        ledger.record({
          mechanicalEventId: `SPELL_SHIELD_ABSORBS_ANTI_DASH_${diver.championId}_VS_${antiDashPeeler.championId}`,
          category: 'BACKLINE_ACCESS_PROTECTION',
          sourceChampions: [diver.championId],
          sourceMechanics: ['hasSpellShield'],
          targetChampions: [antiDashPeeler.championId],
          targetMechanics: ['createsAntiDashZone'],
          context: { formationContext: 'Anti-dash penetration' },
          counterplay: { available: true, mechanics: ['Pop spell shield before activating anti-dash field'] },
          immediateConsequence: `Diver (${diver.championId}) activates Spell Shield to penetrate through ${antiDashPeeler.championId}'s anti-dash field`,
          strategicConsequence: `Allied dive entry breaks through enemy anti-dash denial via spell shield`,
          netShift: 2.0
        });
      } else {
        const antiDashCredits = ctx.antiDashCredits ?? (ctx.antiDashCredits = new Map<string, number>());
        const priorAntiDashHits = antiDashCredits.get(antiDashPeeler.championId) ?? 0;
        antiDashCredits.set(antiDashPeeler.championId, priorAntiDashHits + 1);
        const diveAntiDashShift = ANTI_DASH_DECAY_SHIFTS[Math.min(priorAntiDashHits, ANTI_DASH_DECAY_SHIFTS.length - 1)];
        ledger.record({
          mechanicalEventId: `ANTI_DASH_SHUTS_DOWN_DIVE_${diver.championId}_VS_${antiDashPeeler.championId}`,
          category: 'BACKLINE_ACCESS_PROTECTION',
          sourceChampions: [antiDashPeeler.championId],
          sourceMechanics: ['createsAntiDashZone'],
          targetChampions: [diver.championId],
          targetMechanics: ['hasDashes'],
          context: { formationContext: priorAntiDashHits === 0 ? 'Entry dash onto backline carry' : 'Secondary flank dive vs finite anti-dash cooldown' },
          counterplay: { available: true, mechanics: ['Enter on foot, use blink/Flash over perimeter, or stagger dive after anti-dash ring expires'] },
          immediateConsequence: priorAntiDashHits === 0
            ? `Enemy anti-dash zone (${antiDashPeeler.championId}) intercepts ${diver.championId}'s entry dash if committed directly over the active ring`
            : `${antiDashPeeler.championId} constrains ${diver.championId}'s entry dash while ring is active, though single cooldown cannot cover staggered flank angles simultaneously`,
          strategicConsequence: `Allied dive entry is conditionally constrained by enemy anti-dash perimeter`,
          netShift: diveAntiDashShift
        });
      }
    } else if (targetedPeeler) {
      usedPeelers.add(targetedPeeler.championId);
      ledger.record({
        mechanicalEventId: `POINT_AND_CLICK_SHUTS_DOWN_DIVE_${diver.championId}_VS_${targetedPeeler.championId}_DEFENDING_${targetCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [targetedPeeler.championId],
        sourceMechanics: ['hasPointAndClickCC'],
        targetChampions: [diver.championId],
        targetMechanics: ['allInBurst'],
        context: { formationContext: 'Entry onto priority backline carry' },
        counterplay: { available: true, mechanics: ['Delay flank entry until targeted lockdown is expended on frontline'] },
        immediateConsequence: `Enemy targeted lockdown (${targetedPeeler.championId}) neutralizes ${diver.championId}'s dive entry before burst reaches ${targetCarry.championId}`,
        strategicConsequence: `Allied dive angles are neutralized by enemy targeted point-and-click crowd control`,
        netShift: -3.5
      });
    } else if (rescuePeeler) {
      usedPeelers.add(rescuePeeler.championId);
      ledger.record({
        mechanicalEventId: `ALLY_RESCUE_DENIES_DIVE_BURST_${diver.championId}_VS_${rescuePeeler.championId}_SAVING_${targetCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [rescuePeeler.championId],
        sourceMechanics: ['hasAllyRescue'],
        targetChampions: [diver.championId, targetCarry.championId],
        targetMechanics: ['burstCommitment'],
        context: { formationContext: 'Burst execution moment' },
        counterplay: { available: true, mechanics: ['Force rescue cooldown onto secondary target prior to backline dive'] },
        immediateConsequence: `Enemy ally rescue (${rescuePeeler.championId}) pulls ${targetCarry.championId} into safety as ${diver.championId} commits burst cooldowns`,
        strategicConsequence: `Allied lethal dive burst is negated by enemy ally rescue cooldowns`,
        netShift: -3.0
      });
    } else if (displacementPeeler) {
      usedPeelers.add(displacementPeeler.championId);
      ledger.record({
        mechanicalEventId: `DISPLACEMENT_RESETS_DIVER_${diver.championId}_VS_${displacementPeeler.championId}_DEFENDING_${targetCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [displacementPeeler.championId],
        sourceMechanics: ['hasDisengagePeel'],
        targetChampions: [diver.championId],
        targetMechanics: ['isMelee'],
        context: { formationContext: 'Melee range closing' },
        counterplay: { available: true, mechanics: ['Flank from multiple angles so single knockback cannot hit all divers'] },
        immediateConsequence: `Enemy displacement peel (${displacementPeeler.championId}) pushes ${diver.championId} away from ${targetCarry.championId}`,
        strategicConsequence: `Allied melee divers are kept outside lethal range by enemy displacement peel`,
        netShift: -2.5
      });
    } else if (wardenPeeler && diver.cap.offensive.hasMajorProjectileUlt) {
      usedPeelers.add(wardenPeeler.championId);
      ledger.record({
        mechanicalEventId: `PROJECTILE_WALL_BLOCKS_DIVE_BURST_${diver.championId}_VS_${wardenPeeler.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [wardenPeeler.championId],
        sourceMechanics: ['hasProjectileWall'],
        targetChampions: [diver.championId],
        targetMechanics: ['hasMajorProjectileUlt'],
        context: { formationContext: 'Defensive wall interception' },
        counterplay: { available: true, mechanics: ['Divers must reposition around defensive shield angles'] },
        immediateConsequence: `Enemy protective wall (${wardenPeeler.championId}) intercepts ${diver.championId}'s dive projectiles shielding ${targetCarry.championId}`,
        strategicConsequence: `Allied dive burst is absorbed and intercepted by enemy defensive walls`,
        netShift: -3.0
      });
    } else if (selfPeelCarry) {
      ledger.record({
        mechanicalEventId: `CARRY_SELF_DEFENSE_OUTPLAYS_DIVE_${diver.championId}_VS_${targetCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [targetCarry.championId],
        sourceMechanics: [
          targetCarry.cap.defensive.hasSpellShield ? 'hasSpellShield' :
          (targetCarry.cap.defensive.hasUntargetability ? 'hasUntargetability' :
          (targetCarry.cap.mobility.hasBlinks ? 'hasBlinks' : 'hasInvulnerability'))
        ],
        targetChampions: [diver.championId],
        targetMechanics: ['allInBurst'],
        context: { formationContext: 'Self-peel reaction' },
        counterplay: { available: true, mechanics: ['Bait carry defensive tool before full commitment'] },
        immediateConsequence: `Target carry (${targetCarry.championId}) activates self-peel to dodge ${diver.championId}'s dive burst`,
        strategicConsequence: `Allied dive is outplayed by target carry's built-in defensive tools`,
        netShift: -2.0
      });
    } else {
      ledger.record({
        mechanicalEventId: `DIVE_BURSTS_UNPROTECTED_CARRY_${diver.championId}_ON_${targetCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [diver.championId],
        sourceMechanics: ['hasBurstPressure', 'highMobility'],
        targetChampions: [targetCarry.championId],
        targetMechanics: [targetCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'unprotectedBackline'],
        context: { formationContext: 'Unprotected carry backline' },
        counterplay: { available: true, mechanics: ["Group tightly and purchase defensive Zhonya's or Guardian Angel"] },
        immediateConsequence: `Allied diver (${diver.championId}) commands unobstructed lethal access to eliminate enemy carry ${targetCarry.championId}`,
        strategicConsequence: `Allied dive threats command high lethal reach onto poorly-protected enemy backline carries`,
        netShift: 3.5
      });
    }
  }

}

function isSustainedAntiTank(b: EvaluatedParticipant): boolean {
  return Boolean(
    !b.cap.utility.inflatedResistancesTank &&
    !(b.role === 'SUPPORT' && b.cap.isMelee && !b.cap.utility.hasEnchanterSteroid) &&
    (
      isMajorTrueDamageThreat(b.cap) ||
      (b.cap.offensive.hasPercentMaxHp &&
        !(b.cap.isMelee && b.cap.offensive.hasDelayedExecute && !b.cap.offensive.isAutoAttackReliant) &&
        (b.prof?.latePower !== 'LOW' || b.cap.offensive.isAutoAttackReliant)) ||
      (b.cap.offensive.hasResistanceSteal && b.prof?.latePower !== 'LOW') ||
      (b.cap.damageProfile.primaryStyle === 'MIXED' && b.cap.offensive.isOnHitHypercarry && b.cap.offensive.isAutoAttackReliant)
    )
  );
}

/** Exact set of shredder IDs credited by directionalSection3 (1 shredder matched per enemy tank). */
function getSustainedShredderMatchIds(
  tanksOwnerSquad: EvaluatedParticipant[],
  shreddersSquad: EvaluatedParticipant[]
): Set<string> {
  const matched = new Set<string>();
  for (const tank of tanksOwnerSquad) {
    if (!tank.cap.utility.inflatedResistancesTank) continue;
    const shredder = shreddersSquad.find(b => !matched.has(b.championId) && isSustainedAntiTank(b));
    if (shredder) matched.add(shredder.championId);
  }
  return matched;
}

export function directionalSection3(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger, primaryEnemyCarry } = ctx;
  // ---------------------------------------------------------------------------
  // 3. FRONTLINE DURABILITY VS SUSTAINED TANK SHRED
  // ---------------------------------------------------------------------------
  const usedShredders = new Set<string>();
  // Check whether enemy has a legitimate scaling sustained DPS threat (ranged AA scaling or late on-hit scaling)
  const enemyHasScalingRangedDps = enemySquad.some(b =>
    !b.cap.utility.inflatedResistancesTank &&
    !(b.role === 'SUPPORT' && b.cap.isMelee && !b.cap.utility.hasEnchanterSteroid) &&
    b.cap.offensive.isAutoAttackReliant &&
    ((!b.cap.isMelee && b.cap.attackRange >= 500 &&
      (b.prof?.latePower === 'HIGH' || b.prof?.latePower === 'VERY_HIGH' || b.prof?.scaling === 'HIGH' || b.prof?.scaling === 'VERY_HIGH')) ||
     (b.cap.offensive.isOnHitHypercarry && b.prof?.latePower === 'VERY_HIGH'))
  );

  const anyEnemyShredder = enemySquad.find(isSustainedAntiTank);
  let absorbCount = 0;

  for (const tank of allySquad) {
    const isTank = Boolean(tank.cap.utility.inflatedResistancesTank);

    if (!isTank) continue;

    // Tier 1 sustained shredder: carries with % max HP (non-early burst), major true damage, resistance steal, or mixed on-hit
    const oppShredder = enemySquad.find(b => !usedShredders.has(b.championId) && isSustainedAntiTank(b));

    if (oppShredder) {
      usedShredders.add(oppShredder.championId);
      const isTrueDmg = isMajorTrueDamageThreat(oppShredder.cap);
      const isPercentDmg = Boolean(oppShredder.cap.offensive.hasPercentMaxHp);

      const shredType = isTrueDmg && isPercentDmg
        ? 'daño verdadero y porcentual'
        : isTrueDmg
        ? 'daño verdadero'
        : isPercentDmg
        ? 'daño porcentual de vida máxima'
        : oppShredder.cap.damageProfile.primaryStyle === 'MIXED'
        ? 'daño mixto por impacto sostenido'
        : 'trituración de resistencias y daño sostenido';

      const isCompleteDraft = allySquad.length === 5 && enemySquad.length === 5;
      const isSecondarySupportTank = tank.role === 'SUPPORT' && allySquad.some(other => other !== tank && other.cap.utility.inflatedResistancesTank);
      const netShift = isSecondarySupportTank
        ? (isCompleteDraft ? -1.5 : -0.75)
        : (isCompleteDraft ? -3.5 : -1.5);

      ledger.record({
        mechanicalEventId: `SUSTAINED_SHRED_MELTS_FRONTLINE_${tank.championId}_VS_${oppShredder.championId}`,
        category: 'FRONTLINE_DURABILITY',
        sourceChampions: [oppShredder.championId],
        sourceMechanics: isTrueDmg ? ['hasTrueDamage'] : ['hasPercentMaxHp', 'sustainedDPS'],
        targetChampions: [tank.championId],
        targetMechanics: ['inflatedResistancesTank'],
        context: { formationContext: isCompleteDraft ? 'Extended front-to-back teamfight' : 'Mid-game skirmish attrition' },
        counterplay: { available: true, mechanics: ['Dive and eliminate shredder before extended fight develops'] },
        immediateConsequence: isCompleteDraft
          ? `Enemy tank-shredder (${oppShredder.championId}) pressures ${tank.championId}'s defensive health with ${shredType}`
          : `El ${shredType} de ${oppShredder.championId} amenaza el aguante de ${tank.championId} si el combate se prolonga`,
        strategicConsequence: isCompleteDraft
          ? (isTrueDmg && isPercentDmg
              ? `Allied frontline durability is negated by enemy sustained percentage / true damage shred`
              : isTrueDmg
              ? `Allied frontline durability is compromised by enemy sustained true damage shred`
              : isPercentDmg
              ? `Allied frontline durability is compromised by enemy percentage-health damage`
              : `Allied frontline durability is pressured by enemy sustained late-game shred`)
          : `Riesgo condicional: el ${shredType} de ${oppShredder.championId} puede reducir la durabilidad de ${tank.championId} si el rival consolida daño sostenido`,
        netShift
      });
    } else if (!anyEnemyShredder) {
      absorbCount++;
      const absorbShift = enemyHasScalingRangedDps
        ? (absorbCount === 1 ? 1.75 : 0.75)
        : (absorbCount === 1 ? 3.5 : 1.75);
      ledger.record({
        mechanicalEventId: `FRONTLINE_ABSORBS_ENEMY_DAMAGE_${tank.championId}_AGAINST_${primaryEnemyCarry.championId}`,
        category: 'FRONTLINE_DURABILITY',
        sourceChampions: [tank.championId],
        sourceMechanics: ['inflatedResistancesTank', 'hasPassiveShield'],
        targetChampions: [primaryEnemyCarry.championId],
        targetMechanics: [enemyHasScalingRangedDps ? 'armorScalingMitigation' : 'lowSustainedShred'],
        context: { formationContext: 'Front-to-back 5v5 teamfight' },
        counterplay: { available: true, mechanics: ['Bypass frontline through flank angles or buy Lord Dominik / Void Staff'] },
        immediateConsequence: enemyHasScalingRangedDps
          ? `Allied tank anchor (${tank.championId}) absorbs mid-game spells until ${primaryEnemyCarry.championId} completes Armor Penetration`
          : `Allied tank anchor (${tank.championId}) absorbs incoming enemy forward spells without suffering significant attrition`,
        strategicConsequence: enemyHasScalingRangedDps
          ? `Allied frontline resists early-to-mid burst while enemy sustained scaling ramps up`
          : `Allied durable frontline establishes front-to-back superiority against enemy team lacking tank-shred`,
        netShift: absorbShift
      });
    }
  }

}

export function directionalSection4(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger } = ctx;
  // ---------------------------------------------------------------------------
  // 4. RANGE, SPACING, POKE ATTRITION & ZONE CONTROL
  // ---------------------------------------------------------------------------
  const usedHealers = new Set<string>();
  for (const poker of allySquad) {
    const isArtillery = Boolean(!poker.cap.isMelee && poker.cap.attackRange >= 600);
    const isLongRangeMarksman = Boolean(!poker.cap.isMelee && poker.cap.attackRange >= 575);
    const isPokeCaster = Boolean(
      !poker.cap.isMelee &&
      !poker.cap.mobility.hasDashes &&
      poker.cap.damageProfile.dealsMagic &&
      (!poker.cap.utility.hasEnchanterSteroid || poker.cap.attackRange >= 600 || poker.cap.offensive.hasMajorProjectileUlt) &&
      (ratingToLevel(poker.prof?.poke) >= 4 || poker.cap.attackRange >= 600)
    );

    if (!isArtillery && !isLongRangeMarksman && !isPokeCaster) continue;

    const oppGapCloser = enemySquad.find(b => (
      b.cap.isMelee &&
      (b.cap.mobility.dashIntensity === 'HIGH' || b.cap.mobility.hasBlinks) &&
      !b.cap.utility.inflatedResistancesTank
    ));
    const oppWall = enemySquad.find(b => b.cap.defensive.hasProjectileWall);
    const isHeavyPokeProfile = isArtillery || ratingToLevel(poker.prof?.poke) >= 4;
    const oppHealer = isHeavyPokeProfile
      ? enemySquad.find(b => !usedHealers.has(b.championId) && b.cap.utility.hasEnchanterSteroid)
      : undefined;
    const allyHasFrontlinePeel = allySquad.some(p => p !== poker && (
      p.cap.utility.inflatedResistancesTank ||
      p.cap.crowdControl.createsAntiDashZone ||
      (!p.cap.isMelee && p.cap.crowdControl.hasDisengagePeel)
    ));

    if (oppGapCloser && !allyHasFrontlinePeel) {
      ledger.record({
        mechanicalEventId: `GAP_CLOSE_COLLAPSES_ONTO_UNPEELED_POKE_${poker.championId}_VS_${oppGapCloser.championId}`,
        category: 'RANGE_SPACING_ZONE',
        sourceChampions: [oppGapCloser.championId],
        sourceMechanics: ['hasDashes', 'hasAOEInitiation'],
        targetChampions: [poker.championId],
        targetMechanics: ['extremeRange', 'fragilePositioning'],
        context: { formationContext: 'Unprotected river choke' },
        counterplay: { available: true, mechanics: ['Maintain extreme tether distance and immediately retreat if vision is lost'] },
        immediateConsequence: `Enemy gap-close (${oppGapCloser.championId}) exploits allied lack of defensive peel to collapse onto fragile range poker ${poker.championId}`,
        strategicConsequence: `Allied long-range formation is vulnerable to rapid enemy gap-close and flanking initiates`,
        netShift: -3.0
      });
    } else if (oppWall && isArtillery) {
      ledger.record({
        mechanicalEventId: `PROJECTILE_WALL_BLOCKS_POKE_${poker.championId}_VS_${oppWall.championId}`,
        category: 'RANGE_SPACING_ZONE',
        sourceChampions: [oppWall.championId],
        sourceMechanics: ['hasProjectileWall'],
        targetChampions: [poker.championId],
        targetMechanics: ['extremeRange'],
        context: { formationContext: 'Siege barrier deployment' },
        counterplay: { available: true, mechanics: ['Poke from split angles around the protective shield arc'] },
        immediateConsequence: `Enemy projectile wall (${oppWall.championId}) intercepts and destroys incoming siege skillshots from ${poker.championId}`,
        strategicConsequence: `Allied poke attrition is absorbed by enemy defensive projectile wall`,
        netShift: -2.5
      });
    } else if (oppHealer) {
      usedHealers.add(oppHealer.championId);
      ledger.record({
        mechanicalEventId: `SUSTAIN_HEALS_THROUGH_POKE_${poker.championId}_VS_${oppHealer.championId}`,
        category: 'RANGE_SPACING_ZONE',
        sourceChampions: [oppHealer.championId],
        sourceMechanics: ['hasEnchanterSteroid', 'laneSustain'],
        targetChampions: [poker.championId],
        targetMechanics: ['extremeRange'],
        context: { formationContext: 'Neutral objective siege attrition' },
        counterplay: { available: true, mechanics: ['Burst heal targets or apply Grievous Wounds anti-heal'] },
        immediateConsequence: `Enemy enchanter sustain (${oppHealer.championId}) heals through ${poker.championId}'s poke damage`,
        strategicConsequence: `Allied poke attrition is mitigated by sustained enemy healing layers`,
        netShift: -2.0
      });
    } else {
      const lowRangeEnemy = enemySquad.find(b => b.cap.isMelee || b.cap.attackRange <= 525) || enemySquad[0];
      ledger.record({
        mechanicalEventId: `RANGE_SUPERIORITY_CHUNKS_ENEMY_${poker.championId}_AGAINST_${lowRangeEnemy.championId}`,
        category: 'RANGE_SPACING_ZONE',
        sourceChampions: [poker.championId],
        sourceMechanics: [isArtillery ? 'extremeRangeArtillery' : 'superiorAttackRange'],
        targetChampions: [lowRangeEnemy.championId],
        targetMechanics: ['lowRangeSpacing'],
        context: { formationContext: 'Neutral objective standoff' },
        counterplay: { available: true, mechanics: ['Flank from fog of war and force immediate hard collapses'] },
        immediateConsequence: `Allied range superiority (${poker.championId}) chunks ${lowRangeEnemy.championId}'s health before they can approach neutral objectives`,
        strategicConsequence: `Superior combat range and poke controls river entrances without taking return damage`,
        netShift: 3.5
      });
    }
  }

  // Ranged carry spacing & tether kiting advantage vs all-melee / no-ranged-carry composition
  // RULE: CANNOT trigger if enemy draft is partial and carry roles (ADC and MID) are still unpicked!
  // UNKNOWN ≠ ABSENT: In early draft, an unpicked ADC/MID is not a melee draft, but an unrevealed slot.
  const allyRangedCarries = allySquad.filter(a => !a.cap.isMelee && a.cap.attackRange >= 500 && (a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry || a.cap.damageProfile.dealsMagic));
  const enemyHasRangedCarry = enemySquad.some(b => !b.cap.isMelee && (b.role === 'ADC' || b.role === 'MID') && b.cap.attackRange >= 500);
  const enemyHasCarrySlotsOpen = enemySquad.length < 5 && (!enemySquad.some(b => b.role === 'ADC') || !enemySquad.some(b => b.role === 'MID'));

  if (allyRangedCarries.length > 0 && !enemyHasRangedCarry && !enemyHasCarrySlotsOpen) {
    const primaryRanged = allyRangedCarries[0];
    const enemyMeleeAnchor = enemySquad.find(b => b.cap.utility.inflatedResistancesTank || b.cap.isMelee) || enemySquad[0];
    ledger.record({
      mechanicalEventId: `RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION_${primaryRanged.championId}_VS_${enemyMeleeAnchor.championId}`,
      category: 'RANGE_SPACING_ZONE',
      sourceChampions: allyRangedCarries.map(a => a.championId).slice(0, 2),
      sourceMechanics: ['rangedKiting', 'tetherSpacingControl'],
      targetChampions: [enemyMeleeAnchor.championId],
      targetMechanics: ['allMeleeVulnerability', 'lackOfRangedSiege'],
      context: { formationContext: 'Neutral standoff & retreat kiting' },
      counterplay: { available: true, mechanics: ['Commit all-in initiation simultaneously with zero retreat'] },
      immediateConsequence: `Allied ranged DPS (${allyRangedCarries.map(a => a.championId).join(', ')}) systematically kites and zones enemy all-melee composition (${enemySquad.map(e => e.championId).join(', ')}) outside combat range`,
      strategicConsequence: `Enemy composition completely lacks ranged backline carry DPS, allowing allied formation to control river tether and kite out forward advances`,
      netShift: 4.5
    });
  }

  // Zone control chokepoints & perimeter lockdown
  for (const z of allySquad) {
    const createsZone = Boolean(
      (z.cap.utility.createsTerrain && !z.cap.utility.hasEnchanterSteroid) ||
      (!z.cap.isMelee && z.cap.offensive.hasAOEInitiation && z.cap.damageProfile.dealsMagic)
    );
    const hasPerimeterStun = Boolean(z.cap.crowdControl.hasPerimeterStun || (z.cap.crowdControl.hasGrounding && !z.cap.crowdControl.createsAntiDashZone));
    const isDrainMage = Boolean(
      !z.cap.isMelee &&
      z.cap.attackRange <= 550 &&
      z.cap.damageProfile.primaryStyle === 'MAGIC' &&
      !z.cap.offensive.isAutoAttackReliant &&
      !z.cap.utility.hasEnchanterSteroid &&
      !z.cap.utility.requiresAttachedHost &&
      z.prof?.latePower !== 'LOW' &&
      (z.cap.defensive.hasUntargetability || z.cap.defensive.hasPassiveShield || z.cap.offensive.hasPercentMaxHp || z.cap.offensive.hasDelayedExecute)
    );

    if (createsZone) {
      const forwardEnemy = enemySquad.find(b => b.cap.isMelee && !b.cap.mobility.hasBlinks) || enemySquad[0];
      ledger.record({
        mechanicalEventId: `ZONE_CONTROL_LOCKS_CHOKEPOINT_${z.championId}_VS_${forwardEnemy.championId}`,
        category: 'RANGE_SPACING_ZONE',
        sourceChampions: [z.championId],
        sourceMechanics: ['createsTerrain', 'zoneDisruption'],
        targetChampions: [forwardEnemy.championId],
        targetMechanics: ['linearPathing'],
        context: { formationContext: 'Baron / Dragon river corridor' },
        counterplay: { available: true, mechanics: ['Blink over terrain or disengage to wider lane corridors'] },
        immediateConsequence: `Allied zone denial (${z.championId}) bottlenecks enemy river pathing, trapping ${forwardEnemy.championId}`,
        strategicConsequence: `Allied area denial controls neutral objective entrances and forces enemy choke pathing`,
        netShift: 3.0
      });
    }

    if (hasPerimeterStun) {
      const oppDasher = enemySquad.find(b => {
        if (!b.cap.mobility.hasDashes) return false;
        const bg = getAbilityMobilityGuardProfile(b.championId);
        return !bg.hasAllDashesUnstoppable && !bg.hasSustainedCCImmunity;
      });
      if (oppDasher) {
        ledger.record({
          mechanicalEventId: `PERIMETER_CROWD_CONTROL_PUNISHES_DASH_${z.championId}_ON_${oppDasher.championId}`,
          category: 'RANGE_SPACING_ZONE',
          sourceChampions: [z.championId],
          sourceMechanics: ['perimeterStun', 'antiDashInterception'],
          targetChampions: [oppDasher.championId],
          targetMechanics: ['hasDashes'],
          context: { formationContext: 'Perimeter choke contest' },
          counterplay: { available: true, mechanics: ['Flash over boundary or enter after perimeter stun is on cooldown'] },
          immediateConsequence: `Allied perimeter crowd control (${z.championId}) stuns enemy dasher ${oppDasher.championId} upon crossing perimeter`,
          strategicConsequence: `Allied defensive boundaries punish aggressive enemy dash pathing`,
          netShift: 3.0
        });
      }
    }

    if (isDrainMage) {
      const oppMelee = enemySquad.find(b => b.cap.isMelee && !b.cap.offensive.hasDelayedExecute) || enemySquad[0];
      ledger.record({
        mechanicalEventId: `SUSTAINED_BATTLEMAGE_DRAIN_OUTLASTS_ENEMY_${z.championId}_VS_${oppMelee.championId}`,
        category: 'RANGE_SPACING_ZONE',
        sourceChampions: [z.championId],
        sourceMechanics: ['sustainedDrainDPS', 'closeQuarterSustain'],
        targetChampions: [oppMelee.championId],
        targetMechanics: ['sustainedContact'],
        context: { formationContext: 'Close-quarters objective pit teamfight' },
        counterplay: { available: true, mechanics: ['Apply Grievous Wounds and burst before drain ramp-up'] },
        immediateConsequence: `Allied battlemage (${z.championId}) sustains through close-quarters teamfight contact against ${oppMelee.championId}`,
        strategicConsequence: `Allied battlemage provides sustained combat presence and attrition superiority in tight objective fights`,
        netShift: 3.0
      });
    }
  }

}

export function directionalSection5(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger, allyCommittedSplitPushers, primaryAllyCarry } = ctx;
  // ---------------------------------------------------------------------------
  // 5. SPLIT PUSH PRESSURE VS ENEMY DUEL MATCH & 4-MAN COLLAPSE
  // ---------------------------------------------------------------------------
  for (const [duelistId, { duelist, waveclearStaller }] of allyCommittedSplitPushers.entries()) {
    // Check if enemy has a matched side-lane duelist capable of contesting 1v1
    const oppDuelists = enemySquad.filter(b => isGeneralizedSplitPusher(b.championId));

    const duelistCombatScore = (p: EvaluatedParticipant) => {
      let score = 0;
      if (p.cap.offensive.hasTrueDamage) score += 2;
      if (p.cap.offensive.hasPercentMaxHp) score += 2;
      if (p.cap.defensive.hasBasicAttackImmunity) score += 2;
      if (p.cap.defensive.hasDeathPrevention) score += 2;
      if (p.cap.offensive.hasResistanceSteal) score += 1;
      if (p.cap.offensive.isOnHitHypercarry) score += 1;
      if (p.cap.defensive.hasUntargetability || p.cap.defensive.hasInvulnerability) score += 1;
      if (p.cap.crowdControl.hasPointAndClickCC || p.cap.crowdControl.hasWallStun) score += 1;
      return score;
    };

    const matchedOppDuelist = oppDuelists.find(opp => {
      const allyScore = duelistCombatScore(duelist);
      const oppScore = duelistCombatScore(opp);
      return oppScore >= allyScore - 1;
    });

    if (matchedOppDuelist) {
      // Dueling is contested: both duelists neutralize each other
      const oppKeyMechanic = matchedOppDuelist.cap.defensive.hasBasicAttackImmunity ? 'hasBasicAttackImmunity' :
        matchedOppDuelist.cap.defensive.hasDeathPrevention ? 'hasDeathPrevention' :
        matchedOppDuelist.cap.offensive.hasTrueDamage ? 'hasTrueDamage' : 'sustainedMeleeDPS';
      const duelistKeyMechanic = duelist.cap.offensive.hasTrueDamage ? 'hasTrueDamage' :
        duelist.cap.offensive.isAutoAttackReliant ? 'isAutoAttackReliant' : 'sustainedMeleeDPS';

      ledger.record({
        mechanicalEventId: `SIDELANE_DUEL_CONTESTED_${duelist.championId}_VS_${matchedOppDuelist.championId}`,
        category: 'SPLIT_PUSH_MAP_PRESSURE',
        sourceChampions: [matchedOppDuelist.championId],
        sourceMechanics: [oppKeyMechanic],
        targetChampions: [duelist.championId],
        targetMechanics: [duelistKeyMechanic],
        context: { formationContext: '1v1 side-lane isolation' },
        counterplay: { available: true, mechanics: ['Rotate jungle assistance to break the 1v1 stalemate'] },
        immediateConsequence: `Enemy sidelane duelist (${matchedOppDuelist.championId}) contests and matches ${duelist.championId}'s 1v1 pressure`,
        strategicConsequence: `Allied 1v1 split push is contested and neutralized by enemy matched duelist in the sidelane`,
        netShift: -1.0
      });
    } else {
      // Enemy lacks matching duelist. Can enemy 5-man collapse because allied 4-man lacks stall?
      const enemyHardEngage = enemySquad.find(b => b.cap.offensive.hasAOEInitiation && (b.cap.mobility.hasDashes || b.cap.mobility.hasLinearCharge));
      const allied4Man = allySquad.filter(p => p !== duelist);
      const allied4ManHasStall = allied4Man.some(p => !p.cap.isMelee && p.cap.attackRange >= 500) || allied4Man.some(p => p.cap.crowdControl.hasDisengagePeel);

      if (enemyHardEngage && !allied4ManHasStall && allied4Man.length >= 4) {
        ledger.record({
          mechanicalEventId: `ENEMY_5V4_COLLAPSE_PUNISHES_SPLIT_${enemyHardEngage.championId}_ON_${primaryAllyCarry.championId}_WHILE_${duelist.championId}_SPLITS`,
          category: 'SPLIT_PUSH_MAP_PRESSURE',
          sourceChampions: [enemyHardEngage.championId],
          sourceMechanics: ['hasAOEInitiation', 'hardEngageCollapse'],
          targetChampions: [primaryAllyCarry.championId, duelist.championId],
          targetMechanics: ['outnumberedDefense', 'splitFormation'],
          context: { formationContext: '5v4 mid push during sidelane split' },
          counterplay: { available: true, mechanics: ['Allied 4-man core must yield outer turret and retreat under inhibitor tower'] },
          immediateConsequence: `Enemy hard engage (${enemyHardEngage.championId}) forces a 5v4 collapse onto allied 4-man core (${primaryAllyCarry.championId}) while ${duelist.championId} is isolated in sidelane`,
          strategicConsequence: `Allied split push is punished by decisive 5v4 enemy teamfight collapse onto vulnerable 4-man core`,
          netShift: -3.5
        });
      } else {
        const laneVictim = enemySquad.find(b => b.role === duelist.role) || enemySquad[0];
        ledger.record({
          mechanicalEventId: `UNCONTESTED_1V1_SPLIT_PRESSURE_${duelist.championId}_AGAINST_${laneVictim.championId}_ENABLED_BY_${waveclearStaller.championId}`,
          category: 'SPLIT_PUSH_MAP_PRESSURE',
          sourceChampions: [duelist.championId, waveclearStaller.championId],
          sourceMechanics: ['superiorDuelist', 'waveclearStall'],
          targetChampions: [laneVictim.championId],
          targetMechanics: ['inferior1v1Combat'],
          context: { formationContext: '1-3-1 / 1-4 split push map state' },
          counterplay: { available: true, mechanics: ['Send two champions to collapse on sidelane duelist or force aggressive Baron rush'] },
          immediateConsequence: `Allied duelist (${duelist.championId}) commands uncontested 1v1 side-lane pressure against ${laneVictim.championId} enabled by ${waveclearStaller.championId}'s waveclear stall`,
          strategicConsequence: `Allied composition exerts decisive uncontested side-lane pressure while 4-man core safely holds mid lane`,
          netShift: 4.5
        });
      }
    }
  }

}

export function directionalSection6(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger, primaryEnemyCarry } = ctx;
  // ---------------------------------------------------------------------------
  // 6. TEAMFIGHT STRUCTURE & WOMBO COMBO EXECUTION
  // ---------------------------------------------------------------------------
  const usedWomboDisengagers = new Set<string>();
  let womboBreaksDisengageCredited = false;
  for (const setup of allySquad) {
    const isWomboSetup = Boolean(
      setup.cap.offensive.hasAOEInitiation &&
      (setup.cap.crowdControl.hasKnockup || setup.cap.crowdControl.hasSuppression) &&
      (setup.cap.isMelee || setup.cap.mobility.hasDashes || setup.cap.attackRange >= 500)
    );

    if (!isWomboSetup) continue;

    const consumer = allySquad.find(c => c !== setup && (
      c.cap.offensive.hasAOEInitiation &&
      (c.cap.offensive.hasMajorProjectileUlt ||
       c.cap.offensive.isChanneledUlt ||
       c.cap.offensive.hasPercentMaxHp ||
       c.cap.offensive.hasDelayedExecute ||
       c.cap.damageProfile.dealsMagic ||
       c.cap.damageProfile.dealsPhysical)
    ));

    if (!consumer) continue;

    const isRealWomboDisengager = (b: EvaluatedParticipant) => Boolean(
      b.cap.crowdControl.createsAntiDashZone ||
      b.cap.defensive.hasAllyRescue ||
      (b.cap.crowdControl.hasDisengagePeel && isPeelerChampion(b.championId) &&
        (!b.cap.offensive.hasAOEInitiation || b.cap.utility.hasEnchanterSteroid || b.cap.offensive.hasMajorProjectileUlt))
    );
    const oppDisengager = enemySquad.find(b =>
      !usedWomboDisengagers.has(b.championId) && isRealWomboDisengager(b)
    );
    const anyEnemyDisengager = enemySquad.some(isRealWomboDisengager);
    const oppAntiDash = enemySquad.find(b => b.cap.crowdControl.createsAntiDashZone);

    if (oppDisengager) {
      usedWomboDisengagers.add(oppDisengager.championId);
      ledger.record({
        mechanicalEventId: `DISENGAGE_COUNTERS_WOMBO_SETUP_${setup.championId}_INTO_${consumer.championId}_DENIED_BY_${oppDisengager.championId}`,
        category: 'TEAMFIGHT_STRUCTURE',
        sourceChampions: [oppDisengager.championId],
        sourceMechanics: ['hasDisengagePeel'],
        targetChampions: [setup.championId, consumer.championId],
        targetMechanics: ['clusteredCommitment'],
        context: { formationContext: 'AoE wombo combo follow-up window' },
        counterplay: { available: true, mechanics: ['Bait disengage ultimate before executing primary crowd control chain'] },
        immediateConsequence: `Enemy disengage (${oppDisengager.championId}) resets battlefield spacing, breaking allied combo chain between ${setup.championId} and ${consumer.championId}`,
        strategicConsequence: `Allied AoE wombo combo execution is disrupted by enemy disengage tools`,
        netShift: -3.5
      });
    } else if (anyEnemyDisengager) {
      // Single enemy disengager already exhausted above; credit at most 1 follow-up breakthrough when layering multiple wombo setups
      if (womboBreaksDisengageCredited) continue;
      womboBreaksDisengageCredited = true;
      ledger.record({
        mechanicalEventId: `DEVASTATING_WOMBO_COMBO_EXECUTION_${setup.championId}_INTO_${consumer.championId}_ON_${primaryEnemyCarry.championId}`,
        category: 'TEAMFIGHT_STRUCTURE',
        sourceChampions: [setup.championId, consumer.championId],
        sourceMechanics: ['aoeKnockup', 'aoeBurstExecution'],
        targetChampions: [primaryEnemyCarry.championId],
        targetMechanics: ['clusteredFormation'],
        context: { formationContext: 'Layered secondary wombo overwhelms single enemy disengage' },
        counterplay: { available: true, mechanics: ['Maintain spread formations in river choke points and purchase defensive Zhonya\'s'] },
        immediateConsequence: `Layered wombo initiation (${setup.championId} + ${consumer.championId}) forces through after enemy single disengage cooldown is exhausted`,
        strategicConsequence: `Multiple layered AoE setups overwhelm single-target disengage and still connect onto ${primaryEnemyCarry.championId}`,
        netShift: 3.5
      });
    } else if (oppAntiDash && setup.cap.mobility.hasDashes && (() => {
      const sg = getAbilityMobilityGuardProfile(setup.championId);
      return !sg.hasAllDashesUnstoppable && !sg.hasSustainedCCImmunity;
    })()) {
      ledger.record({
        mechanicalEventId: `ANTI_DASH_INTERRUPTS_WOMBO_SETUP_${setup.championId}_VS_${oppAntiDash.championId}`,
        category: 'TEAMFIGHT_STRUCTURE',
        sourceChampions: [oppAntiDash.championId],
        sourceMechanics: ['createsAntiDashZone'],
        targetChampions: [setup.championId],
        targetMechanics: ['hasDashes'],
        context: { formationContext: 'Forward dash into wombo setup' },
        counterplay: { available: true, mechanics: ['Flash initiation or bait anti-dash zone duration'] },
        immediateConsequence: `Enemy anti-dash zone (${oppAntiDash.championId}) interrupts ${setup.championId}'s entry dash before wombo crowd control triggers`,
        strategicConsequence: `Allied wombo initiation entry is grounded by enemy anti-dash zone`,
        netShift: -3.0
      });
    } else {
      ledger.record({
        mechanicalEventId: `DEVASTATING_WOMBO_COMBO_EXECUTION_${setup.championId}_INTO_${consumer.championId}_ON_${primaryEnemyCarry.championId}`,
        category: 'TEAMFIGHT_STRUCTURE',
        sourceChampions: [setup.championId, consumer.championId],
        sourceMechanics: ['aoeKnockup', 'aoeBurstExecution'],
        targetChampions: [primaryEnemyCarry.championId],
        targetMechanics: ['clusteredFormation'],
        context: { formationContext: 'Neutral choke point 5v5 teamfight' },
        counterplay: { available: true, mechanics: ["Maintain spread formations in river choke points and purchase defensive Zhonya's"] },
        immediateConsequence: `Allied crowd control setup (${setup.championId}) chains into devastating AoE execution (${consumer.championId}) to wipe enemy backline ${primaryEnemyCarry.championId}`,
        strategicConsequence: `Devastating AoE knockup chains into synchronized burst follow-up in 5v5 teamfights`,
        netShift: 4.5
      });
    }
  }

}

export function directionalSection7(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger, primaryEnemyCarry } = ctx;
  // ---------------------------------------------------------------------------
  // 7. PROTECT THE HYPERCARRY & SUSTAINED BACKLINE DPS
  // ---------------------------------------------------------------------------
  const hyperPriority = [...allySquad]
    .filter(hyper => {
      const teamfightRange = hyper.cap.attackProfile?.teamfightRange ?? hyper.cap.attackRange;
      const isMeleeTeamfight = hyper.cap.attackProfile ? hyper.cap.attackProfile.isMeleeTeamfight : hyper.cap.isMelee;
      return !isMeleeTeamfight && Boolean(
        hyper.cap.offensive.isOnHitHypercarry ||
        (hyper.cap.offensive.isAutoAttackReliant && teamfightRange >= 525) ||
        (!hyper.cap.utility.inflatedResistancesTank && hyper.prof && hyper.prof.latePower === 'VERY_HIGH' && (hyper.prof.scaling === 'HIGH' || hyper.prof.scaling === 'VERY_HIGH') && hyper.prof.earlyPower !== 'VERY_HIGH')
      );
    })
    .sort((a, b) => {
      const rank = (p: EvaluatedParticipant) =>
        (p.role === 'ADC' ? 4 : p.role === 'MID' ? 2 : 0) +
        (p.cap.offensive.isOnHitHypercarry ? 3 : p.cap.offensive.isAutoAttackReliant ? 2 : 0);
      return rank(b) - rank(a);
    });

  for (const hyper of hyperPriority.slice(0, 1)) {
    // Protección por AMENAZA concreta (no por categoría del campeón): ver assessCarryProtection.
    const protection = assessCarryProtection(hyper, allySquad, enemySquad);
    // Sin amenazas reveladas cubiertas por aliados no hay protección de equipo demostrable (ni self-cover ni ausencia de datos).
    if (!protection.threats.some(t => t.coveredFraction > 0 && t.coveredBy.length > 0)) continue;
    const oppIsolator = enemySquad.find(b =>
      b.cap.crowdControl.hasBanishToRealm ||
      (b.cap.crowdControl.hasSuppression && (!b.cap.isMelee || b.cap.mobility.hasLinearCharge))
    );
    const allyHasSpellShield = allySquad.some(p => p.cap.defensive.hasSpellShield);

    if (oppIsolator && !allyHasSpellShield) {
      ledger.record({
        mechanicalEventId: `ISOLATION_BYPASSES_PEEL_${oppIsolator.championId}_VS_${hyper.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [oppIsolator.championId],
        sourceMechanics: ['hasBanishToRealm'],
        targetChampions: [hyper.championId],
        targetMechanics: ['requiresProtection'],
        context: { formationContext: 'Banish out of peel range' },
        counterplay: { available: true, mechanics: ['Carry must purchase Quicksilver Sash (QSS) or position strictly outside enemy cast range'] },
        immediateConsequence: `Enemy isolation (${oppIsolator.championId}) bypasses allied peel tools, directly isolating carry ${hyper.championId} from defensive assistance`,
        strategicConsequence: `Allied protect-the-carry system is vulnerable to unpeelable enemy suppression and isolation`,
        netShift: -3.5
      });
    } else {
      // Un evento por amenaza REALMENTE cubierta por aliados, con las herramientas concretas que la cubren.
      // Una herramienta redundante (amenaza ya cubierta por otra) no crea un evento nuevo.
      const nThreats = Math.max(1, protection.threats.length);
      for (const t of protection.threats) {
        if (t.coveredFraction <= 0 || t.coveredBy.length === 0) continue;
        ledger.record({
          mechanicalEventId: `PROTECTED_HYPERCARRY_${hyper.championId}_FROM_${t.id}_BY_${t.coveredBy.join('+')}`,
          category: 'BACKLINE_ACCESS_PROTECTION',
          sourceChampions: [...t.coveredBy],
          sourceMechanics: t.tools,
          targetChampions: t.enemies,
          targetMechanics: [t.id === 'DIVE' ? 'hasDashes' : 'lockdownThreat'],
          context: { formationContext: t.id === 'DIVE' ? 'Enemy dive onto backline carry' : 'Enemy lockdown/pick onto carry' },
          counterplay: { available: true, mechanics: ['Enemy team must coordinate multi-angle simultaneous dives to deplete protective tools'] },
          immediateConsequence: `Protección concreta de ${hyper.championId} frente a ${t.id === 'DIVE' ? 'dive' : 'bloqueo/pick'} de ${t.enemies.join(', ')}: ${t.coveredBy.join(', ')} (${t.tools.join(', ')})`,
          strategicConsequence: `Allied hypercarry is preserved by dedicated protective layers to output decisive sustained damage`,
          netShift: +(3.5 * t.coveredFraction / nThreats).toFixed(3)
        });
      }
    }
  }

  // Enchanter steroid scaling synergy with ranged sustained hypercarry
  const primaryRangedAdcCarry = hyperPriority.find(
    h => h.cap.offensive.isOnHitHypercarry || h.cap.offensive.isAutoAttackReliant
  );
  if (primaryRangedAdcCarry) {
    const enchanterAlly = allySquad.find(p => p !== primaryRangedAdcCarry && p.cap.utility.hasEnchanterSteroid);
    if (enchanterAlly) {
      ledger.record({
        mechanicalEventId: `ENCHANTER_EMPOWERS_HYPERCARRY_${enchanterAlly.championId}_ON_${primaryRangedAdcCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [enchanterAlly.championId, primaryRangedAdcCarry.championId],
        sourceMechanics: ['hasEnchanterSteroid', 'sustainedCarryDPS'],
        targetChampions: [primaryEnemyCarry.championId],
        targetMechanics: ['scalingTeamfightRace'],
        context: { formationContext: 'Enchanter amplification on backline DPS' },
        counterplay: { available: true, mechanics: ['Force early skirmishes or purchase Serpent\'s Fang / Grievous Wounds'] },
        immediateConsequence: `${enchanterAlly.championId} amplifica supervivencia y DPS sostenido de ${primaryRangedAdcCarry.championId} en peleas front-to-back`,
        strategicConsequence: `Allied enchanter-carry pairing scales reliably in prolonged teamfights`,
        netShift: 3.0
      });
    }
  }

}

export function directionalSection8(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger } = ctx;
  // ---------------------------------------------------------------------------
  // 8. DAMAGE PROFILE DIVERSITY VS DEFENSIVE ITEMIZATION EFFICIENCY
  // ---------------------------------------------------------------------------
  const enemyTanks = enemySquad.filter(b => b.cap.utility.inflatedResistancesTank);

  if (enemyTanks.length > 0) {
    const primaryTank = enemyTanks[0];
    const isMonoPhysicalChamp = (a: EvaluatedParticipant) => {
      const dp = a.cap.damageProfile;
      if (dp?.primaryStyle) return dp.primaryStyle === 'PHYSICAL';
      return a.damageType === 'PHYSICAL';
    };

    const isMonoMagicChamp = (a: EvaluatedParticipant) => {
      const dp = a.cap.damageProfile;
      if (dp?.primaryStyle) return dp.primaryStyle === 'MAGIC';
      return a.damageType === 'MAGIC';
    };

    const isMixedOrTrueThreat = (a: EvaluatedParticipant) => {
      if (a.cap.utility.inflatedResistancesTank) return false;
      const dp = a.cap.damageProfile;
      if (dp?.primaryStyle) return dp.primaryStyle === 'MIXED' || dp.primaryStyle === 'TRUE';
      return a.damageType === 'MIXED' || a.damageType === 'TRUE';
    };

    const isLowGoldSupportTank = (a: EvaluatedParticipant) =>
      Boolean(a.role === 'SUPPORT' && a.cap.utility.inflatedResistancesTank);

    const physicalCount = allySquad.filter(isMonoPhysicalChamp).length;
    const magicCount = allySquad.filter(isMonoMagicChamp).length;
    const mixedOrTrueCount = allySquad.filter(isMixedOrTrueThreat).length;

    // Resource-bearing threats (exclude zero-gold SUPPORT tanks when checking whether carry damage is actually balanced vs MR/Armor)
    const carryPhysicalCount = allySquad.filter(a => !isLowGoldSupportTank(a) && isMonoPhysicalChamp(a)).length;
    const carryMagicCount = allySquad.filter(a => !isLowGoldSupportTank(a) && isMonoMagicChamp(a)).length;
    const hasDedicatedPhysicalCarry = allySquad.some(a =>
      !a.cap.isMelee &&
      (a.role === 'ADC' || a.role === 'MID') &&
      isMonoPhysicalChamp(a) &&
      (a.cap.offensive.isAutoAttackReliant || a.prof?.scaling === 'VERY_HIGH')
    );

    const isNonTankDamageCarry = (a: EvaluatedParticipant) =>
      !a.cap.utility.inflatedResistancesTank &&
      !(a.role === 'SUPPORT' && !a.cap.offensive.isAutoAttackReliant);

    const nonTankPhysicalCount = allySquad.filter(a => isNonTankDamageCarry(a) && isMonoPhysicalChamp(a)).length;
    const nonTankMagicCount = allySquad.filter(a => isNonTankDamageCarry(a) && isMonoMagicChamp(a)).length;

    if (physicalCount >= 4 && mixedOrTrueCount === 0) {
      const primaryAdc = allySquad.find(a => a.damageType === 'PHYSICAL' && !a.cap.isMelee) || allySquad[0];
      const zeroMagic = magicCount === 0;
      const monoPenalty = zeroMagic ? (enemyTanks.length >= 2 ? -7.5 : -4.0) : -1.5;
      ledger.record({
        mechanicalEventId: `ARMOR_ITEMIZATION_EXPLOITS_MONO_PHYSICAL_VS_${primaryTank.championId}_AGAINST_${primaryAdc.championId}`,
        category: 'DAMAGE_PROFILE_RESISTANCE',
        sourceChampions: [primaryTank.championId],
        sourceMechanics: ['pureArmorStacking', 'thornmailTabiEfficiency'],
        targetChampions: [primaryAdc.championId],
        targetMechanics: [zeroMagic ? 'monoPhysicalProfile' : 'heavyPhysicalSkew'],
        context: { formationContext: 'Defensive itemization completion (2+ items)' },
        counterplay: { available: true, mechanics: ['Purchase Lord Dominik / Serylda armor penetration and Black Cleaver shred'] },
        immediateConsequence: zeroMagic
          ? `Enemy tank (${primaryTank.championId}) stacks pure Armor items with 100% itemization efficiency against allied mono-physical damage`
          : `Enemy tank (${primaryTank.championId}) skews heavily toward Armor against ${physicalCount} physical threats (${magicCount} magic relief)`,
        strategicConsequence: zeroMagic
          ? `Allied mono-physical damage profile allows enemy frontliners to stonewall sustained damage with pure Armor itemization`
          : `Allied physical-heavy composition allows enemy frontliners to prioritize Armor despite a single magic source`,
        netShift: monoPenalty
      });
    } else if (magicCount >= 4 && mixedOrTrueCount === 0) {
      const primaryAp = allySquad.find(a => a.damageType === 'MAGIC' && !a.cap.isMelee) || allySquad[0];
      const zeroPhys = physicalCount === 0;
      const monoPenalty = zeroPhys ? (enemyTanks.length >= 2 ? -7.5 : -4.0) : -1.5;
      ledger.record({
        mechanicalEventId: `MR_ITEMIZATION_EXPLOITS_MONO_MAGIC_VS_${primaryTank.championId}_AGAINST_${primaryAp.championId}`,
        category: 'DAMAGE_PROFILE_RESISTANCE',
        sourceChampions: [primaryTank.championId],
        sourceMechanics: ['pureMRStacking', 'kaenicRookernEfficiency'],
        targetChampions: [primaryAp.championId],
        targetMechanics: [zeroPhys ? 'monoMagicProfile' : 'heavyMagicSkew'],
        context: { formationContext: 'Defensive magic resist itemization' },
        counterplay: { available: true, mechanics: ['Purchase Void Staff / Cryptbloom and build magic penetration'] },
        immediateConsequence: zeroPhys
          ? `Enemy tank (${primaryTank.championId}) stacks pure Magic Resistance (Kaenic Rookern / Force of Nature) with extreme efficiency against allied mono-magic damage`
          : `Enemy tank (${primaryTank.championId}) prioritizes Magic Resistance against ${magicCount} magic threats (${physicalCount} physical relief)`,
        strategicConsequence: zeroPhys
          ? `Allied mono-magic damage profile allows enemy frontliners to absorb team burst with dedicated MR itemization`
          : `Allied magic-heavy composition allows enemy frontliners to skew MR despite a single physical source`,
        netShift: monoPenalty
      });
    } else if (carryMagicCount >= 3 && carryPhysicalCount <= 1 && !hasDedicatedPhysicalCarry && mixedOrTrueCount === 0) {
      const primaryAp = allySquad.find(a => !isLowGoldSupportTank(a) && isMonoMagicChamp(a) && !a.cap.isMelee) || allySquad[0];
      const hasPassiveMrTank = Boolean(primaryTank.cap.defensive.hasPassiveShield && primaryTank.cap.damageProfile.dealsMagic);
      const skewPenalty = hasPassiveMrTank ? -2.2 : -1.5;
      ledger.record({
        mechanicalEventId: `MR_CARRY_SKEW_VS_${primaryTank.championId}_AGAINST_${primaryAp.championId}`,
        category: 'DAMAGE_PROFILE_RESISTANCE',
        sourceChampions: [primaryTank.championId],
        sourceMechanics: ['heavyMagicCarrySkew', 'mrItemizationValue'],
        targetChampions: [primaryAp.championId],
        targetMechanics: ['magicHeavyCarryCore'],
        context: { formationContext: 'Mid-to-late MR defensive itemization skew' },
        counterplay: { available: true, mechanics: ['Priorizar Bastón del Vacío / Cryptbloom y presionar con el único carry físico lateral'] },
        immediateConsequence: `${primaryTank.championId} y la primera línea rival optimizan Resistencia Mágica temprano frente a ${carryMagicCount} amenazas principales mágicas con baja presión física en carries`,
        strategicConsequence: `La concentración de daño mágico en carries principales permite al rival priorizar Resistencia Mágica con alto rendimiento defensivo`,
        netShift: skewPenalty
      });
    } else if (
      (carryPhysicalCount >= 2 && carryMagicCount >= 2) ||
      (carryPhysicalCount >= 1 && carryMagicCount >= 1 && mixedOrTrueCount >= 1) ||
      mixedOrTrueCount >= 2 ||
      (hasDedicatedPhysicalCarry && carryMagicCount >= 1 && (physicalCount >= 2 && magicCount >= 1))
    ) {
      const adThreat =
        allySquad.find(a => isNonTankDamageCarry(a) && a.damageType === 'PHYSICAL') ||
        allySquad.find(a => !isLowGoldSupportTank(a) && a.damageType === 'PHYSICAL') ||
        allySquad.find(a => a.damageType === 'PHYSICAL');
      const apThreat =
        allySquad.find(a => isNonTankDamageCarry(a) && (a.damageType === 'MAGIC' || a.damageType === 'MIXED')) ||
        allySquad.find(a => !isLowGoldSupportTank(a) && (a.damageType === 'MAGIC' || a.damageType === 'MIXED')) ||
        allySquad.find(a => a.damageType === 'MAGIC' || a.damageType === 'MIXED');
      if (adThreat && apThreat) {
        const bothNonTankCarries =
          isNonTankDamageCarry(adThreat) &&
          isNonTankDamageCarry(apThreat) &&
          (nonTankPhysicalCount >= 1 && (nonTankMagicCount >= 1 || mixedOrTrueCount >= 1));
        const splitShift = bothNonTankCarries ? 2.5 : 1.25;
        ledger.record({
          mechanicalEventId: `BALANCED_DAMAGE_SPLITS_TANK_RESISTANCES_VS_${primaryTank.championId}_BY_${adThreat.championId}_AND_${apThreat.championId}`,
          category: 'DAMAGE_PROFILE_RESISTANCE',
          sourceChampions: [adThreat.championId, apThreat.championId],
          sourceMechanics: ['dualDamageThreats', 'antiResistDistribution'],
          targetChampions: [primaryTank.championId],
          targetMechanics: ['splitResistTax'],
          context: { formationContext: 'Mid-game itemization tension' },
          counterplay: { available: true, mechanics: ['Enemy tank must build balanced hybrid defensive items'] },
          immediateConsequence: `Allied dual-damage distribution (${adThreat.championId} physical, ${apThreat.championId} magic) forces enemy tank ${primaryTank.championId} to split defensive budgets across both Armor and MR`,
          strategicConsequence: `Allied combined physical/magic damage distribution (${adThreat.championId} physical + ${apThreat.championId} magic) prevents enemy frontliners from optimizing against a single resistance type`,
          netShift: splitShift
        });
      }
    }

    // Avoid double-counting true damage already credited by Section 3 on the opposing ledger (enemy tanks vs allied shredders)
    const alreadyCountedTrueShred = getSustainedShredderMatchIds(enemySquad, allySquad);
    const trueDamageThreats = allySquad.filter(
      a => (isMajorTrueDamageThreat(a.cap) || a.cap.damageProfile?.primaryStyle === 'TRUE') && !alreadyCountedTrueShred.has(a.championId)
    );
    if (trueDamageThreats.length > 0 && enemyTanks.length > 0 && magicCount + mixedOrTrueCount >= 1) {
      ledger.record({
        mechanicalEventId: `TRUE_DAMAGE_BYPASSES_TANK_MITIGATION_${trueDamageThreats[0].championId}_VS_${primaryTank.championId}`,
        category: 'DAMAGE_PROFILE_RESISTANCE',
        sourceChampions: [trueDamageThreats[0].championId],
        sourceMechanics: ['hasTrueDamage', 'mitigationBypass'],
        targetChampions: [primaryTank.championId],
        targetMechanics: ['inflatedResistancesTank'],
        context: { formationContext: 'Extended front-to-back resistance check' },
        counterplay: { available: true, mechanics: ['Build raw health pools and reduce combat uptime with crowd control'] },
        immediateConsequence: `${trueDamageThreats[0].championId} aporta daño verdadero que ignora la acumulación de armadura/RM de ${primaryTank.championId}`,
        strategicConsequence: `La línea frontal rival pierde eficiencia de resistencias frente al daño verdadero aliado`,
        netShift: enemyTanks.length >= 2 ? 2.4 : 1.6
      });
    }
  }

  // Bot lane 2v2 all-in vs immobile unprotected scaling botlane
  const allyBotAdc = allySquad.find(a => a.role === 'ADC');
  const allyBotSup = allySquad.find(a => a.role === 'SUPPORT');
  const enemyBotAdc = enemySquad.find(b => b.role === 'ADC');
  const enemyBotSup = enemySquad.find(b => b.role === 'SUPPORT');
  if (allyBotAdc && allyBotSup && enemyBotAdc && enemyBotSup) {
    const allyAllInAdc = ratingToLevel(allyBotAdc.prof?.allIn) >= 3 || ratingToLevel(allyBotAdc.prof?.earlyPower) >= 3;
    const allyEngageSup = allyBotSup.cap.isMelee && (
      allyBotSup.cap.crowdControl.hasHook ||
      allyBotSup.cap.offensive.hasAOEInitiation ||
      allyBotSup.cap.crowdControl.hasKnockup ||
      allyBotSup.cap.crowdControl.hasPointAndClickCC
    );
    const enemyBotVulnerable =
      !enemyBotAdc.cap.mobility.hasDashes &&
      !enemyBotAdc.cap.mobility.hasBlinks &&
      !enemyBotAdc.cap.defensive.hasSpellShield &&
      !enemyBotSup.cap.utility.inflatedResistancesTank &&
      !enemyBotSup.cap.crowdControl.hasDisengagePeel &&
      !enemyBotSup.cap.crowdControl.createsAntiDashZone &&
      !enemyBotSup.cap.defensive.hasAllyRescue;
    if (allyAllInAdc && allyEngageSup && enemyBotVulnerable) {
      ledger.record({
        mechanicalEventId: `BOT_2V2_ALL_IN_PRESSURE_${allyBotAdc.championId}_${allyBotSup.championId}_VS_${enemyBotAdc.championId}_${enemyBotSup.championId}`,
        category: 'ENGAGE_DISENGAGE',
        sourceChampions: [allyBotAdc.championId, allyBotSup.championId],
        sourceMechanics: ['botAllInEngage', 'early2v2Lethality'],
        targetChampions: [enemyBotAdc.championId, enemyBotSup.championId],
        targetMechanics: ['immobileBotDuo', 'noHardDisengage'],
        context: { formationContext: '2v2 Bot Lane All-In' },
        counterplay: { available: true, mechanics: ['Yield early lane priority and freeze near turret until jungle hover'] },
        immediateConsequence: `Dúo agresivo (${allyBotAdc.championId} + ${allyBotSup.championId}) castiga la falta de desenganche real de ${enemyBotAdc.championId} + ${enemyBotSup.championId} en 2v2`,
        strategicConsequence: `Dominio temprano 2v2 en carril inferior genera control directo de oleadas, placas y dragones`,
        netShift: 2.0
      });
    }
  }
}

