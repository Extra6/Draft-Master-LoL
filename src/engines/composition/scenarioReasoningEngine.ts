/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TeamSystemProfile, PlanViability } from '../../utils/compositionValueTypes';
import { DEFAULT_CAPABILITIES } from '../../utils/championCapabilities';
import { isMajorTrueDamageThreat } from './compInteractionEngine';
import { getAbilityMobilityGuardProfile } from '../interactions';

export type TacticalScenarioId =
  | 'FRONT_TO_BACK_TEAMFIGHT'
  | 'EXTENDED_FIGHT'
  | 'BURST_TEAMFIGHT'
  | 'POKE_AND_SIEGE'
  | 'PICK_AND_VISION'
  | 'BACKLINE_DIVE_FLANK'
  | 'COUNTERENGAGE_DISENGAGE'
  | 'NEUTRAL_OBJECTIVES_SETUP'
  | 'SIDE_LANE_1_3_1'
  | 'WAVE_AND_LANE_PRIO'
  | 'LATE_SCALING_TRANSITION'
  | 'PLAYING_FROM_BEHIND'
  | 'CLOSING_FROM_AHEAD';

export interface ScenarioAssessment {
  scenarioId: TacticalScenarioId;
  titleEs: string;
  relevance: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  blueScore: number;
  redScore: number;
  advantagedSide: 'BLUE' | 'RED' | 'EVEN';
  rationale: string;
  keyConditions: string[];
  conflictNote?: string;
}

export interface ScenarioMatrixResult {
  scenarios: ScenarioAssessment[];
  decisiveScenarios: TacticalScenarioId[];
  tacticalConflicts: string[];
  summaryEs: string;
  dataSufficiency?: 'LOW' | 'MEDIUM' | 'HIGH';
  missingProfileCount?: number;
}

export interface ConcreteCoachingPlan {
  side: 'BLUE' | 'RED';
  earlyLanePriority: string[];
  objectiveControl: string[];
  waveManagement: string[];
  positioningAndSpacing: string[];
  fightTiming: string[];
  cooldownsToWatchOrBait: string[];
  priorityTargetsToEliminate: string[];
  priorityAlliesToProtect: string[];
  fallbackPlanIfBehind: string;
  howToDisruptEnemyPlan: string;
}

function clamp100(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

interface SideFeatureVector {
  size: number;
  unknownProfiles: number;
  pureTanks: string[];
  frontliners: string[];
  reliableEngagers: string[];
  dashEngagers: string[];
  nonDashEngagers: string[];
  antiDashPeelers: string[];
  hardDisengagePeelers: string[];
  disengagePeelers: string[];
  backlineDivers: string[];
  dashDependentDivers: string[];
  artilleryPokers: string[];
  sustainedDpsCarries: string[];
  tankMelters: string[];
  aoeBursters: string[];
  waveclearers: string[];
  rangedWaveclearers: string[];
  earlyPrioPicks: string[];
  lateScalers: string[];
  sideDuelists: string[];
  pickMakers: string[];
  fragileBackliners: string[];
  rescueOrShielders: string[];
}

function extractFeatures(profile: TeamSystemProfile): SideFeatureVector {
  const vec: SideFeatureVector = {
    size: profile.participants.length,
    unknownProfiles: 0,
    pureTanks: [],
    frontliners: [],
    reliableEngagers: [],
    dashEngagers: [],
    nonDashEngagers: [],
    antiDashPeelers: [],
    hardDisengagePeelers: [],
    disengagePeelers: [],
    backlineDivers: [],
    dashDependentDivers: [],
    artilleryPokers: [],
    sustainedDpsCarries: [],
    tankMelters: [],
    aoeBursters: [],
    waveclearers: [],
    rangedWaveclearers: [],
    earlyPrioPicks: [],
    lateScalers: [],
    sideDuelists: [],
    pickMakers: [],
    fragileBackliners: [],
    rescueOrShielders: [],
  };

  for (const p of profile.participants) {
    const cap = profile.capabilities.get(p.championId);
    const lane = profile.laneProfiles.get(p.championId);
    if (!cap || cap === DEFAULT_CAPABILITIES || !lane || lane.profileStatus === 'UNKNOWN') {
      vec.unknownProfiles++;
    }
    if (!cap) continue;

    const isSlowDefensiveWarden =
      cap.mobility.dashIntensity === 'LOW' &&
      !cap.offensive.hasAOEInitiation &&
      !cap.crowdControl.hasPointAndClickCC &&
      !cap.crowdControl.hasHook &&
      (cap.defensive.hasAllyRescue || cap.crowdControl.createsAntiDashZone);

    const isMeleeFrontliner =
      cap.isMelee &&
      !cap.utility.lowMobilitySquishy &&
      (cap.utility.inflatedResistancesTank ||
        cap.offensive.hasPercentMaxHp ||
        cap.offensive.hasTrueDamage ||
        cap.offensive.hasDelayedExecute ||
        lane?.sideLanePressure === 'HIGH' ||
        lane?.sideLanePressure === 'VERY_HIGH');

    if (cap.utility.inflatedResistancesTank) {
      vec.pureTanks.push(p.championId);
    }
    if (cap.utility.inflatedResistancesTank || isMeleeFrontliner) {
      vec.frontliners.push(p.championId);
    }

    const isReliableEngager =
      !isSlowDefensiveWarden &&
      (
        cap.offensive.hasAOEInitiation ||
        cap.crowdControl.hasHook ||
        (cap.crowdControl.hasPointAndClickCC && (cap.mobility.hasDashes || cap.mobility.hasLinearCharge)) ||
        (cap.crowdControl.hasKnockup && (cap.mobility.hasDashes || cap.mobility.hasLinearCharge))
      );

    const mobGuard = getAbilityMobilityGuardProfile(p.championId);
    const hasFullUnstoppableMob = mobGuard.hasAllDashesUnstoppable || mobGuard.hasSustainedCCImmunity;

    if (isReliableEngager) {
      vec.reliableEngagers.push(p.championId);
      const bypassesAntiDash =
        cap.mobility.hasBlinks ||
        hasFullUnstoppableMob ||
        cap.crowdControl.hasHook ||
        (!cap.mobility.hasDashes && !cap.mobility.hasLinearCharge);
      if (bypassesAntiDash) {
        vec.nonDashEngagers.push(p.championId);
      } else {
        vec.dashEngagers.push(p.championId);
      }
    }

    if (cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding) {
      vec.antiDashPeelers.push(p.championId);
    }

    if (cap.crowdControl.hasDisengagePeel || cap.defensive.hasAllyRescue) {
      vec.hardDisengagePeelers.push(p.championId);
    }

    if (cap.crowdControl.hasDisengagePeel || cap.crowdControl.createsAntiDashZone || cap.defensive.hasAllyRescue) {
      vec.disengagePeelers.push(p.championId);
    }

    if (
      (cap.mobility.dashIntensity === 'HIGH' || cap.mobility.hasBlinks || cap.defensive.hasUntargetability) &&
      !cap.utility.inflatedResistancesTank &&
      p.role !== 'SUPPORT'
    ) {
      vec.backlineDivers.push(p.championId);
      if ((cap.mobility.hasDashes || cap.mobility.hasLinearCharge) && !cap.mobility.hasBlinks && !hasFullUnstoppableMob) {
        vec.dashDependentDivers.push(p.championId);
      }
    }

    const hasArtilleryOrPoke = !cap.isMelee && (cap.attackRange >= 575 || lane?.poke === 'HIGH' || lane?.poke === 'VERY_HIGH');
    if (hasArtilleryOrPoke) {
      vec.artilleryPokers.push(p.championId);
    }

    if (
      !cap.isMelee &&
      cap.offensive.isAutoAttackReliant &&
      (cap.attackRange >= 525 ||
        (cap.attackRange >= 500 &&
          (lane?.latePower === 'HIGH' || lane?.latePower === 'VERY_HIGH' || lane?.scaling === 'HIGH' || lane?.scaling === 'VERY_HIGH')))
    ) {
      vec.sustainedDpsCarries.push(p.championId);
    }

    if (
      isMajorTrueDamageThreat(cap) ||
      (cap.offensive.hasPercentMaxHp &&
        !(cap.isMelee && cap.offensive.hasDelayedExecute && !cap.offensive.isAutoAttackReliant) &&
        (lane?.latePower !== 'LOW' || cap.offensive.isAutoAttackReliant)) ||
      (cap.offensive.hasResistanceSteal && lane?.latePower !== 'LOW') ||
      (cap.damageProfile.primaryStyle === 'MIXED' && cap.offensive.isOnHitHypercarry && cap.offensive.isAutoAttackReliant)
    ) {
      vec.tankMelters.push(p.championId);
    }

    if (cap.offensive.hasAOEInitiation || (hasArtilleryOrPoke && cap.damageProfile.primaryStyle === 'MAGIC')) {
      vec.aoeBursters.push(p.championId);
    }

    if (lane?.waveclear === 'HIGH' || lane?.waveclear === 'VERY_HIGH') {
      vec.waveclearers.push(p.championId);
      if (!cap.isMelee) {
        vec.rangedWaveclearers.push(p.championId);
      }
    }

    if (lane?.earlyPower === 'HIGH' || lane?.earlyPower === 'VERY_HIGH') {
      vec.earlyPrioPicks.push(p.championId);
    }

    if (
      lane?.latePower === 'HIGH' ||
      lane?.latePower === 'VERY_HIGH' ||
      (cap.offensive.isOnHitHypercarry && lane?.latePower !== 'LOW')
    ) {
      vec.lateScalers.push(p.championId);
    }

    if ((isMeleeFrontliner || cap.mobility.dashIntensity === 'HIGH') && (p.role === 'TOP' || p.role === 'MID') && cap.isMelee) {
      vec.sideDuelists.push(p.championId);
    }

    if (
      cap.crowdControl.hasHook ||
      cap.crowdControl.hasPointAndClickCC ||
      cap.crowdControl.hasSuppression ||
      cap.crowdControl.hasPerimeterStun ||
      cap.offensive.hasAOEInitiation ||
      cap.offensive.hasMajorProjectileUlt
    ) {
      vec.pickMakers.push(p.championId);
    }

    if (!cap.isMelee && !cap.utility.inflatedResistancesTank && cap.mobility.dashIntensity !== 'HIGH') {
      vec.fragileBackliners.push(p.championId);
    }

    if (cap.defensive.hasAllyRescue || cap.utility.hasEnchanterSteroid) {
      vec.rescueOrShielders.push(p.championId);
    }
  }

  return vec;
}

/**
 * Evaluates a draft matchup across 13 concrete game scenarios using strictly
 * general kit capabilities and lane profiles (zero champion hardcodes).
 */
export function buildScenarioMatrix(
  blueProfile: TeamSystemProfile,
  redProfile: TeamSystemProfile,
  _bluePlans?: PlanViability[],
  _redPlans?: PlanViability[]
): ScenarioMatrixResult {
  const b = extractFeatures(blueProfile);
  const r = extractFeatures(redProfile);

  const missingProfileCount = b.unknownProfiles + r.unknownProfiles;
  const dataSufficiency: ScenarioMatrixResult['dataSufficiency'] =
    missingProfileCount >= 2 || b.size < 3 || r.size < 3
      ? 'LOW'
      : missingProfileCount === 1 || b.size < 5 || r.size < 5
      ? 'MEDIUM'
      : 'HIGH';

  const scenarios: ScenarioAssessment[] = [];
  const tacticalConflicts: string[] = [];

  const advantageThreshold = dataSufficiency === 'LOW' ? 11 : 7;

  const pushScenario = (
    scenarioId: TacticalScenarioId,
    titleEs: string,
    blueRaw: number,
    redRaw: number,
    relevance: ScenarioAssessment['relevance'],
    rationale: string,
    keyConditions: string[],
    conflictNote?: string
  ) => {
    const calibrate = (raw: number) =>
      dataSufficiency === 'LOW' ? clamp100(50 + (raw - 50) * 0.55) : clamp100(raw);
    const blueScore = calibrate(blueRaw);
    const redScore = calibrate(redRaw);
    const diff = blueScore - redScore;
    const advantagedSide: ScenarioAssessment['advantagedSide'] =
      diff >= advantageThreshold ? 'BLUE' : diff <= -advantageThreshold ? 'RED' : 'EVEN';
    if (conflictNote) tacticalConflicts.push(conflictNote);
    scenarios.push({
      scenarioId,
      titleEs,
      relevance,
      blueScore,
      redScore,
      advantagedSide,
      rationale,
      keyConditions,
      conflictNote,
    });
  };

  // 1. FRONT_TO_BACK_TEAMFIGHT: requires BOTH frontline durability AND sustained DPS
  const scoreFrontToBack = (self: SideFeatureVector, opp: SideFeatureVector) => {
    const hasFront = self.frontliners.length > 0;
    const hasDps = self.sustainedDpsCarries.length > 0;
    const missingPairPenalty = !hasFront && !hasDps ? -14 : !hasFront || !hasDps ? -9 : 0;
    const frontlinePart = hasDps
      ? Math.min(2, self.pureTanks.length) * 6 + Math.min(2, self.frontliners.length) * 6
      : Math.min(1, self.frontliners.length) * 5;
    const dpsPart = hasFront ? Math.min(2, self.sustainedDpsCarries.length) * 11 : Math.min(1, self.sustainedDpsCarries.length) * 6;
    const engagePart = Math.min(2, self.reliableEngagers.length) * 6;
    const shredBonus = self.tankMelters.length > 0 && opp.pureTanks.length > 0 ? 7 : self.tankMelters.length > 0 ? 3 : 0;
    const counterPenalty = opp.tankMelters.length * 5 + Math.min(2, opp.backlineDivers.length) * 4;
    return 44 + frontlinePart + dpsPart + engagePart + shredBonus + missingPairPenalty - counterPenalty;
  };
  pushScenario(
    'FRONT_TO_BACK_TEAMFIGHT',
    'Pelea frontal 5v5 ordenada',
    scoreFrontToBack(b, r),
    scoreFrontToBack(r, b),
    (b.frontliners.length > 0 && b.sustainedDpsCarries.length > 0) || (r.frontliners.length > 0 && r.sustainedDpsCarries.length > 0) ? 'HIGH' : 'MEDIUM',
    `Azul alinea ${b.frontliners.length} cuerpo(s) frontal(es) (${b.pureTanks.length} tanque(s) puro(s)) y ${b.sustainedDpsCarries.length} carry(s) de DPS; Rojo opone ${r.frontliners.length} frente (${r.pureTanks.length} tanque(s)) y ${r.sustainedDpsCarries.length} tirador(es) sostenido(s).`,
    [
      'La pelea frontal exige tanto primera línea que absorba como DPS sostenido para castigar la línea frontal rival.',
      'Conservar herramientas de penetración y peel si existen amenazas de inmersión en segundo tiempo.'
    ]
  );

  // 2. EXTENDED_FIGHT: sustained damage + frontline survival minus enemy anti-tank & rescue denial
  const scoreExtended = (self: SideFeatureVector, opp: SideFeatureVector) => {
    const core =
      (self.sustainedDpsCarries.length > 0 ? self.sustainedDpsCarries.length * 11 : -6) +
      Math.min(2, self.frontliners.length) * 7 +
      self.tankMelters.length * 6 +
      self.rescueOrShielders.length * 4;
    const counter = opp.tankMelters.length * 4 + (opp.rescueOrShielders.length > self.rescueOrShielders.length ? 3 : 0);
    return 44 + core - counter;
  };
  pushScenario(
    'EXTENDED_FIGHT',
    'Combate prolongado y desgaste sostenido',
    scoreExtended(b, r),
    scoreExtended(r, b),
    b.sustainedDpsCarries.length > 0 || r.sustainedDpsCarries.length > 0 ? 'HIGH' : 'MEDIUM',
    `En intercambios largos pesan la persistencia de línea frontal, los cortatanques (${b.tankMelters.length} vs ${r.tankMelters.length}) y el sostén de carries.`,
    [
      'Evitar gastar las definitivas de control al vacío antes de que el combate quede comprometido.'
    ]
  );

  // 3. BURST_TEAMFIGHT: AoE burst requires setup/engage or pick delivery; penalized by rescue/disengage
  const scoreBurst = (self: SideFeatureVector, opp: SideFeatureVector) => {
    const setupCount = self.reliableEngagers.length + Math.min(1, self.pickMakers.length);
    const effectiveBursters = setupCount > 0 ? self.aoeBursters.length : Math.min(1, self.aoeBursters.length) * 0.5;
    const lackSetupPenalty = self.aoeBursters.length >= 2 && setupCount === 0 ? -8 : 0;
    return (
      44 +
      effectiveBursters * 10 +
      Math.min(2, self.reliableEngagers.length) * 7 +
      (self.backlineDivers.length > 0 ? 5 : 0) +
      lackSetupPenalty -
      opp.rescueOrShielders.length * 5 -
      Math.min(2, opp.hardDisengagePeelers.length) * 4
    );
  };
  pushScenario(
    'BURST_TEAMFIGHT',
    'Explosión coordinada en pelea grupal',
    scoreBurst(b, r),
    scoreBurst(r, b),
    b.aoeBursters.length >= 2 || r.aoeBursters.length >= 2 ? 'HIGH' : 'MEDIUM',
    `La ráfaga conjunta depende de disponer de iniciación fiable que entregue el daño en área antes de que entren escudos o desenganche rival.`,
    [
      'No agruparse en pasillos estrechos frente a habilidades de control en área.',
      'Forzar destellos o herramientas de salvación antes del combo principal.'
    ]
  );

  // 4. POKE_AND_SIEGE: GATED ON WAVECLEAR / PUSH PRIORITY + peel against enemy engage + enemy waveclear defense
  const scorePokeSiege = (self: SideFeatureVector, opp: SideFeatureVector) => {
    const hasPoke = self.artilleryPokers.length > 0;
    const hasWaveclear = self.waveclearers.length > 0;
    // Without waveclear, ranged pokers cannot pin enemy under turret cleanly
    const pokeContrib = hasWaveclear
      ? Math.min(3, self.artilleryPokers.length) * 12
      : Math.min(2, self.artilleryPokers.length) * 5;
    const missingWaveclearPenalty = self.artilleryPokers.length >= 2 && !hasWaveclear ? -14 : hasPoke && !hasWaveclear ? -7 : 0;
    const peelSupport = hasPoke && self.hardDisengagePeelers.length > 0 ? 5 : 0;
    const enemyAntiSiege =
      Math.min(2, opp.rangedWaveclearers.length) * 5 +
      Math.min(2, opp.nonDashEngagers.length) * 6 +
      Math.min(2, opp.dashEngagers.length) * 3;
    return 44 + pokeContrib + Math.min(2, self.waveclearers.length) * 5 + peelSupport + missingWaveclearPenalty - enemyAntiSiege;
  };
  const bSiegeNoWave = b.artilleryPokers.length >= 2 && b.waveclearers.length === 0;
  const rSiegeNoWave = r.artilleryPokers.length >= 2 && r.waveclearers.length === 0;
  const pokeRelevant = b.artilleryPokers.length >= 2 || r.artilleryPokers.length >= 2;
  const pokeConflict = bSiegeNoWave || rSiegeNoWave
    ? 'Restricción estructural de asedio: hay alcance largo, pero falta limpieza fiable de oleadas para fijar súbditos bajo torre rival y abrir ángulos reales de desgaste.'
    : r.artilleryPokers.length >= 2 && b.reliableEngagers.length >= 1
    ? 'Tensión táctica clave: el bando con asedio/desgaste debe limpiar oleadas y reducir vida antes del choque, mientras el bando con iniciación forzada necesita flanquear antes de desgastarse.'
    : undefined;
  pushScenario(
    'POKE_AND_SIEGE',
    'Asedio de torres y desgaste previo',
    scorePokeSiege(b, r),
    scorePokeSiege(r, b),
    pokeRelevant ? 'CRITICAL' : 'MEDIUM',
    `Azul suma ${b.artilleryPokers.length} fuente(s) de largo alcance y ${b.waveclearers.length} limpiador(es) de oleada frente a ${r.artilleryPokers.length} y ${r.waveclearers.length} en Rojo; sin prioridad de oleada no hay asedio sostenible.`,
    [
      'Asegurar empuje rápido de oleada central antes de intentar desgastar torretas.',
      'No entregar iniciaciones gratuitas al avanzar por rango de proyectiles.'
    ],
    pokeConflict
  );

  // 5. PICK_AND_VISION: requires pickMakers; discounted by enemy frontliners & rescue
  const scorePick = (self: SideFeatureVector, opp: SideFeatureVector) => {
    const hasPick = self.pickMakers.length > 0;
    const basePick = Math.min(3, self.pickMakers.length) * 10 + (hasPick ? Math.min(2, self.backlineDivers.length) * 5 : 2);
    const missingPickPenalty = !hasPick ? -6 : 0;
    const enemyDenial = opp.rescueOrShielders.length * 4 + Math.min(2, opp.pureTanks.length) * 3;
    return 44 + basePick + missingPickPenalty - enemyDenial;
  };
  pushScenario(
    'PICK_AND_VISION',
    'Cazadas y castigo en niebla de guerra',
    scorePick(b, r),
    scorePick(r, b),
    b.pickMakers.length >= 2 || r.pickMakers.length >= 2 ? 'HIGH' : 'MEDIUM',
    `Con ${b.pickMakers.length} herramientas de cazada en Azul y ${r.pickMakers.length} en Rojo, limpiar visión lateral castiga rotaciones aisladas.`,
    [
      'Cruzar el río acompañado por la línea frontal al disputar centinelas.'
    ]
  );

  // 6. BACKLINE_DIVE_FLANK: anti-dash discount ONLY applies against dash-dependent divers/engagers
  const scoreDive = (self: SideFeatureVector, opp: SideFeatureVector) => {
    const hasAccess = self.backlineDivers.length > 0 || self.reliableEngagers.length > 0;
    if (!hasAccess) {
      return 36;
    }
    const dashThreats = Math.max(self.dashDependentDivers.length, self.dashEngagers.length);
    const antiDashDiscount =
      dashThreats > 0 && opp.antiDashPeelers.length > 0
        ? Math.min(dashThreats, opp.antiDashPeelers.length) * 8
        : 0;
    const hardPeelDiscount = Math.min(2, opp.hardDisengagePeelers.length) * 5 + opp.rescueOrShielders.length * 4;
    return (
      42 +
      Math.min(3, self.backlineDivers.length) * 13 +
      (self.reliableEngagers.length > 0 ? 7 : 0) +
      (opp.fragileBackliners.length >= 2 ? 7 : 0) -
      antiDashDiscount -
      hardPeelDiscount
    );
  };
  const diveRelevant = b.backlineDivers.length > 0 || r.backlineDivers.length > 0;
  const diveConflict =
    (b.dashDependentDivers.length >= 1 && r.antiDashPeelers.length >= 1) ||
    (r.dashDependentDivers.length >= 1 && b.antiDashPeelers.length >= 1)
      ? 'Conflicto de acceso vs peel: la zona anti-dash solo bloquea dashes en su perímetro durante ~2s por enfriamiento; entrar en segundo tiempo o con blinks/inmunidad evade el corte.'
      : undefined;
  pushScenario(
    'BACKLINE_DIVE_FLANK',
    'Inmersión y flanqueo a retaguardia',
    scoreDive(b, r),
    scoreDive(r, b),
    diveRelevant ? 'CRITICAL' : 'LOW',
    `La amenaza de flanqueo sobre carries frágiles (${r.fragileBackliners.length} en Rojo, ${b.fragileBackliners.length} en Azul) depende de si las herramientas de peel cubren las rutas reales de acceso.`,
    [
      'Entrar en segundo tiempo o desde ángulos laterales tras forzar herramientas defensivas.',
      'Aprovechar Destello/blinks o aproximación en niebla fuera del perímetro anti-dash.'
    ],
    diveConflict
  );

  // 7. COUNTERENGAGE_DISENGAGE: anti-dash peel ONLY earns full points when opponent relies on dashes!
  const scoreCounterDisengage = (self: SideFeatureVector, opp: SideFeatureVector) => {
    const enemyDashVectors = opp.dashEngagers.length + opp.dashDependentDivers.length;
    const enemyTotalEngageVectors = opp.reliableEngagers.length + opp.backlineDivers.length;
    const effectiveAntiDash =
      enemyDashVectors > 0
        ? Math.min(self.antiDashPeelers.length, enemyDashVectors) * 8
        : 0;
    const effectiveHardDisengage =
      enemyTotalEngageVectors > 0
        ? Math.min(self.hardDisengagePeelers.length, Math.max(1, enemyTotalEngageVectors)) * 10
        : self.hardDisengagePeelers.length * 4;
    // Penalty if team relies ONLY on anti-dash zone while opponent engages via blinks/hooks/CC-immunity or outranges with poke
    const bypassedAntiDashPenalty =
      self.antiDashPeelers.length > 0 &&
      self.hardDisengagePeelers.length === 0 &&
      enemyDashVectors === 0 &&
      (opp.nonDashEngagers.length > 0 || opp.artilleryPokers.length >= 2)
        ? -8
        : 0;
    const multiVectorOverloadPenalty =
      enemyTotalEngageVectors >= 2 && self.disengagePeelers.length <= 1 ? -6 : 0;
    return 44 + effectiveHardDisengage + effectiveAntiDash + bypassedAntiDashPenalty + multiVectorOverloadPenalty;
  };
  const disengageConflict =
    (b.antiDashPeelers.length > 0 && b.hardDisengagePeelers.length === 0 && r.dashEngagers.length + r.dashDependentDivers.length === 0 && r.reliableEngagers.length + r.artilleryPokers.length > 0) ||
    (r.antiDashPeelers.length > 0 && r.hardDisengagePeelers.length === 0 && b.dashEngagers.length + b.dashDependentDivers.length === 0 && b.reliableEngagers.length + b.artilleryPokers.length > 0)
      ? 'Desenganche limitado: las zonas anti-dash no frenan iniciaciones por teletransporte, inmunidad a control, ganchos ni asedio a distancia.'
      : undefined;
  pushScenario(
    'COUNTERENGAGE_DISENGAGE',
    'Contrainiciación y desenganche defensivo',
    scoreCounterDisengage(b, r),
    scoreCounterDisengage(r, b),
    b.disengagePeelers.length > 0 || r.disengagePeelers.length > 0 ? 'HIGH' : 'LOW',
    `Azul aporta ${b.hardDisengagePeelers.length} peel general y ${b.antiDashPeelers.length} anti-dash frente a ${r.hardDisengagePeelers.length} y ${r.antiDashPeelers.length} en Rojo, ponderado según si la entrada rival depende realmente de dashes.`,
    [
      'Verificar si las herramientas defensivas frenan el vector real de entrada enemigo (dashes vs blinks/inmunidad/rango).'
    ],
    disengageConflict
  );

  // 8. NEUTRAL_OBJECTIVES_SETUP: requires wave prio or frontline zone anchor
  const scoreObjectives = (self: SideFeatureVector, opp: SideFeatureVector) => {
    const missingFrontPenalty = self.frontliners.length === 0 && self.reliableEngagers.length === 0 ? -7 : 0;
    const missingWavePenalty = self.waveclearers.length === 0 && self.earlyPrioPicks.length === 0 ? -6 : 0;
    return (
      44 +
      Math.min(2, self.frontliners.length) * 7 +
      Math.min(2, self.reliableEngagers.length) * 7 +
      Math.min(2, self.artilleryPokers.length) * 5 +
      Math.min(2, self.waveclearers.length) * 5 +
      missingFrontPenalty +
      missingWavePenalty -
      Math.min(2, opp.aoeBursters.length) * 3
    );
  };
  pushScenario(
    'NEUTRAL_OBJECTIVES_SETUP',
    'Disputa de objetivos neutrales en río',
    scoreObjectives(b, r),
    scoreObjectives(r, b),
    'HIGH',
    `Llegar 30s antes al foso exige limpiar carril central y sostener la boca del objetivo con primera línea o control de área.`,
    [
      'Empujar carril central antes de girar al río para negar visión gratuita.',
      'Mantener una ruta de flanqueo limpia para evitar encerronas en el foso.'
    ]
  );

  // 9. SIDE_LANE_1_3_1: requires side duelists AND waveclear in the 4/3-man core
  const scoreSideLane = (self: SideFeatureVector, opp: SideFeatureVector) => {
    const hasDuelist = self.sideDuelists.length > 0;
    const hasCoreHold = self.rangedWaveclearers.length > 0 || self.waveclearers.length >= 2 || self.hardDisengagePeelers.length > 0;
    const missingCorePenalty = hasDuelist && !hasCoreHold ? -8 : 0;
    const punishByHardEngage = opp.reliableEngagers.length >= 2 && self.waveclearers.length === 0 ? -6 : 0;
    return 44 + Math.min(2, self.sideDuelists.length) * 13 + (hasCoreHold && hasDuelist ? 6 : 0) + missingCorePenalty + punishByHardEngage;
  };
  const sideConflict =
    b.sideDuelists.length >= 2 && r.sideDuelists.length <= 1
      ? 'Presión asimétrica de carriles laterales: el equipo con duelistas móviles puede partir el mapa si el núcleo central sostiene la limpieza de oleada.'
      : undefined;
  pushScenario(
    'SIDE_LANE_1_3_1',
    'Presión en carriles laterales (1-3-1 / split)',
    scoreSideLane(b, r),
    scoreSideLane(r, b),
    b.sideDuelists.length >= 1 || r.sideDuelists.length >= 1 ? 'HIGH' : 'MEDIUM',
    `Azul cuenta con ${b.sideDuelists.length} duelista(s) lateral(es) frente a ${r.sideDuelists.length} en Rojo; dividir el mapa exige que el resto del equipo resista sin perder medio.`,
    [
      'Sincronizar el empuje lateral con limpieza segura en carril central para impedir iniciaciones 5v4.'
    ],
    sideConflict
  );

  // 10. WAVE_AND_LANE_PRIO
  const bWave = 44 + Math.min(3, b.waveclearers.length) * 9 + Math.min(3, b.earlyPrioPicks.length) * 6;
  const rWave = 44 + Math.min(3, r.waveclearers.length) * 9 + Math.min(3, r.earlyPrioPicks.length) * 6;
  pushScenario(
    'WAVE_AND_LANE_PRIO',
    'Limpieza de oleadas y prioridad de rotación',
    bWave,
    rWave,
    'HIGH',
    `La prioridad de oleada y fuerza temprana en carriles define quién rota primero a objetivos de río y asegura control territorial.`,
    [
      'Cuando se pierde limpieza de oleada, evitar escaramuzas en río con oleadas bajo torre.'
    ]
  );

  // 11. LATE_SCALING_TRANSITION: gated by defensive stabilization against heavy early snowball
  const scoreLateScaling = (self: SideFeatureVector, opp: SideFeatureVector) => {
    const oppEarlySnowball = opp.earlyPrioPicks.length + Math.min(1, opp.reliableEngagers.length);
    const selfStallTools = self.waveclearers.length + self.hardDisengagePeelers.length;
    const vulnerabilityPenalty = oppEarlySnowball >= 3 && selfStallTools === 0 ? -9 : 0;
    const shredEdge = self.tankMelters.length > 0 && opp.pureTanks.length > 0 ? 5 : 0;
    return 44 + Math.min(3, self.lateScalers.length) * 10 + Math.min(2, self.sustainedDpsCarries.length) * 5 + shredEdge + vulnerabilityPenalty;
  };
  pushScenario(
    'LATE_SCALING_TRANSITION',
    'Escalamiento a juego tardío (3+ ítems)',
    scoreLateScaling(b, r),
    scoreLateScaling(r, b),
    'MEDIUM',
    `Azul suma ${b.lateScalers.length} perfil(es) de escalado tardío frente a ${r.lateScalers.length} en Rojo, ponderado por su capacidad de estabilizar oleadas hasta completar 3 objetos.`,
    [
      'Garantizar penetración defensiva (Últimas Palabras / Bastón del Vacío) antes del cuarto objeto si hay doble línea frontal.'
    ]
  );

  // 12. PLAYING_FROM_BEHIND: requires ranged/safe waveclear or pick tools; pure melee without clear struggles
  const scoreBehind = (self: SideFeatureVector) => {
    const safeClear = Math.min(2, self.rangedWaveclearers.length) * 9 + Math.min(2, self.waveclearers.length - self.rangedWaveclearers.length) * 4;
    const noWavePenalty = self.waveclearers.length === 0 ? -9 : 0;
    return 44 + safeClear + Math.min(2, self.pickMakers.length) * 8 + Math.min(2, self.hardDisengagePeelers.length) * 5 + noWavePenalty;
  };
  pushScenario(
    'PLAYING_FROM_BEHIND',
    'Juego en desventaja y defensa de base',
    scoreBehind(b),
    scoreBehind(r),
    'MEDIUM',
    `En déficit de oro, la limpieza segura de oleadas a distancia (${b.rangedWaveclearers.length} vs ${r.rangedWaveclearers.length}) y las cazadas definen la capacidad de estirar la partida.`,
    [
      'Buscar cazadas 3v2 o castigar empujes laterales sin visión antes de conceder objetivos.'
    ]
  );

  // 13. CLOSING_FROM_AHEAD: requires turret DPS/poke + engage or waveclear to break base
  const scoreClosing = (self: SideFeatureVector, opp: SideFeatureVector) => {
    const hasSiegeOrDps = self.artilleryPokers.length > 0 || self.sustainedDpsCarries.length > 0;
    const missingPushPenalty = !hasSiegeOrDps || self.waveclearers.length === 0 ? -7 : 0;
    return (
      44 +
      Math.min(2, self.artilleryPokers.length) * 8 +
      Math.min(2, self.reliableEngagers.length) * 7 +
      Math.min(2, self.sustainedDpsCarries.length) * 6 +
      missingPushPenalty -
      Math.min(2, opp.rangedWaveclearers.length) * 4
    );
  };
  pushScenario(
    'CLOSING_FROM_AHEAD',
    'Cierre de partida con ventaja',
    scoreClosing(b, r),
    scoreClosing(r, b),
    'MEDIUM',
    `Cerrar una ventaja exige derribar estructuras con rango/DPS sostenido o forzar el Barón frente a la limpieza defensiva rival.`,
    [
      'No forzar bajo inhibidores enemigos mientras herramientas de desenganche o limpieza sigan activas.'
    ]
  );

  const decisiveThreshold = dataSufficiency === 'LOW' ? 18 : 12;
  const decisiveScenarios =
    dataSufficiency === 'LOW'
      ? []
      : scenarios
          .filter(s => s.relevance === 'CRITICAL' || Math.abs(s.blueScore - s.redScore) >= decisiveThreshold)
          .slice(0, 5)
          .map(s => s.scenarioId);

  const blueFavoredCount = scenarios.filter(s => s.advantagedSide === 'BLUE').length;
  const redFavoredCount = scenarios.filter(s => s.advantagedSide === 'RED').length;
  const uncertaintySuffix =
    dataSufficiency === 'LOW'
      ? ` Cobertura de datos reducida (draft incompleto o ${missingProfileCount} perfil(es) sin ficha completa): conclusiones sujetas a confirmación.`
      : '';
  const summaryEs =
    `Matriz multi-escenario (${scenarios.length} contextos): Azul lidera en ${blueFavoredCount} escenarios, Rojo en ${redFavoredCount} y ${scenarios.length - blueFavoredCount - redFavoredCount} resultan parejos. La partida se decide en ${decisiveScenarios.length > 0 ? decisiveScenarios.join(', ') : 'ejecución posicional'}.${uncertaintySuffix}`;

  return {
    scenarios,
    decisiveScenarios,
    tacticalConflicts,
    summaryEs,
    dataSufficiency,
    missingProfileCount,
  };
}

/**
 * Generates an actionable, non-generic tactical execution plan for a side
 * derived dynamically from squad capabilities and opponent threats.
 */
export function buildConcreteCoachingPlan(
  side: 'BLUE' | 'RED',
  allyProfile: TeamSystemProfile,
  enemyProfile: TeamSystemProfile,
  allyPlans?: PlanViability[],
  enemyPlans?: PlanViability[]
): ConcreteCoachingPlan {
  const ally = extractFeatures(allyProfile);
  const enemy = extractFeatures(enemyProfile);

  const earlyLanePriority: string[] = [];
  if (ally.earlyPrioPicks.length > 0 || ally.waveclearers.length > 0) {
    earlyLanePriority.push(
      `Usar la ventaja temprana de oleada en ${ally.waveclearers.slice(0, 2).join(' y ') || ally.earlyPrioPicks.slice(0, 2).join(' y ')} para acompañar rotaciones del jungla al primer cangrejo y larvas.`
    );
  } else {
    earlyLanePriority.push(
      'Priorizar empuje controlado en carriles sin prioridad natural, evitando intercambios prolongados antes del primer respaldo.'
    );
  }
  if (enemy.earlyPrioPicks.length > 0) {
    earlyLanePriority.push(
      `Respetar los picos tempranos rivales (${enemy.earlyPrioPicks.slice(0, 2).join(', ')}) evitando peleas 2v2/3v3 con oleadas empujando en contra.`
    );
  }

  const objectiveControl: string[] = [
    enemy.artilleryPokers.length >= 2
      ? 'Llegar 30s antes al objetivo para cortar pasillos laterales y evitar recibir asedio prolongado en la entrada del foso.'
      : 'Asegurar el empuje del carril central antes de comenzar Dragón o Barón para negar flancos sin costo.',
    ally.reliableEngagers.length > 0
      ? `Sincronizar la entrada de ${ally.reliableEngagers[0]} con el control de visión previo en el río antes de comprometer el castigo al monstruo neutral.`
      : 'Usar control de zona y desgaste previo sobre la primera línea enemiga para forzar su retroceso antes de asegurar el objetivo.'
  ];

  const waveManagement: string[] = [
    ally.sideDuelists.length > 0
      ? `Asignar presión lateral escalonada a ${ally.sideDuelists.slice(0, 2).join(' / ')} antes de que aparezcan objetivos mayores, forzando rotaciones partidas del rival.`
      : 'Mantener oleadas laterales empujadas hasta medio mapa antes de agruparse para impedir pérdidas gratuitas de torres.',
    enemy.artilleryPokers.length > 0
      ? 'No dejar oleadas acumuladas frente a torretas propias contra proyectiles de largo alcance; limpiarlas en primer impacto.'
      : 'Congelar o ralentizar oleadas cuando el rival carezca de alcance seguro para castigar el farmeo.'
  ];

  const positioningAndSpacing: string[] = [
    enemy.backlineDivers.length > 0
      ? `Escalonar a los carries (${ally.fragileBackliners.join(', ') || 'retaguardia'}) lejos de muros sin visión para impedir flanqueos directos de ${enemy.backlineDivers.join(', ')}.`
      : 'Mantener un triángulo claro entre línea frontal, control de zona y DPS principal para optimizar daño continuo.',
    enemy.aoeBursters.length > 0
      ? 'Evitar agrupar a los carries en línea recta dentro de pasillos estrechos frente a definitivas de área.'
      : 'Sostener distancia máxima de ataque efectivo frente a campeones de cuerpo a cuerpo sin movilidad larga.'
  ];

  const fightTiming: string[] = [
    enemy.antiDashPeelers.length > 0 && ally.backlineDivers.length > 0
      ? `No comprometer todas las entradas simultáneamente sobre el perímetro anti-dash de ${enemy.antiDashPeelers.join(', ')}; cebar su activación (~2s) con primera línea o entrar en segundo tiempo desde flancos.`
      : ally.reliableEngagers.length > 0
      ? `Buscar peleas con todas las definitivas disponibles y oleadas favorables para maximizar la iniciación de ${ally.reliableEngagers[0]}.`
      : 'Estirar los choques en campo abierto para permitir que el daño sostenido o desgaste acumule ventaja antes de definir.'
  ];

  const cooldownsToWatchOrBait: string[] = [];
  for (const p of enemyProfile.participants) {
    const cap = enemyProfile.capabilities.get(p.championId);
    if (!cap) continue;
    if (cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding) {
      cooldownsToWatchOrBait.push(`${p.championId}: perímetro anti-dash (corta dashes en rango corto durante ~2s, vulnerabilidad en CD y flancos).`);
    } else if (cap.defensive.hasSpellShield || cap.defensive.hasInvulnerability || cap.defensive.hasCCImmunity) {
      cooldownsToWatchOrBait.push(`${p.championId}: inmunidad/escudo defensivo reactivo (cebar antes de lanzar CC clave).`);
    } else if (cap.defensive.hasAllyRescue) {
      cooldownsToWatchOrBait.push(`${p.championId}: herramienta de rescate/peel sobre carry prioritario (forzar antes del remate).`);
    } else if (cap.offensive.hasAOEInitiation) {
      cooldownsToWatchOrBait.push(`${p.championId}: definitiva de iniciación en área (no agruparse mientras siga activa).`);
    }
  }
  if (cooldownsToWatchOrBait.length === 0) {
    cooldownsToWatchOrBait.push('Rastrear Destellos enemigos y definitivas de combate antes de forzar objetivos mayores.');
  }

  const priorityTargetsToEliminate =
    enemy.sustainedDpsCarries.length > 0 || enemy.artilleryPokers.length > 0
      ? Array.from(new Set([...enemy.sustainedDpsCarries, ...enemy.artilleryPokers])).slice(0, 3)
      : enemy.fragileBackliners.slice(0, 3);

  const priorityAlliesToProtect =
    ally.sustainedDpsCarries.length > 0 || ally.artilleryPokers.length > 0
      ? Array.from(new Set([...ally.sustainedDpsCarries, ...ally.artilleryPokers])).slice(0, 3)
      : ally.fragileBackliners.slice(0, 3);

  const primaryPlan = allyPlans?.[0]?.winCondition || 'FRONT_TO_BACK_TEAMFIGHT';
  const enemyTopPlan = enemyPlans?.[0]?.winCondition || 'POKE_SIEGE';

  const fallbackPlanIfBehind =
    ally.sideDuelists.length > 0
      ? `Si el equipo queda por detrás: evitar 5v5 frontales, defender bajo torre con limpieza segura y generar presión lateral dividida con ${ally.sideDuelists[0]} mientras se buscan cazadas sobre rotaciones.`
      : 'Si el equipo queda por detrás: ceder objetivos menores sin pelear en inferioridad, limpiar oleadas bajo torre y buscar cazadas aisladas en visión profunda.';

  const howToDisruptEnemyPlan =
    enemyTopPlan === 'POKE_SIEGE'
      ? 'Cortar el plan rival (asedio): limpiar rápido la oleada entrante, negar visión en flancos y forzar entradas angulares en lugar de esperar desgastados bajo torre.'
      : enemyTopPlan === 'PROTECT_THE_HYPERCARRY' || enemyTopPlan === 'ANTI_DIVE_PEEL'
      ? 'Cortar el plan rival (protección): dividir el foco entre múltiples amenazas/flancos para agotar el enfriamiento único de peel antes de comprometer los dashes.'
      : `Cortar el plan rival (${enemyTopPlan}): anticipar las rotaciones en río con visión profunda y reservar el control clave para interrumpir su secuencia principal (${primaryPlan}).`;

  return {
    side,
    earlyLanePriority,
    objectiveControl,
    waveManagement,
    positioningAndSpacing,
    fightTiming,
    cooldownsToWatchOrBait: cooldownsToWatchOrBait.slice(0, 5),
    priorityTargetsToEliminate,
    priorityAlliesToProtect,
    fallbackPlanIfBehind,
    howToDisruptEnemyPlan,
  };
}
