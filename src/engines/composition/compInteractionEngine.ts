/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Holistic Composition Interaction Engine — Evaluación multidimensional (13 dimensiones)
 * e interacciones no lineales entre campeones y planes de composición.
 *
 * Diseñado para ejecutarse simétricamente sobre Evaluación Direccional AB vs BA en
 * CompositionLedger, garantizando estrictamente:
 *   - Mirror(A, A) === 50 (desplazamiento neto = 0)
 *   - Comp(A, B) + Comp(B, A) === 100
 */

import type { Role } from '../../types';
import { getChampionCapabilities, type ChampionCapabilities } from '../../utils/championCapabilities';
import { getChampionLaneProfile, type LaneRating } from '../../utils/championLaneProfiles';
import type {
  EvaluatedParticipant,
  MechanicalCompositionEvent,
} from '../../utils/compositionValueEngine';
import { getAbilityModels } from '../interactions';
import { isGeneralizedSplitPusher, isPeelerChampion } from '../../utils/relationshipEngine';

const hardCcUltCache = new Map<string, boolean>();
function hasHardCcUlt(id: string): boolean {
  const k = id.toLowerCase();
  const hit = hardCcUltCache.get(k);
  if (hit !== undefined) return hit;
  const v = getAbilityModels(id).some(m => m.key === 'R' && m.hardCc.length > 0);
  hardCcUltCache.set(k, v);
  return v;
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

function isMeleeTfOf(_id: string, cap: ChampionCapabilities): boolean {
  return cap.attackProfile ? cap.attackProfile.isMeleeTeamfight : cap.isMelee;
}

export function isMajorTrueDamageThreat(cap: ChampionCapabilities): boolean {
  if (!cap.offensive.hasTrueDamage) return false;
  if (cap.damageProfile.primaryStyle === 'TRUE' || cap.damageProfile.primaryStyle === 'MIXED') return true;
  if (cap.offensive.hasDelayedExecute) return true;
  if (cap.utility.inflatedResistancesTank) {
    return Boolean(
      cap.damageProfile.sources.true.includes('R') ||
      (cap.offensive.hasPercentMaxHp && cap.damageProfile.primaryStyle === 'PHYSICAL')
    );
  }
  if (!cap.isMelee && !cap.offensive.isAutoAttackReliant && cap.damageProfile.primaryStyle === 'MAGIC') {
    return Boolean(cap.offensive.hasPercentMaxHp);
  }
  return true;
}

function isSustainedCarryDpsKit(id: string, cap: ChampionCapabilities, prof?: ReturnType<typeof getChampionLaneProfile>): boolean {
  if (cap.utility.inflatedResistancesTank || cap.utility.hasEnchanterSteroid) return false;
  const isMelee = isMeleeTfOf(id, cap);
  const tfRange = cap.attackProfile?.teamfightRange ?? cap.attackRange;
  const isSustainedDpsMage = Boolean(
    !isMelee &&
    prof &&
    ((prof.cooldownDependence === 'LOW' && (prof.latePower === 'VERY_HIGH' || prof.scaling === 'VERY_HIGH')) ||
      (prof.cooldownDependence === 'LOW' && prof.waveclear === 'VERY_HIGH' && prof.poke !== 'VERY_HIGH') ||
      (cap.utility.createsTerrain && prof.latePower === 'VERY_HIGH' && prof.scaling === 'VERY_HIGH'))
  );
  return Boolean(
    (!isMelee && tfRange >= 500 && (cap.offensive.isAutoAttackReliant || cap.offensive.isOnHitHypercarry)) ||
      isSustainedDpsMage ||
      (isMelee &&
        cap.offensive.isAutoAttackReliant &&
        (cap.offensive.isOnHitHypercarry || cap.offensive.hasPercentMaxHp || isMajorTrueDamageThreat(cap)))
  );
}

function computeCarryCoverageRatio(
  carry: EvaluatedParticipant,
  squad: EvaluatedParticipant[],
  enemySquad: EvaluatedParticipant[]
): number | null {
  const divers = enemySquad.filter(
    e => (e.cap.mobility.dashIntensity === 'HIGH' || e.cap.mobility.hasBlinks || e.cap.mobility.hasLinearCharge) && !e.cap.utility.inflatedResistancesTank
  );
  const lockdowns = enemySquad.filter(
    e => e.cap.crowdControl.hasHook || e.cap.crowdControl.hasPointAndClickCC || e.cap.crowdControl.hasSuppression
  );
  if (divers.length === 0 && lockdowns.length === 0) return null;

  const allies = squad.filter(a => a !== carry);
  let coveredThreats = 0;
  let totalThreats = 0;

  if (divers.length > 0) {
    totalThreats++;
    const hasDivePeel = allies.some(
      a =>
        a.cap.crowdControl.createsAntiDashZone ||
        a.cap.crowdControl.hasGrounding ||
        a.cap.defensive.hasAllyRescue ||
        (a.cap.crowdControl.hasDisengagePeel && isPeelerChampion(a.championId)) ||
        isPeelerChampion(a.championId)
    );
    if (hasDivePeel) coveredThreats++;
  }
  if (lockdowns.length > 0) {
    totalThreats++;
    const hasLockdownCover = allies.some(
      a => a.cap.defensive.hasAllyRescue || a.cap.defensive.hasProjectileWall || a.cap.utility.hasEnchanterSteroid
    );
    if (hasLockdownCover) coveredThreats++;
  }
  return totalThreats > 0 ? coveredThreats / totalThreats : null;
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

export function buildHolisticProfile(
  squad: EvaluatedParticipant[],
  enemySquad: EvaluatedParticipant[] = []
): HolisticCompositionProfile {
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

  for (const p of squad) {
    const cap = p.cap;
    const prof = p.prof;
    const style = cap.damageProfile?.primaryStyle ?? p.damageType;
    const isTank = Boolean(cap.utility.inflatedResistancesTank);
    const isMelee = isMeleeTfOf(p.championId, cap);

    if (style === 'MIXED' || style === 'TRUE') mixedOrTrue++;
    else if (style === 'PHYSICAL') physicalMono++;
    else if (style === 'MAGIC') magicMono++;

    if (isTank) {
      tanks++;
    } else if (isMelee && !isPeelerChampion(p.championId) && !cap.utility.hasEnchanterSteroid && ratingToLevel(prof?.latePower) + ratingToLevel(prof?.earlyPower) >= 3) {
      bruisers++;
    }

    const isSlowDefensiveWarden = Boolean(
      cap.mobility.dashIntensity === 'LOW' &&
      !cap.offensive.hasAOEInitiation &&
      !cap.crowdControl.hasPointAndClickCC &&
      !cap.crowdControl.hasHook &&
      (cap.defensive.hasAllyRescue || cap.crowdControl.createsAntiDashZone)
    );
    const hasEngage = Boolean(
      !isSlowDefensiveWarden && (
        (cap.isMelee && (cap.offensive.hasAOEInitiation || cap.crowdControl.hasKnockup || cap.crowdControl.hasSuppression || (cap.crowdControl.hasPointAndClickCC && cap.mobility.hasDashes))) ||
        cap.crowdControl.hasHook ||
        (!cap.isMelee && cap.offensive.hasMajorProjectileUlt && hasHardCcUlt(p.championId))
      )
    );
    if (hasEngage) engageTools++;
    if (cap.offensive.hasAOEInitiation && (cap.crowdControl.hasKnockup || cap.crowdControl.hasSuppression)) {
      womboSetups++;
    }

    const hasDisengage = Boolean(
      cap.crowdControl.createsAntiDashZone ||
        cap.crowdControl.hasGrounding ||
        cap.defensive.hasAllyRescue ||
        isPeelerChampion(p.championId) ||
        (cap.crowdControl.hasDisengagePeel && (p.role === 'SUPPORT' || cap.utility.inflatedResistancesTank || cap.utility.hasEnchanterSteroid))
    );
    if (hasDisengage) disengageTools++;

    const tfRange = cap.attackProfile?.teamfightRange ?? cap.attackRange;
    const isSustained = isSustainedCarryDpsKit(p.championId, cap, prof);
    if (isSustained) sustainedDps++;
    else if (!isTank && !cap.utility.hasEnchanterSteroid && (cap.offensive.hasDelayedExecute || ratingToLevel(prof?.allIn) >= 3 || style === 'MAGIC')) {
      burstOnly++;
    }

    if (!isMelee && (tfRange >= 600 || ratingToLevel(prof?.poke) >= 4)) pokeThreats++;
    if (!isMelee && !isTank && !isPeelerChampion(p.championId) && !cap.utility.hasEnchanterSteroid) squishyCarries++;
    if (cap.crowdControl.hasHook || cap.crowdControl.hasPointAndClickCC || cap.crowdControl.hasSuppression || cap.offensive.hasMajorProjectileUlt) pickTools++;
    if (cap.utility.createsTerrain || cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding || isTank) pitControllers++;

    if (ratingToLevel(prof?.earlyPower) >= 3) earlyStrong++;
    if (ratingToLevel(prof?.latePower) >= 3) lateStrong++;
    if (ratingToLevel(prof?.waveclear) >= 3) waveclearStrong++;
  }

  // Carry protection coverage con amenazas rivales concretas si existen
  const fragileCarries = squad.filter(
    p => !isMeleeTfOf(p.championId, p.cap) && !p.cap.utility.inflatedResistancesTank && !isPeelerChampion(p.championId)
  );
  let protectionPct = disengageTools > 0 ? Math.min(1, disengageTools * 0.45) : 0.15;
  if (fragileCarries.length > 0 && enemySquad.length > 0) {
    const primaryCarry = fragileCarries.find(c => c.role === 'ADC') || fragileCarries[0];
    const cov = computeCarryCoverageRatio(primaryCarry, squad, enemySquad);
    if (cov !== null) protectionPct = cov;
  }

  // Mezcla física/mágica (100 = bien distribuida, baja drásticamente si mono-AD/mono-AP con 3+ picks)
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
    else if ((physicalMono >= 2 && magicMono >= 2) || (physicalMono >= 1 && magicMono >= 1 && mixedOrTrue >= 1)) damageMixScore = 92;
  }

  // Asincronía temporal / contradicciones
  const temporalClash = earlyStrong >= 2 && lateStrong >= 2 && squad.length >= 4 && waveclearStrong === 0;
  const splitVsWomboClash =
    womboSetups >= 2 &&
    squad.some(p => (p.role === 'TOP' || p.role === 'MID') && isGeneralizedSplitPusher(p.championId));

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
    sustainedVsBurst: clamp100(sustainedDps >= 2 ? 85 : sustainedDps === 1 ? 65 : Math.max(15, 45 - burstOnly * 8)),
    pokeSiege: clamp100(pokeThreats * 28 + (pokeThreats >= 2 && disengageTools >= 1 ? 20 : 0)),
    scalingCurve: clamp100(65 + Math.min(20, (earlyStrong > 0 && lateStrong > 0 ? 10 : lateStrong * 6)) - (temporalClash ? 25 : 0)),
    objectiveControl: clamp100((pitControllers > 0 ? 40 : 15) + (sustainedDps > 0 ? 45 : 10)),
    teamfight5v5: clamp100(tanks * 22 + engageTools * 20 + sustainedDps * 22 + womboSetups * 14 - (splitVsWomboClash ? 18 : 0)),
    pickPotential: clamp100(pickTools * 32 + (burstOnly >= 1 ? 18 : 0)),
    frontlineDurability: clamp100(tanks * 42 + bruisers * 18),
    carryProtection: clamp100(protectionPct * 100),
    winConditionClarity: clamp100(78 - criticalDeficits.length * 14 - (splitVsWomboClash ? 15 : 0) - (temporalClash ? 10 : 0)),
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

export function analyzeHolisticInteraction(
  allySquad: EvaluatedParticipant[],
  enemySquad: EvaluatedParticipant[]
): HolisticInteractionResult {
  if (allySquad.length < 4) {
    return {
      allyProfile: EMPTY_PROFILE,
      enemyProfile: EMPTY_PROFILE,
      events: [],
      diagnostics: [],
    };
  }
  const cacheKey = `${allySquad.map(a => `${a.championId}@${a.role}`).join(',')}|${enemySquad.map(e => `${e.championId}@${e.role}`).join(',')}`;
  const cached = holisticInteractionCache.get(cacheKey);
  if (cached) return cached;

  const allyProfile = buildHolisticProfile(allySquad, enemySquad);
  const enemyProfile = buildHolisticProfile(enemySquad, allySquad);
  const events: MechanicalCompositionEvent[] = [];
  const diagnostics: string[] = [];

  const enemyIds = enemySquad.slice(0, 2).map(e => e.championId);
  const allyIds = allySquad.slice(0, 2).map(a => a.championId);
  const enemyTanks = enemySquad.filter(e => e.cap.utility.inflatedResistancesTank);
  const enemyHardEngage = enemySquad.filter(
    e => e.cap.offensive.hasAOEInitiation && (e.cap.crowdControl.hasKnockup || e.cap.crowdControl.hasHook || e.cap.mobility.hasLinearCharge || e.cap.mobility.hasDashes)
  );
  const enemyDivers = enemySquad.filter(
    e => (e.cap.mobility.dashIntensity === 'HIGH' || e.cap.mobility.hasBlinks || e.cap.mobility.hasLinearCharge) && !e.cap.utility.inflatedResistancesTank
  );
  const enemyFrontliners = enemyTanks.length + enemyProfile.counts.bruisers;

  // 1. Mono-AD o Mono-AP sin tanque rival etiquetado (bruisers/fighters o draft completo >=4 picks)
  if (enemyTanks.length === 0 && allySquad.length >= 4 && enemySquad.length >= 1) {
    const c = allyProfile.counts;
    if (c.physicalMono >= 4 && c.magicMono === 0 && c.mixedOrTrue === 0) {
      const target = enemyIds[0] || allyIds[0];
      const penalty = enemyFrontliners >= 2 ? -4.5 : -3.4;
      const msg = `Perfil mono-físico extremo (${c.physicalMono} AD, 0 AP): los rivales (${enemyIds.join(', ')}) maximizan Tabis, Baile de la Muerte y armadura barata.`;
      diagnostics.push(msg);
      events.push({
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
      });
    } else if (c.magicMono >= 4 && c.physicalMono === 0 && c.mixedOrTrue === 0) {
      const target = enemyIds[0] || allyIds[0];
      const penalty = enemyFrontliners >= 2 ? -4.5 : -3.4;
      const msg = `Perfil mono-mágico extremo (${c.magicMono} AP, 0 AD): el rival optimiza Mercuriales, Fauces y Rookern con valor total.`;
      diagnostics.push(msg);
      events.push({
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
      });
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
    const msg = `Línea de poke/asedio sin herramientas de desenganche frente a iniciación forzada (${enemyHardEngage.map(e => e.championId).join(', ')}).`;
    diagnostics.push(msg);
    events.push({
      mechanicalEventId: `HOLISTIC_POKE_NO_PEEL_VS_INITIATION_${enemyHardEngage[0].championId}`,
      category: 'ENGAGE_DISENGAGE',
      sourceChampions: enemyHardEngage.slice(0, 2).map(e => e.championId),
      sourceMechanics: ['hasAOEInitiation'],
      targetChampions: allyIds,
      targetMechanics: ['pokeWithoutDisengage'],
      context: { formationContext: 'Forced hard-engage breakdown against unprotected poke' },
      counterplay: { available: true, mechanics: ['Mantener control estricto de flancos y distancia máxima'] },
      immediateConsequence: msg,
      strategicConsequence: 'El equipo no logra mantener la distancia de asedio ante iniciaciones directas.',
      netShift: -3.2,
    });
  }

  // 3. Burst-only sin DPS sostenido frente a doble línea frontal (tanques/bruisers >= 2)
  if (
    allySquad.length >= 4 &&
    allyProfile.counts.sustainedDps === 0 &&
    allyProfile.counts.burstOnly >= 2 &&
    enemyFrontliners >= 2
  ) {
    const msg = `Daño concentrado únicamente en ráfaga (sin DPS sostenido ni % vida) frente a doble primera línea rival (${enemyFrontliners} frontliners).`;
    diagnostics.push(msg);
    events.push({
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
    });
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
    diagnostics.push(msg);
    events.push({
      mechanicalEventId: `HOLISTIC_ZERO_FRONTLINE_VS_ENGAGE_${allyIds[0]}`,
      category: 'FRONTLINE_DURABILITY',
      sourceChampions: (enemyHardEngage.length ? enemyHardEngage : enemyDivers).slice(0, 2).map(e => e.championId),
      sourceMechanics: ['uncontestedBacklineEngage'],
      targetChampions: allyIds,
      targetMechanics: ['zeroFrontlineSquishy'],
      context: { formationContext: '5v5 neutral objective positioning without frontline' },
      counterplay: { available: true, mechanics: ['Evitar enfrentamientos frontales y jugar por visión lateral'] },
      immediateConsequence: msg,
      strategicConsequence: 'Sin ancla frontal para disputar visión ni absorber iniciación, el equipo colapsa en peleas neutras.',
      netShift: -3.0,
    });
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
    diagnostics.push(msg);
    events.push({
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
    });
  }

  const result: HolisticInteractionResult = {
    allyProfile,
    enemyProfile,
    events,
    diagnostics,
  };
  if (holisticInteractionCache.size > 15000) holisticInteractionCache.clear();
  holisticInteractionCache.set(cacheKey, result);
  return result;
}

/**
 * Evalúa cuánto resuelve o agrava un candidato (`candidateId`, `role`) los déficits críticos reales
 * de la composición actual, evitando que un bono estadístico menor (p. ej. +4% WR)
 * sobrepase una necesidad estructural letal (dejar equipo full AD, sin tanque ni engage).
 */
export function computePickNeedFulfillmentScore(
  allySquad: EvaluatedParticipant[],
  enemySquad: EvaluatedParticipant[],
  candidateId: string,
  role: Role,
  precomputed?: {
    before?: HolisticCompositionProfile;
    cap?: ChampionCapabilities;
    prof?: ReturnType<typeof getChampionLaneProfile>;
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

  const before = precomputed?.before ?? buildHolisticProfile(allySquad, enemySquad);
  const cap = precomputed?.cap ?? getChampionCapabilities(candidateId);
  const prof = precomputed?.prof ?? getChampionLaneProfile(candidateId);

  const fulfilledCriticalNeeds: string[] = [];
  const exacerbatedDeficits: string[] = [];
  let quickAdjustment = 0;
  let guardPenalty = 0;

  const isMagicSource =
    cap.damageProfile.primaryStyle === 'MAGIC' ||
    cap.damageProfile.primaryStyle === 'MIXED' ||
    cap.damageProfile.primaryStyle === 'TRUE';
  const isPhysicalMono = cap.damageProfile.primaryStyle === 'PHYSICAL';
  const isTank = Boolean(cap.utility.inflatedResistancesTank);
  const isFrontline = isTank || (cap.isMelee && !isPeelerChampion(candidateId) && !cap.utility.hasEnchanterSteroid);
  const isEngage = Boolean(
    (cap.isMelee && (cap.offensive.hasAOEInitiation || cap.crowdControl.hasKnockup || cap.crowdControl.hasSuppression)) ||
      cap.crowdControl.hasHook ||
      (!cap.isMelee && cap.offensive.hasMajorProjectileUlt && hasHardCcUlt(candidateId))
  );
  const isPeel = Boolean(
    cap.crowdControl.createsAntiDashZone ||
      cap.crowdControl.hasGrounding ||
      cap.defensive.hasAllyRescue ||
      isPeelerChampion(candidateId) ||
      cap.crowdControl.hasDisengagePeel
  );
  const isSustainedDps = isSustainedCarryDpsKit(candidateId, cap);

  // Déficit 1: daño mixto crítico (evitar 4-5 AD o 4-5 AP, y evitar sobrecarga mágica 4+1 sin carry físico)
  if (before.counts.physicalMono >= 2 && before.counts.magicMono === 0 && before.counts.mixedOrTrue === 0) {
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
  if (before.counts.magicMono >= 2 && before.counts.physicalMono === 0 && before.counts.mixedOrTrue === 0) {
    if (!isMagicSource && cap.damageProfile.primaryStyle === 'PHYSICAL') {
      const weight = allySquad.length >= 3 ? 6.0 : 3.5;
      quickAdjustment += weight;
      fulfilledCriticalNeeds.push('Daño físico para evitar mono-AP');
    } else if (cap.damageProfile.primaryStyle === 'MAGIC' && allySquad.length >= 3) {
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
    !allySquad.some(a => !a.cap.isMelee && a.cap.damageProfile.primaryStyle === 'PHYSICAL' && a.cap.offensive.isAutoAttackReliant)
  ) {
    if (cap.damageProfile.primaryStyle === 'PHYSICAL' && isSustainedDps) {
      quickAdjustment += 3.5;
      fulfilledCriticalNeeds.push('Daño físico sostenido para equilibrar carga mágica');
    } else if (cap.damageProfile.primaryStyle === 'MAGIC' && !isSustainedDps) {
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
  const enemyDivers = enemySquad.filter(e => e.cap.mobility.dashIntensity === 'HIGH' || e.cap.mobility.hasBlinks).length;
  if ((before.counts.pokeThreats >= 2 || (before.counts.squishyCarries >= 2 && enemyDivers >= 1)) && before.counts.disengageTools === 0) {
    if (isPeel) {
      quickAdjustment += 5.5;
      fulfilledCriticalNeeds.push('Desenganche y protección de carries');
    }
  }

  // Déficit 5: sin DPS sostenido frente a doble frontline enemiga
  const enemyFront = enemySquad.filter(e => e.cap.utility.inflatedResistancesTank || e.cap.isMelee).length;
  if (before.counts.sustainedDps === 0 && allySquad.length >= 3 && enemyFront >= 2) {
    if (isSustainedDps) {
      quickAdjustment += 5.0;
      fulfilledCriticalNeeds.push('DPS sostenido contra primera línea');
    }
  }

  // Bonus si el pick reduce netamente los déficits críticos totales (calculado en O(1) exacto)
  if (before.criticalDeficits.length > 0) {
    let resolvedDeficits = 0;
    for (const def of before.criticalDeficits) {
      if (def === 'ALL_AD_RISK' && isMagicSource) resolvedDeficits++;
      else if (def === 'ALL_AP_RISK' && !isMagicSource && isPhysicalMono) resolvedDeficits++;
      else if (def === 'ALL_AP_RISK' && (cap.damageProfile.primaryStyle === 'MIXED' || cap.damageProfile.primaryStyle === 'TRUE')) resolvedDeficits++;
      else if (def === 'NO_FRONTLINE' && isFrontline) resolvedDeficits++;
      else if (def === 'NO_ENGAGE' && isEngage) resolvedDeficits++;
      else if (def === 'NO_SUSTAINED_DPS' && isSustainedDps) resolvedDeficits++;
      else if ((def === 'POKE_WITHOUT_DISENGAGE' || def === 'UNPROTECTED_CARRIES') && isPeel) resolvedDeficits++;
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
