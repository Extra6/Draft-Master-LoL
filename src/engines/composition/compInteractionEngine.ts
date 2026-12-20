/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Holistic Composition Interaction Engine (Stage 2 — Milestone 5).
 * Evaluación multidimensional (13 dimensiones) e interacciones no lineales entre
 * campeones y planes de composición usando CanonicalChampionIR, DraftBoardIR
 * y los helpers canónicos compartidos como única fuente autoritativa.
 *
 * Diseñado para ejecutarse simétricamente sobre Evaluación Direccional AB vs BA en
 * CompositionLedger, garantizando estrictamente:
 *   - Mirror(A, A) === 50 (desplazamiento neto = 0)
 *   - Comp(A, B) + Comp(B, A) === 100
 */

import type { DraftState, Role, Side } from '../../types';
import type { ChampionCapabilities } from '../../utils/championCapabilities';
import type { ChampionLaneProfile } from '../../utils/championLaneProfiles';
import type {
  EvaluatedParticipant,
  MechanicalCompositionEvent,
} from '../../utils/compositionValueEngine';
import type { TeamCompositionParticipant } from '../../utils/compositionValueTypes';
import type { CanonicalChampionIR } from '../canonical/types';
import type { DraftBoardIR } from '../canonical/boardTypes';
import {
  assessCanonicalCarryProtectionWithCapacity,
  fieldNumOr,
  hasAnyDashOrChargeMobility,
  isCanonicalPeeler,
  isCanonicalSplitPusher,
  isFieldFalse,
  isFieldTrue,
  isHardDiveThreatFromIR,
  isHardEngageToolFromIR,
  isSustainedCarryDpsKitFromIR,
  isTeamDisengageOrPeelToolFromIR,
  laneRatingToLevel,
  resolveBoardIRForTeamInputs,
  resolveCanonicalIRLookup,
  resolveParticipantRoleInfo,
} from '../canonical/queryHelpers';

// Re-exportación por compatibilidad de API pública sin crear dependencias inversas desde compiler.ts.
export { isMajorTrueDamageThreat } from '../canonical/compiler';

export interface HolisticEvalContext {
  boardIR?: DraftBoardIR;
  draft?: DraftState;
  allySide?: Side;
  canonicalById?: Map<string, CanonicalChampionIR>;
}

export interface HolisticDimensionScores {
  engage: number;              // 1. Iniciación
  disengagePeel: number;       // 2. Desenganche / peel
  damageMix: number;           // 3. Daño físico vs mágico / mixto
  sustainedVsBurst: number;    // 4. Daño sostenido vs burst
  pokeSiege: number;           // 5. Poke / asedio
  scalingCurve: number;        // 6. Escalado y coherencia temporal
  objectiveControl: number;    // 7. Control de objetivos (zona + DPS épico)
  teamfight5v5: number;        // 8. Pelea de equipos 5v5
  pickPotential: number;       // 9. Potencial de pick / aislamiento
  frontlineDurability: number; // 10. Frontline / aguante
  carryProtection: number;     // 11. Protección de carries
  winConditionClarity: number; // 12. Claridad / no contradicción de win conditions
  vulnerabilitySafety: number; // 13. Ausencia de vulnerabilidades críticas (100 = sólida, 0 = frágil)
}

export interface HolisticCompositionProfile {
  teamSize: number;
  dimensions: HolisticDimensionScores;
  counts: {
    physicalMono: number;
    magicMono: number;
    mixedOrTrue: number;
    tanks: number;
    bruisers: number;
    engageTools: number;
    disengageTools: number;
    sustainedDps: number;
    burstOnly: number;
    pokeThreats: number;
    squishyCarries: number;
    pickTools: number;
    womboSetups: number;
    pitControllers: number;
    earlyStrong: number;
    lateStrong: number;
    waveclearStrong: number;
  };
  criticalDeficits: string[];
  cohesiveStrengths: string[];
}

export interface HolisticInteractionResult {
  allyProfile: HolisticCompositionProfile;
  enemyProfile: HolisticCompositionProfile;
  events: MechanicalCompositionEvent[];
  diagnostics: string[];
}

export interface PickNeedFulfillmentResult {
  /** Ajuste directo en escala quickGain [-12, +14] para impedir que un +WR tape un déficit crítico. */
  quickAdjustment: number;
  /** Penalización extra si agrava una composición mono-daño, sin frontline o sin peel en draft tardío. */
  guardPenalty: number;
  fulfilledCriticalNeeds: string[];
  exacerbatedDeficits: string[];
}

export type HolisticSquadInput = ReadonlyArray<
  EvaluatedParticipant | TeamCompositionParticipant | { championId: string; role: Role | 'UNKNOWN'; roleConfirmed?: boolean }
>;

const clamp100 = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

const EMPTY_PROFILE: HolisticCompositionProfile = {
  teamSize: 0,
  dimensions: {
    engage: 0, disengagePeel: 0, damageMix: 70, sustainedVsBurst: 50, pokeSiege: 0,
    scalingCurve: 50, objectiveControl: 0, teamfight5v5: 20, pickPotential: 0,
    frontlineDurability: 0, carryProtection: 15, winConditionClarity: 50, vulnerabilitySafety: 100,
  },
  counts: {
    physicalMono: 0, magicMono: 0, mixedOrTrue: 0, tanks: 0, bruisers: 0,
    engageTools: 0, disengageTools: 0, sustainedDps: 0, burstOnly: 0, pokeThreats: 0,
    squishyCarries: 0, pickTools: 0, womboSetups: 0, pitControllers: 0, earlyStrong: 0, lateStrong: 0, waveclearStrong: 0,
  },
  criticalDeficits: [],
  cohesiveStrengths: [],
};

function toBoardParticipants(
  squad: HolisticSquadInput
): Array<{ championId: string; role: Role | 'UNKNOWN'; roleConfirmed?: boolean }> {
  return squad.map(p => ({
    championId: p.championId,
    role: p.role,
    roleConfirmed: p.roleConfirmed,
  }));
}

export function buildHolisticProfile(
  squad: HolisticSquadInput,
  enemySquad: HolisticSquadInput = [],
  ctx?: HolisticEvalContext
): HolisticCompositionProfile {
  if (squad.length === 0) return EMPTY_PROFILE;

  const getIR = resolveCanonicalIRLookup(ctx?.canonicalById);
  const { allySideIR } = resolveBoardIRForTeamInputs(
    toBoardParticipants(squad),
    toBoardParticipants(enemySquad),
    { boardIR: ctx?.boardIR, draft: ctx?.draft, allySide: ctx?.allySide }
  );

  let physicalMono = 0;
  let magicMono = 0;
  let mixedOrTrue = 0;
  let tanks = 0;
  let bruisers = 0;
  let engageTools = 0;
  let disengageTools = 0;
  let sustainedDps = 0;
  let burstOnly = 0;
  let pokeThreats = 0;
  let squishyCarries = 0;
  let pickTools = 0;
  let womboSetups = 0;
  let pitControllers = 0;
  let earlyStrong = 0;
  let lateStrong = 0;
  let waveclearStrong = 0;

  const resolvedSquad = squad.map(p => {
    const ir = getIR(p.championId);
    const roleInfo = resolveParticipantRoleInfo(p, allySideIR, ir);
    return { participant: p, ir, roleInfo };
  });

  for (const { ir, roleInfo } of resolvedSquad) {
    const style = ir.damageProfile.primaryStyle.value;
    const isTank = isFieldTrue(ir.survivability.inflatedResistancesTank);
    const isNotTank = isFieldFalse(ir.survivability.inflatedResistancesTank);
    const isMeleeTf = isFieldTrue(ir.attackProfile.isMeleeTeamfight);
    const isRangedTf = isFieldFalse(ir.attackProfile.isMeleeTeamfight);
    const enchanter = isFieldTrue(ir.utility.enchanterSteroid);
    const peeler = isCanonicalPeeler(ir);

    if (style === 'MIXED' || style === 'TRUE') mixedOrTrue++;
    else if (style === 'PHYSICAL') physicalMono++;
    else if (style === 'MAGIC') magicMono++;

    const earlyLvl = laneRatingToLevel(ir.macroAndTemporal.earlyPower.value);
    const lateLvl = laneRatingToLevel(ir.macroAndTemporal.latePower.value);
    const pokeLvl = laneRatingToLevel(ir.macroAndTemporal.poke.value);
    const allInLvl = laneRatingToLevel(ir.macroAndTemporal.allIn.value);
    const waveLvl = laneRatingToLevel(ir.macroAndTemporal.waveclear.value);

    if (isTank) {
      tanks++;
    } else if (isNotTank && isMeleeTf && !peeler && !enchanter && earlyLvl + lateLvl >= 3) {
      bruisers++;
    }

    if (isHardEngageToolFromIR(ir)) engageTools++;
    if (
      isFieldTrue(ir.utility.hasAOEInitiation) &&
      (isFieldTrue(ir.crowdControlSummary.knockup) || isFieldTrue(ir.crowdControlSummary.suppression))
    ) {
      womboSetups++;
    }

    if (isTeamDisengageOrPeelToolFromIR(ir, roleInfo)) disengageTools++;

    const tfRange = fieldNumOr(
      ir.attackProfile.teamfightRange,
      fieldNumOr(ir.attackProfile.baseRange, 0)
    );
    const isSustained = isSustainedCarryDpsKitFromIR(ir);
    if (isSustained) {
      sustainedDps++;
    } else if (
      isNotTank &&
      !enchanter &&
      (isFieldTrue(ir.damageProfile.delayedExecute) || allInLvl >= 3 || style === 'MAGIC')
    ) {
      burstOnly++;
    }

    if (isRangedTf && (tfRange >= 600 || pokeLvl >= 4)) pokeThreats++;
    if (isRangedTf && isNotTank && !peeler && !enchanter) squishyCarries++;
    if (
      isFieldTrue(ir.crowdControlSummary.hook) ||
      isFieldTrue(ir.crowdControlSummary.pointAndClickCC) ||
      isFieldTrue(ir.crowdControlSummary.suppression) ||
      isFieldTrue(ir.utility.hasMajorProjectileUlt)
    ) {
      pickTools++;
    }
    if (
      isFieldTrue(ir.utility.createsTerrain) ||
      isFieldTrue(ir.crowdControlSummary.antiDashZone) ||
      isFieldTrue(ir.crowdControlSummary.grounding) ||
      isTank
    ) {
      pitControllers++;
    }

    if (earlyLvl >= 3) earlyStrong++;
    if (lateLvl >= 3) lateStrong++;
    if (waveLvl >= 3) waveclearStrong++;
  }

  // Cobertura de carry usando evaluación canónica compartida por habilidad y límite multi-amenaza
  const fragileCarries = resolvedSquad.filter(
    r =>
      isFieldFalse(r.ir.attackProfile.isMeleeTeamfight) &&
      isFieldFalse(r.ir.survivability.inflatedResistancesTank) &&
      !isCanonicalPeeler(r.ir)
  );
  let protectionPct = disengageTools > 0 ? Math.min(1, disengageTools * 0.45) : 0.15;
  if (fragileCarries.length > 0 && enemySquad.length > 0) {
    const primaryCarry =
      fragileCarries.find(c => c.roleInfo.isConfirmedOrAllPlausibleIn(['ADC'])) ||
      fragileCarries[0];
    const allyForProt = resolvedSquad.map(r => ({ championId: r.participant.championId, ir: r.ir }));
    const enemyForProt = enemySquad.map(e => ({ championId: e.championId, ir: getIR(e.championId) }));
    const primaryItem =
      allyForProt.find(a => a.championId === primaryCarry.participant.championId) || allyForProt[0];
    const covResult = assessCanonicalCarryProtectionWithCapacity(
      primaryItem,
      allyForProt,
      enemyForProt,
      item => item.ir
    );
    if (covResult.coverage !== null) protectionPct = covResult.coverage;
  }

  // Mezcla física/mágica (100 = equilibrada; cae si hay sesgo mono-AD o mono-AP sin daño mixto/verdadero)
  let damageMixScore = 70;
  if (squad.length >= 3) {
    if (physicalMono >= 4 && magicMono === 0 && mixedOrTrue === 0) damageMixScore = 10;
    else if (magicMono >= 4 && physicalMono === 0 && mixedOrTrue === 0) damageMixScore = 12;
    else if (physicalMono >= 3 && magicMono === 0 && mixedOrTrue === 0) damageMixScore = 28;
    else if (magicMono >= 3 && physicalMono === 0 && mixedOrTrue === 0) damageMixScore = 30;
    else if (magicMono >= 4 && physicalMono <= 1 && mixedOrTrue === 0) damageMixScore = 40;
    else if (physicalMono >= 4 && magicMono <= 1 && mixedOrTrue === 0) damageMixScore = 40;
    else if (magicMono >= 3 && physicalMono <= 1) damageMixScore = 48;
    else if (physicalMono >= 3 && magicMono <= 1) damageMixScore = 48;
    else if (
      (physicalMono >= 2 && magicMono >= 2) ||
      (physicalMono >= 1 && magicMono >= 1 && mixedOrTrue >= 1)
    ) {
      damageMixScore = 92;
    }
  }

  // Asincronía temporal / contradicciones usando roles canónicos del DraftBoardIR
  const temporalClash = earlyStrong >= 2 && lateStrong >= 2 && squad.length >= 4 && waveclearStrong === 0;
  const splitVsWomboClash =
    womboSetups >= 2 &&
    resolvedSquad.some(
      r => r.roleInfo.isConfirmedOrAllPlausibleIn(['TOP', 'MID']) && isCanonicalSplitPusher(r.ir)
    );

  const criticalDeficits: string[] = [];
  const cohesiveStrengths: string[] = [];

  if (squad.length >= 3) {
    if (physicalMono >= 3 && magicMono === 0 && mixedOrTrue === 0) criticalDeficits.push('ALL_AD_RISK');
    if (magicMono >= 3 && physicalMono === 0 && mixedOrTrue === 0) criticalDeficits.push('ALL_AP_RISK');
    if (tanks === 0 && bruisers === 0 && squishyCarries >= 2) criticalDeficits.push('NO_FRONTLINE');
    if (engageTools === 0) criticalDeficits.push('NO_ENGAGE');
    if (sustainedDps === 0 && squad.length >= 4) criticalDeficits.push('NO_SUSTAINED_DPS');
    if (pokeThreats >= 2 && disengageTools === 0) criticalDeficits.push('POKE_WITHOUT_DISENGAGE');
    if (fragileCarries.length >= 2 && disengageTools === 0) criticalDeficits.push('UNPROTECTED_CARRIES');
  }

  if (damageMixScore >= 85) cohesiveStrengths.push('BALANCED_DAMAGE_MIX');
  if (tanks >= 1 && engageTools >= 1 && sustainedDps >= 1) cohesiveStrengths.push('COMPLETE_TEAMFIGHT_SPINE');
  if (pitControllers >= 1 && sustainedDps >= 1) cohesiveStrengths.push('STRONG_OBJECTIVE_CONTROL');

  const dimensions: HolisticDimensionScores = {
    engage: clamp100(engageTools * 34 + womboSetups * 12),
    disengagePeel: clamp100(disengageTools * 35),
    damageMix: clamp100(damageMixScore),
    sustainedVsBurst: clamp100(
      sustainedDps >= 2 ? 85 : sustainedDps === 1 ? 65 : Math.max(15, 45 - burstOnly * 8)
    ),
    pokeSiege: clamp100(pokeThreats * 28 + (pokeThreats >= 2 && disengageTools >= 1 ? 20 : 0)),
    scalingCurve: clamp100(
      65 +
        Math.min(20, earlyStrong > 0 && lateStrong > 0 ? 10 : lateStrong * 6) -
        (temporalClash ? 25 : 0)
    ),
    objectiveControl: clamp100((pitControllers > 0 ? 40 : 15) + (sustainedDps > 0 ? 45 : 10)),
    teamfight5v5: clamp100(
      tanks * 22 +
        engageTools * 20 +
        sustainedDps * 22 +
        womboSetups * 14 -
        (splitVsWomboClash ? 18 : 0)
    ),
    pickPotential: clamp100(pickTools * 32 + (burstOnly >= 1 ? 18 : 0)),
    frontlineDurability: clamp100(tanks * 42 + bruisers * 18),
    carryProtection: clamp100(protectionPct * 100),
    winConditionClarity: clamp100(
      78 -
        criticalDeficits.length * 14 -
        (splitVsWomboClash ? 15 : 0) -
        (temporalClash ? 10 : 0)
    ),
    vulnerabilitySafety: clamp100(88 - criticalDeficits.length * 18),
  };

  return {
    teamSize: squad.length,
    dimensions,
    counts: {
      physicalMono,
      magicMono,
      mixedOrTrue,
      tanks,
      bruisers,
      engageTools,
      disengageTools,
      sustainedDps,
      burstOnly,
      pokeThreats,
      squishyCarries,
      pickTools,
      womboSetups,
      pitControllers,
      earlyStrong,
      lateStrong,
      waveclearStrong,
    },
    criticalDeficits,
    cohesiveStrengths,
  };
}

/**
 * Genera eventos simétricos de interacción holística entre dimensiones (para CompositionLedger).
 * Regla anti-doble-conteo:
 *   - No duplica el evento mono-AD/mono-AP cuando `enemyTanks.length > 0` (ya lo emite el bloque 8).
 *   - Sí penaliza mono-AD / mono-AP contra bruisers/composición sin tanque tagged (`enemyTanks === 0`).
 *   - Complementa `POKE_SIEGE_EXPOSED_VS_ENGAGE_` cuando el rival tiene hard AoE engage sin multi-diver.
 *   - Detecta composición solo-burst contra doble frontline, y falta total de frontline vs hard engage.
 */
const holisticInteractionCache = new Map<string, HolisticInteractionResult>();

export function clearHolisticInteractionCache(): void {
  holisticInteractionCache.clear();
}

export function analyzeHolisticInteraction(
  allySquad: HolisticSquadInput,
  enemySquad: HolisticSquadInput,
  ctx?: HolisticEvalContext
): HolisticInteractionResult {
  if (allySquad.length < 4) {
    return {
      allyProfile: EMPTY_PROFILE,
      enemyProfile: EMPTY_PROFILE,
      events: [],
      diagnostics: [],
    };
  }

  const getIR = resolveCanonicalIRLookup(ctx?.canonicalById);
  const { boardIR, allySide, enemySide, allySideIR, enemySideIR } = resolveBoardIRForTeamInputs(
    toBoardParticipants(allySquad),
    toBoardParticipants(enemySquad),
    { boardIR: ctx?.boardIR, draft: ctx?.draft, allySide: ctx?.allySide }
  );

  if (allySideIR.filledCount < 4) {
    return {
      allyProfile: EMPTY_PROFILE,
      enemyProfile: EMPTY_PROFILE,
      events: [],
      diagnostics: [],
    };
  }

  const bypassCache = Boolean(ctx?.canonicalById && ctx.canonicalById.size > 0);
  const cacheKey = bypassCache
    ? ''
    : `${allySquad.map(a => `${a.championId}@${a.role}:${a.roleConfirmed !== false ? 1 : 0}`).join(',')}|${enemySquad.map(e => `${e.championId}@${e.role}:${e.roleConfirmed !== false ? 1 : 0}`).join(',')}|${allySideIR.openRoles.join(',')}|${enemySideIR.openRoles.join(',')}`;

  if (!bypassCache) {
    const cached = holisticInteractionCache.get(cacheKey);
    if (cached) return cached;
  }

  const allyProfile = buildHolisticProfile(allySquad, enemySquad, {
    boardIR,
    allySide,
    canonicalById: ctx?.canonicalById,
  });
  const enemyProfile = buildHolisticProfile(enemySquad, allySquad, {
    boardIR,
    allySide: enemySide,
    canonicalById: ctx?.canonicalById,
  });

  const events: MechanicalCompositionEvent[] = [];
  const seenEventIds = new Set<string>();
  const diagnostics: string[] = [];

  const pushUniqueEvent = (ev: MechanicalCompositionEvent, msg?: string) => {
    if (seenEventIds.has(ev.mechanicalEventId)) return;
    seenEventIds.add(ev.mechanicalEventId);
    if (msg) diagnostics.push(msg);
    events.push(ev);
  };

  const enemyIds = enemySquad.slice(0, 2).map(e => e.championId);
  const allyIds = allySquad.slice(0, 2).map(a => a.championId);
  const enemyIRs = enemySquad.map(e => ({ p: e, ir: getIR(e.championId) }));

  const enemyTanks = enemyIRs.filter(x => isFieldTrue(x.ir.survivability.inflatedResistancesTank));
  const enemyHardEngage = enemyIRs.filter(
    x =>
      isFieldTrue(x.ir.utility.hasAOEInitiation) &&
      (isFieldTrue(x.ir.crowdControlSummary.knockup) ||
        isFieldTrue(x.ir.crowdControlSummary.hook) ||
        hasAnyDashOrChargeMobility(x.ir))
  );
  const enemyDivers = enemyIRs.filter(x => isHardDiveThreatFromIR(x.ir));
  const enemyFrontliners = enemyTanks.length + enemyProfile.counts.bruisers;

  // 1. Mono-AD o Mono-AP sin tanque rival etiquetado (bruisers/fighters o draft completo >=4 picks)
  if (enemyTanks.length === 0 && allySquad.length >= 4 && enemySquad.length >= 1) {
    const c = allyProfile.counts;
    if (c.physicalMono >= 4 && c.magicMono === 0 && c.mixedOrTrue === 0) {
      const target = enemyIds[0] || allyIds[0];
      const penalty = enemyFrontliners >= 2 ? -4.5 : -3.4;
      const msg = `Perfil mono-físico extremo (${c.physicalMono} AD, 0 AP): los rivales (${enemyIds.join(', ')}) maximizan Tabis, Baile de la Muerte y armadura barata.`;
      pushUniqueEvent(
        {
          mechanicalEventId: `HOLISTIC_ALL_AD_NO_TANK_BRUISER_ARMOR_${allyIds.join('_')}`,
          category: 'DAMAGE_PROFILE_RESISTANCE',
          sourceChampions: [target],
          sourceMechanics: ['armorItemizationEfficiency'],
          targetChampions: allyIds,
          targetMechanics: ['monoPhysicalProfile'],
          context: { formationContext: 'Multi-item armor stacking across fighters/bruisers' },
          counterplay: { available: true, mechanics: ['Forzar penetración de armadura temprana'] },
          immediateConsequence: msg,
          strategicConsequence: 'Composición totalmente física pierde eficiencia contra itemización defensiva estándar.',
          netShift: penalty,
        },
        msg
      );
    } else if (c.magicMono >= 4 && c.physicalMono === 0 && c.mixedOrTrue === 0) {
      const target = enemyIds[0] || allyIds[0];
      const penalty = enemyFrontliners >= 2 ? -4.5 : -3.4;
      const msg = `Perfil mono-mágico extremo (${c.magicMono} AP, 0 AD): el rival optimiza Mercuriales, Fauces y Rookern con valor total.`;
      pushUniqueEvent(
        {
          mechanicalEventId: `HOLISTIC_ALL_AP_NO_TANK_MR_${allyIds.join('_')}`,
          category: 'DAMAGE_PROFILE_RESISTANCE',
          sourceChampions: [target],
          sourceMechanics: ['mrItemizationEfficiency'],
          targetChampions: allyIds,
          targetMechanics: ['monoMagicProfile'],
          context: { formationContext: 'Magic resist itemization skew' },
          counterplay: { available: true, mechanics: ['Priorizar Bastón del Vacío / Cryptbloom temprano'] },
          immediateConsequence: msg,
          strategicConsequence: 'Composición totalmente mágica sufre caída brusca de DPS tras 2 objetos defensivos.',
          netShift: penalty,
        },
        msg
      );
    }
  }

  // 2. Poke sin desenganche ante iniciación dura en área (cuando no fue ya cubierto por multi-diver >=2)
  if (
    allySquad.length >= 4 &&
    allyProfile.counts.pokeThreats >= 2 &&
    allyProfile.counts.disengageTools === 0 &&
    enemyHardEngage.length >= 1 &&
    enemyDivers.length < 2
  ) {
    const msg = `Línea de poke/asedio sin herramientas de desenganche frente a iniciación forzada (${enemyHardEngage.map(e => e.p.championId).join(', ')}).`;
    pushUniqueEvent(
      {
        mechanicalEventId: `HOLISTIC_POKE_NO_PEEL_VS_INITIATION_${enemyHardEngage[0].p.championId}`,
        category: 'ENGAGE_DISENGAGE',
        sourceChampions: enemyHardEngage.slice(0, 2).map(e => e.p.championId),
        sourceMechanics: ['hasAOEInitiation'],
        targetChampions: allyIds,
        targetMechanics: ['pokeWithoutDisengage'],
        context: { formationContext: 'Forced hard-engage breakdown against unprotected poke' },
        counterplay: { available: true, mechanics: ['Mantener control estricto de flancos y distancia máxima'] },
        immediateConsequence: msg,
        strategicConsequence: 'El equipo no logra mantener la distancia de asedio ante iniciaciones directas.',
        netShift: -3.2,
      },
      msg
    );
  }

  // 3. Burst-only sin DPS sostenido frente a doble línea frontal (tanques/bruisers >= 2)
  if (
    allySquad.length >= 4 &&
    allyProfile.counts.sustainedDps === 0 &&
    allyProfile.counts.burstOnly >= 2 &&
    enemyFrontliners >= 2
  ) {
    const msg = `Daño concentrado únicamente en ráfaga (sin DPS sostenido ni % vida) frente a doble primera línea rival (${enemyFrontliners} frontliners).`;
    pushUniqueEvent(
      {
        mechanicalEventId: `HOLISTIC_BURST_STALLED_BY_FRONTLINE_${allyIds[0]}_${enemyIds[0] || 'FRONT'}`,
        category: 'FRONTLINE_DURABILITY',
        sourceChampions: enemyIds.length ? enemyIds : allyIds,
        sourceMechanics: ['sustainedDurabilityAbsorption'],
        targetChampions: allyIds,
        targetMechanics: ['noSustainedDps'],
        context: { formationContext: 'Extended front-to-back teamfight durability check' },
        counterplay: { available: true, mechanics: ['Buscar flanqueos directos a retaguardia ignorando la frontline'] },
        immediateConsequence: msg,
        strategicConsequence: 'Tras gastar enfriamientos iniciales sobre tanques/luchadores, el equipo queda sin daño continuo.',
        netShift: -3.0,
      },
      msg
    );
  }

  // 4. Composición frágil sin ninguna primera línea ni peel ante iniciación rival
  if (
    allySquad.length >= 4 &&
    allyProfile.counts.tanks === 0 &&
    allyProfile.counts.bruisers === 0 &&
    allyProfile.counts.squishyCarries >= 3 &&
    (enemyHardEngage.length >= 1 || enemyDivers.length >= 1)
  ) {
    const msg = `Ausencia total de primera línea (${allyProfile.counts.squishyCarries} carries frágiles) ante amenaza directa de iniciación/dive rival.`;
    pushUniqueEvent(
      {
        mechanicalEventId: `HOLISTIC_ZERO_FRONTLINE_VS_ENGAGE_${allyIds[0]}`,
        category: 'FRONTLINE_DURABILITY',
        sourceChampions: (enemyHardEngage.length ? enemyHardEngage : enemyDivers).slice(0, 2).map(e => e.p.championId),
        sourceMechanics: ['uncontestedBacklineEngage'],
        targetChampions: allyIds,
        targetMechanics: ['zeroFrontlineSquishy'],
        context: { formationContext: '5v5 neutral objective positioning without frontline' },
        counterplay: { available: true, mechanics: ['Evitar enfrentamientos frontales y jugar por visión lateral'] },
        immediateConsequence: msg,
        strategicConsequence: 'Sin ancla frontal para disputar visión ni absorber iniciación, el equipo colapsa en peleas neutras.',
        netShift: -3.0,
      },
      msg
    );
  }

  // 5. Cohesión multidimensional completa (5+ dimensiones clave activas sin déficits críticos)
  if (
    allySquad.length >= 4 &&
    allyProfile.criticalDeficits.length === 0 &&
    allyProfile.counts.tanks >= 1 &&
    allyProfile.counts.engageTools >= 1 &&
    allyProfile.counts.sustainedDps >= 1 &&
    allyProfile.counts.disengageTools >= 1 &&
    allyProfile.dimensions.damageMix >= 85
  ) {
    const msg = `Estructura multidimensional completa: frontline, iniciación, peel, DPS sostenido y daño mixto físico/mágico equilibrado.`;
    pushUniqueEvent(
      {
        mechanicalEventId: `HOLISTIC_MULTIDIM_COHESION_${allyIds.join('_')}`,
        category: 'WIN_CONDITION_EXECUTION',
        sourceChampions: allyIds,
        sourceMechanics: ['multiDimensionalCohesion'],
        targetChampions: enemyIds.length ? enemyIds : allyIds,
        targetMechanics: ['structuralCompleteness'],
        context: { formationContext: 'Balanced 5v5, objective, and damage distribution' },
        counterplay: { available: true, mechanics: ['Presionar ventanas tempranas antes de consolidar peleas 5v5'] },
        immediateConsequence: msg,
        strategicConsequence: 'La composición mantiene múltiples respuestas viables sin huecos estructurales explotables.',
        netShift: 2.0,
      },
      msg
    );
  }

  const result: HolisticInteractionResult = {
    allyProfile,
    enemyProfile,
    events,
    diagnostics,
  };
  if (!bypassCache) {
    if (holisticInteractionCache.size > 15000) holisticInteractionCache.clear();
    holisticInteractionCache.set(cacheKey, result);
  }
  return result;
}

/**
 * Evalúa cuánto resuelve o agrava un candidato (`candidateId`, `role`) los déficits críticos reales
 * de la composición actual, evitando que un bono estadístico menor (p. ej. +4% WR)
 * sobrepase una necesidad estructural letal (dejar equipo full AD, sin tanque ni engage).
 */
export function computePickNeedFulfillmentScore(
  allySquad: HolisticSquadInput,
  enemySquad: HolisticSquadInput,
  candidateId: string,
  role: Role,
  precomputed?: {
    before?: HolisticCompositionProfile;
    boardIR?: DraftBoardIR;
    draft?: DraftState;
    allySide?: Side;
    canonicalById?: Map<string, CanonicalChampionIR>;
    cap?: ChampionCapabilities;
    prof?: ChampionLaneProfile;
  }
): PickNeedFulfillmentResult {
  if (allySquad.length === 0) {
    return {
      quickAdjustment: 0,
      guardPenalty: 0,
      fulfilledCriticalNeeds: [],
      exacerbatedDeficits: [],
    };
  }

  const getIR = resolveCanonicalIRLookup(precomputed?.canonicalById);
  const ctx: HolisticEvalContext = {
    boardIR: precomputed?.boardIR,
    draft: precomputed?.draft,
    allySide: precomputed?.allySide,
    canonicalById: precomputed?.canonicalById,
  };
  const before = precomputed?.before ?? buildHolisticProfile(allySquad, enemySquad, ctx);
  const ir = getIR(candidateId);

  const fulfilledCriticalNeeds: string[] = [];
  const exacerbatedDeficits: string[] = [];
  let quickAdjustment = 0;
  let guardPenalty = 0;

  const style = ir.damageProfile.primaryStyle.value;
  const isMagicSource = style === 'MAGIC' || style === 'MIXED' || style === 'TRUE';
  const isPhysicalMono = style === 'PHYSICAL';
  const isTank = isFieldTrue(ir.survivability.inflatedResistancesTank);
  const isMelee = isFieldTrue(ir.attackProfile.isMeleeBase);
  const isFrontline =
    isTank || (isMelee && !isCanonicalPeeler(ir) && !isFieldTrue(ir.utility.enchanterSteroid));
  const isEngage = isHardEngageToolFromIR(ir);
  const candidateRoleInfo = resolveParticipantRoleInfo(
    { championId: candidateId, role, roleConfirmed: true },
    undefined,
    ir
  );
  const isPeel = isTeamDisengageOrPeelToolFromIR(ir, candidateRoleInfo);
  const isSustainedDps = isSustainedCarryDpsKitFromIR(ir);

  // Déficit 1: daño mixto crítico (evitar 4-5 AD o 4-5 AP, y evitar sobrecarga mágica 4+1 sin carry físico)
  if (
    before.counts.physicalMono >= 2 &&
    before.counts.magicMono === 0 &&
    before.counts.mixedOrTrue === 0
  ) {
    if (isMagicSource) {
      const weight = allySquad.length >= 3 ? 6.5 : 3.5;
      quickAdjustment += weight;
      fulfilledCriticalNeeds.push('Daño mágico para romper mono-AD');
    } else if (isPhysicalMono && allySquad.length >= 3) {
      const penalty = allySquad.length >= 4 ? -9.5 : -6.0;
      quickAdjustment += penalty;
      guardPenalty += Math.abs(penalty);
      exacerbatedDeficits.push('Agrava perfil mono-AD (sin amenaza mágica)');
    }
  }
  if (
    before.counts.magicMono >= 2 &&
    before.counts.physicalMono === 0 &&
    before.counts.mixedOrTrue === 0
  ) {
    if (isPhysicalMono) {
      const weight = allySquad.length >= 3 ? 6.0 : 3.5;
      quickAdjustment += weight;
      fulfilledCriticalNeeds.push('Daño físico para evitar mono-AP');
    } else if (style === 'MAGIC' && allySquad.length >= 3) {
      const penalty = allySquad.length >= 4 ? -9.0 : -5.5;
      quickAdjustment += penalty;
      guardPenalty += Math.abs(penalty);
      exacerbatedDeficits.push('Agrava perfil mono-AP');
    }
  } else if (
    role === 'ADC' &&
    allySquad.length >= 3 &&
    before.counts.magicMono + before.counts.mixedOrTrue >= 3 &&
    before.counts.physicalMono <= 1 &&
    !allySquad.some(a => {
      const aIR = getIR(a.championId);
      const aCad = aIR.damageProfile.cadence.value;
      return (
        isFieldFalse(aIR.attackProfile.isMeleeBase) &&
        aIR.damageProfile.primaryStyle.value === 'PHYSICAL' &&
        (aCad === 'AUTO_ATTACK_SUSTAINED' || aCad === 'ON_HIT_HYPERCARRY')
      );
    })
  ) {
    if (isPhysicalMono && isSustainedDps) {
      quickAdjustment += 3.5;
      fulfilledCriticalNeeds.push('Daño físico sostenido para equilibrar carga mágica');
    } else if (style === 'MAGIC' && !isSustainedDps) {
      quickAdjustment -= 3.5;
      guardPenalty += 3.5;
      exacerbatedDeficits.push('Sobrecarga mágica en ADC sin tirador de daño sostenido');
    }
  }

  // Déficit 2: ausencia total de frontline con 2+ carries frágiles
  if (before.counts.tanks === 0 && before.counts.bruisers === 0 && before.counts.squishyCarries >= 2) {
    if (isTank) {
      quickAdjustment += 6.5;
      fulfilledCriticalNeeds.push('Ancla frontal / tanque');
    } else if (isFrontline) {
      quickAdjustment += 3.5;
      fulfilledCriticalNeeds.push('Presencia cuerpo a cuerpo en primera línea');
    } else if (allySquad.length >= 3 && !isPeel) {
      quickAdjustment -= 5.0;
      guardPenalty += 3.5;
      exacerbatedDeficits.push('Deja la composición sin primera línea');
    }
  }

  // Déficit 3: falta de iniciación con 3+ picks ya elegidos
  if (before.counts.engageTools === 0 && allySquad.length >= 3) {
    if (isEngage) {
      quickAdjustment += 5.0;
      fulfilledCriticalNeeds.push('Iniciación confiable');
    }
  }

  // Déficit 4: falta de peel ante dive/flanqueo enemigo o poke vulnerable
  const enemyDivers = enemySquad.filter(e => isHardDiveThreatFromIR(getIR(e.championId))).length;
  if (
    (before.counts.pokeThreats >= 2 || (before.counts.squishyCarries >= 2 && enemyDivers >= 1)) &&
    before.counts.disengageTools === 0
  ) {
    if (isPeel) {
      quickAdjustment += 5.5;
      fulfilledCriticalNeeds.push('Desenganche y protección de carries');
    }
  }

  // Déficit 5: sin DPS sostenido frente a doble frontline enemiga
  const enemyFront = enemySquad.filter(e => {
    const eIR = getIR(e.championId);
    return (
      isFieldTrue(eIR.survivability.inflatedResistancesTank) ||
      isFieldTrue(eIR.attackProfile.isMeleeBase)
    );
  }).length;
  if (before.counts.sustainedDps === 0 && allySquad.length >= 3 && enemyFront >= 2) {
    if (isSustainedDps) {
      quickAdjustment += 5.0;
      fulfilledCriticalNeeds.push('DPS sostenido contra primera línea');
    }
  }

  // Bonus si el pick reduce netamente los déficits críticos totales
  if (before.criticalDeficits.length > 0) {
    let resolvedDeficits = 0;
    for (const def of before.criticalDeficits) {
      if (def === 'ALL_AD_RISK' && isMagicSource) resolvedDeficits++;
      else if (def === 'ALL_AP_RISK' && isPhysicalMono) resolvedDeficits++;
      else if (def === 'ALL_AP_RISK' && (style === 'MIXED' || style === 'TRUE')) resolvedDeficits++;
      else if (def === 'NO_FRONTLINE' && isFrontline) resolvedDeficits++;
      else if (def === 'NO_ENGAGE' && isEngage) resolvedDeficits++;
      else if (def === 'NO_SUSTAINED_DPS' && isSustainedDps) resolvedDeficits++;
      else if ((def === 'POKE_WITHOUT_DISENGAGE' || def === 'UNPROTECTED_CARRIES') && isPeel) {
        resolvedDeficits++;
      }
    }
    const newlyTriggeredNoDps =
      allySquad.length === 3 &&
      before.counts.sustainedDps === 0 &&
      !isSustainedDps &&
      !before.criticalDeficits.includes('NO_SUSTAINED_DPS')
        ? 1
        : 0;
    const deficitDelta = resolvedDeficits - newlyTriggeredNoDps;
    if (deficitDelta > 0) {
      quickAdjustment += Math.min(4.0, deficitDelta * 2.0);
    }
  }

  return {
    quickAdjustment: Math.max(-12, Math.min(14, Math.round(quickAdjustment * 100) / 100)),
    guardPenalty: Math.round(guardPenalty * 100) / 100,
    fulfilledCriticalNeeds,
    exacerbatedDeficits,
  };
}
