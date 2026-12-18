/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Motor canónico de condiciones de victoria y análisis sistémico de composición.
 * Consume exclusivamente CanonicalChampionIR, DraftBoardIR y helpers causales compartidos.
 */

import {
  assessCanonicalCarryProtection,
  dashIntensityOf,
  fieldNumOr,
  getEnemyBypassProfileFromIR,
  hasAllDashesUnstoppable,
  hasAllyDiveRescueAbility,
  hasAnyDashOrChargeMobility,
  hasAnySpellShield,
  hasBlinkAbility,
  hasCleanseAbility,
  hasHardCcUlt,
  hasInvulnerabilityAbility,
  hasOffensiveWomboChanneledUlt,
  hasSustainedCCImmunity,
  isCanonicalPeeler,
  isCanonicalSplitPusher,
  isDeployableSustainedZoneMage,
  isFieldFalse,
  isFieldTrue,
  laneRatingToLevel,
  resolveBoardIRForTeamInputs,
  resolveCanonicalIRLookup,
  resolveParticipantRoleInfo,
  type CanonicalChampionIR,
  type CanonicalParticipantRoleInfo,
  type DraftBoardIR,
} from '../engines/canonical';
import type { DraftState, Role, Side } from '../types';
import type {
  PlanViability,
  PlanViabilityStatus,
  TeamCompositionParticipant,
  TeamSystemProfile,
  WinConditionType,
} from './compositionValueTypes';

export interface WinConditionContext {
  boardIR?: DraftBoardIR;
  draft?: DraftState;
  allySide?: Side;
  canonicalById?: Map<string, CanonicalChampionIR>;
}

export type WinConditionParticipantInput = {
  championId: string;
  role: Role | 'UNKNOWN';
  roleConfirmed?: boolean;
};

type WinConditionTeamInput = TeamSystemProfile | readonly WinConditionParticipantInput[];

interface CanonParticipant {
  championId: string;
  role: Role | 'UNKNOWN';
  roleConfirmed: boolean;
  ir: CanonicalChampionIR;
  roleInfo: CanonicalParticipantRoleInfo;
}

function extractRawParticipants(input?: WinConditionTeamInput): TeamCompositionParticipant[] {
  if (!input) return [];
  const rawList = Array.isArray(input)
    ? (input as readonly WinConditionParticipantInput[])
    : ((input as TeamSystemProfile).participants || []);
  return rawList.map(item => ({
    championId: item.championId,
    role: (item.role === 'UNKNOWN' ? 'MID' : item.role) as Role,
    roleConfirmed: item.roleConfirmed !== false && item.role !== 'UNKNOWN',
  }));
}

function isPrimaryRangeCarryLike(ir: CanonicalChampionIR): boolean {
  const cadence = ir.damageProfile.cadence.value;
  return cadence === 'AUTO_ATTACK_SUSTAINED' || cadence === 'ON_HIT_HYPERCARRY';
}

export function identifyTeamWinConditions(
  p: WinConditionTeamInput,
  opp?: WinConditionTeamInput,
  context?: WinConditionContext
): PlanViability[] {
  const plans: PlanViability[] = [];
  const allyRaw = extractRawParticipants(p);
  const enemyRaw = extractRawParticipants(opp);

  const { boardIR, allySideIR, enemySideIR } = resolveBoardIRForTeamInputs(allyRaw, enemyRaw, context);
  const irOf = resolveCanonicalIRLookup(context?.canonicalById, boardIR);

  const allySquad: CanonParticipant[] = allyRaw.map(raw => {
    const ir = irOf(raw.championId);
    return {
      championId: raw.championId,
      role: raw.roleConfirmed === false ? 'UNKNOWN' : raw.role,
      roleConfirmed: raw.roleConfirmed !== false,
      ir,
      roleInfo: resolveParticipantRoleInfo(raw, allySideIR, ir),
    };
  });

  const enemySquad: CanonParticipant[] = enemyRaw.map(raw => {
    const ir = irOf(raw.championId);
    return {
      championId: raw.championId,
      role: raw.roleConfirmed === false ? 'UNKNOWN' : raw.role,
      roleConfirmed: raw.roleConfirmed !== false,
      ir,
      roleInfo: resolveParticipantRoleInfo(raw, enemySideIR, ir),
    };
  });

  const allyHasEmptySlots = allySideIR.emptySlotUncertainty.hasEmptySlots;
  const openSlotsRemaining = allySideIR.emptySlotUncertainty.emptySlotCount;
  const isPartialAlly = openSlotsRemaining > 1;
  const enemyHasEmptySlots = enemySideIR.emptySlotUncertainty.hasEmptySlots;
  const enemyOpenLabel = enemyHasEmptySlots
    ? ' entre los picks rivales revelados (slots rivales aún pendientes)'
    : '';

  const deriveStatus = (realizable: boolean, score: number, hasCoreSeed: boolean): PlanViabilityStatus => {
    if (realizable) return score >= 75 ? 'STRONG' : 'VIABLE';
    if (isPartialAlly && (hasCoreSeed || allySquad.length <= 2)) return 'UNRESOLVED';
    return 'WEAK';
  };

  // 1. WOMBO_COMBO
  const aoeSetups = allySquad.filter(a => {
    const { ir } = a;
    return (
      isFieldTrue(ir.utility.hasAOEInitiation) &&
      (isFieldTrue(ir.crowdControlSummary.knockup) ||
        isFieldTrue(ir.crowdControlSummary.suppression) ||
        isFieldTrue(ir.crowdControlSummary.wallStun))
    );
  });
  const aoeFollowups = allySquad.filter(a => {
    if (a === aoeSetups[0]) return false;
    const { ir } = a;
    const isTank = isFieldTrue(ir.survivability.inflatedResistancesTank);
    const isPureTankPeeler =
      isTank &&
      !isPrimaryRangeCarryLike(ir) &&
      !isFieldTrue(ir.utility.hasMajorProjectileUlt) &&
      !hasOffensiveWomboChanneledUlt(ir) &&
      !isFieldTrue(ir.utility.hasAOEInitiation);
    if (isPureTankPeeler) return false;
    return Boolean(
      isFieldTrue(ir.crowdControlSummary.knockup) ||
        isFieldTrue(ir.utility.hasMajorProjectileUlt) ||
        hasOffensiveWomboChanneledUlt(ir) ||
        (dashIntensityOf(ir) === 'HIGH' && isFieldTrue(ir.utility.hasAOEInitiation)) ||
        (isFieldTrue(ir.utility.hasAOEInitiation) && laneRatingToLevel(ir.macroAndTemporal.allIn.value) >= 3) ||
        isFieldTrue(ir.damageProfile.delayedExecute) ||
        isDeployableSustainedZoneMage(ir)
    );
  });
  const enemyDisengage = enemySquad.filter(b => {
    const { ir } = b;
    return (
      isFieldTrue(ir.crowdControlSummary.disengagePeel) &&
      (!isFieldTrue(ir.utility.hasAOEInitiation) ||
        isFieldTrue(ir.utility.enchanterSteroid) ||
        hasAllyDiveRescueAbility(ir) ||
        isFieldTrue(ir.utility.hasMajorProjectileUlt))
    );
  });
  const enemyAntiDash = enemySquad.filter(b => isFieldTrue(b.ir.crowdControlSummary.antiDashZone));
  let womboScore =
    aoeSetups.length * 28 +
    aoeFollowups.length * 20 -
    enemyDisengage.length * 14 -
    enemyAntiDash.length * 12;
  womboScore = Math.max(10, Math.min(95, womboScore));
  const womboRealizable = womboScore >= 60 && aoeSetups.length >= 1 && aoeFollowups.length >= 1;

  // 2. PROTECT_THE_HYPERCARRY
  const hypercarries = allySquad.filter(a => {
    const { ir, roleInfo } = a;
    const isCarryRole =
      roleInfo.isConfirmedOrAllPlausibleIn(['ADC', 'MID']) ||
      (roleInfo.isConfirmedOrAllPlausibleIn(['TOP']) && ir.macroAndTemporal.scaling.value === 'VERY_HIGH');
    if (!isCarryRole) return false;
    if (!isFieldFalse(ir.attackProfile.isMeleeTeamfight)) return false;
    const teamfightRange = fieldNumOr(
      ir.attackProfile.teamfightRange,
      fieldNumOr(ir.attackProfile.baseRange, 0)
    );
    const cadence = ir.damageProfile.cadence.value;
    const late = ir.macroAndTemporal.latePower.value;
    const scaling = ir.macroAndTemporal.scaling.value;
    const early = ir.macroAndTemporal.earlyPower.value;
    return Boolean(
      cadence === 'ON_HIT_HYPERCARRY' ||
        (cadence === 'AUTO_ATTACK_SUSTAINED' && teamfightRange >= 525) ||
        (!isFieldTrue(ir.survivability.inflatedResistancesTank) &&
          late === 'VERY_HIGH' &&
          (scaling === 'HIGH' || scaling === 'VERY_HIGH') &&
          early !== 'UNKNOWN' &&
          early !== 'VERY_HIGH')
    );
  });

  const peelers = allySquad.filter(a => {
    if (hypercarries.includes(a)) return false;
    const { ir } = a;
    const isTank = isFieldTrue(ir.survivability.inflatedResistancesTank);
    return Boolean(
      isCanonicalPeeler(ir) ||
        isFieldTrue(ir.utility.enchanterSteroid) ||
        isFieldTrue(ir.crowdControlSummary.antiDashZone) ||
        hasAllyDiveRescueAbility(ir) ||
        isFieldTrue(ir.survivability.projectileWall) ||
        (isTank &&
          (isFieldTrue(ir.crowdControlSummary.knockup) ||
            isFieldTrue(ir.crowdControlSummary.pointAndClickCC) ||
            isFieldTrue(ir.crowdControlSummary.suppression)))
    );
  });

  const enemyFlankers = enemySquad.filter(
    b => dashIntensityOf(b.ir) === 'HIGH' || hasBlinkAbility(b.ir)
  );
  const hasEnchanter = peelers.some(pe => isFieldTrue(pe.ir.utility.enchanterSteroid));
  let protectScore = 0;
  const hasProtectFrontline = allySquad.some(
    a =>
      isFieldTrue(a.ir.survivability.inflatedResistancesTank) ||
      isFieldTrue(a.ir.utility.hasAOEInitiation)
  );

  let protectionCoverage: number | null = null;
  let singleAntiDashVsMultiDive = false;
  let cleanseOnlyLimitedVsBurst = false;

  if (hypercarries.length > 0) {
    const hyper = hypercarries[0];
    const protection = assessCanonicalCarryProtection(hyper, allySquad, enemySquad, pItem => pItem.ir);
    protectionCoverage = protection.coverage;

    const diveThreat = protection.threats.find(t => t.id === 'DIVE');
    const allyZonePeelers = allySquad.filter(
      a => a !== hyper && isFieldTrue(a.ir.crowdControlSummary.antiDashZone)
    );
    const allyHardDivePeelers = allySquad.filter(a => {
      if (a === hyper || isFieldTrue(a.ir.crowdControlSummary.antiDashZone)) return false;
      return (
        isCanonicalPeeler(a.ir) &&
        (isFieldTrue(a.ir.crowdControlSummary.disengagePeel) ||
          isFieldTrue(a.ir.crowdControlSummary.pointAndClickCC) ||
          isFieldTrue(a.ir.crowdControlSummary.suppression) ||
          hasAllyDiveRescueAbility(a.ir))
      );
    });
    if (
      diveThreat &&
      diveThreat.enemies.length >= 2 &&
      allyZonePeelers.length === 1 &&
      allyHardDivePeelers.length === 0
    ) {
      singleAntiDashVsMultiDive = true;
      protectionCoverage = Math.min(protectionCoverage ?? 0.45, 0.45);
    }

    const cleanseOnlyPeelers = peelers.filter(
      pe =>
        hasCleanseAbility(pe.ir) &&
        !hasAllyDiveRescueAbility(pe.ir) &&
        !isFieldTrue(pe.ir.crowdControlSummary.antiDashZone)
    );
    if (
      diveThreat &&
      diveThreat.enemies.length >= 2 &&
      cleanseOnlyPeelers.length > 0 &&
      peelers.length === cleanseOnlyPeelers.length
    ) {
      cleanseOnlyLimitedVsBurst = true;
    }

    if (protectionCoverage !== null) {
      protectScore =
        30 +
        Math.round(50 * protectionCoverage) +
        (hasProtectFrontline ? 15 : -15) -
        enemyFlankers.length * 5 +
        (hasEnchanter ? 5 : 0);
    } else {
      protectScore =
        30 +
        peelers.length * 18 +
        (hasEnchanter ? 25 : 0) +
        (hasProtectFrontline ? 15 : -15) -
        enemyFlankers.length * 5;
    }
    protectScore = Math.max(10, Math.min(95, protectScore));
  }

  // Tensión protección/iniciación: una pieza que debe iniciar no está protegiendo a la vez.
  const committedInitiators = allySquad.filter(
    a =>
      !hypercarries.includes(a) &&
      (isFieldTrue(a.ir.utility.hasAOEInitiation) ||
        (isFieldTrue(a.ir.attackProfile.isMeleeBase) &&
          (dashIntensityOf(a.ir) === 'HIGH' || hasBlinkAbility(a.ir)) &&
          !isFieldTrue(a.ir.survivability.inflatedResistancesTank)))
  );
  const dedicatedPeelers = peelers.filter(pe => !committedInitiators.includes(pe));
  const protectInitiationConflict =
    hypercarries.length > 0 && committedInitiators.length >= 2 && dedicatedPeelers.length <= 1;
  if (protectInitiationConflict) protectScore = Math.min(protectScore, 45);

  const protectRealizable =
    !protectInitiationConflict &&
    protectScore >= 60 &&
    hypercarries.length > 0 &&
    hasProtectFrontline &&
    (protectionCoverage !== null ? protectionCoverage >= 0.5 : peelers.length >= 2);

  if (protectRealizable && hasEnchanter && womboScore > 0) {
    womboScore = Math.max(10, womboScore - 25);
  }

  plans.push({
    winCondition: 'WOMBO_COMBO',
    realizable: womboRealizable,
    status: deriveStatus(womboRealizable, womboScore, aoeSetups.length > 0),
    score: womboScore,
    responsibleChampions:
      aoeSetups.length > 0 || aoeFollowups.length > 0
        ? [...aoeSetups.map(a => a.championId), ...aoeFollowups.map(a => a.championId)]
            .filter((v, i, arr) => arr.indexOf(v) === i)
            .slice(0, 5)
        : [],
    plan: 'Forzar peleas 5v5 agrupadas en cuellos de botella de objetivos neutrales (Dragón/Barón) encadenando iniciación masiva con daño en área continuo.',
    prerequisites: [
      'Al menos 1 iniciador de control en área confiable (knockup/supresión)',
      'Seguimiento inmediato de daño o control en área antes de que expire la cadena de CC',
    ],
    limitations: [
      ...(aoeSetups.length === 0 ? ['Falta iniciación masiva de control en área'] : []),
      ...(aoeFollowups.length === 0 ? ['Falta seguimiento sostenido de daño en área'] : []),
      ...(isPartialAlly ? [`Sujeto a ${openSlotsRemaining} selección(es) aliada(s) pendiente(s)`] : []),
    ],
    counterEvidence: [
      ...enemyDisengage.map(e => `${e.championId} aporta desenganche que puede interrumpir la cadena`),
      ...enemyAntiDash.map(e => `${e.championId} proyecta zona anti-desplazamiento`),
    ],
    counterplay: [
      'Dispersión de formación (evitar agruparse en embudos)',
      'Uso de definitivas de desenganche para cortar el seguimiento',
      'Zhonya / escudos de hechizo',
    ],
    reasons: [
      aoeSetups.length > 0
        ? `${aoeSetups.length} herramienta(s) de iniciación masiva en área (${aoeSetups.map(a => a.championId).join(', ')})`
        : 'Falta iniciación masiva de control en área',
      aoeFollowups.length > 0
        ? `${aoeFollowups.length} recurso(s) de seguimiento de daño / CC en área`
        : 'Falta daño en área de seguimiento',
      enemyDisengage.length > 0
        ? `Desenganche rival (${enemyDisengage.map(e => e.championId).join(', ')}) puede dispersar o neutralizar el combo`
        : `No se detectan herramientas rivales de desenganche masivo${enemyOpenLabel}`,
    ],
  });

  plans.push({
    winCondition: 'PROTECT_THE_HYPERCARRY',
    realizable: protectRealizable,
    status: deriveStatus(protectRealizable, protectScore, hypercarries.length > 0),
    score: protectScore,
    responsibleChampions:
      hypercarries.length > 0
        ? [hypercarries[0].championId, ...peelers.map(pe => pe.championId)].slice(0, 3)
        : [],
    plan: 'Proteger y habilitar al hipercarry a distancia con múltiples capas de absorción y pelado para que ejecute daño sostenido sin riesgo.',
    prerequisites: [
      'Existencia de un hipercarry a distancia con escalado sobresaliente',
      'Al menos 2 capas activas de pelado/protección',
      'Línea frontal para sostener formación front-to-back',
    ],
    limitations: [
      ...(hypercarries.length === 0 ? ['No existe hipercarry a distancia confirmado'] : []),
      ...(peelers.length < 2 ? ['Capas de pelado insuficientes (<2)'] : []),
      ...(!hasProtectFrontline ? ['Falta ancla frontal que absorba la primera oleada'] : []),
      ...(singleAntiDashVsMultiDive
        ? ['Un único enfriamiento anti-dash (~2s) no cubre múltiples divers escalonados sin capa adicional']
        : []),
      ...(cleanseOnlyLimitedVsBurst
        ? ['Limpieza de CC (cleanse) no mitiga ráfaga física letal ni aislamiento de múltiples divers']
        : []),
      ...(protectInitiationConflict
        ? [
            `Contradicción interna: ${committedInitiators.map(c => c.championId).join(', ')} deben iniciar y no pueden proteger a la vez; solo ${dedicatedPeelers.length} pieza(s) de peel dedicada(s)`,
          ]
        : []),
    ],
    counterEvidence: enemyFlankers.map(
      f => `${f.championId} aporta flanqueo/acceso de alta movilidad sobre la retaguardia`
    ),
    counterplay: [
      'Flanqueo multi-ángulo para sobrepasar la línea frontal',
      'Daño de hostigamiento de largo alcance',
      'Asesinos con invulnerabilidad',
    ],
    reasons: [
      hypercarries.length > 0
        ? `Hipercarry sostenido activo (${hypercarries.map(h => h.championId).join(', ')})`
        : 'No hay hipercarry a distancia dedicado en la composición',
      peelers.length > 0
        ? `${peelers.length} herramienta(s) de pelado y protección disponibles (${peelers.map(pe => pe.championId).join(', ')})`
        : 'Faltan capas dedicadas de protección de retaguardia',
      hasProtectFrontline
        ? 'Ancla de línea frontal presente para absorber embestidas'
        : 'Falta tanque o línea frontal sólida para estructurar el combate',
      enemyFlankers.length > 0
        ? `Flanqueadores rivales (${enemyFlankers.length}) amenazan la supervivencia del carry`
        : `Baja amenaza confirmada de flanqueo rival${enemyOpenLabel}`,
    ],
  });

  // 3. SPLIT_PUSH_PRESSURE
  const soloDuelists = allySquad.filter(
    a => a.roleInfo.isConfirmedOrAllPlausibleIn(['TOP', 'MID']) && isCanonicalSplitPusher(a.ir)
  );
  const allied4ManCore =
    soloDuelists.length > 0 ? allySquad.filter(a => a !== soloDuelists[0]) : allySquad;
  const has4ManRangedWaveclear = allied4ManCore.some(
    a => isFieldFalse(a.ir.attackProfile.isMeleeBase) && fieldNumOr(a.ir.attackProfile.baseRange, 0) >= 500
  );
  const has4ManDisengage = allied4ManCore.some(
    a =>
      isFieldTrue(a.ir.crowdControlSummary.disengagePeel) ||
      isFieldTrue(a.ir.crowdControlSummary.antiDashZone) ||
      isCanonicalPeeler(a.ir) ||
      isFieldTrue(a.ir.utility.createsTerrain)
  );
  const has4ManStall = has4ManRangedWaveclear && has4ManDisengage;
  const oppDuelists = enemySquad.filter(
    b => b.roleInfo.isConfirmedOrAllPlausibleIn(['TOP', 'MID']) && isCanonicalSplitPusher(b.ir)
  );
  const enemyHardEngageCollapse = enemySquad.filter(
    b => isFieldTrue(b.ir.utility.hasAOEInitiation) && hasAnyDashOrChargeMobility(b.ir)
  );
  const isAllInWomboComp = aoeSetups.length >= 2 && aoeFollowups.length >= 2;

  let splitScore = 15;
  if (soloDuelists.length > 0) {
    splitScore =
      50 +
      (has4ManStall ? 35 : 0) -
      oppDuelists.length * 15 -
      (enemyHardEngageCollapse.length > 0 && !has4ManStall ? 25 : 0) -
      (isAllInWomboComp ? 30 : 0);
    splitScore = Math.max(10, Math.min(95, splitScore));
  }
  const splitRealizable =
    splitScore >= 60 &&
    soloDuelists.length > 0 &&
    has4ManStall &&
    oppDuelists.length === 0 &&
    !isAllInWomboComp;

  plans.push({
    winCondition: 'SPLIT_PUSH_PRESSURE',
    realizable: splitRealizable,
    status: deriveStatus(splitRealizable, splitScore, soloDuelists.length > 0),
    score: splitScore,
    responsibleChampions: soloDuelists.map(d => d.championId),
    plan: 'Generar presión lateral asimétrica 1-4 o 1-3-1 forzando al rival a enviar múltiples miembros a responder al duelista mientras el núcleo de 4 controla el mapa.',
    prerequisites: [
      'Duelista 1v1 dedicado en carril solitario (TOP/MID) con amenaza estructural',
      'Núcleo de 4 miembros con limpieza de oleadas a distancia y desenganche defensivo para evitar ser forzados 4v5',
      'Composición que no dependa exclusivamente de agruparse en 5v5',
    ],
    limitations: [
      ...(soloDuelists.length === 0 ? ['Sin duelista de presión lateral dedicado'] : []),
      ...(!has4ManStall
        ? ['El núcleo aliado carece de limpieza a distancia y desenganche simultáneo para sostener el 4v5']
        : []),
      ...(isAllInWomboComp
        ? ['El exceso de herramientas 5v5 Wombo reduce la eficiencia de dividir al equipo']
        : []),
    ],
    counterEvidence: [
      ...oppDuelists.map(o => `${o.championId} iguala o contesta el duelo 1v1 lateral`),
      ...(!has4ManStall
        ? enemyHardEngageCollapse.map(e => `${e.championId} amenaza colapso 5v4 sobre el núcleo`)
        : []),
    ],
    counterplay: [
      'Iniciación dura 5v4 rápida sobre el núcleo central desprotegido',
      'Duelista rival que iguale el 1v1 en el carril lateral',
      'Aceleración rápida de objetivos mayores (Barón)',
    ],
    reasons: [
      soloDuelists.length > 0
        ? `Duelista lateral dedicado en carril solitario (${soloDuelists[0].championId}) activo`
        : 'No hay duelista dedicado de carril solitario (TOP/MID) apto para split-push',
      has4ManStall
        ? 'Núcleo de 4 miembros dispone de rango y desenganche para demorar la línea central'
        : 'El núcleo de 4 carece de rango seguro o desenganche, vulnerable a iniciaciones 4v5',
      oppDuelists.length > 0
        ? `El rival contesta con duelista matched en carril lateral (${oppDuelists.map(o => o.championId).join(', ')})`
        : `No se detecta duelista rival confirmado para contestar 1v1${enemyOpenLabel}`,
      isAllInWomboComp
        ? 'La composición está optimizada para pelea agrupada 5v5 (Wombo), por lo que el split push disuelve su principal ventaja'
        : 'Distribución táctica compatible con avance lateral',
    ],
  });

  // 4. FRONT_TO_BACK_TEAMFIGHT
  const hasFrontlineAnchor = allySquad.some(a => isFieldTrue(a.ir.survivability.inflatedResistancesTank));
  const hasRangedDPSBackline = allySquad.some(a => {
    const { ir, roleInfo } = a;
    if (!roleInfo.isConfirmedOrAllPlausibleIn(['ADC', 'MID'])) return false;
    if (!isFieldFalse(ir.attackProfile.isMeleeTeamfight)) return false;
    const tfRange = fieldNumOr(
      ir.attackProfile.teamfightRange,
      fieldNumOr(ir.attackProfile.baseRange, 0)
    );
    return (
      tfRange >= 500 &&
      (isPrimaryRangeCarryLike(ir) || isFieldTrue(ir.damageProfile.dealsMagic))
    );
  });
  const enemyTankBusters = enemySquad.filter(
    b =>
      isFieldTrue(b.ir.damageProfile.sustainedAntiTank) ||
      (isFieldTrue(b.ir.damageProfile.trueDamageThreat) &&
        !isFieldTrue(b.ir.survivability.inflatedResistancesTank))
  );
  let f2bScore =
    (hasFrontlineAnchor ? 40 : 10) +
    (hasRangedDPSBackline ? 40 : 10) -
    enemyTankBusters.length * 10;
  f2bScore = Math.max(10, Math.min(95, f2bScore));
  const f2bRealizable = f2bScore >= 60 && hasFrontlineAnchor && hasRangedDPSBackline;

  plans.push({
    winCondition: 'FRONT_TO_BACK_TEAMFIGHT',
    realizable: f2bRealizable,
    status: deriveStatus(f2bRealizable, f2bScore, hasFrontlineAnchor || hasRangedDPSBackline),
    score: f2bScore,
    responsibleChampions: [
      ...allySquad
        .filter(a => isFieldTrue(a.ir.survivability.inflatedResistancesTank))
        .map(a => a.championId),
      ...allySquad
        .filter(
          a =>
            a.roleInfo.isConfirmedOrAllPlausibleIn(['ADC', 'MID']) &&
            isFieldFalse(a.ir.attackProfile.isMeleeBase) &&
            fieldNumOr(a.ir.attackProfile.baseRange, 0) >= 500
        )
        .map(a => a.championId),
    ].slice(0, 5),
    plan: 'Formar una línea frontal sólida que absorba la agresión enemiga mientras los tiradores/magos de retaguardia trituran secuencialmente de adelante hacia atrás.',
    prerequisites: [
      'Tanque de primera línea con alta mitigación',
      'Tirador o mago de retaguardia a distancia con daño sostenido',
    ],
    limitations: [
      ...(!hasFrontlineAnchor ? ['Falta ancla frontal dedicada'] : []),
      ...(!hasRangedDPSBackline ? ['Falta fuente confirmada de daño sostenido a distancia'] : []),
    ],
    counterEvidence: enemyTankBusters.map(
      e => `${e.championId} aplica daño verdadero o trituración sostenida sobre primera línea`
    ),
    counterplay: allyHasEmptySlots
      ? [
          'Flanqueo que elimine a la retaguardia',
          'Daño porcentual de vida máxima',
          'Desenganche que evite la pelea estática',
        ]
      : [
          'Flanqueo que elimine a la retaguardia saltándose la línea frontal',
          'Destructores de tanques con daño verdadero o porcentual',
          'Desenganche que evite la pelea estática',
        ],
    reasons: [
      hasFrontlineAnchor
        ? 'Ancla de primera línea presente'
        : allyHasEmptySlots
        ? 'Pendiente de definir ancla de primera línea en picks restantes'
        : 'Falta tanque dedicado con mitigación inflada',
      hasRangedDPSBackline
        ? 'Daño sostenido a distancia de retaguardia disponible'
        : allyHasEmptySlots
        ? 'Pendiente de definir daño sostenido a distancia en picks restantes'
        : 'Falta tirador o mago de retaguardia a distancia con daño continuo',
      enemyTankBusters.length > 0
        ? `El rival posee trituradores de tanque (${enemyTankBusters.map(b => b.championId).join(', ')})`
        : `Sin trituración sostenida de tanques confirmada${enemyOpenLabel}`,
    ],
  });

  // 5. POKE_SIEGE
  const pokeThreats = allySquad.filter(a => {
    const { ir } = a;
    if (!isFieldFalse(ir.attackProfile.isMeleeTeamfight)) return false;
    const tfRange = fieldNumOr(
      ir.attackProfile.teamfightRange,
      fieldNumOr(ir.attackProfile.baseRange, 0)
    );
    return tfRange >= 600 || laneRatingToLevel(ir.macroAndTemporal.poke.value) >= 4;
  });
  const pokeWaveclearTools = allySquad.filter(
    a =>
      a.ir.macroAndTemporal.waveclear.value === 'HIGH' ||
      a.ir.macroAndTemporal.waveclear.value === 'VERY_HIGH' ||
      a.ir.macroAndTemporal.lanePriority.value === 'HIGH' ||
      a.ir.macroAndTemporal.lanePriority.value === 'VERY_HIGH'
  );
  const allyPeelForPoke = allySquad.filter(a => {
    const { ir, roleInfo } = a;
    const isTank = isFieldTrue(ir.survivability.inflatedResistancesTank);
    const enchanter = isFieldTrue(ir.utility.enchanterSteroid);
    return (
      (isFieldTrue(ir.crowdControlSummary.disengagePeel) &&
        isCanonicalPeeler(ir) &&
        (roleInfo.couldFillRole('SUPPORT') || isTank || enchanter)) ||
      isFieldTrue(ir.crowdControlSummary.antiDashZone) ||
      isFieldTrue(ir.crowdControlSummary.grounding) ||
      hasAllyDiveRescueAbility(ir)
    );
  });
  const enemyDiversAgainstPoke = enemySquad.filter(
    b =>
      dashIntensityOf(b.ir) === 'HIGH' ||
      hasBlinkAbility(b.ir) ||
      isFieldTrue(b.ir.abilityMobilitySummary.hasLinearCharge)
  );
  const enemyWaveclearStall = enemySquad.filter(
    b =>
      b.ir.macroAndTemporal.waveclear.value === 'VERY_HIGH' ||
      b.ir.macroAndTemporal.waveclear.value === 'HIGH'
  ).length;
  let pokeScore =
    pokeThreats.length * 25 +
    allyPeelForPoke.length * 18 +
    (pokeWaveclearTools.length > 0 ? 12 : -15) -
    enemyDiversAgainstPoke.length * 14 -
    (enemyWaveclearStall >= 3 ? 8 : 0);
  pokeScore = Math.max(10, Math.min(95, pokeScore));
  const pokeSingleToolOverwhelmed =
    enemyDiversAgainstPoke.length >= 3 && allyPeelForPoke.length <= 1;
  const pokeExposedToMultiDive =
    enemyDiversAgainstPoke.length >= 2 &&
    (allyPeelForPoke.length === 0 || pokeSingleToolOverwhelmed);
  const pokeRealizable =
    pokeScore >= 60 &&
    pokeThreats.length >= 2 &&
    pokeWaveclearTools.length >= 1 &&
    allyPeelForPoke.length >= 1 &&
    !pokeExposedToMultiDive;

  plans.push({
    winCondition: 'POKE_SIEGE',
    realizable: pokeRealizable,
    status: deriveStatus(pokeRealizable, pokeScore, pokeThreats.length >= 1),
    score: pokeScore,
    responsibleChampions: pokeThreats.map(pt => pt.championId),
    plan: 'Desgastar la salud rival desde rango seguro alrededor de torres y objetivos neutrales antes de forzar cualquier combate directo.',
    prerequisites: [
      'Al menos 2 campeones con rango de hostigamiento o artillería superior',
      'Limpieza de oleadas para empujar hacia torretas',
      'Capas de pelado y desenganche para mantener la distancia',
    ],
    limitations: [
      ...(pokeThreats.length < 2 ? ['Menos de 2 fuentes consistentes de hostigamiento de largo alcance'] : []),
      ...(pokeWaveclearTools.length === 0
        ? ['Sin limpieza de oleadas suficiente para empujar y sostener el asedio bajo torre']
        : []),
      ...(allyPeelForPoke.length === 0 ? ['Sin herramientas de pelado para proteger el asedio'] : []),
      ...(pokeExposedToMultiDive
        ? [
            pokeSingleToolOverwhelmed
              ? 'Una única herramienta de pelado no contiene múltiples amenazas simultáneas de dive sobre la línea de asedio'
              : 'Plan no ejecutable contra múltiple dive rival sin herramienta de desenganche',
          ]
        : []),
    ],
    counterEvidence: enemyDiversAgainstPoke.map(
      d => `${d.championId} puede cerrar brecha sobre la línea de asedio`
    ),
    counterplay: [
      'Iniciación dura con salto de brecha (hard engage)',
      'Limpieza rápida de oleadas bajo torre',
      'Flanqueo desde la niebla de guerra',
    ],
    reasons: [
      pokeThreats.length >= 2
        ? `${pokeThreats.length} campeones de largo alcance habilitan el asedio`
        : 'Alcance de artillería/hostigamiento insuficiente',
      pokeWaveclearTools.length > 0
        ? `${pokeWaveclearTools.length} fuente(s) de limpieza/prioridad de oleadas sostienen el asedio`
        : 'Sin limpieza de oleadas para abrir acceso a torres',
      allyPeelForPoke.length > 0
        ? 'Pelado aliado previene el cierre de brecha rival'
        : 'Línea de poke vulnerable sin desenganche',
      enemyDiversAgainstPoke.length > 0
        ? `Iniciadores de alta movilidad rivales (${enemyDiversAgainstPoke.length}) amenazan el espaciado`
        : `Baja amenaza confirmada de cierre de brecha rival${enemyOpenLabel}`,
    ],
  });

  // 6. DIVE_ASSASSINATION
  // Excluye daño verdadero puntual de pokers a distancia (p.ej. Ahri Q2 / Zoe E) sin perfil asesino/ejecución ni shred sostenido.
  const divers = allySquad.filter(a => {
    const { ir } = a;
    const isTank = isFieldTrue(ir.survivability.inflatedResistancesTank);
    const hasHighDiveMobility = dashIntensityOf(ir) === 'HIGH' || hasBlinkAbility(ir);
    if (!hasHighDiveMobility) return false;
    return (
      isFieldTrue(ir.damageProfile.delayedExecute) ||
      isFieldTrue(ir.damageProfile.trueDamageThreat) ||
      isFieldTrue(ir.damageProfile.sustainedAntiTank) ||
      (!isTank && isFieldTrue(ir.damageProfile.percentMaxHp))
    );
  });
  const diveEnablers = allySquad.filter(
    a =>
      !divers.includes(a) &&
      (isFieldTrue(a.ir.utility.hasAOEInitiation) ||
        hasAllyDiveRescueAbility(a.ir) ||
        isFieldTrue(a.ir.utility.enchanterSteroid))
  );
  const enemyPointClick = enemySquad.filter(b => isFieldTrue(b.ir.crowdControlSummary.pointAndClickCC));
  const enemyAntiDashTools = enemySquad.filter(b => isFieldTrue(b.ir.crowdControlSummary.antiDashZone));
  const antiDashPenalty =
    enemyAntiDashTools.length === 0
      ? 0
      : enemyAntiDashTools.length === 1 && (divers.length >= 2 || diveEnablers.length >= 1)
      ? 12
      : enemyAntiDashTools.length * 16;
  let diveScore =
    divers.length * 28 +
    (diveEnablers.length > 0 ? 20 : 0) -
    enemyPointClick.length * 14 -
    antiDashPenalty;
  diveScore = Math.max(10, Math.min(95, diveScore));
  const diveRealizable =
    diveScore >= 60 && divers.length >= 1 && (divers.length >= 2 || diveEnablers.length >= 1);

  plans.push({
    winCondition: 'DIVE_ASSASSINATION',
    realizable: diveRealizable,
    status: deriveStatus(diveRealizable, diveScore, divers.length > 0),
    score: diveScore,
    responsibleChampions: divers.map(d => d.championId),
    plan: 'Saltar la línea frontal enemiga para ejecutar de forma fulminante a los carries de retaguardia antes de que puedan posicionarse.',
    prerequisites: [
      'Iniciadores/asesinos con alta movilidad y ráfaga letal',
      'Al menos un segundo ángulo de presión o habilitación para no quedar aislado 1v5',
    ],
    limitations: [
      ...(divers.length === 0 ? ['Sin amenazas reales de salto/ejecución a retaguardia'] : []),
      ...(divers.length === 1 && diveEnablers.length === 0
        ? ['Un único diver aislado sin seguimiento ni distracción']
        : []),
    ],
    counterEvidence: [
      ...enemyPointClick.map(e => `${e.championId} tiene CC punto por punto para frenar la entrada`),
      ...enemyAntiDashTools.map(e => `${e.championId} restringe dashes de entrada`),
    ],
    counterplay: [
      'Control de masas punto por punto',
      'Zonas anti-desplazamiento (Grounding)',
      'Objetos defensivos (Zhonya, Ángel Guardián)',
    ],
    reasons: [
      divers.length > 0
        ? `${divers.length} amenaza(s) de zambullida de alta movilidad disponibles (${divers.map(d => d.championId).join(', ')})`
        : 'Faltan herramientas de zambullida a la retaguardia',
      enemyPointClick.length > 0
        ? `Control punto por punto rival (${enemyPointClick.map(e => e.championId).join(', ')}) bloquea la entrada`
        : `No se detecta bloqueo punto por punto rival${enemyOpenLabel}`,
      enemyAntiDashTools.length > 0
        ? 'Zonas anti-desplazamiento rivales frenan la aproximación'
        : `Sin zonas anti-dash confirmadas${enemyOpenLabel}`,
    ],
  });

  // 7. PICK_ISOLATION
  const pickTools = allySquad.filter(
    a =>
      isFieldTrue(a.ir.crowdControlSummary.hook) ||
      isFieldTrue(a.ir.crowdControlSummary.pointAndClickCC) ||
      isFieldTrue(a.ir.utility.hasMajorProjectileUlt)
  );
  const pickFollowupBurst = allySquad.filter(
    a =>
      !pickTools.includes(a) &&
      (a.ir.macroAndTemporal.allIn.value === 'HIGH' ||
        a.ir.macroAndTemporal.allIn.value === 'VERY_HIGH' ||
        isFieldTrue(a.ir.damageProfile.delayedExecute))
  );
  const enemySpellShielders = enemySquad
    .map(b => ({ participant: b, bypass: getEnemyBypassProfileFromIR(b.ir) }))
    .filter(({ bypass }) => bypass.hasSpellShield);
  const enemyTanksBodyblock = enemySquad.filter(b =>
    isFieldTrue(b.ir.survivability.inflatedResistancesTank)
  );
  let pickScore =
    pickTools.length * 28 +
    (pickFollowupBurst.length > 0 ? 18 : 0) -
    enemySpellShielders.length * 15 -
    enemyTanksBodyblock.length * 10;
  pickScore = Math.max(10, Math.min(95, pickScore));
  const pickRealizable = pickScore >= 60 && pickTools.length >= 1 && pickFollowupBurst.length >= 1;

  plans.push({
    winCondition: 'PICK_ISOLATION',
    realizable: pickRealizable,
    status: deriveStatus(pickRealizable, pickScore, pickTools.length > 0),
    score: pickScore,
    responsibleChampions: pickTools.map(pt => pt.championId),
    plan: 'Asegurar control de visión en la niebla de guerra para interceptar y eliminar objetivos descolocados antes del choque 5v5.',
    prerequisites: [
      'Herramienta de enganche o control a distancia',
      'Daño de seguimiento inmediato para borrar al objetivo',
    ],
    limitations: [
      ...(pickTools.length === 0 ? ['Sin herramientas de captura o enganche confiable'] : []),
      ...(pickFollowupBurst.length === 0
        ? ['Falta ráfaga aliada para convertir el pick en eliminación rápida']
        : []),
    ],
    counterEvidence: [
      ...enemySpellShielders.map(({ participant, bypass }) => {
        const keyLabel = bypass.spellShieldKeys.join('/') || 'escudo';
        return bypass.allySpellShieldKeys.length > 0
          ? `${participant.championId} (${keyLabel}) otorga escudo de hechizos para proteger a cualquier objetivo aliado del enganche`
          : `${participant.championId} (${keyLabel}) posee escudo de hechizos propio para absorber el enganche`;
      }),
      ...enemyTanksBodyblock.map(t => `${t.championId} puede bloquear trayectorias frontales`),
    ],
    counterplay: [
      'Moverse agrupados tras la primera línea de tanques',
      'Escudos de hechizo',
      'Control de visión superior con centinelas de control',
    ],
    reasons: [
      pickTools.length > 0
        ? `${pickTools.length} herramienta(s) de caza/aislamiento disponibles (${pickTools.map(pt => pt.championId).join(', ')})`
        : 'Faltan herramientas de gancho o aislamiento a larga distancia',
      enemySpellShielders.length > 0
        ? `Escudos de hechizo rivales (${enemySpellShielders.map(e => e.participant.championId).join(', ')}) absorben cazas`
        : `Sin escudos de hechizo rivales confirmados${enemyOpenLabel}`,
      enemyTanksBodyblock.length > 0
        ? `Tanques rivales (${enemyTanksBodyblock.map(t => t.championId).join(', ')}) interceptan trayectorias`
        : `Sin tanques rivales que bloqueen trayectorias${enemyOpenLabel}`,
    ],
  });

  // 8. ANTI_DIVE_PEEL
  const antiDiveTools = allySquad.filter(a => {
    const { ir, roleInfo } = a;
    const isTank = isFieldTrue(ir.survivability.inflatedResistancesTank);
    const enchanter = isFieldTrue(ir.utility.enchanterSteroid);
    return (
      isFieldTrue(ir.crowdControlSummary.antiDashZone) ||
      isFieldTrue(ir.crowdControlSummary.grounding) ||
      (isFieldTrue(ir.crowdControlSummary.disengagePeel) &&
        isCanonicalPeeler(ir) &&
        (roleInfo.couldFillRole('SUPPORT') || isTank || enchanter)) ||
      hasAllyDiveRescueAbility(ir) ||
      isCanonicalPeeler(ir)
    );
  });
  const protectedThreats = allySquad.filter(
    a =>
      isFieldFalse(a.ir.attackProfile.isMeleeBase) &&
      (isPrimaryRangeCarryLike(a.ir) || isFieldTrue(a.ir.damageProfile.dealsMagic))
  );
  const antiDashOnlyCount = antiDiveTools.filter(a =>
    isFieldTrue(a.ir.crowdControlSummary.antiDashZone)
  ).length;
  const multiFlankPressure = enemyFlankers.length >= 2 && antiDashOnlyCount <= 1 ? 10 : 0;
  let antiDiveScore =
    antiDiveTools.length * 21 +
    (protectedThreats.length >= 1 ? 18 : 0) +
    (enemyFlankers.length >= 1 ? 8 : 0) -
    multiFlankPressure;
  antiDiveScore = Math.max(10, Math.min(86, antiDiveScore));
  const antiDiveRealizable =
    antiDiveTools.length >= 2 && protectedThreats.length >= 1 && antiDiveScore >= 60;

  plans.push({
    winCondition: 'ANTI_DIVE_PEEL',
    realizable: antiDiveRealizable,
    status: deriveStatus(antiDiveRealizable, antiDiveScore, antiDiveTools.length >= 1),
    score: antiDiveScore,
    responsibleChampions: antiDiveTools.map(a => a.championId).slice(0, 3),
    plan: 'Castigar cualquier entrada agresiva rival acumulando capas de anti-dash, grounding y pelado alrededor de los carries.',
    prerequisites: [
      'Al menos 2 campeones con herramientas concretas de pelado/anti-dive',
      'Carries a distancia que capitalicen la neutralización del dive',
    ],
    limitations: [
      ...(antiDiveTools.length < 2
        ? ['Herramientas defensivas insuficientes para cubrir múltiples ángulos de salto']
        : []),
      ...(multiFlankPressure > 0
        ? ['Un único enfriamiento anti-dash (~2s) no cubre entradas escalonadas desde múltiples flancos']
        : []),
      ...(protectedThreats.length === 0
        ? ['Sin carries sostenidos que conviertan el anti-dive en daño ganador']
        : []),
    ],
    counterEvidence: enemySquad.flatMap(b => {
      const bp = getEnemyBypassProfileFromIR(b.ir);
      if (bp.hasSustainedCCImmunity) {
        const keyLabel = bp.sustainedImmunityKeys.join('/') || 'R';
        return [`${b.championId} (${keyLabel}) puede atravesar CC con inmunidad sostenida`];
      }
      if (bp.hasAllDashesUnstoppable) {
        const keyLabel = bp.unstoppableDashKeys.join('/') || 'R';
        return [`${b.championId} (${keyLabel}) entra con desplazamiento imparable en esa habilidad`];
      }
      if (bp.hasSpellShield) {
        const keyLabel = bp.spellShieldKeys.join('/') || 'escudo';
        return bp.allySpellShieldKeys.length > 0
          ? [`${b.championId} (${keyLabel}) puede absorber una capa de CC para un aliado con escudo de hechizos`]
          : [`${b.championId} (${keyLabel}) puede absorber una capa de CC con escudo de hechizos`];
      }
      return [];
    }),
    counterplay: [
      'Atacar desde rango largo sin comprometer dashes',
      'Baitear cooldowns de pelado antes de comprometer',
    ],
    reasons: [
      antiDiveTools.length >= 2
        ? `${antiDiveTools.length} capas de anti-dive/pelado activas (${antiDiveTools.map(a => a.championId).join(', ')})`
        : 'Menos de 2 herramientas sólidas de anti-dive',
      protectedThreats.length > 0
        ? `Retaguardia a distancia (${protectedThreats.map(t => t.championId).join(', ')}) protegida para escalar`
        : 'Sin retaguardia a distancia que requiera protección',
    ],
  });

  // 9. CATCH_COLLAPSE
  const collapseStarters = allySquad.filter(
    a =>
      isFieldTrue(a.ir.crowdControlSummary.hook) ||
      isFieldTrue(a.ir.crowdControlSummary.pointAndClickCC) ||
      isFieldTrue(a.ir.abilityMobilitySummary.hasLinearCharge) ||
      isFieldTrue(a.ir.utility.hasMajorProjectileUlt)
  );
  const collapseBurst = allySquad.filter(
    a =>
      a.ir.macroAndTemporal.allIn.value === 'HIGH' ||
      a.ir.macroAndTemporal.allIn.value === 'VERY_HIGH' ||
      dashIntensityOf(a.ir) === 'HIGH'
  );
  let catchScore =
    collapseStarters.length * 22 + collapseBurst.length * 16 - enemyDisengage.length * 12;
  catchScore = Math.max(10, Math.min(88, catchScore));
  const catchRealizable =
    catchScore >= 60 && collapseStarters.length >= 1 && collapseBurst.length >= 2;

  plans.push({
    winCondition: 'CATCH_COLLAPSE',
    realizable: catchRealizable,
    status: deriveStatus(catchRealizable, catchScore, collapseStarters.length > 0),
    score: catchScore,
    responsibleChampions: [
      ...collapseStarters.map(c => c.championId),
      ...collapseBurst.map(c => c.championId),
    ]
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .slice(0, 3),
    plan: 'Castigar rotaciones rivales entre líneas colapsando rápidamente con movilidad y CC de medio alcance.',
    prerequisites: [
      'Al menos 1 iniciador de alcance medio/largo',
      'Al menos 2 campeones capaces de colapsar y rematar con ráfaga',
    ],
    limitations: [
      ...(collapseStarters.length === 0 ? ['Sin herramienta clara de apertura sobre rotaciones'] : []),
      ...(collapseBurst.length < 2 ? ['Falta seguimiento móvil para completar el colapso'] : []),
    ],
    counterEvidence: enemyDisengage.map(e => `${e.championId} puede frenar el colapso en bloque`),
    counterplay: ['Rotar con visión profunda previa y cobertura de tanques'],
    reasons: [
      collapseStarters.length > 0
        ? `Apertura de colapso disponible (${collapseStarters.map(c => c.championId).join(', ')})`
        : 'Falta herramienta de captura inicial',
      collapseBurst.length >= 2
        ? `${collapseBurst.length} amenazas rápidas de seguimiento para rematar`
        : 'Seguimiento móvil insuficiente',
    ],
  });

  // 10. OBJECTIVE_CONTROL
  const zoneControllers = allySquad.filter(
    a =>
      isFieldTrue(a.ir.utility.createsTerrain) ||
      (isFieldFalse(a.ir.attackProfile.isMeleeBase) && isFieldTrue(a.ir.utility.hasAOEInitiation)) ||
      isFieldTrue(a.ir.crowdControlSummary.antiDashZone) ||
      isFieldTrue(a.ir.crowdControlSummary.grounding) ||
      isDeployableSustainedZoneMage(a.ir)
  );
  // Excluye %HP base de tanques puros: requiere DPS sostenido real de tirador/on-hit, shred sostenido o mago de zona desplegable.
  const sustainedObjectiveDps = allySquad.filter(
    a =>
      isPrimaryRangeCarryLike(a.ir) ||
      isFieldTrue(a.ir.damageProfile.sustainedAntiTank) ||
      isDeployableSustainedZoneMage(a.ir)
  );
  let objScore =
    zoneControllers.length * 16 +
    sustainedObjectiveDps.length * 16 +
    (hasFrontlineAnchor ? 12 : 0);
  objScore = Math.max(10, Math.min(82, objScore));
  const objRealizable =
    objScore >= 60 &&
    zoneControllers.length >= 1 &&
    sustainedObjectiveDps.length >= 1 &&
    allySquad.length >= 3;

  plans.push({
    winCondition: 'OBJECTIVE_CONTROL',
    realizable: objRealizable,
    status: deriveStatus(
      objRealizable,
      objScore,
      zoneControllers.length > 0 && sustainedObjectiveDps.length > 0
    ),
    score: objScore,
    responsibleChampions: [
      ...zoneControllers.map(z => z.championId),
      ...sustainedObjectiveDps.map(d => d.championId),
    ]
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .slice(0, 3),
    plan: 'Asegurar el foso de Dragón y Barón con control de terreno/zonas y daño sostenido eficiente a objetivos épicos.',
    prerequisites: [
      'Control de zona o terreno en accesos al río',
      'Daño sostenido fiable para derretir objetivos neutrales',
    ],
    limitations: [
      ...(zoneControllers.length === 0
        ? ['Sin herramientas de zonificación para cerrar accesos al foso']
        : []),
      ...(sustainedObjectiveDps.length === 0
        ? ['Velocidad limitada para asegurar Barón/Dragón rápido']
        : []),
    ],
    counterEvidence: enemySquad
      .filter(b => hasBlinkAbility(b.ir) || hasInvulnerabilityAbility(b.ir))
      .slice(0, 2)
      .map(b => `${b.championId} puede disputar o saltar muros del foso`),
    counterplay: ['Forzar peleas lejos de objetivos antes de su aparición'],
    reasons: [
      zoneControllers.length > 0
        ? `Control espacial de río activo (${zoneControllers.map(z => z.championId).join(', ')})`
        : 'Control de zona limitado',
      sustainedObjectiveDps.length > 0
        ? `DPS sostenido sobre épicos (${sustainedObjectiveDps.map(d => d.championId).join(', ')})`
        : 'Falta DPS sostenido contra objetivos',
    ],
  });

  // 11. SCALING_INSURANCE
  const lateScalers = allySquad.filter(
    a =>
      a.ir.macroAndTemporal.latePower.value === 'VERY_HIGH' ||
      a.ir.macroAndTemporal.scaling.value === 'VERY_HIGH'
  );
  const stallers = allySquad.filter(
    a =>
      a.ir.macroAndTemporal.waveclear.value === 'HIGH' ||
      a.ir.macroAndTemporal.waveclear.value === 'VERY_HIGH' ||
      isFieldTrue(a.ir.survivability.inflatedResistancesTank)
  );
  const earlyEnemySnowballers = enemySquad.filter(
    b => b.ir.macroAndTemporal.earlyPower.value === 'VERY_HIGH'
  );
  let scaleScore =
    lateScalers.length * 26 +
    (stallers.length >= 1 ? 18 : 0) -
    earlyEnemySnowballers.length * 12;
  scaleScore = Math.max(10, Math.min(88, scaleScore));
  const scaleRealizable = scaleScore >= 60 && lateScalers.length >= 2 && stallers.length >= 1;

  plans.push({
    winCondition: 'SCALING_INSURANCE',
    realizable: scaleRealizable,
    status: deriveStatus(scaleRealizable, scaleScore, lateScalers.length >= 1),
    score: scaleScore,
    responsibleChampions: lateScalers.map(s => s.championId),
    plan: 'Estabilizar oleadas y evitar peleas innecesarias en juego temprano para superar al rival a partir de 3+ objetos.',
    prerequisites: [
      'Al menos 2 campeones de escalado tardío sobresaliente',
      'Limpieza o aguante suficiente para no colapsar antes de minuto 20',
    ],
    limitations: [
      ...(lateScalers.length < 2 ? ['Insuficientes piezas de escalado tardío confirmado'] : []),
      ...(stallers.length === 0
        ? ['Sin limpieza o contención suficiente para frenar asedios tempranos']
        : []),
    ],
    counterEvidence: earlyEnemySnowballers.map(
      e => `${e.championId} genera presión extrema temprana para cerrar el mapa antes del escalado`
    ),
    counterplay: ['Acelerar placas tempranas, Heraldos y cerrar el mapa antes de 25 minutos'],
    reasons: [
      lateScalers.length >= 2
        ? `${lateScalers.length} amenazas de juego tardío (${lateScalers.map(s => s.championId).join(', ')})`
        : 'Menos de 2 piezas claras de escalado tardío',
      stallers.length > 0
        ? 'Herramientas de contención y limpieza para llegar a picos de poder'
        : 'Riesgo de ceder torres tempranas por baja limpieza',
    ],
  });

  // 12. EARLY_TEMPO_SNOWBALL
  const earlyDominators = allySquad.filter(
    a =>
      a.ir.macroAndTemporal.earlyPower.value === 'HIGH' ||
      a.ir.macroAndTemporal.earlyPower.value === 'VERY_HIGH'
  );
  const earlyPriorityLanes = allySquad.filter(
    a =>
      a.ir.macroAndTemporal.lanePriority.value === 'HIGH' ||
      a.ir.macroAndTemporal.lanePriority.value === 'VERY_HIGH'
  );
  const enemyAntiSnowball = enemySquad.filter(
    b =>
      b.ir.macroAndTemporal.laneNeutralization.value === 'HIGH' ||
      b.ir.macroAndTemporal.waveclear.value === 'VERY_HIGH'
  );
  const earlyClosingTools = allySquad.filter(a => {
    const { ir } = a;
    return (
      (isFieldFalse(ir.attackProfile.isMeleeBase) &&
        fieldNumOr(ir.attackProfile.baseRange, 0) >= 550 &&
        (isPrimaryRangeCarryLike(ir) || laneRatingToLevel(ir.macroAndTemporal.poke.value) >= 3)) ||
      (isFieldTrue(ir.utility.hasAOEInitiation) && hasAnyDashOrChargeMobility(ir))
    );
  });
  const blockedEarlyByStall = enemyAntiSnowball.length >= 2 && earlyClosingTools.length === 0;
  let snowballScore =
    earlyDominators.length * 22 +
    earlyPriorityLanes.length * 14 -
    enemyAntiSnowball.length * 10;
  snowballScore = Math.max(10, Math.min(88, snowballScore));
  const snowballRealizable =
    snowballScore >= 60 &&
    earlyDominators.length >= 2 &&
    earlyPriorityLanes.length >= 2 &&
    !blockedEarlyByStall;

  plans.push({
    winCondition: 'EARLY_TEMPO_SNOWBALL',
    realizable: snowballRealizable,
    status: deriveStatus(snowballRealizable, snowballScore, earlyDominators.length >= 1),
    score: snowballScore,
    responsibleChampions: earlyDominators.map(e => e.championId).slice(0, 5),
    plan: 'Imponer prioridad de líneas desde nivel 1-6 para invadir jungla, asegurar Larvas/Heraldo y acelerar el ritmo antes del escalado rival.',
    prerequisites: [
      'Al menos 2 campeones con poder temprano alto',
      'Al menos 2 líneas con prioridad de empuje para apoyar invasiones',
      'Herramientas de asedio o dive para cerrar torres',
    ],
    limitations: [
      ...(earlyDominators.length < 2 ? ['Faltan campeones con picos tempranos para forzar ventaja'] : []),
      ...(earlyPriorityLanes.length < 2
        ? ['Prioridad de líneas insuficiente para rotar primero al río']
        : []),
      ...(blockedEarlyByStall
        ? ['Sin asedio ni iniciación de dive para cerrar torres ante la limpieza rival']
        : []),
    ],
    counterEvidence: enemyAntiSnowball.map(
      e => `${e.championId} neutraliza el ritmo temprano limpiando oleadas de forma segura`
    ),
    counterplay: ['Ceder prioridad inicial, proteger entradas de jungla y escalar con seguridad'],
    reasons: [
      earlyDominators.length >= 2
        ? `${earlyDominators.length} campeones fuertes en juego temprano (${earlyDominators.map(e => e.championId).join(', ')})`
        : 'Poder temprano insuficiente para forzar bola de nieve',
      earlyPriorityLanes.length >= 2
        ? `${earlyPriorityLanes.length} líneas con prioridad temprana`
        : 'Baja prioridad combinada de líneas',
    ],
  });

  // 13. DISENGAGE_COUNTER_ENGAGE
  const disengageCore = allySquad.filter(a => {
    const { ir, roleInfo } = a;
    const isTank = isFieldTrue(ir.survivability.inflatedResistancesTank);
    const enchanter = isFieldTrue(ir.utility.enchanterSteroid);
    return (
      (isFieldTrue(ir.crowdControlSummary.disengagePeel) &&
        isCanonicalPeeler(ir) &&
        (roleInfo.couldFillRole('SUPPORT') || isTank || enchanter)) ||
      hasAllyDiveRescueAbility(ir) ||
      enchanter
    );
  });
  const counterEngagePayoff = allySquad.filter(
    a =>
      isFieldTrue(a.ir.utility.hasAOEInitiation) ||
      (isFieldFalse(a.ir.attackProfile.isMeleeBase) && isPrimaryRangeCarryLike(a.ir))
  );
  let disengageScore = disengageCore.length * 24 + (counterEngagePayoff.length >= 1 ? 20 : 0);
  disengageScore = Math.max(10, Math.min(88, disengageScore));
  const disengageRealizable =
    disengageScore >= 60 && disengageCore.length >= 2 && counterEngagePayoff.length >= 1;

  plans.push({
    winCondition: 'DISENGAGE_COUNTER_ENGAGE',
    realizable: disengageRealizable,
    status: deriveStatus(disengageRealizable, disengageScore, disengageCore.length >= 1),
    score: disengageScore,
    responsibleChampions: disengageCore.map(d => d.championId).slice(0, 3),
    plan: 'Absorber y reiniciar la primera embestida enemiga con desenganche para contraatacar cuando sus cooldowns estén agotados.',
    prerequisites: [
      'Al menos 2 campeones con herramientas reales de desenganche/rescate',
      'Daño o contra-iniciación para castigar al rival sobreextendido',
    ],
    limitations: [
      ...(disengageCore.length < 2
        ? ['Herramientas insuficientes para frenar múltiples amenazas frontales']
        : []),
      ...(counterEngagePayoff.length === 0
        ? ['Falta castigo ofensivo tras reiniciar la pelea']
        : []),
    ],
    counterEvidence: enemySquad.flatMap(b => {
      const bp = getEnemyBypassProfileFromIR(b.ir);
      if (bp.hasSustainedCCImmunity) {
        const keyLabel = bp.sustainedImmunityKeys.join('/') || 'R';
        return [`${b.championId} (${keyLabel}) ignora parte del desenganche mediante inmunidad sostenida a CC`];
      }
      if (bp.hasAllDashesUnstoppable) {
        const keyLabel = bp.unstoppableDashKeys.join('/') || 'R';
        return [`${b.championId} (${keyLabel}) ignora interrupciones solo durante su desplazamiento imparable`];
      }
      return [];
    }),
    counterplay: ['Jugar con hostigamiento a distancia sin comprometer all-in'],
    reasons: [
      disengageCore.length >= 2
        ? `${disengageCore.length} capas de desenganche activo (${disengageCore.map(d => d.championId).join(', ')})`
        : 'Desenganche limitado',
      counterEngagePayoff.length > 0
        ? 'Contraataque viable tras absorber la entrada rival'
        : 'Falta seguimiento de contraataque',
    ],
  });

  // 15. ZONE_CONTROL
  const dedicatedZoneControllers = allySquad.filter(a => {
    const { ir } = a;
    return (
      isFieldTrue(ir.utility.createsTerrain) ||
      isFieldTrue(ir.crowdControlSummary.perimeterStun) ||
      isFieldTrue(ir.crowdControlSummary.antiDashZone) ||
      isFieldTrue(ir.crowdControlSummary.grounding) ||
      (isFieldFalse(ir.attackProfile.isMeleeBase) &&
        isFieldTrue(ir.utility.hasAOEInitiation) &&
        isFieldTrue(ir.damageProfile.dealsMagic)) ||
      isDeployableSustainedZoneMage(ir)
    );
  });
  const zonePayoff = allySquad.filter(a => {
    const { ir } = a;
    return (
      isFieldFalse(ir.attackProfile.isMeleeBase) &&
      fieldNumOr(ir.attackProfile.baseRange, 0) >= 500 &&
      (ir.macroAndTemporal.waveclear.value === 'HIGH' ||
        ir.macroAndTemporal.waveclear.value === 'VERY_HIGH' ||
        isPrimaryRangeCarryLike(ir))
    );
  });
  const enemyZoneBypassers = enemySquad
    .map(b => ({ participant: b, bypass: getEnemyBypassProfileFromIR(b.ir) }))
    .filter(({ bypass }) => bypass.hasBlinks || bypass.hasSustainedCCImmunity);
  let zoneScore =
    dedicatedZoneControllers.length * 24 +
    (zonePayoff.length > 0 ? 18 : 0) -
    enemyZoneBypassers.length * 10;
  zoneScore = Math.max(10, Math.min(88, zoneScore));
  const zoneRealizable =
    zoneScore >= 60 && dedicatedZoneControllers.length >= 2 && zonePayoff.length >= 1;

  plans.push({
    winCondition: 'ZONE_CONTROL',
    realizable: zoneRealizable,
    status: deriveStatus(zoneRealizable, zoneScore, dedicatedZoneControllers.length >= 1),
    score: zoneScore,
    responsibleChampions: dedicatedZoneControllers.map(z => z.championId).slice(0, 5),
    plan: 'Sellar accesos estrechos, terreno y cuellos de botella de río para denegar entradas rivales y forzar combates en zonas favorables.',
    prerequisites: [
      'Al menos 2 fuentes de control de área, terreno o perímetro defensivo',
      'Limpieza de oleadas o daño sostenido para capitalizar la retención de zona',
    ],
    limitations: [
      ...(dedicatedZoneControllers.length < 2
        ? ['Control de zona insuficiente para cerrar múltiples ángulos de río']
        : []),
      ...(zonePayoff.length === 0
        ? ['Falta daño a distancia para castigar a quienes queden atrapados fuera de zona']
        : []),
    ],
    counterEvidence: enemyZoneBypassers.map(({ participant, bypass }) => {
      if (bypass.hasBlinks && bypass.hasSustainedCCImmunity) {
        const keyLabel = bypass.sustainedImmunityKeys.join('/') || 'R';
        return `${participant.championId} puede cruzar barreras con parpadeo o inmunidad sostenida a CC (${keyLabel})`;
      }
      if (bypass.hasBlinks) {
        return `${participant.championId} puede cruzar barreras con parpadeo`;
      }
      const keyLabel = bypass.sustainedImmunityKeys.join('/') || 'R';
      return `${participant.championId} (${keyLabel}) atraviesa zonas de control con inmunidad sostenida a CC`;
    }),
    counterplay: [
      'Flanquear con parpadeos antes de que se fije la posición',
      'Desgaste a distancia superior fuera de la zona',
    ],
    reasons: [
      dedicatedZoneControllers.length >= 2
        ? `${dedicatedZoneControllers.length} controladores de área/terreno (${dedicatedZoneControllers.map(z => z.championId).join(', ')})`
        : 'Control de área y perímetro limitado',
      zonePayoff.length > 0
        ? 'Retaguardia con alcance para castigar los accesos bloqueados'
        : 'Falta seguimiento sostenido sobre las zonas cerradas',
    ],
  });

  // 16. SKIRMISH_PRESSURE
  const skirmishPieces = allySquad.filter(
    a =>
      a.roleInfo.isConfirmedOrAllPlausibleIn(['TOP', 'JUNGLE', 'MID', 'SUPPORT']) &&
      laneRatingToLevel(a.ir.macroAndTemporal.earlyPower.value) >= 3 &&
      (dashIntensityOf(a.ir) === 'HIGH' ||
        isFieldTrue(a.ir.crowdControlSummary.pointAndClickCC) ||
        isFieldTrue(a.ir.crowdControlSummary.knockup) ||
        isFieldTrue(a.ir.crowdControlSummary.disengagePeel) ||
        a.ir.macroAndTemporal.allIn.value === 'HIGH' ||
        a.ir.macroAndTemporal.allIn.value === 'VERY_HIGH')
  );
  const prioSupportLanes = allySquad.filter(
    a =>
      !a.roleInfo.couldFillRole('JUNGLE') &&
      a.roleInfo.plausibleRoles.length > 0 &&
      laneRatingToLevel(a.ir.macroAndTemporal.lanePriority.value) >= 3
  );
  let skirmishScore =
    skirmishPieces.length * 16 +
    prioSupportLanes.length * 11 -
    enemyAntiSnowball.length * 8 -
    enemyDisengage.length * 6;
  skirmishScore = Math.max(10, Math.min(74, skirmishScore));
  const skirmishRealizable =
    skirmishScore >= 60 && skirmishPieces.length >= 2 && prioSupportLanes.length >= 1;

  plans.push({
    winCondition: 'SKIRMISH_PRESSURE',
    realizable: skirmishRealizable,
    status: deriveStatus(skirmishRealizable, skirmishScore, skirmishPieces.length >= 1),
    score: skirmishScore,
    responsibleChampions: skirmishPieces.map(s => s.championId).slice(0, 5),
    plan: 'Dominar escaramuzas 2v2 y 3v3 en río y jungla aprovechando prioridad de líneas para rotar primero y romper el mapa antes del 5v5.',
    prerequisites: [
      'Al menos 2 campeones fuertes en escaramuza temprana (río 2v2 / 3v3)',
      'Prioridad real en al menos una línea adyacente para rotar primero',
    ],
    limitations: [
      ...(skirmishPieces.length < 2 ? ['Falta fuerza combinada en escaramuzas de río'] : []),
      ...(prioSupportLanes.length === 0
        ? ['Sin líneas con prioridad para acompañar invasiones o cangrejos']
        : []),
    ],
    counterEvidence: enemyAntiSnowball.map(
      e => `${e.championId} absorbe oleadas bajo torre y niega escaramuzas tempranas`
    ),
    counterplay: ['Ceder el primer río, wardear entradas de jungla y forzar 5v5 más tarde'],
    reasons: [
      skirmishPieces.length >= 2
        ? `${skirmishPieces.length} piezas activas de escaramuza (${skirmishPieces.map(s => s.championId).join(', ')})`
        : 'Presión insuficiente en 2v2 / 3v3',
      prioSupportLanes.length > 0
        ? `Respaldado por prioridad en ${prioSupportLanes.map(l => l.roleInfo.effectiveRole).join(', ')}`
        : 'Líneas sin prioridad para respaldar rotaciones de río',
    ],
  });

  // Orden estricto: realizables primero, luego score descendente
  plans.sort((a, b) => {
    if (a.realizable !== b.realizable) {
      return a.realizable ? -1 : 1;
    }
    return b.score - a.score;
  });

  return plans;
}

/* ───────────────────── Systemic Strategic Evaluators (No Fixed Label Bonuses) ───────────────────── */

export interface SystemicLedgerDelta {
  id: string;
  description: string;
  shift: number;
  champions: string[];
}

export interface WinConditionSystemAnalysis {
  plans: PlanViability[];
  synergies: SystemicLedgerDelta[];
  conflicts: SystemicLedgerDelta[];
  missingExecutionTools: string[];
}

/**
 * Evalúa compatibilidad, requisitos, redundancias dañinas y contradicciones entre condiciones de victoria.
 * Cero bonos planos por etiqueta: todo desplazamiento parte de requisitos reales cumplidos o faltantes.
 */
export function evaluateWinConditionSystem(
  allyInput: WinConditionTeamInput,
  enemyInput: WinConditionTeamInput,
  context?: WinConditionContext
): WinConditionSystemAnalysis {
  const allyRaw = extractRawParticipants(allyInput);
  const enemyRaw = extractRawParticipants(enemyInput);

  const { boardIR, allySide, allySideIR, enemySideIR } = resolveBoardIRForTeamInputs(
    allyRaw,
    enemyRaw,
    context
  );
  const irOf = resolveCanonicalIRLookup(context?.canonicalById, boardIR);

  const plans = identifyTeamWinConditions(allyRaw, enemyRaw, {
    ...context,
    boardIR,
    allySide,
  });

  const synergies: SystemicLedgerDelta[] = [];
  const conflicts: SystemicLedgerDelta[] = [];
  const missingExecutionTools: string[] = [];

  if (allyRaw.length < 2) {
    return { plans, synergies, conflicts, missingExecutionTools };
  }

  const allySquad: CanonParticipant[] = allyRaw.map(raw => {
    const ir = irOf(raw.championId);
    return {
      championId: raw.championId,
      role: raw.roleConfirmed === false ? 'UNKNOWN' : raw.role,
      roleConfirmed: raw.roleConfirmed !== false,
      ir,
      roleInfo: resolveParticipantRoleInfo(raw, allySideIR, ir),
    };
  });

  const enemySquad: CanonParticipant[] = enemyRaw.map(raw => {
    const ir = irOf(raw.championId);
    return {
      championId: raw.championId,
      role: raw.roleConfirmed === false ? 'UNKNOWN' : raw.role,
      roleConfirmed: raw.roleConfirmed !== false,
      ir,
      roleInfo: resolveParticipantRoleInfo(raw, enemySideIR, ir),
    };
  });

  const openRoles = allySideIR.openRoles;
  const openSlotsRemaining = allySideIR.emptySlotUncertainty.emptySlotCount;
  const tankCount = allySquad.filter(a =>
    isFieldTrue(a.ir.survivability.inflatedResistancesTank)
  ).length;
  const engageTools = allySquad.filter(a => {
    const { ir } = a;
    return (
      (isFieldTrue(ir.attackProfile.isMeleeBase) &&
        (isFieldTrue(ir.utility.hasAOEInitiation) ||
          isFieldTrue(ir.crowdControlSummary.knockup) ||
          isFieldTrue(ir.crowdControlSummary.suppression) ||
          (isFieldTrue(ir.crowdControlSummary.pointAndClickCC) &&
            hasAnyDashOrChargeMobility(ir)))) ||
      isFieldTrue(ir.crowdControlSummary.hook) ||
      (isFieldFalse(ir.attackProfile.isMeleeBase) &&
        isFieldTrue(ir.utility.hasMajorProjectileUlt) &&
        hasHardCcUlt(ir))
    );
  });
  const carrySquishies = allySquad.filter(
    a =>
      !isFieldTrue(a.ir.survivability.inflatedResistancesTank) &&
      isFieldFalse(a.ir.attackProfile.isMeleeTeamfight) &&
      !isCanonicalPeeler(a.ir)
  );
  const peelCount = allySquad.filter(
    a =>
      isCanonicalPeeler(a.ir) ||
      hasAllyDiveRescueAbility(a.ir) ||
      isFieldTrue(a.ir.crowdControlSummary.antiDashZone)
  ).length;
  const hasRealDisengage = allySquad.some(
    a =>
      isFieldTrue(a.ir.crowdControlSummary.antiDashZone) ||
      hasAllyDiveRescueAbility(a.ir) ||
      (isFieldTrue(a.ir.crowdControlSummary.disengagePeel) && isCanonicalPeeler(a.ir))
  );

  // 1. Alta concentración de daño sin frontline ni iniciación confiable
  if (allySquad.length >= 3 && tankCount === 0 && engageTools.length === 0 && carrySquishies.length >= 2) {
    const frontlineRolesOpen = openRoles.filter(
      r => r === 'TOP' || r === 'JUNGLE' || r === 'SUPPORT'
    ).length;
    const isCritical =
      openSlotsRemaining === 0 || (openSlotsRemaining <= 1 && frontlineRolesOpen === 0);
    missingExecutionTools.push('Sin frontline ni iniciación confiable para habilitar peleas');
    conflicts.push({
      id: `NO_FRONTLINE_OR_ENGAGE_HIGH_DAMAGE_${allySquad.map(a => a.championId).slice(0, 3).join('_')}`,
      description: `Mucho daño en ${carrySquishies.map(c => c.championId).join(', ')}, pero sin frontline ni iniciación confiable: nadie absorbe el primer choque ni abre peleas.`,
      shift: isCritical ? -4.0 : openSlotsRemaining <= 1 ? -3.0 : -1.5,
      champions: carrySquishies.map(c => c.championId),
    });
  }

  // 2. Redundancia dañina: 3+ carries frágiles sin frontline ni peel
  if (carrySquishies.length >= 3 && tankCount === 0 && peelCount === 0 && openSlotsRemaining <= 1) {
    conflicts.push({
      id: `REDUNDANCY_EXPOSED_BACKLINE_CARRIES_${carrySquishies.map(c => c.championId).slice(0, 3).join('_')}`,
      description: `Redundancia dañina de retaguardia frágil (${carrySquishies.map(c => c.championId).join(', ')}) sin primera línea ni pelado para sostenerla.`,
      shift: openSlotsRemaining === 0 ? -3.0 : -2.0,
      champions: carrySquishies.map(c => c.championId),
    });
  }

  // 2b. Saturación de engage/utilidad sin DPS sostenido de carry para cerrar peleas
  const utilityEngagePieces = allySquad.filter(a => {
    const { ir, roleInfo } = a;
    return (
      isFieldTrue(ir.survivability.inflatedResistancesTank) ||
      (isFieldTrue(ir.utility.enchanterSteroid) &&
        !(
          roleInfo.isConfirmedOrAllPlausibleIn(['MID']) &&
          ir.damageProfile.primaryStyle.value === 'MAGIC' &&
          isFieldTrue(ir.utility.hasAOEInitiation)
        )) ||
      (isFieldTrue(ir.attackProfile.isMeleeBase) &&
        (isFieldTrue(ir.utility.hasAOEInitiation) ||
          isFieldTrue(ir.crowdControlSummary.knockup) ||
          isFieldTrue(ir.crowdControlSummary.disengagePeel) ||
          hasAnyDashOrChargeMobility(ir)))
    );
  });
  const sustainedCarryDps = allySquad.filter(a => {
    const { ir } = a;
    const tfRange = fieldNumOr(
      ir.attackProfile.teamfightRange,
      fieldNumOr(ir.attackProfile.baseRange, 0)
    );
    const cadence = ir.damageProfile.cadence.value;
    return (
      (isFieldFalse(ir.attackProfile.isMeleeTeamfight) &&
        (cadence === 'ON_HIT_HYPERCARRY' ||
          (cadence === 'AUTO_ATTACK_SUSTAINED' && tfRange >= 525))) ||
      (isFieldTrue(ir.attackProfile.isMeleeBase) &&
        (cadence === 'AUTO_ATTACK_SUSTAINED' || cadence === 'ON_HIT_HYPERCARRY') &&
        (isFieldTrue(ir.damageProfile.trueDamageThreat) ||
          isFieldTrue(ir.damageProfile.percentMaxHp) ||
          cadence === 'ON_HIT_HYPERCARRY'))
    );
  });
  const hasPhysicalAdcCarry = allySquad.some(
    a =>
      a.roleInfo.isConfirmedOrAllPlausibleIn(['ADC']) &&
      a.ir.damageProfile.primaryStyle.value === 'PHYSICAL' &&
      !isFieldTrue(a.ir.survivability.inflatedResistancesTank)
  );
  // Con roles inciertos / slots vacíos donde ADC sigue abierto o incierto en flex, no emitir falso déficit cerrado.
  const adcSlotCouldStillResolveDps =
    openRoles.includes('ADC') &&
    !allySquad.some(a => a.roleInfo.confirmedRole === 'ADC');
  if (
    openSlotsRemaining <= 1 &&
    (utilityEngagePieces.length >= 4 || (utilityEngagePieces.length >= 3 && !hasPhysicalAdcCarry)) &&
    sustainedCarryDps.length === 0 &&
    !adcSlotCouldStillResolveDps
  ) {
    const enemyTanksCount = enemySquad.filter(e =>
      isFieldTrue(e.ir.survivability.inflatedResistancesTank)
    ).length;
    missingExecutionTools.push(
      'Saturación de engage/utilidad sin carry de DPS sostenido para convertir peleas'
    );
    conflicts.push({
      id: `ENGAGE_WITHOUT_DAMAGE_FOLLOWUP_${utilityEngagePieces.slice(0, 2).map(u => u.championId).join('_')}`,
      description: `Exceso de iniciación/utilidad (${utilityEngagePieces.map(u => u.championId).join(', ')}) sin daño sostenido suficiente para derribar objetivos y tanques${enemyTanksCount >= 2 ? ' frente a doble frontline rival' : ''}.`,
      shift: enemyTanksCount >= 2 ? -4.0 : -3.0,
      champions: utilityEngagePieces.slice(0, 3).map(u => u.championId),
    });
  }

  // 3. Contradicción Split-push vs 5v5 Wombo
  const splitPlan = plans.find(p => p.winCondition === 'SPLIT_PUSH_PRESSURE');
  const womboPlan = plans.find(p => p.winCondition === 'WOMBO_COMBO');
  const splitDuelists = allySquad.filter(
    a => a.roleInfo.isConfirmedOrAllPlausibleIn(['TOP', 'MID']) && isCanonicalSplitPusher(a.ir)
  );
  const womboSetups = allySquad.filter(
    a =>
      isFieldTrue(a.ir.utility.hasAOEInitiation) &&
      (isFieldTrue(a.ir.crowdControlSummary.knockup) ||
        isFieldTrue(a.ir.crowdControlSummary.suppression))
  );
  if (splitDuelists.length >= 1 && womboSetups.length >= 2) {
    conflicts.push({
      id: `SPLIT_VS_WOMBO_CONTRADICTION_${splitDuelists[0].championId}_${womboSetups[0].championId}`,
      description: `Contradicción estratégica: ${splitDuelists[0].championId} exige dividir el mapa 1-4 mientras ${womboSetups.map(w => w.championId).join(' + ')} depende de agrupar 5v5.`,
      shift: -2.0,
      champions: [splitDuelists[0].championId, womboSetups[0].championId],
    });
  } else if (
    splitDuelists.length >= 1 &&
    openSlotsRemaining <= 1 &&
    splitPlan &&
    !splitPlan.realizable &&
    womboPlan &&
    womboPlan.score < 55
  ) {
    missingExecutionTools.push('Split push sin 4-man stall con rango y desenganche');
  }

  // 4. Fricción Poke vs Hard-Dive y poke expuesto ante multi-dive confirmado
  const pokeThreats = allySquad.filter(a => {
    const { ir } = a;
    if (!isFieldFalse(ir.attackProfile.isMeleeTeamfight)) return false;
    const tfRange = fieldNumOr(
      ir.attackProfile.teamfightRange,
      fieldNumOr(ir.attackProfile.baseRange, 0)
    );
    return tfRange >= 575 || laneRatingToLevel(ir.macroAndTemporal.poke.value) >= 4;
  });
  const meleeDivers = allySquad.filter(
    a =>
      isFieldTrue(a.ir.attackProfile.isMeleeBase) &&
      (dashIntensityOf(a.ir) === 'HIGH' || isFieldTrue(a.ir.utility.hasAOEInitiation)) &&
      !isFieldTrue(a.ir.survivability.inflatedResistancesTank)
  );
  const enemyHardDivers = enemySquad.filter(
    b =>
      dashIntensityOf(b.ir) === 'HIGH' ||
      hasBlinkAbility(b.ir) ||
      isFieldTrue(b.ir.abilityMobilitySummary.hasLinearCharge)
  );
  if (openSlotsRemaining <= 1 && pokeThreats.length >= 2 && meleeDivers.length >= 2 && !hasRealDisengage) {
    conflicts.push({
      id: `POKE_VS_DIVE_TENSION_${pokeThreats[0].championId}_${meleeDivers[0].championId}`,
      description: `Tensión Poke vs Dive: ${pokeThreats.map(p => p.championId).join(', ')} necesita desgaste previo, pero ${meleeDivers.map(d => d.championId).join(', ')} fuerza entradas rápidas sin desenganche.`,
      shift: -2.0,
      champions: [pokeThreats[0].championId, meleeDivers[0].championId],
    });
  } else if (
    openSlotsRemaining <= 1 &&
    pokeThreats.length >= 2 &&
    enemyHardDivers.length >= 2 &&
    !hasRealDisengage
  ) {
    conflicts.push({
      id: `POKE_SIEGE_EXPOSED_VS_ENGAGE_${pokeThreats[0].championId}_${enemyHardDivers[0].championId}`,
      description: `Plan de poke/asedio (${pokeThreats.map(p => p.championId).join(', ')}) expuesto sin desenganche frente a ${enemyHardDivers.map(e => e.championId).join(', ')}.`,
      shift: -2.0,
      champions: pokeThreats.slice(0, 2).map(p => p.championId),
    });
  }

  // 4b. Hipercarry desprotegido frente a multi-dive
  const protectCarries = allySquad.filter(a => {
    const { ir, roleInfo } = a;
    const isCarryRole =
      roleInfo.isConfirmedOrAllPlausibleIn(['ADC', 'MID']) ||
      (roleInfo.isConfirmedOrAllPlausibleIn(['TOP']) && ir.macroAndTemporal.scaling.value === 'VERY_HIGH');
    if (!isCarryRole || !isFieldFalse(ir.attackProfile.isMeleeTeamfight)) return false;
    const tfRange = fieldNumOr(
      ir.attackProfile.teamfightRange,
      fieldNumOr(ir.attackProfile.baseRange, 0)
    );
    const cadence = ir.damageProfile.cadence.value;
    return (
      cadence === 'ON_HIT_HYPERCARRY' ||
      (cadence === 'AUTO_ATTACK_SUSTAINED' && tfRange >= 525)
    );
  });
  if (protectCarries.length >= 1 && enemyHardDivers.length >= 2) {
    const cov = assessCanonicalCarryProtection(
      protectCarries[0],
      allySquad,
      enemySquad,
      pItem => pItem.ir
    ).coverage;
    if (cov !== null && cov < 0.5) {
      if (openSlotsRemaining <= 1) {
        conflicts.push({
          id: `HYPERCARRY_EXPOSED_MULTI_DIVE_${protectCarries[0].championId}`,
          description: `${protectCarries[0].championId} queda sin cobertura real (${Math.round(cov * 100)}%) frente al dive múltiple rival (${enemyHardDivers.map(e => e.championId).join(', ')}) con casi todo el quinteto cerrado.`,
          shift: -2.0,
          champions: [protectCarries[0].championId],
        });
      } else {
        missingExecutionTools.push(
          `Falta pelado/protección para ${protectCarries[0].championId} ante ${enemyHardDivers.map(e => e.championId).join(', ')} (pendiente en ${openRoles.length} slot(s) abierto(s))`
        );
      }
    }
  }

  // 4c. Control de zona/foso sin DPS sostenido para objetivos épicos (excluye %HP base de tanques)
  const zoneControllers = allySquad.filter(
    a =>
      isFieldTrue(a.ir.utility.createsTerrain) ||
      (isFieldFalse(a.ir.attackProfile.isMeleeBase) &&
        isFieldTrue(a.ir.utility.hasAOEInitiation)) ||
      isFieldTrue(a.ir.crowdControlSummary.antiDashZone) ||
      isFieldTrue(a.ir.crowdControlSummary.grounding)
  );
  const sustainedEpicDps = allySquad.filter(
    a =>
      isPrimaryRangeCarryLike(a.ir) || isFieldTrue(a.ir.damageProfile.sustainedAntiTank)
  );
  if (openSlotsRemaining <= 1 && zoneControllers.length >= 2 && sustainedEpicDps.length === 0) {
    missingExecutionTools.push('Control de foso sin DPS sostenido para asegurar Barón/Dragón');
    conflicts.push({
      id: `OBJECTIVE_ZONE_NO_EPIC_DPS_${zoneControllers[0].championId}`,
      description: `Control de zona alrededor de objetivos (${zoneControllers.map(z => z.championId).join(', ')}), pero sin DPS sostenido para derretir Dragón o Barón rápidamente.`,
      shift: -1.5,
      champions: zoneControllers.slice(0, 2).map(z => z.championId),
    });
  }

  // 5. Sin condición de victoria realizable con 4+ selecciones (distinto de draft parcial <4)
  const realizablePlans = plans.filter(p => p.realizable);
  if (openSlotsRemaining <= 1 && realizablePlans.length === 0 && (plans[0]?.score ?? 0) < 55) {
    missingExecutionTools.push('Ninguna condición de victoria alcanza sus prerrequisitos completos');
    conflicts.push({
      id: `NO_REALIZABLE_WIN_CONDITION_${allySquad.map(a => a.championId).slice(0, 3).join('_')}`,
      description: 'La composición carece de una condición de victoria plenamente realizable en 4+ selecciones.',
      shift: -2.0,
      champions: allySquad.slice(0, 3).map(a => a.championId),
    });
  } else if (openSlotsRemaining > 1 && realizablePlans.length === 0) {
    missingExecutionTools.push(
      `Plan en definición por draft parcial (${allySquad.length}/5): faltan ${openRoles.join(', ')}`
    );
  }

  // 6. Sinergias multivectoriales compatibles (acotadas y deduplicadas)
  const hasWC = (w: WinConditionType) =>
    plans.some(p => p.winCondition === w && (p.realizable || p.score >= 62));
  if (allySquad.length >= 3 && conflicts.length === 0) {
    if (hasWC('POKE_SIEGE') && (hasWC('ZONE_CONTROL') || hasWC('DISENGAGE_COUNTER_ENGAGE'))) {
      synergies.push({
        id: `COMPATIBLE_POKE_ZONE_DISENGAGE_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Sinergia estructural: el poke/asedio se protege con control de zona o desenganche, forzando al rival a entrar en desventaja.',
        shift: 2.0,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    } else if (
      hasWC('FRONT_TO_BACK_TEAMFIGHT') &&
      (hasWC('PROTECT_THE_HYPERCARRY') || hasWC('OBJECTIVE_CONTROL'))
    ) {
      synergies.push({
        id: `COMPATIBLE_FRONT_TO_BACK_SYSTEM_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Sinergia estructural: primera línea sólida, control de objetivos y daño sostenido protegido convergen en el mismo plan 5v5.',
        shift: 2.0,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    } else if (
      hasWC('SKIRMISH_PRESSURE') &&
      (hasWC('EARLY_TEMPO_SNOWBALL') || hasWC('PICK_ISOLATION'))
    ) {
      synergies.push({
        id: `COMPATIBLE_SKIRMISH_PICK_TEMPO_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Sinergia estructural: las líneas con prioridad y herramientas de captura alimentan escaramuzas tempranas y control del río.',
        shift: 1.5,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    }
  }

  return { plans, synergies, conflicts, missingExecutionTools };
}
