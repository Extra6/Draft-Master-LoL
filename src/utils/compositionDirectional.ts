/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Reglas direccionales A→B de composición, por bloque, migradas íntegramente a
 * CanonicalChampionIR y DraftBoardIR como única fuente autoritativa de conocimiento mecánico.
 */

import {
  getCanonicalChampionIR,
  isRoleProvenAbsent,
  normKey,
  type CanonicalChampionIR,
  type DraftBoardIR,
  type SourcedField,
} from '../engines/canonical';
import type { Role, Side } from '../types';
import type { LaneRating } from './championLaneProfiles';
import type { CompositionLedger, EvaluatedParticipant } from './compositionValueEngine';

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
  /** Representación canónica opcional del tablero actual para razonamiento bajo slots vacíos / roles inciertos. */
  boardIR?: DraftBoardIR;
  /** Mapa opcional de IR canónicos pre-resueltos o clonados (permite pruebas metamórficas/aisladas por habilidad). */
  canonicalById?: Map<string, CanonicalChampionIR>;
  /** Lado evaluado cuando se pasa boardIR ('BLUE' o 'RED'). */
  allySide?: Side;
}

/** Diminishing marginal shifts when one anti-dash zone threatens multiple separate dash vectors on finite cooldown (~2s). */
const ANTI_DASH_DECAY_SHIFTS = [-3.5, -1.75, -1.0] as const;

const ABILITY_SLOTS = ['P', 'Q', 'W', 'E', 'R'] as const;

function isTrue(field: SourcedField<boolean> | undefined): boolean {
  return field !== undefined && field.value === true;
}

function isFalse(field: SourcedField<boolean> | undefined): boolean {
  return field !== undefined && field.value === false;
}

function numOr(field: SourcedField<number> | undefined, fallback: number): number {
  return field !== undefined && field.value !== 'UNKNOWN' ? field.value : fallback;
}

function ratingToLevel(rating?: LaneRating | 'UNKNOWN'): number {
  switch (rating) {
    case 'VERY_HIGH': return 4;
    case 'HIGH': return 3;
    case 'MEDIUM': return 2;
    case 'LOW': return 1;
    case 'NONE':
    case 'UNKNOWN':
    default: return 0;
  }
}

function makeIRLookup(ctx: DirectionalCtx): (p: EvaluatedParticipant) => CanonicalChampionIR {
  const local = new Map<string, CanonicalChampionIR>();
  if (ctx.canonicalById) {
    for (const [k, v] of ctx.canonicalById.entries()) {
      local.set(normKey(k), v);
    }
  }
  if (ctx.boardIR) {
    for (const s of [...ctx.boardIR.blue.slots, ...ctx.boardIR.red.slots]) {
      if (s.champion) {
        const nk = normKey(s.champion.championId);
        if (!local.has(nk)) local.set(nk, s.champion);
      }
    }
  }
  return (p: EvaluatedParticipant): CanonicalChampionIR => {
    const nk = normKey(p.championId);
    let ir = local.get(nk);
    if (!ir) {
      ir = getCanonicalChampionIR(p.championId);
      local.set(nk, ir);
    }
    return ir;
  };
}

function hasRegistryFalseDashConflict(field: SourcedField<unknown>): boolean {
  return (
    field.status === 'CONFLICTING' &&
    Boolean(
      field.conflicts?.some(c =>
        c.sources.some(s => s.sourceId === 'CAPABILITY_REGISTRY' && s.value === false)
      )
    )
  );
}

/**
 * Verdadero únicamente si el campeón posee al menos un dash físico interrumpible
 * (excluye blinks puros, cargas imparables como Malphite/Sion R, movilidad solo a aliado,
 * y falsos positivos de salto sin dash real como Darius R/Neeko R/Xayah R cuando entran en conflicto).
 */
function hasStoppablePhysicalDash(ir: CanonicalChampionIR): boolean {
  const mob = ir.abilityMobilitySummary;
  if (isTrue(mob.requiresAllyTarget)) return false;

  const stopKeys = mob.stoppableDashKeys;
  if (stopKeys.value !== 'UNKNOWN' && stopKeys.value.length > 0) {
    if (stopKeys.status !== 'CONFLICTING' || !hasRegistryFalseDashConflict(stopKeys)) {
      return true;
    }
    return false;
  }

  // Fallback para kits con dash físico confirmado en registro pero sin tag textual en DD (p.ej. Amumu/Nautilus/Thresh Q)
  if (
    stopKeys.status === 'CONFLICTING' &&
    !hasRegistryFalseDashConflict(stopKeys) &&
    isTrue(mob.hasAnyStoppableDash)
  ) {
    return true;
  }
  return false;
}

function hasAnyDashOrChargeMobility(ir: CanonicalChampionIR): boolean {
  const mob = ir.abilityMobilitySummary;
  if (hasStoppablePhysicalDash(ir)) return true;
  if (isTrue(mob.hasLinearCharge)) return true;
  return mob.unstoppableChargeKeys.value !== 'UNKNOWN' && mob.unstoppableChargeKeys.value.length > 0;
}

function hasBlinkAbility(ir: CanonicalChampionIR): boolean {
  const bk = ir.abilityMobilitySummary.blinkKeys;
  return bk.value !== 'UNKNOWN' && bk.value.length > 0;
}

function hasAnyUnstoppableAbility(ir: CanonicalChampionIR): boolean {
  return ABILITY_SLOTS.some(k => {
    const ab = ir.abilities[k];
    const kind = ab.ccProtection.kind.value;
    const mobKinds = ab.mobility.kinds.value;
    return (
      kind === 'UNSTOPPABLE_DURING_CAST' ||
      kind === 'TOTAL_IMMUNITY' ||
      (mobKinds !== 'UNKNOWN' && mobKinds.includes('UNSTOPPABLE_CHARGE'))
    );
  });
}

function hasAnySpellShield(ir: CanonicalChampionIR): boolean {
  const keys = ir.abilityMobilitySummary.spellShieldKeys;
  return keys.value !== 'UNKNOWN' && keys.value.length > 0;
}

function hasAllySpellShield(ir: CanonicalChampionIR): boolean {
  return ABILITY_SLOTS.some(k => {
    const ab = ir.abilities[k];
    return ab.ccProtection.kind.value === 'SPELL_SHIELD' && isTrue(ab.ccProtection.protectsAllies);
  });
}

function hasAllyProtectionAbility(ir: CanonicalChampionIR): boolean {
  const keys = ir.abilityMobilitySummary.allyProtectionKeys;
  return keys.value !== 'UNKNOWN' && keys.value.length > 0;
}

/**
 * Herramientas reales de rescate frente a dive letal o aislamiento/supresión:
 * excluye limpiezas puras de CC (p.ej. Milio R CLEANSE), que califican en isCanonicalPeeler
 * pero no bloquean daño letal de asesinos ni supresión/gancho/destierro.
 */
function hasAllyDiveRescueAbility(ir: CanonicalChampionIR): boolean {
  if (isTrue(ir.survivability.allyRescue)) return true;
  return ABILITY_SLOTS.some(k => {
    const ab = ir.abilities[k];
    if (!isTrue(ab.ccProtection.protectsAllies)) return false;
    const kind = ab.ccProtection.kind.value;
    return (
      kind === 'INVULNERABILITY' ||
      kind === 'DEATH_PREVENTION' ||
      kind === 'SPELL_SHIELD' ||
      (ab.specialMechanics.delaysDeath.value !== null && ab.specialMechanics.delaysDeath.value !== 'UNKNOWN')
    );
  });
}

function hasInvulnerabilityAbility(ir: CanonicalChampionIR): boolean {
  const keys = ir.abilityMobilitySummary.invulnerabilityKeys;
  return keys.value !== 'UNKNOWN' && keys.value.length > 0;
}

function hasUntargetabilityAbility(ir: CanonicalChampionIR): boolean {
  const keys = ir.abilityMobilitySummary.untargetabilityKeys;
  return keys.value !== 'UNKNOWN' && keys.value.length > 0;
}

function hasChanneledUlt(ir: CanonicalChampionIR): boolean {
  return isTrue(ir.abilities.R.channeling.isChanneled);
}

function hasHardCcUlt(ir: CanonicalChampionIR): boolean {
  return isTrue(ir.crowdControlSummary.hardCcUlt);
}

function dashIntensityOf(ir: CanonicalChampionIR): 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'UNKNOWN' {
  return ir.abilityMobilitySummary.dashIntensity.value;
}

function isPrimaryCarryKit(ir: CanonicalChampionIR): boolean {
  const isMelee = isTrue(ir.attackProfile.isMeleeBase);
  const baseRange = numOr(ir.attackProfile.baseRange, 0);
  const cadence = ir.damageProfile.cadence.value;
  const enchanter = isTrue(ir.utility.enchanterSteroid);
  return (
    cadence === 'ON_HIT_HYPERCARRY' ||
    (!isMelee && cadence === 'AUTO_ATTACK_SUSTAINED' && baseRange >= 525 && !enchanter)
  );
}

/**
 * Evaluador canónico de peeler/protector dedicado usando estrictamente CanonicalChampionIR.
 * Separa autoprotección (Sivir E, Vayne Q) de protección/desenganche real hacia aliados.
 */
function isCanonicalPeeler(ir: CanonicalChampionIR): boolean {
  if (isPrimaryCarryKit(ir)) return false;

  const isMelee = isTrue(ir.attackProfile.isMeleeBase);
  const isTank = isTrue(ir.survivability.inflatedResistancesTank);
  const enchanter = isTrue(ir.utility.enchanterSteroid);
  const allyRescue = isTrue(ir.survivability.allyRescue);
  const allyProt = hasAllyProtectionAbility(ir);

  if (isMelee && !isTank && !enchanter && !allyRescue && !allyProt) {
    return false;
  }

  const antiDashZone = isTrue(ir.crowdControlSummary.antiDashZone);
  const protectiveInvuln = hasInvulnerabilityAbility(ir) && isTank;
  const protectiveWall = isTrue(ir.survivability.projectileWall) && isTank;
  const dedicatedDisengage =
    isTrue(ir.crowdControlSummary.disengagePeel) && (isTank || isFalse(ir.attackProfile.isMeleeBase));

  return (
    allyRescue ||
    enchanter ||
    antiDashZone ||
    protectiveInvuln ||
    protectiveWall ||
    dedicatedDisengage
  );
}

/**
 * Evaluador canónico de split-pusher dedicado usando estrictamente CanonicalChampionIR.
 */
function isCanonicalSplitPusher(ir: CanonicalChampionIR): boolean {
  if (isTrue(ir.survivability.inflatedResistancesTank)) return false;
  if (!isTrue(ir.attackProfile.isMeleeBase)) return false;

  const sidePressure = ir.macroAndTemporal.sideLanePressure.value;
  const isVeryHighSide = sidePressure === 'VERY_HIGH';
  const isHighSide = sidePressure === 'HIGH';
  if (!isVeryHighSide && !isHighSide) return false;

  const scaling = ir.macroAndTemporal.scaling.value;
  const latePower = ir.macroAndTemporal.latePower.value;
  const isScaling =
    scaling === 'HIGH' ||
    scaling === 'VERY_HIGH' ||
    latePower === 'HIGH' ||
    latePower === 'VERY_HIGH';
  if (!isScaling) return false;

  const cadence = ir.damageProfile.cadence.value;
  const isAutoReliant = cadence === 'AUTO_ATTACK_SUSTAINED' || cadence === 'ON_HIT_HYPERCARRY';
  const createsTerrain = isTrue(ir.utility.createsTerrain);
  const dealsTrue = isTrue(ir.damageProfile.dealsTrue);
  const percentHp = isTrue(ir.damageProfile.percentMaxHp);
  const hasStructurePressure =
    isAutoReliant ||
    createsTerrain ||
    (isVeryHighSide && (dealsTrue || percentHp));
  if (!hasStructurePressure) return false;

  const aaImmune = isTrue(ir.survivability.basicAttackImmunity);
  const deathPrev = isTrue(ir.survivability.deathPrevention);
  const hasDedicatedSplitMechanics =
    aaImmune ||
    deathPrev ||
    createsTerrain ||
    (isVeryHighSide && (dealsTrue || percentHp));

  if (isVeryHighSide && hasDedicatedSplitMechanics) return true;
  if (isHighSide && (aaImmune || deathPrev || createsTerrain)) return true;
  return false;
}

export function directionalSection1(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger, enemySquishies, primaryEnemyCarry, mitigateInitiation, allySquishies } = ctx;
  const irOf = makeIRLookup(ctx);

  const isDedicatedPeeler = (b: EvaluatedParticipant) => isCanonicalPeeler(irOf(b));
  const isDisplacementResetPeeler = (b: EvaluatedParticipant) => {
    const bIR = irOf(b);
    return (
      isCanonicalPeeler(bIR) &&
      isTrue(bIR.crowdControlSummary.disengagePeel) &&
      (!isTrue(bIR.utility.hasAOEInitiation) ||
        isTrue(bIR.utility.enchanterSteroid) ||
        isTrue(bIR.survivability.allyRescue) ||
        isTrue(bIR.utility.hasMajorProjectileUlt))
    );
  };

  // ---------------------------------------------------------------------------
  // 1. ENGAGE VS DISENGAGE & DEFENSIVE INTERCEPTION
  // ---------------------------------------------------------------------------
  for (const a of allySquad) {
    const aIR = irOf(a);
    const aMob = aIR.abilityMobilitySummary;
    const aCC = aIR.crowdControlSummary;
    const aUtil = aIR.utility;
    const aSurv = aIR.survivability;

    const isMelee = isTrue(aIR.attackProfile.isMeleeBase);
    const requiresAllyTarget = isTrue(aMob.requiresAllyTarget);
    const hasPhysicalDash = hasStoppablePhysicalDash(aIR);
    const hasLinearCharge = isTrue(aMob.hasLinearCharge) && !requiresAllyTarget;
    const hasBlink = hasBlinkAbility(aIR) && !hasPhysicalDash && !hasLinearCharge;
    const isHook = isTrue(aCC.hook);
    const isTargetedCC = isTrue(aCC.pointAndClickCC);
    const isUnstoppable = isTrue(aMob.hasAllDashesUnstoppable) || isTrue(aMob.hasSustainedCCImmunity);

    // 1. Forward Physical Dash Initiate (excludes defensive low-dash rescue/anti-dash wardens lacking unconditional hard engage)
    const isDefensiveLowDashWarden =
      dashIntensityOf(aIR) === 'LOW' &&
      !isTrue(aUtil.hasAOEInitiation) &&
      !isTargetedCC &&
      !isHook &&
      (isTrue(aSurv.allyRescue) || isTrue(aCC.antiDashZone));

    const isPhysicalDashInitiate =
      isMelee &&
      hasPhysicalDash &&
      !isDefensiveLowDashWarden &&
      (isTrue(aUtil.hasAOEInitiation) ||
        isTrue(aCC.suppression) ||
        (isTrue(aSurv.inflatedResistancesTank) &&
          (isTrue(aCC.knockup) || isTargetedCC || isTrue(aCC.wallStun))) ||
        (isTrue(aCC.knockup) && isTargetedCC));

    // 2. Linear Charge Initiate (strictly requires linear charge capability, e.g. Sion, Kled, Hecarim, Malphite)
    const isLinearChargeInitiate =
      !hasPhysicalDash &&
      hasLinearCharge &&
      (isTrue(aUtil.hasAOEInitiation) ||
        isTrue(aCC.knockup) ||
        isTrue(aCC.suppression) ||
        isTargetedCC ||
        isMelee);

    // 3. Instant Blink Initiate (instantaneous teleportation, e.g. Lissandra, Kassadin)
    const isBlinkInitiate =
      hasBlink &&
      (isTrue(aUtil.hasAOEInitiation) ||
        isTrue(aCC.knockup) ||
        isTrue(aCC.suppression) ||
        isTargetedCC);

    // 4. Long-Range Projectile / Ranged AoE Pick Initiate (e.g. Ashe R, Varus R, Seraphine R, Sona R)
    const hasRangedHardCc =
      isTrue(aCC.knockup) ||
      isTrue(aCC.suppression) ||
      isTrue(aCC.perimeterStun) ||
      hasHardCcUlt(aIR);
    const isRangedInitiate =
      isFalse(aIR.attackProfile.isMeleeBase) &&
      !hasPhysicalDash &&
      !hasLinearCharge &&
      !hasBlink &&
      !isHook &&
      (isTrue(aUtil.hasMajorProjectileUlt) || isTrue(aUtil.hasAOEInitiation)) &&
      hasRangedHardCc;

    // 5. Melee Walk-in Initiate without dashes/charges/blinks (e.g. Udyr, Darius)
    const isMeleeWalkInitiate =
      isMelee &&
      !hasPhysicalDash &&
      !hasLinearCharge &&
      !hasBlink &&
      isTrue(aUtil.hasAOEInitiation);

    const primaryCarryIR = irOf(primaryEnemyCarry);
    const primaryCarryLowMob = isTrue(primaryCarryIR.survivability.lowMobilitySquishy);

    // --- Execution: Physical Dash Initiate ---
    if (isPhysicalDashInitiate) {
      if (isUnstoppable) {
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
            netShift: -2.0,
          });
        } else {
          ledger.record({
            mechanicalEventId: `UNSTOPPABLE_INITIATE_FORCES_FIGHT_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasCCImmunity', 'hasDashes'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryCarryLowMob ? 'lowMobilitySquishy' : 'unprotectedPositioning'],
            context: { formationContext: 'Forward 5v5 engage' },
            counterplay: { available: true, mechanics: ['Flash', "Zhonya's Hourglass", 'Defensive tether spacing'] },
            immediateConsequence: `Allied unstoppable initiation (${a.championId}) cannot be interrupted mid-flight, reliably forcing 5v5 fight starts on ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied unstoppable initiation guarantees fight starts on enemy formations`,
            netShift: 3.5,
          });
        }
      } else {
        const bAntiDash = enemySquad.find(b => isTrue(irOf(b).crowdControlSummary.antiDashZone));
        const alreadyCreditedPeeler = ledger.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('DISPLACEMENT_RESETS_DASH_'));
        const bDisplacement = enemySquad.find(
          b =>
            b !== bAntiDash &&
            isDisplacementResetPeeler(b) &&
            (!alreadyCreditedPeeler ||
              !ledger.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('DISPLACEMENT_RESETS_DASH_') && e.sourceChampions.includes(b.championId)))
        );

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
            immediateConsequence:
              priorAntiDashHits === 0
                ? `Enemy anti-dash zone (${bAntiDash.championId}) grounds and cancels ${a.championId}'s forward dash initiation mid-flight`
                : `${bAntiDash.championId}'s single anti-dash cooldown also threatens ${a.championId}'s dash, though staggered angles or Flash/blinks limit simultaneous coverage`,
            strategicConsequence: `Allied forward dash initiation faces conditional interruption by enemy anti-dash zone`,
            netShift: antiDashShift,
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
            netShift: -3.0,
          });
        }
        if (!bAntiDash && !bDisplacement) {
          const priorUnobstructed = ledger.getAcceptedEvents().filter(e => e.mechanicalEventId.startsWith('UNOBSTRUCTED_FORWARD_DASH_ENGAGE_')).length;
          const baseShift = priorUnobstructed >= 1 ? 2.2 : 3.5;
          ledger.record({
            mechanicalEventId: `UNOBSTRUCTED_FORWARD_DASH_ENGAGE_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasDashes', isTrue(aUtil.hasAOEInitiation) ? 'hasAOEInitiation' : 'targetedEngage'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryCarryLowMob ? 'lowMobilitySquishy' : 'standardSpacing'],
            context: { formationContext: 'Open river engage' },
            counterplay: { available: true, mechanics: ['Maintain deep defensive tether spacing and ward flank choke points'] },
            immediateConsequence: `Allied initiation (${a.championId}) commands unobstructed forward gap-close onto ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied forward initiation reliably dictates 5v5 fight starts against enemy formations`,
            netShift: mitigateInitiation(baseShift),
          });
        }
      }
    }

    // --- Execution: Linear Charge Initiate ---
    if (isLinearChargeInitiate) {
      if (isUnstoppable) {
        const bDisplacement = enemySquad.find(b => isDisplacementResetPeeler(b));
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
            netShift: -2.0,
          });
        } else {
          ledger.record({
            mechanicalEventId: `UNSTOPPABLE_LINEAR_CHARGE_FORCES_FIGHT_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasCCImmunity', 'hasLinearCharge'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryCarryLowMob ? 'lowMobilitySquishy' : 'unprotectedPositioning'],
            context: { formationContext: 'Linear lane charge' },
            counterplay: { available: true, mechanics: ['Step perpendicular out of the linear charge trajectory'] },
            immediateConsequence: `Allied unstoppable charge (${a.championId}) cannot be interrupted, forcing fight starts onto ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied linear charge guarantees heavy fight collapse onto enemy formations`,
            netShift: 3.5,
          });
        }
      } else {
        const bAntiDash = enemySquad.find(b => isTrue(irOf(b).crowdControlSummary.antiDashZone));
        const bDisplacement = enemySquad.find(
          b => b !== bAntiDash && isDedicatedPeeler(b) && isTrue(irOf(b).crowdControlSummary.disengagePeel)
        );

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
            netShift: -3.5,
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
            netShift: -3.0,
          });
        }
        if (!bAntiDash && !bDisplacement) {
          ledger.record({
            mechanicalEventId: `UNOBSTRUCTED_LINEAR_CHARGE_ENGAGE_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasLinearCharge', 'hasAOEInitiation'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryCarryLowMob ? 'lowMobilitySquishy' : 'standardSpacing'],
            context: { formationContext: 'Open field charge' },
            counterplay: { available: true, mechanics: ['Sidestep charge vector'] },
            immediateConsequence: `Allied linear charge (${a.championId}) charges through open ground onto ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied linear charge commands decisive initiation onto enemy formations`,
            netShift: 3.5,
          });
        }
      }
    }

    // --- Execution: Blink Initiate ---
    if (isBlinkInitiate) {
      // Blinks bypass travel paths and anti-dash zones completely (anti-dash zones do not stop blinks)
      const bTargeted = enemySquad.find(b => isDedicatedPeeler(b) && isTrue(irOf(b).crowdControlSummary.pointAndClickCC));
      const bDisplacement = enemySquad.find(b => isDedicatedPeeler(b) && isTrue(irOf(b).crowdControlSummary.disengagePeel));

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
          netShift: -3.0,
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
          netShift: -2.5,
        });
      } else {
        ledger.record({
          mechanicalEventId: `UNOBSTRUCTED_BLINK_ENGAGE_${a.championId}_ON_${primaryEnemyCarry.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [a.championId],
          sourceMechanics: ['hasBlinks', 'hasAOEInitiation'],
          targetChampions: [primaryEnemyCarry.championId],
          targetMechanics: [primaryCarryLowMob ? 'lowMobilitySquishy' : 'standardSpacing'],
          context: { formationContext: 'Instantaneous gap-close' },
          counterplay: { available: true, mechanics: ['Predict blink arrival zone and flash defensively'] },
          immediateConsequence: `Allied instant blink initiation (${a.championId}) bypasses frontline screening, instantly closing onto ${primaryEnemyCarry.championId}`,
          strategicConsequence: `Allied instant blink engage commands direct access onto enemy carries`,
          netShift: 3.5,
        });
      }
    }

    // B. Hook / Grab Pick Initiate
    if (isHook) {
      const bWall = enemySquad.find(b => isTrue(irOf(b).survivability.projectileWall));
      const bSpellShield = enemySquad.find(
        b => hasAnySpellShield(irOf(b)) && enemySquishies.some(s => s.championId === b.championId)
      );
      const bFrontline = enemySquad.find(b => isTrue(irOf(b).survivability.inflatedResistancesTank));

      const enemyDivers = enemySquad.filter(b => {
        const bIR = irOf(b);
        return (
          isTrue(bIR.survivability.inflatedResistancesTank) ||
          (isTrue(bIR.attackProfile.isMeleeBase) && dashIntensityOf(bIR) === 'HIGH')
        );
      });
      const allyPeelers = allySquad.filter(p => {
        if (p === a) return false;
        const pIR = irOf(p);
        return (
          isTrue(pIR.crowdControlSummary.disengagePeel) ||
          isTrue(pIR.crowdControlSummary.antiDashZone) ||
          isTrue(pIR.survivability.allyRescue)
        );
      });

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
          netShift: -2.5,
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
          netShift: -3.0,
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
          netShift: -2.5,
        });
      } else if (bFrontline) {
        const hasTargetedBypass = isTargetedCC || isTrue(aCC.knockup);
        const frontlineCount = enemySquad.filter(b => isTrue(irOf(b).survivability.inflatedResistancesTank)).length;
        const hookPenalty = hasTargetedBypass && frontlineCount <= 1 ? -0.75 : -2.0;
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
          netShift: hookPenalty,
        });
      } else {
        ledger.record({
          mechanicalEventId: `HOOK_CREATES_UNOBSTRUCTED_PICK_${a.championId}_ON_${primaryEnemyCarry.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [a.championId],
          sourceMechanics: ['hasHook'],
          targetChampions: [primaryEnemyCarry.championId],
          targetMechanics: [primaryCarryLowMob ? 'lowMobilitySquishy' : 'unscreenedPositioning'],
          context: { formationContext: 'Unscreened river corridor' },
          counterplay: { available: true, mechanics: ['Carries must remain behind minions and avoid unwarded river brushes'] },
          immediateConsequence: `Allied projectile hook (${a.championId}) creates continuous pick threat onto ${primaryEnemyCarry.championId}`,
          strategicConsequence: `Allied projectile hooks command lethal pick threats into enemy river corridors`,
          netShift: mitigateInitiation(3.5),
        });
      }
    }

    // D. Long-Range Projectile / Ranged AoE Pick Initiate
    if (isRangedInitiate) {
      const bWall = enemySquad.find(b => isTrue(irOf(b).survivability.projectileWall));
      const bSpellShield = enemySquad.find(
        b => hasAnySpellShield(irOf(b)) && enemySquishies.some(s => s.championId === b.championId)
      );

      if (isTrue(aUtil.hasMajorProjectileUlt) && hasRangedHardCc) {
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
            netShift: -2.5,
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
            netShift: -2.0,
          });
        } else {
          ledger.record({
            mechanicalEventId: `LONG_RANGE_PICK_CATCHES_CARRY_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasMajorProjectileUlt', isTrue(aCC.knockup) ? 'hasKnockup' : 'hasAOEInitiation'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryCarryLowMob ? 'lowMobilitySquishy' : 'openRiverSpacing'],
            context: { formationContext: 'Cross-lane / objective pick' },
            counterplay: { available: true, mechanics: ['Cleanse / Quicksilver Sash or deep defensive positioning'] },
            immediateConsequence: `Allied long-range projectile ultimate (${a.championId}) isolates and locks down ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied long-range crowd control generates decisive catch potential onto enemy carries`,
            netShift: 3.5,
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
            netShift: -2.0,
          });
        } else {
          ledger.record({
            mechanicalEventId: `RANGED_AOE_INITIATE_CATCHES_CARRY_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasAOEInitiation'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryCarryLowMob ? 'lowMobilitySquishy' : 'openRiverSpacing'],
            context: { formationContext: 'Ranged area control' },
            counterplay: { available: true, mechanics: ['Maintain spread defensive formation to avoid clustered initiation'] },
            immediateConsequence: `Allied ranged area initiation (${a.championId}) zones and locks down ${primaryEnemyCarry.championId} from safe distance`,
            strategicConsequence: `Allied ranged area control commands fight initiation without placing initiator into melee danger`,
            netShift: 3.5,
          });
        }
      }
    }

    // E. Melee Walk-in Initiate without dashes/charges/blinks (e.g. Udyr, Darius)
    if (isMeleeWalkInitiate) {
      const bPeel = enemySquad.find(b => isDedicatedPeeler(b) && isTrue(irOf(b).crowdControlSummary.disengagePeel));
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
          netShift: -2.5,
        });
      } else {
        ledger.record({
          mechanicalEventId: `FRONTLINE_WALK_IN_COLLAPSE_${a.championId}_ON_${primaryEnemyCarry.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [a.championId],
          sourceMechanics: ['isMelee', 'hasAOEInitiation'],
          targetChampions: [primaryEnemyCarry.championId],
          targetMechanics: [primaryCarryLowMob ? 'lowMobilitySquishy' : 'standardSpacing'],
          context: { formationContext: 'Uncontested frontline collapse' },
          counterplay: { available: true, mechanics: ['Tether backwards and kite using crowd control'] },
          immediateConsequence: `Allied frontline initiator (${a.championId}) walks into enemy formation to deliver area initiation onto ${primaryEnemyCarry.championId}`,
          strategicConsequence: `Allied melee area initiation collapses onto unpeeled enemy formation`,
          netShift: 3.0,
        });
      }
    }
  }
}

export function directionalSection2(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger, allyCommittedSplitPushers, primaryEnemyCarry } = ctx;
  const irOf = makeIRLookup(ctx);

  // ---------------------------------------------------------------------------
  // 2. BACKLINE DIVE ACCESS VS TARGETED CARRY PROTECTION
  // ---------------------------------------------------------------------------
  const usedPeelers = new Set<string>();
  const isHardPeeler = (b: EvaluatedParticipant) => isCanonicalPeeler(irOf(b));

  for (const diver of allySquad) {
    const diverIR = irOf(diver);
    const diverDmg = diverIR.damageProfile;
    const isFlankDiver =
      isTrue(diverIR.attackProfile.isMeleeBase) &&
      (dashIntensityOf(diverIR) === 'HIGH' || hasBlinkAbility(diverIR) || isTrue(diverIR.utility.stealth)) &&
      !isTrue(diverIR.survivability.inflatedResistancesTank) &&
      (isTrue(diverDmg.delayedExecute) ||
        isTrue(diverDmg.percentMaxHp) ||
        isTrue(diverDmg.dealsTrue) ||
        diverDmg.cadence.value === 'ON_HIT_HYPERCARRY' ||
        isTrue(diverIR.crowdControlSummary.pointAndClickCC));

    if (!isFlankDiver || allyCommittedSplitPushers.has(diver.championId)) continue;

    const targetCarry = primaryEnemyCarry;
    const targetCarryIR = irOf(targetCarry);

    const antiDashPeeler = enemySquad.find(b => isTrue(irOf(b).crowdControlSummary.antiDashZone));
    const targetedPeeler = enemySquad.find(
      b => isHardPeeler(b) && isTrue(irOf(b).crowdControlSummary.pointAndClickCC) && !usedPeelers.has(b.championId)
    );
    const rescuePeeler = enemySquad.find(b => {
      if (usedPeelers.has(b.championId) || b === targetCarry) return false;
      return hasAllyDiveRescueAbility(irOf(b));
    });
    const displacementPeeler = enemySquad.find(
      b => isHardPeeler(b) && isTrue(irOf(b).crowdControlSummary.disengagePeel) && !usedPeelers.has(b.championId)
    );
    const wardenPeeler = enemySquad.find(
      b => isHardPeeler(b) && isTrue(irOf(b).survivability.projectileWall) && !usedPeelers.has(b.championId)
    );
    const selfPeelCarry =
      hasAnySpellShield(targetCarryIR) ||
      hasInvulnerabilityAbility(targetCarryIR) ||
      hasUntargetabilityAbility(targetCarryIR) ||
      hasBlinkAbility(targetCarryIR);

    // Anti-dash only intercepts divers with actual interruptible dashes (never pure blink divers like Kassadin/Zed/Yi, never all-unstoppable charges)
    const diverHasStoppableDash =
      hasStoppablePhysicalDash(diverIR) &&
      !(isTrue(diverIR.abilityMobilitySummary.hasAllDashesUnstoppable) || isTrue(diverIR.abilityMobilitySummary.hasSustainedCCImmunity));

    if (antiDashPeeler && diverHasStoppableDash) {
      if (hasAnySpellShield(diverIR)) {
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
          netShift: 2.0,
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
          immediateConsequence:
            priorAntiDashHits === 0
              ? `Enemy anti-dash zone (${antiDashPeeler.championId}) intercepts ${diver.championId}'s entry dash if committed directly over the active ring`
              : `${antiDashPeeler.championId} constrains ${diver.championId}'s entry dash while ring is active, though single cooldown cannot cover staggered flank angles simultaneously`,
          strategicConsequence: `Allied dive entry is conditionally constrained by enemy anti-dash perimeter`,
          netShift: diveAntiDashShift,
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
        netShift: -3.5,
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
        netShift: -3.0,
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
        netShift: -2.5,
      });
    } else if (wardenPeeler && isTrue(diverIR.utility.hasMajorProjectileUlt)) {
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
        netShift: -3.0,
      });
    } else if (selfPeelCarry) {
      ledger.record({
        mechanicalEventId: `CARRY_SELF_DEFENSE_OUTPLAYS_DIVE_${diver.championId}_VS_${targetCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [targetCarry.championId],
        sourceMechanics: [
          hasAnySpellShield(targetCarryIR)
            ? 'hasSpellShield'
            : hasUntargetabilityAbility(targetCarryIR)
            ? 'hasUntargetability'
            : hasBlinkAbility(targetCarryIR)
            ? 'hasBlinks'
            : 'hasInvulnerability',
        ],
        targetChampions: [diver.championId],
        targetMechanics: ['allInBurst'],
        context: { formationContext: 'Self-peel reaction' },
        counterplay: { available: true, mechanics: ['Bait carry defensive tool before full commitment'] },
        immediateConsequence: `Target carry (${targetCarry.championId}) activates self-peel to dodge ${diver.championId}'s dive burst`,
        strategicConsequence: `Allied dive is outplayed by target carry's built-in defensive tools`,
        netShift: -2.0,
      });
    } else {
      ledger.record({
        mechanicalEventId: `DIVE_BURSTS_UNPROTECTED_CARRY_${diver.championId}_ON_${targetCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [diver.championId],
        sourceMechanics: ['hasBurstPressure', 'highMobility'],
        targetChampions: [targetCarry.championId],
        targetMechanics: [isTrue(targetCarryIR.survivability.lowMobilitySquishy) ? 'lowMobilitySquishy' : 'unprotectedBackline'],
        context: { formationContext: 'Unprotected carry backline' },
        counterplay: { available: true, mechanics: ["Group tightly and purchase defensive Zhonya's or Guardian Angel"] },
        immediateConsequence: `Allied diver (${diver.championId}) commands unobstructed lethal access to eliminate enemy carry ${targetCarry.championId}`,
        strategicConsequence: `Allied dive threats command high lethal reach onto poorly-protected enemy backline carries`,
        netShift: 3.5,
      });
    }
  }
}

function isCanonicalSustainedAntiTank(b: EvaluatedParticipant, bIR: CanonicalChampionIR): boolean {
  if (b.role === 'SUPPORT' && isTrue(bIR.attackProfile.isMeleeBase) && !isTrue(bIR.utility.enchanterSteroid)) {
    return false;
  }
  return isTrue(bIR.damageProfile.sustainedAntiTank);
}

/** Exact set of shredder IDs credited by directionalSection3 (1 shredder matched per enemy tank). */
function getSustainedShredderMatchIds(
  tanksOwnerSquad: EvaluatedParticipant[],
  shreddersSquad: EvaluatedParticipant[],
  irOf: (p: EvaluatedParticipant) => CanonicalChampionIR
): Set<string> {
  const matched = new Set<string>();
  for (const tank of tanksOwnerSquad) {
    if (!isTrue(irOf(tank).survivability.inflatedResistancesTank)) continue;
    const shredder = shreddersSquad.find(b => !matched.has(b.championId) && isCanonicalSustainedAntiTank(b, irOf(b)));
    if (shredder) matched.add(shredder.championId);
  }
  return matched;
}

export function directionalSection3(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger, primaryEnemyCarry } = ctx;
  const irOf = makeIRLookup(ctx);

  // ---------------------------------------------------------------------------
  // 3. FRONTLINE DURABILITY VS SUSTAINED TANK SHRED
  // ---------------------------------------------------------------------------
  const usedShredders = new Set<string>();

  const enemyHasScalingRangedDps = enemySquad.some(b => {
    const bIR = irOf(b);
    if (isTrue(bIR.survivability.inflatedResistancesTank)) return false;
    if (b.role === 'SUPPORT' && isTrue(bIR.attackProfile.isMeleeBase) && !isTrue(bIR.utility.enchanterSteroid)) {
      return false;
    }
    const cadence = bIR.damageProfile.cadence.value;
    const isAutoReliant = cadence === 'AUTO_ATTACK_SUSTAINED' || cadence === 'ON_HIT_HYPERCARRY';
    if (!isAutoReliant) return false;
    const latePower = bIR.macroAndTemporal.latePower.value;
    const scaling = bIR.macroAndTemporal.scaling.value;
    return (
      (isFalse(bIR.attackProfile.isMeleeBase) &&
        numOr(bIR.attackProfile.baseRange, 0) >= 500 &&
        (latePower === 'HIGH' || latePower === 'VERY_HIGH' || scaling === 'HIGH' || scaling === 'VERY_HIGH')) ||
      (cadence === 'ON_HIT_HYPERCARRY' && latePower === 'VERY_HIGH')
    );
  });

  const anyEnemyShredder = enemySquad.find(b => isCanonicalSustainedAntiTank(b, irOf(b)));
  let absorbCount = 0;

  for (const tank of allySquad) {
    const tankIR = irOf(tank);
    if (!isTrue(tankIR.survivability.inflatedResistancesTank)) continue;

    const oppShredder = enemySquad.find(b => !usedShredders.has(b.championId) && isCanonicalSustainedAntiTank(b, irOf(b)));

    if (oppShredder) {
      usedShredders.add(oppShredder.championId);
      const oppIR = irOf(oppShredder);
      const isTrueDmg = isTrue(oppIR.damageProfile.trueDamageThreat);
      const isPercentDmg = isTrue(oppIR.damageProfile.percentMaxHp);

      const shredType =
        isTrueDmg && isPercentDmg
          ? 'daño verdadero y porcentual'
          : isTrueDmg
          ? 'daño verdadero'
          : isPercentDmg
          ? 'daño porcentual de vida máxima'
          : oppIR.damageProfile.primaryStyle.value === 'MIXED'
          ? 'daño mixto por impacto sostenido'
          : 'trituración de resistencias y daño sostenido';

      const isCompleteDraft = ctx.boardIR ? ctx.boardIR.isComplete : allySquad.length === 5 && enemySquad.length === 5;
      const isSecondarySupportTank =
        tank.role === 'SUPPORT' &&
        allySquad.some(other => other !== tank && isTrue(irOf(other).survivability.inflatedResistancesTank));
      const netShift = isSecondarySupportTank
        ? isCompleteDraft
          ? -1.5
          : -0.75
        : isCompleteDraft
        ? -3.5
        : -1.5;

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
          ? isTrueDmg && isPercentDmg
            ? `Allied frontline durability is negated by enemy sustained percentage / true damage shred`
            : isTrueDmg
            ? `Allied frontline durability is compromised by enemy sustained true damage shred`
            : isPercentDmg
            ? `Allied frontline durability is compromised by enemy percentage-health damage`
            : `Allied frontline durability is pressured by enemy sustained late-game shred`
          : `Riesgo condicional: el ${shredType} de ${oppShredder.championId} puede reducir la durabilidad de ${tank.championId} si el rival consolida daño sostenido`,
        netShift,
      });
    } else if (!anyEnemyShredder) {
      absorbCount++;
      const absorbShift = enemyHasScalingRangedDps ? (absorbCount === 1 ? 1.75 : 0.75) : absorbCount === 1 ? 3.5 : 1.75;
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
        netShift: absorbShift,
      });
    }
  }
}

export function directionalSection4(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger } = ctx;
  const irOf = makeIRLookup(ctx);

  // ---------------------------------------------------------------------------
  // 4. RANGE, SPACING, POKE ATTRITION & ZONE CONTROL
  // ---------------------------------------------------------------------------
  const usedHealers = new Set<string>();
  for (const poker of allySquad) {
    const pIR = irOf(poker);
    const pMelee = isFalse(pIR.attackProfile.isMeleeBase);
    const pRange = numOr(pIR.attackProfile.baseRange, 0);
    const pPoke = ratingToLevel(pIR.macroAndTemporal.poke.value);

    const isArtillery = pMelee && pRange >= 600;
    const isLongRangeMarksman = pMelee && pRange >= 575;
    const isPokeCaster =
      pMelee &&
      !hasStoppablePhysicalDash(pIR) &&
      !hasBlinkAbility(pIR) &&
      !isTrue(pIR.abilityMobilitySummary.hasLinearCharge) &&
      isTrue(pIR.damageProfile.dealsMagic) &&
      (!isTrue(pIR.utility.enchanterSteroid) || pRange >= 600 || isTrue(pIR.utility.hasMajorProjectileUlt)) &&
      (pPoke >= 4 || pRange >= 600);

    if (!isArtillery && !isLongRangeMarksman && !isPokeCaster) continue;

    const oppGapCloser = enemySquad.find(b => {
      const bIR = irOf(b);
      return (
        isTrue(bIR.attackProfile.isMeleeBase) &&
        (dashIntensityOf(bIR) === 'HIGH' || hasBlinkAbility(bIR)) &&
        !isTrue(bIR.survivability.inflatedResistancesTank)
      );
    });
    const oppWall = enemySquad.find(b => isTrue(irOf(b).survivability.projectileWall));
    const isHeavyPokeProfile = isArtillery || pPoke >= 4;
    const oppHealer = isHeavyPokeProfile
      ? enemySquad.find(b => !usedHealers.has(b.championId) && isTrue(irOf(b).utility.enchanterSteroid))
      : undefined;
    const allyHasFrontlinePeel = allySquad.some(p => {
      if (p === poker) return false;
      const pAllyIR = irOf(p);
      return (
        isTrue(pAllyIR.survivability.inflatedResistancesTank) ||
        isTrue(pAllyIR.crowdControlSummary.antiDashZone) ||
        (isFalse(pAllyIR.attackProfile.isMeleeBase) && isTrue(pAllyIR.crowdControlSummary.disengagePeel))
      );
    });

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
        netShift: -3.0,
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
        netShift: -2.5,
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
        netShift: -2.0,
      });
    } else {
      const lowRangeEnemy =
        enemySquad.find(b => {
          const bIR = irOf(b);
          return isTrue(bIR.attackProfile.isMeleeBase) || numOr(bIR.attackProfile.baseRange, 999) <= 525;
        }) || enemySquad[0];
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
        netShift: 3.5,
      });
    }
  }

  // Ranged carry spacing & tether kiting advantage vs all-melee / no-ranged-carry composition
  // RULE: CANNOT trigger if enemy draft is partial / has empty slots where carry roles (ADC or MID) remain open!
  // UNKNOWN ≠ ABSENT: Empty or unassigned slots cannot prove absence of ranged carries.
  const allyRangedCarries = allySquad.filter(a => {
    const aIR = irOf(a);
    const cadence = aIR.damageProfile.cadence.value;
    return (
      isFalse(aIR.attackProfile.isMeleeBase) &&
      numOr(aIR.attackProfile.baseRange, 0) >= 500 &&
      (cadence === 'AUTO_ATTACK_SUSTAINED' ||
        cadence === 'ON_HIT_HYPERCARRY' ||
        isTrue(aIR.damageProfile.dealsMagic))
    );
  });
  const enemySide: Side | null = ctx.allySide ? (ctx.allySide === 'BLUE' ? 'RED' : 'BLUE') : null;
  const enemySideIR = ctx.boardIR && enemySide ? (enemySide === 'BLUE' ? ctx.boardIR.blue : ctx.boardIR.red) : null;

  const enemyHasRangedCarry = enemySideIR
    ? enemySideIR.slots.some(s => {
        if (s.occupancy !== 'FILLED' || !s.champion) return false;
        const bIR = s.champion;
        if (!isFalse(bIR.attackProfile.isMeleeBase) || numOr(bIR.attackProfile.baseRange, 0) < 500) {
          return false;
        }
        const confirmed = s.roleAssignment.confirmedRole;
        if (confirmed) return confirmed === 'ADC' || confirmed === 'MID';
        return s.roleAssignment.plausibleRoles.some(r => r === 'ADC' || r === 'MID');
      })
    : enemySquad.some(b => {
        const bIR = irOf(b);
        return (
          isFalse(bIR.attackProfile.isMeleeBase) &&
          (b.role === 'ADC' || b.role === 'MID') &&
          numOr(bIR.attackProfile.baseRange, 0) >= 500
        );
      });

  const enemyHasCarrySlotsOpen = enemySideIR
    ? enemySideIR.emptySlotUncertainty.hasEmptySlots &&
      (!isRoleProvenAbsent(ctx.boardIR!, enemySide!, 'ADC') || !isRoleProvenAbsent(ctx.boardIR!, enemySide!, 'MID'))
    : enemySquad.length < 5 &&
      (!enemySquad.some(b => b.role === 'ADC') ||
        !enemySquad.some(b => b.role === 'MID') ||
        enemySquad.some(b => b.role === 'UNKNOWN'));

  if (allyRangedCarries.length > 0 && !enemyHasRangedCarry && !enemyHasCarrySlotsOpen) {
    const primaryRanged = allyRangedCarries[0];
    const enemyMeleeAnchor =
      enemySquad.find(b => {
        const bIR = irOf(b);
        return isTrue(bIR.survivability.inflatedResistancesTank) || isTrue(bIR.attackProfile.isMeleeBase);
      }) || enemySquad[0];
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
      netShift: 4.5,
    });
  }

  // Zone control chokepoints & perimeter lockdown
  for (const z of allySquad) {
    const zIR = irOf(z);
    const zRange = numOr(zIR.attackProfile.baseRange, 999);
    const zLate = zIR.macroAndTemporal.latePower.value;
    const zCadence = zIR.damageProfile.cadence.value;
    const isZAutoReliant = zCadence === 'AUTO_ATTACK_SUSTAINED' || zCadence === 'ON_HIT_HYPERCARRY';

    const createsZone =
      (isTrue(zIR.utility.createsTerrain) && !isTrue(zIR.utility.enchanterSteroid)) ||
      (isFalse(zIR.attackProfile.isMeleeBase) &&
        isTrue(zIR.utility.hasAOEInitiation) &&
        isTrue(zIR.damageProfile.dealsMagic));

    const hasPerimeterStun =
      isTrue(zIR.crowdControlSummary.perimeterStun) ||
      (isTrue(zIR.crowdControlSummary.grounding) && !isTrue(zIR.crowdControlSummary.antiDashZone));

    const isDrainMage =
      isFalse(zIR.attackProfile.isMeleeBase) &&
      zRange <= 550 &&
      zIR.damageProfile.primaryStyle.value === 'MAGIC' &&
      !isZAutoReliant &&
      !isTrue(zIR.utility.enchanterSteroid) &&
      !isTrue(zIR.utility.requiresAttachedHost) &&
      zLate !== 'UNKNOWN' &&
      zLate !== 'LOW' &&
      (hasUntargetabilityAbility(zIR) ||
        isTrue(zIR.survivability.passiveShield) ||
        isTrue(zIR.damageProfile.percentMaxHp) ||
        isTrue(zIR.damageProfile.delayedExecute));

    if (createsZone) {
      const forwardEnemy =
        enemySquad.find(b => isTrue(irOf(b).attackProfile.isMeleeBase) && !hasBlinkAbility(irOf(b))) ||
        enemySquad[0];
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
        netShift: 3.0,
      });
    }

    if (hasPerimeterStun) {
      const oppDasher = enemySquad.find(b => {
        const bIR = irOf(b);
        if (!hasStoppablePhysicalDash(bIR)) return false;
        return !(
          isTrue(bIR.abilityMobilitySummary.hasAllDashesUnstoppable) ||
          isTrue(bIR.abilityMobilitySummary.hasSustainedCCImmunity)
        );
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
          netShift: 3.0,
        });
      }
    }

    if (isDrainMage) {
      const oppMelee =
        enemySquad.find(b => isTrue(irOf(b).attackProfile.isMeleeBase) && !isTrue(irOf(b).damageProfile.delayedExecute)) ||
        enemySquad[0];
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
        netShift: 3.0,
      });
    }
  }
}

export function directionalSection5(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger, allyCommittedSplitPushers, primaryAllyCarry } = ctx;
  const irOf = makeIRLookup(ctx);

  // ---------------------------------------------------------------------------
  // 5. SPLIT PUSH PRESSURE VS ENEMY DUEL MATCH & 4-MAN COLLAPSE
  // ---------------------------------------------------------------------------
  for (const [, { duelist, waveclearStaller }] of allyCommittedSplitPushers.entries()) {
    const duelistIR = irOf(duelist);
    const oppDuelists = enemySquad.filter(b => isCanonicalSplitPusher(irOf(b)));

    const duelistCombatScore = (ir: CanonicalChampionIR) => {
      let score = 0;
      if (isTrue(ir.damageProfile.dealsTrue)) score += 2;
      if (isTrue(ir.damageProfile.percentMaxHp)) score += 2;
      if (isTrue(ir.survivability.basicAttackImmunity)) score += 2;
      if (isTrue(ir.survivability.deathPrevention)) score += 2;
      if (isTrue(ir.damageProfile.resistanceShredOrSteal)) score += 1;
      if (ir.damageProfile.cadence.value === 'ON_HIT_HYPERCARRY') score += 1;
      if (hasUntargetabilityAbility(ir) || hasInvulnerabilityAbility(ir)) score += 1;
      if (isTrue(ir.crowdControlSummary.pointAndClickCC) || isTrue(ir.crowdControlSummary.wallStun)) score += 1;
      return score;
    };

    const matchedOppDuelist = oppDuelists.find(opp => {
      const allyScore = duelistCombatScore(duelistIR);
      const oppScore = duelistCombatScore(irOf(opp));
      return oppScore >= allyScore - 1;
    });

    if (matchedOppDuelist) {
      const oppIR = irOf(matchedOppDuelist);
      const oppKeyMechanic = isTrue(oppIR.survivability.basicAttackImmunity)
        ? 'hasBasicAttackImmunity'
        : isTrue(oppIR.survivability.deathPrevention)
        ? 'hasDeathPrevention'
        : isTrue(oppIR.damageProfile.dealsTrue)
        ? 'hasTrueDamage'
        : 'sustainedMeleeDPS';
      const duelistCadence = duelistIR.damageProfile.cadence.value;
      const duelistKeyMechanic = isTrue(duelistIR.damageProfile.dealsTrue)
        ? 'hasTrueDamage'
        : duelistCadence === 'AUTO_ATTACK_SUSTAINED' || duelistCadence === 'ON_HIT_HYPERCARRY'
        ? 'isAutoAttackReliant'
        : 'sustainedMeleeDPS';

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
        netShift: -1.0,
      });
    } else {
      const enemyHardEngage = enemySquad.find(b => {
        const bIR = irOf(b);
        return isTrue(bIR.utility.hasAOEInitiation) && hasAnyDashOrChargeMobility(bIR);
      });
      const allied4Man = allySquad.filter(p => p !== duelist);
      const allied4ManHasStall =
        allied4Man.some(p => {
          const pIR = irOf(p);
          return isFalse(pIR.attackProfile.isMeleeBase) && numOr(pIR.attackProfile.baseRange, 0) >= 500;
        }) || allied4Man.some(p => isTrue(irOf(p).crowdControlSummary.disengagePeel));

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
          netShift: -3.5,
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
          netShift: 4.5,
        });
      }
    }
  }
}

export function directionalSection6(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger, primaryEnemyCarry } = ctx;
  const irOf = makeIRLookup(ctx);

  // ---------------------------------------------------------------------------
  // 6. TEAMFIGHT STRUCTURE & WOMBO COMBO EXECUTION
  // ---------------------------------------------------------------------------
  const usedWomboDisengagers = new Set<string>();
  let womboBreaksDisengageCredited = false;
  for (const setup of allySquad) {
    const sIR = irOf(setup);
    const isWomboSetup =
      isTrue(sIR.utility.hasAOEInitiation) &&
      (isTrue(sIR.crowdControlSummary.knockup) || isTrue(sIR.crowdControlSummary.suppression)) &&
      (isTrue(sIR.attackProfile.isMeleeBase) ||
        hasStoppablePhysicalDash(sIR) ||
        isTrue(sIR.abilityMobilitySummary.hasLinearCharge) ||
        numOr(sIR.attackProfile.baseRange, 0) >= 500);

    if (!isWomboSetup) continue;

    const consumer = allySquad.find(c => {
      if (c === setup) return false;
      const cIR = irOf(c);
      return (
        isTrue(cIR.utility.hasAOEInitiation) &&
        (isTrue(cIR.utility.hasMajorProjectileUlt) ||
          hasChanneledUlt(cIR) ||
          isTrue(cIR.damageProfile.percentMaxHp) ||
          isTrue(cIR.damageProfile.delayedExecute) ||
          isTrue(cIR.damageProfile.dealsMagic) ||
          isTrue(cIR.damageProfile.dealsPhysical))
      );
    });

    if (!consumer) continue;

    const isRealWomboDisengager = (b: EvaluatedParticipant) => {
      const bIR = irOf(b);
      return (
        isTrue(bIR.crowdControlSummary.antiDashZone) ||
        isTrue(bIR.survivability.allyRescue) ||
        (isTrue(bIR.crowdControlSummary.disengagePeel) &&
          isCanonicalPeeler(bIR) &&
          (!isTrue(bIR.utility.hasAOEInitiation) ||
            isTrue(bIR.utility.enchanterSteroid) ||
            isTrue(bIR.utility.hasMajorProjectileUlt)))
      );
    };
    const oppDisengager = enemySquad.find(b => !usedWomboDisengagers.has(b.championId) && isRealWomboDisengager(b));
    const anyEnemyDisengager = enemySquad.some(isRealWomboDisengager);
    const oppAntiDash = enemySquad.find(b => isTrue(irOf(b).crowdControlSummary.antiDashZone));

    const setupHasStoppableDash =
      hasStoppablePhysicalDash(sIR) &&
      !(
        isTrue(sIR.abilityMobilitySummary.hasAllDashesUnstoppable) ||
        isTrue(sIR.abilityMobilitySummary.hasSustainedCCImmunity)
      );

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
        netShift: -3.5,
      });
    } else if (anyEnemyDisengager) {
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
        counterplay: { available: true, mechanics: ["Maintain spread formations in river choke points and purchase defensive Zhonya's"] },
        immediateConsequence: `Layered wombo initiation (${setup.championId} + ${consumer.championId}) forces through after enemy single disengage cooldown is exhausted`,
        strategicConsequence: `Multiple layered AoE setups overwhelm single-target disengage and still connect onto ${primaryEnemyCarry.championId}`,
        netShift: 3.5,
      });
    } else if (oppAntiDash && setupHasStoppableDash) {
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
        netShift: -3.0,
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
        netShift: 4.5,
      });
    }
  }
}

interface CanonicalCarryThreatCoverage {
  id: 'DIVE' | 'LOCKDOWN';
  enemies: string[];
  coveredBy: string[];
  tools: string[];
  coveredFraction: number;
}

function assessCanonicalCarryProtection(
  hyper: EvaluatedParticipant,
  allySquad: EvaluatedParticipant[],
  enemySquad: EvaluatedParticipant[],
  irOf: (p: EvaluatedParticipant) => CanonicalChampionIR
): { threats: CanonicalCarryThreatCoverage[] } {
  const hyperIR = irOf(hyper);
  const divers = enemySquad.filter(b => {
    const bIR = irOf(b);
    return (
      isTrue(bIR.attackProfile.isMeleeBase) &&
      (dashIntensityOf(bIR) === 'HIGH' || hasBlinkAbility(bIR)) &&
      !isTrue(bIR.survivability.inflatedResistancesTank)
    );
  });
  const lockers = enemySquad.filter(b => {
    const bIR = irOf(b);
    return (
      isTrue(bIR.crowdControlSummary.hook) ||
      isTrue(bIR.crowdControlSummary.suppression) ||
      isTrue(bIR.crowdControlSummary.banishToRealm)
    );
  });

  const allies = allySquad.filter(p => p !== hyper);
  const threats: CanonicalCarryThreatCoverage[] = [];

  const isAllyProtectionProvider = (pIR: CanonicalChampionIR): boolean => {
    if (isPrimaryCarryKit(pIR)) return false;
    if (
      isTrue(pIR.attackProfile.isMeleeBase) &&
      !isTrue(pIR.survivability.inflatedResistancesTank) &&
      !isTrue(pIR.utility.enchanterSteroid) &&
      !hasAllyDiveRescueAbility(pIR)
    ) {
      return false;
    }
    return true;
  };

  if (divers.length > 0) {
    const zone = allies.filter(p => isTrue(irOf(p).crowdControlSummary.antiDashZone));
    const hard = allies.filter(p => {
      const pIR = irOf(p);
      return (
        !isTrue(pIR.crowdControlSummary.antiDashZone) &&
        isAllyProtectionProvider(pIR) &&
        (isTrue(pIR.crowdControlSummary.disengagePeel) ||
          isTrue(pIR.crowdControlSummary.pointAndClickCC) ||
          isTrue(pIR.crowdControlSummary.suppression) ||
          hasAllyDiveRescueAbility(pIR)) &&
        (divers.length <= 1 || isFalse(pIR.attackProfile.isMeleeBase))
      );
    });
    const selfCover =
      hasAnySpellShield(hyperIR) ||
      hasInvulnerabilityAbility(hyperIR) ||
      hasUntargetabilityAbility(hyperIR);
    const coverCount = zone.length > 0 ? divers.length : Math.min(divers.length, hard.length + (selfCover ? 1 : 0));
    const coveredBy = (zone.length > 0 ? zone : hard).map(p => p.championId);
    const tools = [
      ...new Set([
        ...zone.map(() => 'createsAntiDashZone'),
        ...hard.map(p => {
          const pIR = irOf(p);
          return hasAllyDiveRescueAbility(pIR)
            ? 'hasAllyRescue'
            : isTrue(pIR.crowdControlSummary.disengagePeel)
            ? 'hasDisengagePeel'
            : 'hardCC';
        }),
      ]),
    ];
    threats.push({
      id: 'DIVE',
      enemies: divers.map(d => d.championId),
      coveredBy,
      tools,
      coveredFraction: divers.length ? Math.min(1, coverCount / divers.length) : 0,
    });
  }

  if (lockers.length > 0) {
    const selfCover =
      hasAnySpellShield(hyperIR) ||
      hasInvulnerabilityAbility(hyperIR) ||
      hasUntargetabilityAbility(hyperIR) ||
      hasBlinkAbility(hyperIR);
    const cov = allies.filter(p => {
      const pIR = irOf(p);
      return (
        isAllyProtectionProvider(pIR) &&
        (isTrue(pIR.survivability.projectileWall) ||
          hasAllyDiveRescueAbility(pIR) ||
          (isFalse(pIR.attackProfile.isMeleeBase) &&
            (isTrue(pIR.crowdControlSummary.pointAndClickCC) || isTrue(pIR.crowdControlSummary.suppression))))
      );
    });
    const covered = selfCover ? 1 : cov.length ? Math.min(1, cov.length / lockers.length) : 0;
    threats.push({
      id: 'LOCKDOWN',
      enemies: lockers.map(d => d.championId),
      coveredBy: cov.map(p => p.championId),
      tools: [
        ...new Set(
          cov.map(p => {
            const pIR = irOf(p);
            return isTrue(pIR.survivability.projectileWall)
              ? 'hasProjectileWall'
              : hasAllyDiveRescueAbility(pIR)
              ? 'hasAllyRescue'
              : 'rangedHardCC';
          })
        ),
      ],
      coveredFraction: covered,
    });
  }

  return { threats };
}

export function directionalSection7(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger, primaryEnemyCarry } = ctx;
  const irOf = makeIRLookup(ctx);

  // ---------------------------------------------------------------------------
  // 7. PROTECT THE HYPERCARRY & SUSTAINED BACKLINE DPS
  // ---------------------------------------------------------------------------
  const hyperPriority = [...allySquad]
    .filter(hyper => {
      const hIR = irOf(hyper);
      if (!isFalse(hIR.attackProfile.isMeleeTeamfight)) return false;
      const teamfightRange = numOr(hIR.attackProfile.teamfightRange, numOr(hIR.attackProfile.baseRange, 0));
      const cadence = hIR.damageProfile.cadence.value;
      const isAuto = cadence === 'AUTO_ATTACK_SUSTAINED' || cadence === 'ON_HIT_HYPERCARRY';
      const late = hIR.macroAndTemporal.latePower.value;
      const scaling = hIR.macroAndTemporal.scaling.value;
      const early = hIR.macroAndTemporal.earlyPower.value;
      return (
        cadence === 'ON_HIT_HYPERCARRY' ||
        (isAuto && teamfightRange >= 525) ||
        (!isTrue(hIR.survivability.inflatedResistancesTank) &&
          late === 'VERY_HIGH' &&
          (scaling === 'HIGH' || scaling === 'VERY_HIGH') &&
          early !== 'UNKNOWN' &&
          early !== 'VERY_HIGH')
      );
    })
    .sort((a, b) => {
      const rank = (p: EvaluatedParticipant) => {
        const cad = irOf(p).damageProfile.cadence.value;
        return (
          (p.role === 'ADC' ? 4 : p.role === 'MID' ? 2 : 0) +
          (cad === 'ON_HIT_HYPERCARRY' ? 3 : cad === 'AUTO_ATTACK_SUSTAINED' ? 2 : 0)
        );
      };
      return rank(b) - rank(a);
    });

  for (const hyper of hyperPriority.slice(0, 1)) {
    const protection = assessCanonicalCarryProtection(hyper, allySquad, enemySquad, irOf);
    if (!protection.threats.some(t => t.coveredFraction > 0 && t.coveredBy.length > 0)) continue;

    const oppIsolator = enemySquad.find(b => {
      const bIR = irOf(b);
      return (
        isTrue(bIR.crowdControlSummary.banishToRealm) ||
        (isTrue(bIR.crowdControlSummary.suppression) &&
          (isFalse(bIR.attackProfile.isMeleeBase) || isTrue(bIR.abilityMobilitySummary.hasLinearCharge)))
      );
    });
    // Personal spell shields (Sivir E, Nocturne W) cannot shield another ally; only hyper's own spell shield or ally-cast spell shield (Morgana E) covers hyper.
    const allyHasSpellShield = allySquad.some(p => {
      const pIR = irOf(p);
      return p === hyper ? hasAnySpellShield(pIR) : hasAllySpellShield(pIR);
    });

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
        netShift: -3.5,
      });
    } else {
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
          netShift: +(3.5 * t.coveredFraction / nThreats).toFixed(3),
        });
      }
    }
  }

  // Enchanter steroid scaling synergy with ranged sustained hypercarry
  const primaryRangedAdcCarry = hyperPriority.find(h => {
    const cad = irOf(h).damageProfile.cadence.value;
    return cad === 'ON_HIT_HYPERCARRY' || cad === 'AUTO_ATTACK_SUSTAINED';
  });
  if (primaryRangedAdcCarry) {
    const enchanterAlly = allySquad.find(
      p => p !== primaryRangedAdcCarry && isTrue(irOf(p).utility.enchanterSteroid)
    );
    if (enchanterAlly) {
      ledger.record({
        mechanicalEventId: `ENCHANTER_EMPOWERS_HYPERCARRY_${enchanterAlly.championId}_ON_${primaryRangedAdcCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [enchanterAlly.championId, primaryRangedAdcCarry.championId],
        sourceMechanics: ['hasEnchanterSteroid', 'sustainedCarryDPS'],
        targetChampions: [primaryEnemyCarry.championId],
        targetMechanics: ['scalingTeamfightRace'],
        context: { formationContext: 'Enchanter amplification on backline DPS' },
        counterplay: { available: true, mechanics: ["Force early skirmishes or purchase Serpent's Fang / Grievous Wounds"] },
        immediateConsequence: `${enchanterAlly.championId} amplifica supervivencia y DPS sostenido de ${primaryRangedAdcCarry.championId} en peleas front-to-back`,
        strategicConsequence: `Allied enchanter-carry pairing scales reliably in prolonged teamfights`,
        netShift: 3.0,
      });
    }
  }
}

export function directionalSection8(ctx: DirectionalCtx): void {
  const { allySquad, enemySquad, ledger } = ctx;
  const irOf = makeIRLookup(ctx);

  // ---------------------------------------------------------------------------
  // 8. DAMAGE PROFILE DIVERSITY VS DEFENSIVE ITEMIZATION EFFICIENCY
  // ---------------------------------------------------------------------------
  const enemyTanks = enemySquad.filter(b => isTrue(irOf(b).survivability.inflatedResistancesTank));

  if (enemyTanks.length > 0) {
    const primaryTank = enemyTanks[0];
    const primaryTankIR = irOf(primaryTank);

    const styleOf = (p: EvaluatedParticipant) => irOf(p).damageProfile.primaryStyle.value;
    const isMonoPhysicalChamp = (a: EvaluatedParticipant) => styleOf(a) === 'PHYSICAL';
    const isMonoMagicChamp = (a: EvaluatedParticipant) => styleOf(a) === 'MAGIC';
    const isMixedOrTrueThreat = (a: EvaluatedParticipant) => {
      if (isTrue(irOf(a).survivability.inflatedResistancesTank)) return false;
      const st = styleOf(a);
      return st === 'MIXED' || st === 'TRUE';
    };
    const isLowGoldSupportTank = (a: EvaluatedParticipant) =>
      a.role === 'SUPPORT' && isTrue(irOf(a).survivability.inflatedResistancesTank);

    const physicalCount = allySquad.filter(isMonoPhysicalChamp).length;
    const magicCount = allySquad.filter(isMonoMagicChamp).length;
    const mixedOrTrueCount = allySquad.filter(isMixedOrTrueThreat).length;

    const carryPhysicalCount = allySquad.filter(a => !isLowGoldSupportTank(a) && isMonoPhysicalChamp(a)).length;
    const carryMagicCount = allySquad.filter(a => !isLowGoldSupportTank(a) && isMonoMagicChamp(a)).length;
    const hasDedicatedPhysicalCarry = allySquad.some(a => {
      const aIR = irOf(a);
      const cad = aIR.damageProfile.cadence.value;
      return (
        isFalse(aIR.attackProfile.isMeleeBase) &&
        (a.role === 'ADC' || a.role === 'MID') &&
        isMonoPhysicalChamp(a) &&
        (cad === 'AUTO_ATTACK_SUSTAINED' ||
          cad === 'ON_HIT_HYPERCARRY' ||
          aIR.macroAndTemporal.scaling.value === 'VERY_HIGH')
      );
    });

    const isNonTankDamageCarry = (a: EvaluatedParticipant) => {
      const aIR = irOf(a);
      const cad = aIR.damageProfile.cadence.value;
      const isAuto = cad === 'AUTO_ATTACK_SUSTAINED' || cad === 'ON_HIT_HYPERCARRY';
      return !isTrue(aIR.survivability.inflatedResistancesTank) && !(a.role === 'SUPPORT' && !isAuto);
    };

    const nonTankPhysicalCount = allySquad.filter(a => isNonTankDamageCarry(a) && isMonoPhysicalChamp(a)).length;
    const nonTankMagicCount = allySquad.filter(a => isNonTankDamageCarry(a) && isMonoMagicChamp(a)).length;

    if (physicalCount >= 4 && mixedOrTrueCount === 0) {
      const primaryAdc =
        allySquad.find(a => isMonoPhysicalChamp(a) && isFalse(irOf(a).attackProfile.isMeleeBase)) || allySquad[0];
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
        netShift: monoPenalty,
      });
    } else if (magicCount >= 4 && mixedOrTrueCount === 0) {
      const primaryAp =
        allySquad.find(a => isMonoMagicChamp(a) && isFalse(irOf(a).attackProfile.isMeleeBase)) || allySquad[0];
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
        netShift: monoPenalty,
      });
    } else if (carryMagicCount >= 3 && carryPhysicalCount <= 1 && !hasDedicatedPhysicalCarry && mixedOrTrueCount === 0) {
      const primaryAp =
        allySquad.find(a => !isLowGoldSupportTank(a) && isMonoMagicChamp(a) && isFalse(irOf(a).attackProfile.isMeleeBase)) ||
        allySquad[0];
      const hasPassiveMrTank =
        isTrue(primaryTankIR.survivability.passiveShield) && isTrue(primaryTankIR.damageProfile.dealsMagic);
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
        netShift: skewPenalty,
      });
    } else if (
      (carryPhysicalCount >= 2 && carryMagicCount >= 2) ||
      (carryPhysicalCount >= 1 && carryMagicCount >= 1 && mixedOrTrueCount >= 1) ||
      mixedOrTrueCount >= 2 ||
      (hasDedicatedPhysicalCarry && carryMagicCount >= 1 && physicalCount >= 2 && magicCount >= 1)
    ) {
      const adThreat =
        allySquad.find(a => isNonTankDamageCarry(a) && isMonoPhysicalChamp(a)) ||
        allySquad.find(a => !isLowGoldSupportTank(a) && isMonoPhysicalChamp(a)) ||
        allySquad.find(isMonoPhysicalChamp);
      const apThreat =
        allySquad.find(a => isNonTankDamageCarry(a) && (styleOf(a) === 'MAGIC' || styleOf(a) === 'MIXED')) ||
        allySquad.find(a => !isLowGoldSupportTank(a) && (styleOf(a) === 'MAGIC' || styleOf(a) === 'MIXED')) ||
        allySquad.find(a => styleOf(a) === 'MAGIC' || styleOf(a) === 'MIXED');
      if (adThreat && apThreat) {
        const bothNonTankCarries =
          isNonTankDamageCarry(adThreat) &&
          isNonTankDamageCarry(apThreat) &&
          nonTankPhysicalCount >= 1 &&
          (nonTankMagicCount >= 1 || mixedOrTrueCount >= 1);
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
          netShift: splitShift,
        });
      }
    }

    // Avoid double-counting true damage already credited by Section 3 on the opposing ledger (enemy tanks vs allied shredders)
    const alreadyCountedTrueShred = getSustainedShredderMatchIds(enemySquad, allySquad, irOf);
    const trueDamageThreats = allySquad.filter(a => {
      if (alreadyCountedTrueShred.has(a.championId)) return false;
      const aIR = irOf(a);
      return isTrue(aIR.damageProfile.trueDamageThreat) || aIR.damageProfile.primaryStyle.value === 'TRUE';
    });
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
        netShift: enemyTanks.length >= 2 ? 2.4 : 1.6,
      });
    }
  }

  // Bot lane 2v2 all-in vs immobile unprotected scaling botlane (only when bot roles are explicitly confirmed)
  const allyBotAdc = allySquad.find(a => a.role === 'ADC');
  const allyBotSup = allySquad.find(a => a.role === 'SUPPORT');
  const enemyBotAdc = enemySquad.find(b => b.role === 'ADC');
  const enemyBotSup = enemySquad.find(b => b.role === 'SUPPORT');
  if (allyBotAdc && allyBotSup && enemyBotAdc && enemyBotSup) {
    const allyAdcIR = irOf(allyBotAdc);
    const allySupIR = irOf(allyBotSup);
    const enemyAdcIR = irOf(enemyBotAdc);
    const enemySupIR = irOf(enemyBotSup);

    const allyAllInAdc =
      ratingToLevel(allyAdcIR.macroAndTemporal.allIn.value) >= 3 ||
      ratingToLevel(allyAdcIR.macroAndTemporal.earlyPower.value) >= 3;
    const allyEngageSup =
      isTrue(allySupIR.attackProfile.isMeleeBase) &&
      (isTrue(allySupIR.crowdControlSummary.hook) ||
        isTrue(allySupIR.utility.hasAOEInitiation) ||
        isTrue(allySupIR.crowdControlSummary.knockup) ||
        isTrue(allySupIR.crowdControlSummary.pointAndClickCC));
    const enemyBotVulnerable =
      !hasStoppablePhysicalDash(enemyAdcIR) &&
      !isTrue(enemyAdcIR.abilityMobilitySummary.hasLinearCharge) &&
      !hasBlinkAbility(enemyAdcIR) &&
      !hasAnySpellShield(enemyAdcIR) &&
      !isTrue(enemySupIR.survivability.inflatedResistancesTank) &&
      !isTrue(enemySupIR.crowdControlSummary.disengagePeel) &&
      !isTrue(enemySupIR.crowdControlSummary.antiDashZone) &&
      !isTrue(enemySupIR.survivability.allyRescue);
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
        netShift: 2.0,
      });
    }
  }
}

export const __canonicalHelpersForTest = {
  hasStoppablePhysicalDash,
  hasAnyUnstoppableAbility,
  hasBlinkAbility,
  isCanonicalPeeler,
  isCanonicalSplitPusher,
  isCanonicalSustainedAntiTank,
  assessCanonicalCarryProtection,
  hasAllyDiveRescueAbility,
};
