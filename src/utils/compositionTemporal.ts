/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { OFFICIAL_173_CHAMPIONS } from './officialChampionsData';
import { getChampionCapabilities, ChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile, ChampionLaneProfile, LaneRating } from './championLaneProfiles';
import { calculateLaneValue } from './laneValueEngine';
import { isGeneralizedSplitPusher, isPeelerChampion } from './relationshipEngine';
import { getChampionRoleProfile, getRoleViabilityAssessment } from './championRoles';
import { getAbilityModels } from '../engines/interactions';
import { analyzeHolisticInteraction } from '../engines/composition/compInteractionEngine';

import type { Role, TeamCompositionParticipant, CompositionMatchupInput, CompositionVerdict, InteractionBreakdown, DraftPhase, WinConditionState, DraftCompletenessInfo, WinConditionType, LedgerCategory, MechanicalTraceEvent, CompositionValueAnalysis, CompositionLedgerEntry, DamageType, TeamSystemProfile, PlanViabilityStatus, PlanViability, RoleResourceEconomy, InitiatorTool, PeelDisengageTool, FlankDiverTool, FrontlineAnchorTool, SustainedShredTool, ArtilleryPokerTool, SideLaneDuelistTool, HypercarryTool, WomboSetupTool, WomboConsumerTool } from './compositionValueTypes';

import { ratingToLevel, normalizeId, mapShiftToCompositionValue, evaluateParticipants, evaluateCompositionValue, EvaluatedParticipant, CompositionLedger } from './compositionValueEngine';
import type { SystemicLedgerDelta } from './compositionValueEngine';

export interface TemporalCurveWindow {
  early: number;
  mid: number;
  late: number;
  window: 'EARLY' | 'MID' | 'LATE' | 'BALANCED' | 'UNRESOLVED';
}

export interface TemporalComparisonAnalysis {
  allyCurve: TemporalCurveWindow;
  enemyCurve: TemporalCurveWindow;
  closingCapability: 'HIGH' | 'MODERATE' | 'LOW';
  stallingResilience: 'HIGH' | 'MODERATE' | 'LOW';
  throwRisk: 'HIGH' | 'MODERATE' | 'LOW';
  spikeDependencies: string[];
  comparativeSummary: string;
  events: SystemicLedgerDelta[];
}

function computeCurveWindow(squad: EvaluatedParticipant[]): TemporalCurveWindow {
  if (squad.length === 0) return { early: 50, mid: 50, late: 50, window: 'UNRESOLVED' };
  const avg = (xs: number[]) => Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 25);
  const early = avg(squad.map(a => ratingToLevel(a.prof?.earlyPower)));
  const mid = avg(squad.map(a => ratingToLevel(a.prof?.midPower)));
  const late = avg(squad.map(a => Math.max(ratingToLevel(a.prof?.latePower), ratingToLevel(a.prof?.scaling))));
  let window: TemporalCurveWindow['window'] = 'BALANCED';
  if (squad.length <= 1) window = 'UNRESOLVED';
  else if (early >= late + 12 && early >= mid + 4) window = 'EARLY';
  else if (late >= early + 12 && late >= mid) window = 'LATE';
  else if (mid >= early + 8 && mid >= late + 6) window = 'MID';
  return { early, mid, late, window };
}

/**
 * Compara curvas de poder (early / mid / late), capacidad de cierre vs contención,
 * asincronía temporal, riesgo de perder ventaja (throw risk) y dependencia de picos.
 */
export function evaluateTemporalComparison(
  allyInput: EvaluatedParticipant[] | TeamCompositionParticipant[],
  enemyInput: EvaluatedParticipant[] | TeamCompositionParticipant[]
): TemporalComparisonAnalysis {
  const allySquad: EvaluatedParticipant[] =
    allyInput.length > 0 && 'cap' in allyInput[0]
      ? (allyInput as EvaluatedParticipant[])
      : evaluateParticipants(allyInput as TeamCompositionParticipant[]);
  const enemySquad: EvaluatedParticipant[] =
    enemyInput.length > 0 && 'cap' in enemyInput[0]
      ? (enemyInput as EvaluatedParticipant[])
      : evaluateParticipants(enemyInput as TeamCompositionParticipant[]);

  const allyCurve = computeCurveWindow(allySquad);
  const enemyCurve = computeCurveWindow(enemySquad);

  const waveclearHighCount = allySquad.filter(a => ratingToLevel(a.prof?.waveclear) >= 3).length;
  const disengageOrZone = allySquad.some(
    a => a.cap.crowdControl.hasDisengagePeel || a.cap.crowdControl.createsAntiDashZone || a.cap.utility.createsTerrain
  );
  const siegeOrTowerDps = allySquad.some(
    a => (!a.cap.isMelee && a.cap.attackRange >= 550 && (a.cap.offensive.isAutoAttackReliant || ratingToLevel(a.prof?.poke) >= 3)) || a.prof?.sideLanePressure === 'VERY_HIGH'
  );
  const hardDiveEngage = allySquad.filter(
    a => a.cap.offensive.hasAOEInitiation && (a.cap.mobility.hasDashes || a.cap.mobility.hasLinearCharge || a.cap.mobility.hasBlinks)
  ).length;
  const pickCollapseEngage = allySquad.some(
    a => a.cap.crowdControl.hasHook || (a.cap.isMelee && a.cap.offensive.hasAOEInitiation)
  );

  const closingCapability: 'HIGH' | 'MODERATE' | 'LOW' =
    (siegeOrTowerDps && (hardDiveEngage >= 1 || pickCollapseEngage)) || hardDiveEngage >= 2
      ? 'HIGH'
      : siegeOrTowerDps || hardDiveEngage >= 1
      ? 'MODERATE'
      : 'LOW';

  const stallingResilience: 'HIGH' | 'MODERATE' | 'LOW' =
    waveclearHighCount >= 2 && (disengageOrZone || allySquad.some(a => a.cap.utility.inflatedResistancesTank))
      ? 'HIGH'
      : waveclearHighCount >= 1 || disengageOrZone
      ? 'MODERATE'
      : 'LOW';

  const enemyWaveclearHigh = enemySquad.filter(b => ratingToLevel(b.prof?.waveclear) >= 3).length;
  const enemyStallStrong =
    enemyWaveclearHigh >= 2 &&
    enemySquad.some(b => b.cap.crowdControl.hasDisengagePeel || b.cap.utility.inflatedResistancesTank || b.cap.utility.createsTerrain);

  const highCdCount = allySquad.filter(a => a.prof?.cooldownDependence === 'HIGH' || a.prof?.cooldownDependence === 'VERY_HIGH').length;
  const highManaCount = allySquad.filter(a => a.prof?.resourceDependence === 'HIGH' || a.prof?.resourceDependence === 'VERY_HIGH').length;

  const throwRisk: 'HIGH' | 'MODERATE' | 'LOW' =
    allySquad.length >= 3 &&
    allyCurve.early >= 62 &&
    closingCapability === 'LOW' &&
    (enemyCurve.late >= allyCurve.late + 10 || enemyStallStrong)
      ? 'HIGH'
      : allyCurve.window === 'EARLY' && highCdCount >= 2 && enemyCurve.late >= allyCurve.late + 10
      ? 'MODERATE'
      : 'LOW';

  const spikeDependencies: string[] = [];
  if (highCdCount >= 2) spikeDependencies.push(`Alta dependencia de definitivas (${highCdCount} piezas)`);
  if (highManaCount >= 2) spikeDependencies.push(`Demanda elevada de maná en peleas prolongadas (${highManaCount} piezas)`);
  if (allySquad.some(a => ratingToLevel(a.prof?.scaling) >= 4)) spikeDependencies.push('Picos críticos tras 2–3 objetos');

  const events: SystemicLedgerDelta[] = [];
  if (allySquad.length >= 3) {
    // Early-skewed without closing tools vs high-waveclear scaling enemy -> risk of stalling & falling off
    if (allyCurve.early >= allyCurve.late + 10 && closingCapability === 'LOW' && (enemyStallStrong || enemyCurve.late >= allyCurve.late + 10)) {
      events.push({
        id: `TEMPORAL_NO_CLOSING_VS_STALL_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Presión temprana sin herramientas claras de asedio ni cierre frente a defensa de oleadas y mejor escalado rival (alto riesgo de perder la ventaja).',
        shift: -2.5,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    } else if (
      allyCurve.late >= allyCurve.early + 10 &&
      stallingResilience === 'LOW' &&
      enemySquad.length >= 2 &&
      enemyCurve.early >= allyCurve.early + 12
    ) {
      events.push({
        id: `TEMPORAL_FRAGILE_SCALING_NO_STALL_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Escalado tardío con baja limpieza de oleadas y poco aguante frente a una curva temprana agresiva del rival.',
        shift: -2.0,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    } else if (
      allySquad.filter(a => ratingToLevel(a.prof?.earlyPower) >= 3 && ratingToLevel(a.prof?.latePower) <= 1).length >= 2 &&
      allySquad.filter(a => ratingToLevel(a.prof?.earlyPower) <= 1 && ratingToLevel(a.prof?.latePower) >= 4).length >= 2
    ) {
      events.push({
        id: `TEMPORAL_ASYNCHRONY_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Asincronía temporal interna: combina piezas que deben acelerar temprano con escaladores que necesitan ceder prioridad inicial.',
        shift: -2.0,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    } else if (
      allyCurve.early >= enemyCurve.early + 10 &&
      closingCapability === 'HIGH' &&
      !enemyStallStrong &&
      enemySquad.length >= 2
    ) {
      events.push({
        id: `TEMPORAL_EARLY_CLOSING_EDGE_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Superioridad de tempo temprano respaldada por herramientas reales de asedio/iniciación para cerrar objetivos antes del escalado rival.',
        shift: 2.0,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    } else if (
      allyCurve.late >= enemyCurve.late + 10 &&
      stallingResilience === 'HIGH' &&
      enemySquad.length >= 2
    ) {
      events.push({
        id: `TEMPORAL_STALL_SECURES_SCALING_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Techo de escalado superior protegido por limpieza segura de oleadas y contención defensiva para estabilizar desde atrás.',
        shift: 2.0,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    }
  }

  let comparativeSummary = `Ventana propia ${allyCurve.window} (${allyCurve.early}/${allyCurve.mid}/${allyCurve.late}) vs rival ${enemyCurve.window} (${enemyCurve.early}/${enemyCurve.mid}/${enemyCurve.late}).`;
  if (events[0]) comparativeSummary = events[0].description;

  return {
    allyCurve,
    enemyCurve,
    closingCapability,
    stallingResilience,
    throwRisk,
    spikeDependencies,
    comparativeSummary,
    events,
  };
}

/**
 * Deriva prioridad real de línea (0..4) usando matchup confirmado cuando existe,
 * limpieza de oleadas, alcance/presión temprana y sostenibilidad de recursos (NO solo earlyPower).
 */
export function deriveEffectiveLanePriority(
  p: EvaluatedParticipant,
  enemyOpp?: EvaluatedParticipant,
  allySupport?: EvaluatedParticipant,
  enemySupport?: EvaluatedParticipant
): number {
  const basePrio = ratingToLevel(p.prof?.lanePriority);
  const wave = ratingToLevel(p.prof?.waveclear);
  const manaPenalty = p.prof?.resourceDependence === 'VERY_HIGH' ? 0.5 : p.prof?.resourceDependence === 'HIGH' ? 0.25 : 0;
  const cdPenalty = p.prof?.cooldownDependence === 'VERY_HIGH' ? 0.35 : 0;
  let derived = 0.55 * basePrio + 0.35 * wave + 0.1 * ratingToLevel(p.prof?.earlyPower) - manaPenalty - cdPenalty;

  if (enemyOpp && p.roleConfirmed && enemyOpp.roleConfirmed && p.role !== 'JUNGLE' && p.role !== 'UNKNOWN' && enemyOpp.role !== 'UNKNOWN') {
    const laneRes = calculateLaneValue({
      ally: { championId: p.championId, role: p.role },
      opponent: { championId: enemyOpp.championId, role: enemyOpp.role },
      allySupport: p.role === 'ADC' && allySupport?.roleConfirmed ? { championId: allySupport.championId, role: 'SUPPORT' } : undefined,
      opponentSupport: p.role === 'ADC' && enemySupport?.roleConfirmed ? { championId: enemySupport.championId, role: 'SUPPORT' } : undefined,
    }).laneValue;
    derived += (laneRes - 50) / 15; // e.g. +12 lane -> +0.8 priority; -12 lane -> -0.8 priority
  }
  return Math.max(0, Math.min(4, derived));
}

export interface JungleLaneDependencyAnalysis {
  junglerArchetype: 'INVADE_SKIRMISHER' | 'NO_CC_CARRY_GANKER' | 'FARM_SCALER' | 'CC_SETUP_ENABLER' | 'UNRESOLVED';
  lanePriorities: Partial<Record<Role, number>>;
  strongPrioLanes: Role[];
  setupCCCount: number;
  synergyNotes: string[];
  frictionNotes: string[];
  summary: string;
  events: SystemicLedgerDelta[];
}

/**
 * Analiza dependencias causales jungla–líneas:
 * - prioridad real de líneas adyacentes para invasión/cangrejo/objetivos;
 * - setup de CC para junglas dependientes de enganche aliado (Nidalee, Graves, Karthus, Kindred);
 * - protección frente a invasiones enemigas si el jungla escala lento;
 * - cobertura/hover hacia líneas vulnerables.
 */
export function analyzeJungleLaneDependencies(
  allyInput: EvaluatedParticipant[] | TeamCompositionParticipant[],
  enemyInput: EvaluatedParticipant[] | TeamCompositionParticipant[]
): JungleLaneDependencyAnalysis {
  const allySquad: EvaluatedParticipant[] =
    allyInput.length > 0 && 'cap' in allyInput[0]
      ? (allyInput as EvaluatedParticipant[])
      : evaluateParticipants(allyInput as TeamCompositionParticipant[]);
  const enemySquad: EvaluatedParticipant[] =
    enemyInput.length > 0 && 'cap' in enemyInput[0]
      ? (enemyInput as EvaluatedParticipant[])
      : evaluateParticipants(enemyInput as TeamCompositionParticipant[]);

  const allySup = allySquad.find(a => a.role === 'SUPPORT');
  const enemySup = enemySquad.find(e => e.role === 'SUPPORT');

  const lanePriorities: Partial<Record<Role, number>> = {};
  const strongPrioLanes: Role[] = [];
  for (const a of allySquad) {
    if (a.role === 'JUNGLE' || a.role === 'UNKNOWN') continue;
    const opp = enemySquad.find(e => e.role === a.role && e.roleConfirmed);
    const prio = deriveEffectiveLanePriority(a, opp, a.role === 'ADC' ? allySup : undefined, a.role === 'ADC' ? enemySup : undefined);
    lanePriorities[a.role] = Math.round(prio * 100) / 100;
    if (prio >= 2.65) strongPrioLanes.push(a.role);
  }

  const laners = allySquad.filter(a => a.role !== 'JUNGLE' && a.role !== 'UNKNOWN');
  const setupCCLanes = laners.filter(
    a =>
      a.cap.crowdControl.hasPointAndClickCC ||
      a.cap.crowdControl.hasKnockup ||
      a.cap.crowdControl.hasHook ||
      a.cap.crowdControl.hasSuppression ||
      a.cap.crowdControl.hasPerimeterStun ||
      a.cap.crowdControl.hasWallStun
  );
  const fragileZeroPrioLanes = laners.filter(a => (lanePriorities[a.role] ?? 2) <= 1.5 && !a.cap.utility.inflatedResistancesTank);

  const jg = allySquad.find(a => a.role === 'JUNGLE');
  const enemyJg = enemySquad.find(e => e.role === 'JUNGLE');

  const hasReliableSetup = (p: EvaluatedParticipant) =>
    Boolean(
      p.cap.crowdControl.hasPointAndClickCC ||
      p.cap.crowdControl.hasKnockup ||
      p.cap.crowdControl.hasHook ||
      p.cap.crowdControl.hasSuppression ||
      p.cap.crowdControl.hasPerimeterStun ||
      p.cap.offensive.hasAOEInitiation
    );

  let junglerArchetype: JungleLaneDependencyAnalysis['junglerArchetype'] = 'UNRESOLVED';
  const isPassiveEnchanterJg = Boolean(
    jg &&
    jg.cap.utility.hasEnchanterSteroid &&
    ratingToLevel(jg.prof?.earlyPower) <= 1 &&
    !jg.cap.offensive.isAutoAttackReliant
  );
  if (jg && !isPassiveEnchanterJg) {
    const earlyLv = ratingToLevel(jg.prof?.earlyPower);
    const scalingLv = ratingToLevel(jg.prof?.scaling);
    const jgSetup = hasReliableSetup(jg);
    if (!jgSetup && (jg.cap.damageProfile.primaryStyle === 'MAGIC' || !jg.cap.isMelee || jg.prof?.scaling === 'HIGH' || jg.prof?.scaling === 'VERY_HIGH')) {
      junglerArchetype = earlyLv >= 3 ? 'NO_CC_CARRY_GANKER' : (earlyLv <= 1 || (scalingLv >= 4 && earlyLv <= 2)) ? 'FARM_SCALER' : 'NO_CC_CARRY_GANKER';
    } else if (earlyLv >= 3 && (ratingToLevel(jg.prof?.roamPressure) >= 3 || jg.cap.mobility.dashIntensity === 'HIGH')) {
      junglerArchetype = 'INVADE_SKIRMISHER';
    } else if (earlyLv <= 1 || (scalingLv >= 4 && earlyLv <= 2)) {
      junglerArchetype = 'FARM_SCALER';
    } else if (jgSetup) {
      junglerArchetype = 'CC_SETUP_ENABLER';
    }
  }

  const enemyIsAggressiveInvader = Boolean(
    enemyJg &&
    ratingToLevel(enemyJg.prof?.earlyPower) >= 3 &&
    (ratingToLevel(enemyJg.prof?.roamPressure) >= 3 || enemyJg.cap.mobility.dashIntensity === 'HIGH' || enemyJg.cap.isMelee)
  );

  const enemyStrongPrioCount = enemySquad.filter(e => {
    if (e.role === 'JUNGLE') return false;
    const myOpp = allySquad.find(a => a.role === e.role && a.roleConfirmed);
    return deriveEffectiveLanePriority(e, myOpp) >= 2.65;
  }).length;

  const synergyNotes: string[] = [];
  const frictionNotes: string[] = [];
  const events: SystemicLedgerDelta[] = [];

  const midPrio = lanePriorities['MID'] ?? 0;
  const topPrio = lanePriorities['TOP'] ?? 0;
  const adjacentEscortCount = (midPrio >= 2.65 ? 1 : 0) + (topPrio >= 2.65 ? 1 : 0) + ((lanePriorities['ADC'] ?? 0) >= 2.65 || (lanePriorities['SUPPORT'] ?? 0) >= 2.65 ? 1 : 0);

  if (jg && laners.length >= 1) {
    if (isPassiveEnchanterJg) {
      if (strongPrioLanes.length >= 2 && enemySquad.some(e => ratingToLevel(e.prof?.latePower) >= 4)) {
        const msg = `${jg.championId} cede presión de invasión temprana y permite que las líneas escaladoras rivales superen el early sin castigo pese a la prioridad de ${strongPrioLanes.join(' y ')}.`;
        frictionNotes.push(msg);
        events.push({
          id: `JG_PASSIVE_SURRENDERS_PRIO_WINDOW_${jg.championId}`,
          description: msg,
          shift: -2.5,
          champions: [jg.championId, laners[0].championId],
        });
      }
    } else if (junglerArchetype === 'NO_CC_CARRY_GANKER') {
      if ((setupCCLanes.length >= 2 && strongPrioLanes.length >= 1) || (setupCCLanes.length >= 1 && strongPrioLanes.length >= 2 && midPrio >= 2.4)) {
        const msg = `${jg.championId} (jungla sin CC duro propio) encuentra preparación confiable en ${setupCCLanes.map(l => l.championId).join(' y ')} con prioridad para forzar jugadas.`;
        synergyNotes.push(msg);
        events.push({
          id: `JG_NO_CC_WITH_SETUP_${jg.championId}_${setupCCLanes[0].championId}`,
          description: msg,
          shift: 2.0,
          champions: [jg.championId, setupCCLanes[0].championId],
        });
      } else if (laners.length >= 2 && setupCCLanes.length === 0) {
        const msg = `${jg.championId} carece de CC duro propio para ganks y ninguna línea confirmada (${laners.map(l => l.championId).join(', ')}) aporta iniciación/CC confiable para habilitarlo.`;
        frictionNotes.push(msg);
        events.push({
          id: `JG_NO_CC_NO_LANE_SETUP_${jg.championId}_${laners[0].championId}`,
          description: msg,
          shift: laners.length >= 3 ? -3.0 : -2.0,
          champions: [jg.championId, ...laners.slice(0, 2).map(l => l.championId)],
        });
      }
    } else if (junglerArchetype === 'INVADE_SKIRMISHER') {
      if (strongPrioLanes.length >= 2 && midPrio >= 2.4) {
        const msg = `${jg.championId} capitaliza prioridad real en MID y ${strongPrioLanes.filter(r => r !== 'MID').join(' / ') || 'carril adyacente'} para invadir jungla y dominar cangrejos/objetivos.`;
        synergyNotes.push(msg);
        events.push({
          id: `JG_INVADE_SUPPORTED_BY_PRIO_${jg.championId}_${strongPrioLanes.join('_')}`,
          description: msg,
          shift: 2.5,
          champions: [jg.championId, ...laners.slice(0, 2).map(l => l.championId)],
        });
      } else if (laners.length >= 2 && adjacentEscortCount === 0 && (fragileZeroPrioLanes.length >= 2 || enemyStrongPrioCount >= 2)) {
        const msg = `${jg.championId} necesita pelear río/invasiones temprano, pero MID y líneas adyacentes (${laners.map(l => l.championId).join(', ')}) ceden empuje y rotación al rival.`;
        frictionNotes.push(msg);
        events.push({
          id: `JG_INVADE_NO_LANE_PRIO_${jg.championId}_${laners[0].championId}`,
          description: msg,
          shift: -2.5,
          champions: [jg.championId, ...laners.slice(0, 2).map(l => l.championId)],
        });
      }
    } else if (junglerArchetype === 'FARM_SCALER') {
      const topSideExposed = fragileZeroPrioLanes.length >= 2 && midPrio <= 1.6 && topPrio <= 1.6;
      if (enemyIsAggressiveInvader && (strongPrioLanes.length === 0 || topSideExposed) && laners.length >= 2) {
        const isGreedyTrio = fragileZeroPrioLanes.length >= 2;
        const msg = isGreedyTrio
          ? `${jg.championId} y múltiples líneas pasivas (${fragileZeroPrioLanes.map(l => l.championId).join(', ')}) ceden el mapa temprano frente a ${enemyJg?.championId || 'la jungla rival'}.`
          : `${jg.championId} es vulnerable a invasiones tempranas de ${enemyJg?.championId || 'la jungla rival'} sin prioridad en líneas para asistirlo.`;
        frictionNotes.push(msg);
        events.push({
          id: `JG_SCALER_EXPOSED_NO_PRIO_${jg.championId}`,
          description: msg,
          shift: isGreedyTrio ? -3.0 : -2.5,
          champions: [jg.championId, laners[0].championId],
        });
      } else if (!enemyJg && enemySquad.length < 5 && strongPrioLanes.length === 0 && fragileZeroPrioLanes.length >= 2 && laners.length >= 2) {
        const msg = `Riesgo condicional: ${jg.championId} junto a líneas sin empuje (${fragileZeroPrioLanes.map(l => l.championId).join(', ')}) quedaría expuesto si el jungla rival aún abierto elige invadir temprano.`;
        frictionNotes.push(msg);
        events.push({
          id: `JG_GREEDY_TRIO_EXPOSED_EARLY_${jg.championId}`,
          description: msg,
          shift: -1.5,
          champions: [jg.championId, fragileZeroPrioLanes[0].championId],
        });
      } else if (strongPrioLanes.length >= 2) {
        const msg = `La prioridad de ${strongPrioLanes.join(' y ')} protege el ritmo de limpieza y escalado de ${jg.championId}.`;
        synergyNotes.push(msg);
        events.push({
          id: `JG_SCALER_PROTECTED_BY_PRIO_${jg.championId}`,
          description: msg,
          shift: 1.5,
          champions: [jg.championId, laners[0].championId],
        });
      }
    } else if (junglerArchetype === 'CC_SETUP_ENABLER') {
      if (fragileZeroPrioLanes.length >= 1 && laners.length >= 2) {
        const msg = `${jg.championId} aporta control confiable y cobertura de contragank para estabilizar la línea vulnerable de ${fragileZeroPrioLanes[0].championId}.`;
        synergyNotes.push(msg);
        events.push({
          id: `JG_ENABLER_STABILIZES_LANE_${jg.championId}_${fragileZeroPrioLanes[0].championId}`,
          description: msg,
          shift: 1.5,
          champions: [jg.championId, fragileZeroPrioLanes[0].championId],
        });
      }
    }
    // TOP-JG-MID 2v2/3v3 skirmish + CC handoff + mixed threat profile
    const topOrMid = allySquad.filter(a => a.role === 'TOP' || a.role === 'MID');
    const jgHasCC = hasReliableSetup(jg);
    const soloChainCC = topOrMid.filter(l => hasReliableSetup(l));
    const jgSkirmishStrong = ratingToLevel(jg.prof?.earlyPower) >= 3 || ratingToLevel(jg.prof?.midPower) >= 3;
    const soloSkirmishStrong = topOrMid.filter(l => ratingToLevel(l.prof?.earlyPower) >= 3 || ratingToLevel(l.prof?.midPower) >= 3);
    const mixedTopJgMidDamage =
      topOrMid.some(l => l.damageType !== jg.damageType && (l.damageType === 'PHYSICAL' || l.damageType === 'MAGIC'));

    if (soloChainCC.length >= 1 && (jgHasCC || jgSkirmishStrong) && soloSkirmishStrong.length >= 1 && mixedTopJgMidDamage) {
      const anchorSolo = soloChainCC[0];
      const msg = `Núcleo superior ${anchorSolo.championId} (${anchorSolo.role}) + ${jg.championId} (JG) encadena CC, daño mixto y fuerza de escaramuza 2v2/3v3 en río y larvas.`;
      synergyNotes.push(msg);
      events.push({
        id: `TOP_JG_MID_SKIRMISH_CC_CHAIN_${jg.championId}_${anchorSolo.championId}`,
        description: msg,
        shift: soloChainCC.length >= 2 && topOrMid.length >= 2 ? 2.2 : 1.5,
        champions: [jg.championId, ...topOrMid.slice(0, 2).map(l => l.championId)],
      });
    }
  }

  // Neutral Objective Control (Dragon / Baron): sustained epic DPS paired with pit/zone/frontline control
  const objSustainedDps = allySquad.filter(
    a => !a.cap.isMelee && (a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry)
      || a.cap.offensive.hasPercentMaxHp
      || (a.role === 'JUNGLE' && (a.cap.offensive.isAutoAttackReliant || a.cap.offensive.hasPercentMaxHp))
  );
  const objPitControl = allySquad.filter(
    a => a.cap.utility.createsTerrain || a.cap.crowdControl.createsAntiDashZone || a.cap.crowdControl.hasGrounding || a.cap.utility.inflatedResistancesTank
  );
  if (allySquad.length >= 3 && objSustainedDps.length >= 1 && objPitControl.length >= 1) {
    const dpsChamp = objSustainedDps[0];
    const ctrlChamp = objPitControl.find(c => c.championId !== dpsChamp.championId);
    if (ctrlChamp) {
      const msg = `Control de objetivos épicos (Dragón/Barón): ${ctrlChamp.championId} asegura el foso mientras ${dpsChamp.championId} aporta DPS sostenido para derretir objetivos.`;
      synergyNotes.push(msg);
      events.push({
        id: `OBJECTIVE_PIT_CONTROL_DPS_${ctrlChamp.championId}_${dpsChamp.championId}`,
        description: msg,
        shift: objSustainedDps.length >= 2 ? 1.8 : 1.2,
        champions: [ctrlChamp.championId, dpsChamp.championId],
      });
    }
  }

  const summary =
    frictionNotes[0] ||
    synergyNotes[0] ||
    (jg
      ? `${jg.championId} con ${strongPrioLanes.length} línea(s) de prioridad y ${setupCCLanes.length} línea(s) con setup de CC.`
      : `Sin jungla asignado aún; ${strongPrioLanes.length} línea(s) con prioridad temprana.`);

  return {
    junglerArchetype,
    lanePriorities,
    strongPrioLanes,
    setupCCCount: setupCCLanes.length,
    synergyNotes,
    frictionNotes,
    summary,
    events,
  };
}


