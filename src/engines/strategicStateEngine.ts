/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Motor Integrado de Estado Estratégico, Coherencia Táctica y Análisis Contrafactual.
 * Fuente única compartida entre Evaluación de Draft, Recomendaciones Contextuales,
 * Evolución Turno a Turno y Telemetría Táctica en Vivo.
 * Zero dependencia externa; 100% determinista sobre las capas mecánicas verificadas.
 */

import { Champion, DraftState, Role, Side } from '../types';
import type { DraftBoardIR } from './canonical';
import {
  AccessAndControlProfile,
  ClassifiedNeed,
  ContextualMechanicalInteraction,
  CounterfactualImpact,
  EngageDeliveryMode,
  EngageToolTaxonomy,
  InteractionClassificationSummary,
  TeamIdentityCoherence,
  TeamStrategicState,
  TempoScalingProfile,
  WinConditionAssessment,
  WinConditionStatusV2,
  computeOverallValue,
} from '../types/draftEvidence';
import { getChampionCapabilities, ChampionCapabilities } from '../utils/championCapabilities';
import { getChampionLaneProfile, ChampionLaneProfile } from '../utils/championLaneProfiles';
import { getChampionRoleProfile, ALL_ROLES } from '../utils/championRoles';
import {
  analyzeJungleLaneDependencies,
  evaluateCompositionValue,
  evaluateRoleAndResourceEconomy,
  evaluateTemporalComparison,
  evaluateWinConditionSystem,
  isMajorTrueDamageThreat,
  ratingToLevel,
  PlanViability,
  TeamCompositionParticipant,
  WinConditionType,
  WinConditionSystemAnalysis,
} from '../utils/compositionValueEngine';
import { evaluateAllMechanicalInteractions } from '../utils/mechanicalInteractions';
import { getAbilityMobilityGuardProfile } from './interactions';
import { OFFICIAL_173_CHAMPIONS } from '../utils/officialChampionsData';
import { isGeneralizedSplitPusher, isPeelerChampion } from '../utils/relationshipEngine';

export const WIN_CONDITION_LABELS_ES: Record<WinConditionType, string> = {
  FRONT_TO_BACK_TEAMFIGHT: 'Pelea Frontal (Front-to-Back)',
  DIVE_ASSASSINATION: 'Dive y Acceso a Retaguardia',
  ANTI_DIVE_PEEL: 'Anti-Dive y Pelado Defensivo',
  WOMBO_COMBO: 'Wombo Combo en Área',
  POKE_SIEGE: 'Poke y Asedio a Distancia',
  SPLIT_PUSH_PRESSURE: 'Split Push 1-4 / Presión Lateral',
  PICK_ISOLATION: 'Cazadas y Pick-Off',
  CATCH_COLLAPSE: 'Colapso sobre Rotaciones',
  PROTECT_THE_HYPERCARRY: 'Proteger al Hypercarry',
  SCALING_INSURANCE: 'Seguro de Escalado Tardío',
  OBJECTIVE_CONTROL: 'Control de Objetivos y Foso',
  EARLY_TEMPO_SNOWBALL: 'Tempo Temprano y Bola de Nieve',
  DISENGAGE_COUNTER_ENGAGE: 'Desenganche y Contraataque',
  SIDE_LANE_PRESSURE: 'Doble Presión Lateral (1-3-1)',
  ZONE_CONTROL: 'Control de Zonas y Terreno',
  SKIRMISH_PRESSURE: 'Escaramuza y Presión de Río',
};

const WIN_CONDITION_STATUS_LABELS_ES: Record<WinConditionStatusV2, string> = {
  VIABLE: 'Viable',
  VIABLE_WITH_REQUIREMENTS: 'Viable con requisitos',
  SECONDARY: 'Secundaria',
  CONTRADICTORY: 'Con fricción',
  UNRESOLVED: 'En definición',
};

function resolveChampionObj(idOrName: string, roster?: Champion[]): Champion {
  const lower = idOrName.toLowerCase();
  const list = roster && roster.length > 0 ? roster : OFFICIAL_173_CHAMPIONS;
  const found =
    list.find(c => c.id.toLowerCase() === lower || c.name.toLowerCase() === lower) ||
    OFFICIAL_173_CHAMPIONS.find(c => c.id.toLowerCase() === lower || c.name.toLowerCase() === lower);
  if (found) return found;
  return {
    id: idOrName,
    name: idOrName,
    title: '',
    image: '',
    tags: [],
  };
}

interface HydratedSlot {
  championId: string;
  championName: string;
  /** 'UNKNOWN' cuando el rol no está confirmado: no se usa como información conocida. */
  role: Role | 'UNKNOWN';
  /** Rol declarado en el slot (no confirmado); solo para mostrar posibilidades, nunca como dato. */
  slotRole?: Role;
  roleConfirmed: boolean;
  cap: ChampionCapabilities;
  prof: ChampionLaneProfile;
}

function hydrateTeam(
  picks: TeamCompositionParticipant[],
  roster?: Champion[]
): HydratedSlot[] {
  return picks
    .filter(p => Boolean(p.championId))
    .map(p => {
      const obj = resolveChampionObj(p.championId, roster);
      return {
        championId: obj.id,
        championName: obj.name || obj.id,
        role: p.roleConfirmed === false ? 'UNKNOWN' : p.role,
        slotRole: p.role,
        roleConfirmed: p.roleConfirmed !== false,
        cap: getChampionCapabilities(obj.id),
        prof: getChampionLaneProfile(obj.id),
      };
    });
}

function deriveEngageMode(cap: ChampionCapabilities, championId: string): {
  mode: EngageDeliveryMode | null;
  isPrimaryEngage: boolean;
  reliable: boolean;
  description: string;
} {
  if (cap.crowdControl.hasHook) {
    return {
      mode: 'HOOK',
      isPrimaryEngage: true,
      reliable: !cap.isMelee,
      description: 'Gancho de atracción lineal (bloqueable por súbditos/frontline o escudo de hechizos)',
    };
  }
  if (cap.mobility.hasBlinks && (cap.offensive.hasAOEInitiation || cap.crowdControl.hasKnockup || cap.crowdControl.hasPointAndClickCC)) {
    return {
      mode: 'BLINK',
      isPrimaryEngage: true,
      reliable: true,
      description: 'Parpadeo instantáneo (evade zonas anti-dash y atraviesa obstáculos)',
    };
  }
  const mobGuard = getAbilityMobilityGuardProfile(championId);
  const unstoppableEngage = Boolean(mobGuard.hasAllDashesUnstoppable || mobGuard.hasSustainedCCImmunity);
  if (cap.mobility.hasLinearCharge && (cap.offensive.hasAOEInitiation || cap.crowdControl.hasKnockup || cap.isMelee)) {
    return {
      mode: 'LINEAR_CHARGE',
      isPrimaryEngage: true,
      reliable: unstoppableEngage,
      description: unstoppableEngage
        ? 'Carga lineal imparable (inmune a interrupción en trayecto)'
        : 'Carga lineal telegrafiada (interrumpible por desplazamiento o anti-dash)',
    };
  }
  if (cap.mobility.hasDashes && !cap.mobility.requiresAllyTarget && (cap.offensive.hasAOEInitiation || cap.crowdControl.hasKnockup || cap.crowdControl.hasSuppression || cap.crowdControl.hasPointAndClickCC)) {
    return {
      mode: 'DASH',
      isPrimaryEngage: Boolean(cap.offensive.hasAOEInitiation || cap.crowdControl.hasKnockup),
      reliable: unstoppableEngage,
      description: unstoppableEngage
        ? 'Desplazamiento frontal con inmunidad a CC'
        : 'Desplazamiento frontal (vulnerable a grounding/anti-dash y desplazamiento en vuelo)',
    };
  }
  if (!cap.isMelee && (cap.offensive.hasMajorProjectileUlt || cap.offensive.hasAOEInitiation) && (cap.crowdControl.hasKnockup || cap.crowdControl.hasPerimeterStun || cap.crowdControl.hasSuppression)) {
    return {
      mode: 'LONG_RANGE_CATCH',
      isPrimaryEngage: true,
      reliable: false,
      description: 'Iniciación a distancia por proyectil o zona (sujeta a muro de proyectiles o limpieza)',
    };
  }
  if (cap.isMelee && cap.offensive.hasAOEInitiation) {
    return {
      mode: 'WALK_APPROACH',
      isPrimaryEngage: false,
      reliable: false,
      description: 'Aproximación a pie sin gap-close instantáneo (kiteable sin flanco o aceleración)',
    };
  }
  return { mode: null, isPrimaryEngage: false, reliable: false, description: '' };
}

function buildTempoProfile(allySquad: HydratedSlot[], openRoles: Role[]): TempoScalingProfile {
  if (allySquad.length === 0) {
    return {
      earlyScore: 50,
      midScore: 50,
      lateScore: 50,
      dominantWindow: 'UNRESOLVED',
      spikeDependencies: [],
      snowballVsStabilization: 'Tablero inicial abierto sin curva temporal definida todavía.',
    };
  }

  // Weight ratingToLevel (0..4) to 0..100 cleanly without fake winrates
  const avg = (vals: number[]) =>
    vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 25) : 50;

  const earlyScore = avg(allySquad.map(a => ratingToLevel(a.prof?.earlyPower)));
  const midScore = avg(allySquad.map(a => ratingToLevel(a.prof?.midPower)));
  const lateScore = avg(
    allySquad.map(a => Math.max(ratingToLevel(a.prof?.latePower), ratingToLevel(a.prof?.scaling)))
  );

  let dominantWindow: TempoScalingProfile['dominantWindow'] = 'BALANCED';
  if (allySquad.length <= 1) {
    dominantWindow = 'UNRESOLVED';
  } else if (earlyScore >= lateScore + 14 && earlyScore >= midScore + 4) {
    dominantWindow = 'EARLY';
  } else if (lateScore >= earlyScore + 14 && lateScore >= midScore) {
    dominantWindow = 'LATE';
  } else if (midScore >= earlyScore + 10 && midScore >= lateScore + 8) {
    dominantWindow = 'MID';
  }

  const highCdCount = allySquad.filter(a => a.prof?.cooldownDependence === 'HIGH' || a.prof?.cooldownDependence === 'VERY_HIGH').length;
  const highManaCount = allySquad.filter(a => a.prof?.resourceDependence === 'HIGH' || a.prof?.resourceDependence === 'VERY_HIGH').length;
  const waveclearStrong = allySquad.some(a => a.prof?.waveclear === 'HIGH' || a.prof?.waveclear === 'VERY_HIGH');

  const spikeDependencies: string[] = [];
  if (highCdCount >= 2) {
    spikeDependencies.push(`Alta dependencia de enfriamientos definitivos (${highCdCount} piezas clave)`);
  }
  if (highManaCount >= 2) {
    spikeDependencies.push(`Alta demanda de maná/recursos en escaramuzas sostenidas`);
  }
  if (allySquad.some(a => ratingToLevel(a.prof?.scaling) >= 4)) {
    spikeDependencies.push('Picos dependientes de 2–3 objetos y experiencia en carriles solitarios');
  }
  if (spikeDependencies.length === 0) {
    spikeDependencies.push('Curva de poder estable sin dependencia extrema de definitivas.');
  }

  let snowballVsStabilization = '';
  if (dominantWindow === 'UNRESOLVED') {
    snowballVsStabilization = `Con ${allySquad.length}/5 picks confirmados (${openRoles.join(', ')} abiertos), el ritmo de partida aún puede inclinarse hacia presión temprana o escalado.`;
  } else if (dominantWindow === 'EARLY') {
    snowballVsStabilization =
      'Ventana de aceleración temprana: priorizar prioridad de líneas, Larvas/Heraldo y ritmo antes de que el rival complete 3 objetos.';
  } else if (dominantWindow === 'LATE') {
    snowballVsStabilization = waveclearStrong
      ? 'Plan de estabilización y escalado: cuenta con limpieza para proteger torres hasta alcanzar picos tardíos.'
      : 'Escalado tardío frágil en mid-game: requiere visión defensiva y evitar peleas forzadas sin ventaja numérica antes de 2 objetos.';
  } else if (dominantWindow === 'MID') {
    snowballVsStabilization =
      'Pico dominante en juego medio (1–2 objetos): convertir control de mapa y escaramuzas de Dragón en ventaja de oro cerrable.';
  } else {
    snowballVsStabilization =
      'Curva equilibrada a través de las fases; permite adaptarse al tempo del rival según qué líneas consigan prioridad.';
  }

  return {
    earlyScore,
    midScore,
    lateScore,
    dominantWindow,
    spikeDependencies,
    snowballVsStabilization,
  };
}

function buildAccessAndControlProfile(
  allySquad: HydratedSlot[],
  enemySquad: HydratedSlot[]
): AccessAndControlProfile {
  const engageTaxonomy: EngageToolTaxonomy[] = [];
  let primaryEngageCount = 0;
  let secondaryFollowupCount = 0;
  let peelDisengageCount = 0;

  for (const a of allySquad) {
    const info = deriveEngageMode(a.cap, a.championId);
    if (info.mode) {
      engageTaxonomy.push({
        championId: a.championName,
        role: a.role,
        mode: info.mode,
        reliable: info.reliable,
        description: info.description,
      });
      if (info.isPrimaryEngage) primaryEngageCount++;
      else secondaryFollowupCount++;
    } else if (a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasPointAndClickCC || a.cap.crowdControl.hasSuppression) {
      secondaryFollowupCount++;
    }

    if (
      isPeelerChampion(a.championId) ||
      (a.cap.crowdControl.hasDisengagePeel && (a.role === 'SUPPORT' || a.cap.utility.inflatedResistancesTank || a.cap.utility.hasEnchanterSteroid)) ||
      a.cap.crowdControl.createsAntiDashZone ||
      a.cap.crowdControl.hasGrounding ||
      a.cap.defensive.hasAllyRescue
    ) {
      peelDisengageCount++;
    }
  }

  const divers = allySquad.filter(
    a =>
      a.cap.isMelee &&
      (a.cap.mobility.dashIntensity === 'HIGH' || a.cap.mobility.hasBlinks || a.cap.utility.hasStealth) &&
      !a.cap.utility.inflatedResistancesTank
  );
  const longReach = allySquad.filter(a => !a.cap.isMelee && a.cap.attackRange >= 575);

  let backlineAccessRating: AccessAndControlProfile['backlineAccessRating'] = 'UNRESOLVED';
  if (allySquad.length >= 2) {
    if (divers.length >= 2 || (divers.length >= 1 && primaryEngageCount >= 1)) {
      backlineAccessRating = 'HIGH';
    } else if (divers.length === 1 || longReach.length >= 1 || primaryEngageCount >= 1) {
      backlineAccessRating = 'MODERATE';
    } else {
      backlineAccessRating = 'LOW';
    }
  }

  const rangedCarries = allySquad.filter(
    a => !a.cap.isMelee && a.cap.attackRange >= 500 && !isPeelerChampion(a.championId)
  );
  const enemyDiveCount = enemySquad.filter(
    b =>
      b.cap.isMelee &&
      (b.cap.mobility.dashIntensity === 'HIGH' || b.cap.mobility.hasBlinks || b.cap.mobility.hasLinearCharge)
  ).length;

  let damageProtectionNote = 'Balance de protección en construcción según los roles restantes.';
  if (rangedCarries.length > 0) {
    const carryVerb = rangedCarries.length === 1 ? 'requiere' : 'requieren';
    const threatText = `${enemyDiveCount} amenaza${enemyDiveCount === 1 ? '' : 's'} confirmada${enemyDiveCount === 1 ? '' : 's'}`;
    const layerText = `${peelDisengageCount} capa${peelDisengageCount === 1 ? '' : 's'} de pelado/control`;
    if (enemyDiveCount > 0 && peelDisengageCount === 0) {
      damageProtectionNote = `${rangedCarries.map(r => r.championName).join(', ')} ${carryVerb} herramientas de pelado para aplicar daño sostenido frente a la presión de salto rival (${threatText}).`;
    } else if (peelDisengageCount >= 1) {
      damageProtectionNote = `Los carries a distancia (${rangedCarries.map(r => r.championName).join(', ')}) disponen de ${layerText} para sostener su DPS.`;
    } else {
      damageProtectionNote = `Carries a distancia presentes (${rangedCarries.map(r => r.championName).join(', ')}); sostienen daño siempre que mantengan rango y línea frontal delante.`;
    }
  } else if (allySquad.length >= 3) {
    damageProtectionNote =
      'Sin tirador/mago de rango sostenido confirmado; el equipo depende de ventanas de compromiso coordinado o presión lateral para aplicar daño.';
  }

  return {
    engageTaxonomy,
    primaryEngageCount,
    secondaryFollowupCount,
    peelDisengageCount,
    backlineAccessRating,
    damageProtectionNote,
  };
}

function buildWinConditionAssessments(
  plans: PlanViability[],
  allySquad: HydratedSlot[],
  enemySquad: HydratedSlot[],
  contradictions: string[]
): WinConditionAssessment[] {
  const isPartial = allySquad.length < 4;

  // Pick top 4 non-redundant plans + any plan affected by an active contradiction
  const topPlans = plans.slice(0, 4);
  for (const p of plans.slice(4)) {
    const matchesConflict =
      ((p.winCondition === 'POKE_SIEGE' && contradictions.some(c => /poke|asedio/i.test(c))) ||
        (p.winCondition === 'PROTECT_THE_HYPERCARRY' && contradictions.some(c => /cobertura|hipercarry|dive múltiple/i.test(c))) ||
        (p.winCondition === 'OBJECTIVE_CONTROL' && contradictions.some(c => /barón|dragón|foso|epic/i.test(c))));
    if (matchesConflict) {
      topPlans.push(p);
    }
  }

  return topPlans.map((plan, idx) => {
    const labelEs = WIN_CONDITION_LABELS_ES[plan.winCondition] || plan.winCondition;
    const missingTools = plan.limitations || [];
    const requiredTools = plan.prerequisites || [];
    const executionDependencies = plan.counterplay || [];
    const futureStrengtheners: string[] = [];

    if (missingTools.length > 0 && allySquad.length < 5) {
      futureStrengtheners.push(
        `Completar en los ${5 - allySquad.length} slot(s) restantes: ${missingTools[0]}`
      );
    }
    if (plan.winCondition === 'WOMBO_COMBO' && allySquad.length < 5) {
      futureStrengtheners.push('Añadir iniciador de zona adicional o daño en área sincronizado.');
    } else if (plan.winCondition === 'PROTECT_THE_HYPERCARRY' && allySquad.length < 5) {
      futureStrengtheners.push('Sumar encantador/warden de pelado y ancla frontal.');
    }

    let status: WinConditionStatusV2 = 'UNRESOLVED';
    const isSplitConflict =
      (plan.winCondition === 'SPLIT_PUSH_PRESSURE' || plan.winCondition === 'SIDE_LANE_PRESSURE') &&
      contradictions.some(c => /split|lateral/i.test(c));
    const isPokeConflict =
      plan.winCondition === 'POKE_SIEGE' && contradictions.some(c => /poke|asedio/i.test(c));
    const isProtectConflict =
      plan.winCondition === 'PROTECT_THE_HYPERCARRY' && contradictions.some(c => /cobertura|hipercarry|dive múltiple/i.test(c));
    const isObjectiveConflict =
      plan.winCondition === 'OBJECTIVE_CONTROL' && contradictions.some(c => /barón|dragón|foso|epic/i.test(c));

    if (isSplitConflict || isPokeConflict || isProtectConflict || isObjectiveConflict) {
      status = 'CONTRADICTORY';
    } else if (plan.realizable) {
      if (idx === 0 && missingTools.length === 0 && !isPartial) {
        status = 'VIABLE';
      } else if (isPartial || missingTools.length > 0 || (enemySquad.length > 0 && (plan.counterEvidence?.length || 0) > 0)) {
        status = idx === 0 ? 'VIABLE_WITH_REQUIREMENTS' : 'SECONDARY';
      } else {
        status = idx === 0 ? 'VIABLE' : 'SECONDARY';
      }
    } else if (isPartial) {
      status = 'UNRESOLVED';
    } else if (plan.score >= 52 && missingTools.length <= 1) {
      status = 'VIABLE_WITH_REQUIREMENTS';
    } else {
      status = 'CONTRADICTORY';
    }

    const summary =
      status === 'VIABLE'
        ? `Plan viable (${plan.score}/100): respaldado por ${plan.responsibleChampions.join(', ') || 'el núcleo actual'}.`
        : status === 'VIABLE_WITH_REQUIREMENTS'
        ? `Viable bajo condiciones (${plan.score}/100): ${missingTools[0] || plan.counterEvidence?.[0] || (isPartial ? `draft parcial (${allySquad.length}/5): pendiente de confirmar en los picks restantes` : 'requiere ejecución disciplinada')}.`
        : status === 'SECONDARY'
        ? `Plan secundario (${plan.score}/100) activable si el rival bloquea la vía principal.`
        : status === 'CONTRADICTORY'
        ? `Fricción estructural (${plan.score}/100): ${missingTools[0] || 'entra en tensión con el resto de la composición'}.`
        : `Por definir con draft parcial (${allySquad.length}/5): ${plan.reasons[0] || 'faltan piezas complementarias'}.`;

    return {
      winCondition: plan.winCondition,
      labelEs,
      status,
      score: plan.score,
      responsibleChampions: plan.responsibleChampions,
      requiredTools,
      missingTools,
      executionDependencies,
      futureStrengtheners,
      summary,
    };
  });
}

function buildIdentityCoherence(
  allySquad: HydratedSlot[],
  plans: PlanViability[],
  access: AccessAndControlProfile,
  tempo: TempoScalingProfile,
  wcSystem?: WinConditionSystemAnalysis
): TeamIdentityCoherence {
  if (allySquad.length === 0) {
    return {
      primaryIdentity: 'Sin picks fijados',
      secondaryIdentities: [],
      structuralSupport: 'UNRESOLVED',
      contradictions: [],
      summary: 'Esperando selecciones iniciales para proyectar identidad competitiva.',
    };
  }

  if (allySquad.length === 1) {
    const only = allySquad[0];
    const roleText = only.roleConfirmed ? only.role : 'rol sin confirmar';
    return {
      primaryIdentity: `En definición (base: ${only.championName} · ${roleText})`,
      secondaryIdentities: [],
      structuralSupport: 'UNRESOLVED',
      contradictions: [],
      summary: `Solo 1/5 seleccionado (${only.championName}): no se fuerza etiqueta de arquetipo hasta confirmar más piezas.`,
    };
  }

  const contradictions: string[] = [];

  // Detect real structural contradictions between identities
  const splitPushers = allySquad.filter(
    a => (a.role === 'TOP' || a.role === 'MID') && isGeneralizedSplitPusher(a.championId)
  );
  const womboCore = allySquad.filter(
    a => a.cap.offensive.hasAOEInitiation && (a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasSuppression)
  );
  const nonSplitStallers = allySquad.filter(
    a =>
      !splitPushers.includes(a) &&
      ((!a.cap.isMelee && a.cap.attackRange >= 500) || a.cap.crowdControl.hasDisengagePeel)
  );
  if (splitPushers.length > 0 && allySquad.length >= 3 && nonSplitStallers.length === 0) {
    contradictions.push(
      `Tensión de Split Push: ${splitPushers[0].championName} necesita presionar en banda lateral, pero el grupo restante carece de limpieza/desenganche a distancia para sostener 4v5.`
    );
  }
  if (splitPushers.length > 0 && womboCore.length >= 2) {
    contradictions.push(
      `Conflicto de estructura: ${splitPushers[0].championName} empuja 1-4 mientras ${womboCore.map(w => w.championName).join(' + ')} exige 5v5 agrupado para optimizar su Wombo Combo.`
    );
  }

  const pokers = allySquad.filter(
    a =>
      !a.cap.isMelee &&
      a.cap.attackRange >= 575 &&
      (ratingToLevel(a.prof?.poke) >= 3 || a.cap.offensive.hasMajorProjectileUlt)
  );
  const hardMelees = allySquad.filter(
    a => a.cap.isMelee && (a.cap.mobility.dashIntensity === 'HIGH' || a.cap.offensive.hasAOEInitiation)
  );
  if (pokers.length >= 1 && hardMelees.length >= 2 && access.peelDisengageCount === 0 && allySquad.length >= 4) {
    contradictions.push(
      `Tensión Poke vs Dive: ${pokers.map(p => p.championName).join(', ')} busca desgaste previo, pero el núcleo cuerpo a cuerpo fuerza peleas rápidas sin desenganche para resetear.`
    );
  }

  if (
    tempo.earlyScore >= 75 &&
    allySquad.some(a => ratingToLevel(a.prof?.latePower) >= 4 && ratingToLevel(a.prof?.earlyPower) <= 1) &&
    allySquad.length >= 4
  ) {
    contradictions.push(
      'Asincronía de picos de tiempo: mezcla campeones de presión temprana obligatoria con carries que necesitan ceder prioridad inicial para escalar.'
    );
  }

  if (wcSystem) {
    for (const c of wcSystem.conflicts) {
      if (
        (c.id.startsWith('POKE_SIEGE_EXPOSED') ||
          c.id.startsWith('HYPERCARRY_EXPOSED') ||
          c.id.startsWith('OBJECTIVE_ZONE_NO_EPIC_DPS')) &&
        !contradictions.includes(c.description)
      ) {
        contradictions.push(c.description);
      }
    }
  }

  const viablePlans = plans.filter(p => p.realizable || p.score >= 62);
  const topPlan = viablePlans[0] || plans[0];

  if (!topPlan || (allySquad.length === 2 && !topPlan.realizable)) {
    return {
      primaryIdentity: `Núcleo en formación (${allySquad.map(a => a.championName).join(' + ')})`,
      secondaryIdentities: viablePlans.slice(0, 2).map(p => WIN_CONDITION_LABELS_ES[p.winCondition]),
      structuralSupport: 'EMERGING',
      contradictions,
      summary: `Con ${allySquad.length}/5 piezas reveladas, las opciones estructurales siguen abiertas hacia ${WIN_CONDITION_LABELS_ES[topPlan?.winCondition || 'FRONT_TO_BACK_TEAMFIGHT']}.`,
    };
  }

  const primaryLabel = WIN_CONDITION_LABELS_ES[topPlan.winCondition] || topPlan.winCondition;
  const secondaryIdentities = plans
    .slice(1, 4)
    .filter(p => p.realizable || p.score >= 58)
    .map(p => WIN_CONDITION_LABELS_ES[p.winCondition]);

  let structuralSupport: TeamIdentityCoherence['structuralSupport'] = 'EMERGING';
  if (contradictions.length > 0 && !topPlan.realizable) {
    structuralSupport = 'FRAGMENTED';
  } else if (topPlan.realizable && allySquad.length >= 3) {
    structuralSupport = 'STRONG';
  } else if (allySquad.length < 3) {
    structuralSupport = 'EMERGING';
  }

  const summary =
    contradictions.length > 0
      ? `${primaryLabel} emerge como eje, con fricción activa: ${contradictions[0]}`
      : structuralSupport === 'STRONG'
      ? `Estructura sólida orientada a ${primaryLabel} (${topPlan.responsibleChampions.join(', ')}).`
      : `Estructura emergente (${allySquad.length}/5) inclinada hacia ${primaryLabel}, pendiente de consolidar herramientas clave.`;

  return {
    primaryIdentity: primaryLabel,
    secondaryIdentities,
    structuralSupport,
    contradictions,
    summary,
  };
}

function classifyIncompleteNeeds(
  allySquad: HydratedSlot[],
  enemySquad: HydratedSlot[],
  openRoles: Role[],
  enemyOpenSlotsCount: number,
  access: AccessAndControlProfile
): {
  classifiedNeeds: ClassifiedNeed[];
  enemyChokeRisks: string[];
  waitingRisk: { level: 'LOW' | 'MEDIUM' | 'HIGH'; reason: string };
} {
  const needs: ClassifiedNeed[] = [];
  const enemyChokeRisks: string[] = [];

  const hasPhysical = allySquad.some(a => a.cap.damageProfile.dealsPhysical && a.cap.damageProfile.primaryStyle === 'PHYSICAL');
  const hasMagic = allySquad.some(a => a.cap.damageProfile.dealsMagic && (a.cap.damageProfile.primaryStyle === 'MAGIC' || a.cap.damageProfile.primaryStyle === 'MIXED'));
  const hasFrontline = allySquad.some(a => a.cap.utility.inflatedResistancesTank);
  const hasPrimaryEngage = access.primaryEngageCount > 0;
  const hasSustainedDps = allySquad.some(
    a =>
      !a.cap.isMelee &&
      a.cap.attackRange >= 500 &&
      (a.cap.offensive.isAutoAttackReliant ||
        a.cap.offensive.isOnHitHypercarry ||
        (a.role === 'ADC' && a.cap.damageProfile.primaryStyle === 'PHYSICAL'))
  );
  const hasRangedWaveclear = allySquad.some(a => !a.cap.isMelee && a.cap.attackRange >= 500);

  const magicRolesOpen = openRoles.filter(r => r === 'MID' || r === 'JUNGLE' || r === 'TOP' || r === 'SUPPORT');
  const adRolesOpen = openRoles.filter(r => r === 'ADC' || r === 'TOP' || r === 'JUNGLE' || r === 'MID');
  const tankRolesOpen = openRoles.filter(r => r === 'TOP' || r === 'SUPPORT' || r === 'JUNGLE');
  const dpsRolesOpen = openRoles.filter(r => r === 'ADC' || r === 'MID');

  const isCompleteAllyTeam = openRoles.length === 0;
  const isFragileBacklineUnit = (a: HydratedSlot) =>
    !a.cap.isMelee &&
    !a.cap.utility.inflatedResistancesTank &&
    (a.cap.attackRange >= 500 || a.cap.utility.lowMobilitySquishy) &&
    !(a.cap.attackRange < 500 && a.cap.defensive.hasUntargetability);

  // 1. Magic Damage
  if (hasMagic) {
    needs.push({
      id: 'MAGIC_DAMAGE',
      label: 'Amenaza de daño mágico',
      urgency: 'COVERED',
      reason: 'Cubierta en el tablero actual para impedir acumulación gratuita de armadura.',
      openRolesEligible: [],
    });
  } else if (allySquad.length >= 2) {
    const isUrgent = magicRolesOpen.length <= 1 || allySquad.length >= 3;
    needs.push({
      id: 'MAGIC_DAMAGE',
      label: 'Daño mágico consistente',
      urgency: isUrgent ? 'URGENT' : 'DEFERRABLE',
      reason: isCompleteAllyTeam
        ? 'El quinteto final (5/5) carece de amenaza de daño mágico consistente.'
        : isUrgent
        ? magicRolesOpen.length === 1
          ? `Solo queda ${magicRolesOpen[0]} para evitar perfil 100% físico.`
          : magicRolesOpen.length > 1
          ? `Quedan ${magicRolesOpen.join(', ')} para evitar perfil 100% físico.`
          : 'Sin carril abierto óptimo para evitar perfil 100% físico.'
        : `Aún abierto en ${magicRolesOpen.join(', ')}.`,
      openRolesEligible: magicRolesOpen,
    });
    if (!isCompleteAllyTeam && isUrgent && enemyOpenSlotsCount > 0 && magicRolesOpen.length > 0) {
      enemyChokeRisks.push(`El rival puede denegar o banear opciones de daño mágico si se posterga para el último slot (${magicRolesOpen.join('/')}).`);
    }
  }

  // 2. Physical Damage
  if (hasPhysical) {
    needs.push({
      id: 'PHYSICAL_DAMAGE',
      label: 'Daño físico sostenido',
      urgency: 'COVERED',
      reason: 'Cubierta para presión de estructuras y objetivos neutrales.',
      openRolesEligible: [],
    });
  } else if (allySquad.length >= 2) {
    const isUrgent = adRolesOpen.length <= 1 || allySquad.length >= 3;
    needs.push({
      id: 'PHYSICAL_DAMAGE',
      label: 'Daño físico sostenido',
      urgency: isUrgent ? 'URGENT' : 'DEFERRABLE',
      reason: isCompleteAllyTeam
        ? 'El quinteto final (5/5) carece de daño físico sostenido.'
        : isUrgent
        ? `Pocos carriles restantes (${adRolesOpen.join(', ') || 'ninguno'}) para equilibrar daño físico.`
        : `Disponible en ${adRolesOpen.join(', ')}.`,
      openRolesEligible: adRolesOpen,
    });
  }

  // 3. Frontline Anchor
  if (hasFrontline) {
    needs.push({
      id: 'FRONTLINE',
      label: 'Ancla frontal y mitigación',
      urgency: 'COVERED',
      reason: 'Cubierta con presencia resistente en primera línea.',
      openRolesEligible: [],
    });
  } else if (allySquad.length >= 1) {
    const squishyCount = allySquad.filter(isFragileBacklineUnit).length;
    const isUrgent =
      isCompleteAllyTeam ||
      (tankRolesOpen.length <= 1 && allySquad.length >= 3) ||
      (squishyCount >= 2 && tankRolesOpen.length <= 2 && allySquad.length >= 3) ||
      (squishyCount >= 2 && enemySquad.some(e => e.cap.offensive.hasAOEInitiation) && allySquad.length >= 2);
    needs.push({
      id: 'FRONTLINE',
      label: 'Primera línea resistente',
      urgency: isUrgent ? 'URGENT' : 'DEFERRABLE',
      reason: isCompleteAllyTeam
        ? 'Sin ancla frontal dedicada en el quinteto final (5/5) para absorber daño inicial.'
        : isUrgent
        ? tankRolesOpen.length <= 1
          ? `Último slot viable en ${tankRolesOpen[0] || 'carriles abiertos'} para proteger daño frágil y no quedar sin absorción frontal.`
          : `Quedan pocas rondas y conviene asegurar frontline en ${tankRolesOpen.join(', ')} para proteger el núcleo frágil.`
        : `Todavía diferible mientras queden ${tankRolesOpen.join(', ')}.`,
      openRolesEligible: tankRolesOpen,
    });
    if (!isCompleteAllyTeam && isUrgent && tankRolesOpen.length > 0 && enemySquad.some(e => e.cap.offensive.hasAOEInitiation)) {
      enemyChokeRisks.push('Sin frontline fijada ante iniciación rival confirmada: dejar el rol frontal al final expone a bans dirigidos en Fase 2.');
    }
  }

  // 4. Primary Engage
  if (hasPrimaryEngage) {
    needs.push({
      id: 'ENGAGE',
      label: 'Herramienta de iniciación / apertura',
      urgency: 'COVERED',
      reason: `Cubierta (${access.engageTaxonomy.filter(e => e.mode !== 'WALK_APPROACH').map(e => e.championId).join(', ') || 'control activo'}).`,
      openRolesEligible: [],
    });
  } else if (allySquad.length >= 2) {
    const isUrgent = isCompleteAllyTeam || openRoles.length <= 2;
    needs.push({
      id: 'ENGAGE',
      label: 'Iniciación proactiva',
      urgency: isUrgent ? 'URGENT' : 'DEFERRABLE',
      reason: isCompleteAllyTeam
        ? 'El quinteto final (5/5) carece de iniciación proactiva fiable para forzar peleas sobre objetivos.'
        : isUrgent
        ? 'Quedan pocos turnos y el equipo aún no tiene forma fiable de forzar peleas sobre objetivos.'
        : 'Aún disponible en JUNGLE, SUPPORT o TOP.',
      openRolesEligible: openRoles,
    });
  }

  // 5. Ranged DPS / Waveclear
  if (hasSustainedDps && hasRangedWaveclear) {
    needs.push({
      id: 'RANGED_DPS',
      label: 'Daño sostenido y limpieza a distancia',
      urgency: 'COVERED',
      reason: 'Cubierta para sostener oleadas, asedios y derribo de tanques/Barón.',
      openRolesEligible: [],
    });
  } else if (allySquad.length >= 1) {
    const isUrgent = isCompleteAllyTeam || (dpsRolesOpen.length <= 1 && allySquad.length >= 3);
    needs.push({
      id: 'RANGED_DPS',
      label: 'Daño sostenido / limpieza a distancia',
      urgency: isUrgent ? 'URGENT' : 'DEFERRABLE',
      reason: isCompleteAllyTeam
        ? 'El quinteto final (5/5) carece de daño sostenido y limpieza a distancia óptima frente al kiting.'
        : isUrgent
        ? `Solo queda ${dpsRolesOpen.join(', ') || 'ningún carry a distancia óptimo'} para evitar vulnerabilidad extrema al kiting.`
        : `Diferible mientras sigan abiertos ${dpsRolesOpen.join(' / ') || 'MID / ADC'}.`,
      openRolesEligible: dpsRolesOpen,
    });
  }

  // 6. Contextual Peel / Anti-Dive when ranged carries or a scaling hypercarry face confirmed enemy divers/engage
  const squishyCarries = allySquad.filter(
    a => isFragileBacklineUnit(a) && !isPeelerChampion(a.championId)
  );
  const hasHypercarry = allySquad.some(
    a =>
      !a.cap.isMelee &&
      !a.cap.utility.inflatedResistancesTank &&
      (a.cap.offensive.isOnHitHypercarry || (a.cap.offensive.isAutoAttackReliant && a.prof?.latePower === 'VERY_HIGH'))
  );
  const enemyDivers = enemySquad.filter(
    e =>
      e.cap.mobility.dashIntensity === 'HIGH' ||
      e.cap.mobility.hasBlinks ||
      e.cap.mobility.hasLinearCharge ||
      (e.cap.isMelee && e.cap.offensive.hasAOEInitiation && e.cap.crowdControl.hasPointAndClickCC)
  );
  if ((squishyCarries.length >= 2 || (hasHypercarry && squishyCarries.length >= 1)) && enemyDivers.length >= 1 && access.peelDisengageCount === 0) {
    const isUrgent = isCompleteAllyTeam || openRoles.length <= 2 || enemyDivers.length >= 2 || (hasHypercarry && openRoles.length <= 2);
    needs.push({
      id: 'PEEL_DISENGAGE',
      label: 'Pelado y desenganche anti-dive',
      urgency: isUrgent ? 'URGENT' : 'DEFERRABLE',
      reason: `Núcleo frágil (${squishyCarries.map(c => c.championName).join(', ')}) expuesto al acceso de ${enemyDivers.map(e => e.championName).join(', ')} sin herramienta clara de disengage.`,
      openRolesEligible: openRoles.filter(r => r === 'SUPPORT' || r === 'JUNGLE' || r === 'TOP'),
    });
  }

  const urgentCount = needs.filter(n => n.urgency === 'URGENT').length;
  let waitingLevel: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
  let waitingReason = 'Múltiples carriles abiertos: el equipo conserva margen para responder antes de cerrar su estructura.';

  if (openRoles.length === 0) {
    waitingLevel = 'LOW';
    waitingReason = 'Alineación completa (5/5): ya no quedan huecos abiertos por cubrir.';
  } else if (urgentCount >= 2 || enemyChokeRisks.length >= 1) {
    waitingLevel = 'HIGH';
    waitingReason =
      enemyChokeRisks[0] ||
      `Acumula ${urgentCount} necesidades urgentes con pocos slots abiertos (${openRoles.join(', ')}); esperar facilita bloqueos rivales.`;
  } else if (urgentCount === 1 || openRoles.length <= 2) {
    waitingLevel = 'MEDIUM';
    waitingReason =
      'Quedan pocos espacios abiertos; conviene cubrir la necesidad prioritaria antes de la segunda ronda de bloqueos o del último pick rival.';
  }

  return {
    classifiedNeeds: needs,
    enemyChokeRisks,
    waitingRisk: {
      level: waitingLevel,
      reason: waitingReason,
    },
  };
}

function buildEnemyThreatsSummary(
  allySquad: HydratedSlot[],
  enemySquad: HydratedSlot[],
  roster?: Champion[],
  boardIR?: DraftBoardIR,
  enemySide?: Side
): string[] {
  if (enemySquad.length === 0) return [];
  const threats: string[] = [];

  for (const enemy of enemySquad) {
    if (enemy.cap.crowdControl.createsAntiDashZone || enemy.cap.crowdControl.hasGrounding) {
      threats.push(`${enemy.championName}: zona anti-dash/grounding que castiga entradas por desplazamiento.`);
    }
    if (
      !enemy.cap.utility.inflatedResistancesTank &&
      !(enemy.cap.isMelee && enemy.cap.offensive.hasDelayedExecute && !enemy.cap.offensive.isAutoAttackReliant) &&
      (enemy.cap.offensive.hasPercentMaxHp || isMajorTrueDamageThreat(enemy.cap))
    ) {
      threats.push(`${enemy.championName}: daño porcentual/verdadero que reduce eficiencia de armadura/vida pura.`);
    }
    if (enemy.cap.defensive.hasProjectileWall) {
      threats.push(`${enemy.championName}: muro bloquea-proyectiles capaz de anular ultimates lineales o poke.`);
    }
    if (enemy.cap.crowdControl.hasSuppression || enemy.cap.crowdControl.hasBanishToRealm) {
      threats.push(`${enemy.championName}: supresión/aislamiento que fuerza QSS o posicionamiento estricto.`);
    }

    for (const ally of allySquad) {
      const inters = evaluateAllMechanicalInteractions(
        resolveChampionObj(enemy.championId, roster),
        resolveChampionObj(ally.championId, roster),
        boardIR && enemySide
          ? {
              relationshipType: 'ENEMY',
              sideA: enemySide,
              sideB: enemySide === 'BLUE' ? 'RED' : 'BLUE',
              roleA: enemy.roleConfirmed ? enemy.role : undefined,
              roleB: ally.roleConfirmed ? ally.role : undefined,
              boardIR,
            }
          : 'ENEMY'
      );
      for (const inter of inters) {
        if (inter.advantagedChampId?.toLowerCase() === enemy.championId.toLowerCase() && inter.intensity >= 3) {
          threats.push(`${enemy.championName} vs ${ally.championName}: ${inter.description}`);
          break;
        }
      }
    }
  }

  return Array.from(new Set(threats)).slice(0, 4);
}

/**
 * Classifies mechanical interactions across 4 distinct levels without collapsing them.
 */
export function classifyMechanicalInteractions(
  alliedSynergies: ContextualMechanicalInteraction[],
  allySquad: HydratedSlot[],
  identity: TeamIdentityCoherence
): InteractionClassificationSummary {
  const confirmedMechanical: string[] = [];
  const probableStrategic: string[] = [];
  const conditionalSynergy: string[] = [];
  const lowRelevance: string[] = [];

  for (const s of alliedSynergies) {
    const label = `${s.sourceChampion} + ${s.targetChampion}: ${s.description}`;
    if (s.isConditional) {
      conditionalSynergy.push(
        `${label}${s.conditionalityDescription ? ` (${s.conditionalityDescription})` : ''}`
      );
    } else if (s.strategicWeight === 'HIGH' || s.intensity >= 4) {
      confirmedMechanical.push(label);
    } else if (s.strategicWeight === 'LOW' || s.intensity <= 2) {
      lowRelevance.push(label);
    } else {
      probableStrategic.push(label);
    }
  }

  // Add probable strategic synergies grounded in shared range / engage-followup alignment
  if (probableStrategic.length === 0 && allySquad.length >= 2) {
    const initiators = allySquad.filter(a => a.cap.offensive.hasAOEInitiation);
    const carriers = allySquad.filter(a => !a.cap.isMelee && a.cap.attackRange >= 525);
    if (initiators.length > 0 && carriers.length > 0) {
      probableStrategic.push(
        `Sinergia estratégica probable (${identity.primaryIdentity}): ${initiators[0].championName} abre espacio frontal para el daño sostenido de ${carriers[0].championName}.`
      );
    }
  }

  return {
    confirmedMechanical: confirmedMechanical.slice(0, 3),
    probableStrategic: probableStrategic.slice(0, 3),
    conditionalSynergy: conditionalSynergy.slice(0, 3),
    lowRelevance: lowRelevance.slice(0, 2),
  };
}

/**
 * Computes the complete, unified Strategic State for one side of the draft.
 */
export function computeTeamStrategicState(params: {
  allyTeam: TeamCompositionParticipant[];
  enemyTeam: TeamCompositionParticipant[];
  side: Side;
  roster?: Champion[];
  draft?: DraftState;
  boardIR?: DraftBoardIR;
}): TeamStrategicState {
  const { allyTeam, enemyTeam, side, roster, draft, boardIR } = params;
  const allySquad = hydrateTeam(allyTeam, roster);
  const enemySquad = hydrateTeam(enemyTeam, roster);

  const filledRoles = new Set(allySquad.filter(a => a.roleConfirmed).map(a => a.role));
  const openRoles = allySquad.length >= 5 ? [] : ALL_ROLES.filter(r => !filledRoles.has(r));
  const enemyOpenSlotsCount = Math.max(0, 5 - enemySquad.length);

  const wcSystem = evaluateWinConditionSystem(allyTeam, enemyTeam, { draft, boardIR, allySide: side });
  const plans = wcSystem.plans;
  const tempo = buildTempoProfile(allySquad, openRoles);
  const tempComp = evaluateTemporalComparison(allyTeam, enemyTeam);
  if (allySquad.length >= 2 && enemySquad.length >= 2 && tempComp.events[0]) {
    tempo.snowballVsStabilization = `${tempComp.comparativeSummary} ${tempo.snowballVsStabilization}`;
  }
  const jgLane = analyzeJungleLaneDependencies(allyTeam, enemyTeam);
  if (jgLane.frictionNotes[0] && !tempo.spikeDependencies.includes(jgLane.frictionNotes[0])) {
    tempo.spikeDependencies.push(jgLane.frictionNotes[0]);
  }
  const accessAndControl = buildAccessAndControlProfile(allySquad, enemySquad);
  const identity = buildIdentityCoherence(allySquad, plans, accessAndControl, tempo, wcSystem);
  const winConditions = buildWinConditionAssessments(plans, allySquad, enemySquad, identity.contradictions);

  const { classifiedNeeds, enemyChokeRisks, waitingRisk } = classifyIncompleteNeeds(
    allySquad,
    enemySquad,
    openRoles,
    enemyOpenSlotsCount,
    accessAndControl
  );

  const urgentThreats = buildEnemyThreatsSummary(allySquad, enemySquad, roster, boardIR, side === 'BLUE' ? 'RED' : 'BLUE');

  const dealsPhys = allySquad.some(a => a.cap.damageProfile.primaryStyle === 'PHYSICAL');
  const dealsMag = allySquad.some(a => a.cap.damageProfile.primaryStyle === 'MAGIC');
  const dealsMix = allySquad.some(a => a.cap.damageProfile.primaryStyle === 'MIXED' || a.cap.damageProfile.primaryStyle === 'TRUE');
  let distribution: TeamStrategicState['damageBalance']['distribution'] = 'UNRESOLVED';
  if (allySquad.length >= 2) {
    if (dealsPhys && dealsMag) distribution = 'DUAL';
    else if (dealsMix && (dealsPhys || dealsMag)) distribution = 'MIXED';
    else if (dealsPhys) distribution = 'ALL_PHYSICAL';
    else if (dealsMag) distribution = 'ALL_MAGIC';
  }

  const tankShredAvailable = allySquad.some(
    a =>
      a.cap.offensive.hasPercentMaxHp ||
      a.cap.offensive.hasTrueDamage ||
      a.cap.offensive.hasResistanceSteal ||
      (a.cap.offensive.isAutoAttackReliant && a.cap.offensive.isOnHitHypercarry)
  );
  const sustainedDpsAvailable = allySquad.some(
    a => a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry || (!a.cap.isMelee && a.cap.attackRange >= 525)
  );

  return {
    side,
    knownCount: allySquad.length,
    openRoles,
    // Solo los roles confirmados se muestran como dato; un pick sin confirmar lista sus roles POSIBLES, no uno inferido.
    confirmedPicksSummary: allySquad.map(a =>
      a.roleConfirmed
        ? `${a.championName} (${a.role})`
        : `${a.championName} (rol sin confirmar${getChampionRoleProfile(a.championId).plausibleRoles.length ? `; posibles: ${getChampionRoleProfile(a.championId).plausibleRoles.join('/')}` : ''})`
    ),
    unconfirmedEnemyRoles: enemySquad.filter(e => !e.roleConfirmed).map(e => e.championName),
    identity,
    tempo,
    accessAndControl,
    damageBalance: {
      distribution,
      tankShredAvailable,
      sustainedDpsAvailable,
      backlineAccessNote: accessAndControl.damageProtectionNote,
    },
    classifiedNeeds,
    urgentThreats,
    enemyChokeRisks,
    waitingRisk,
    winConditions,
  };
}

/**
 * Helper: Extracts TeamCompositionParticipants directly from a DraftState.
 */
export function extractSideParticipants(
  state: DraftState,
  side: Side
): TeamCompositionParticipant[] {
  const slots = side === 'BLUE' ? state.bluePicks || [] : state.redPicks || [];
  return slots
    .filter(s => Boolean(s && s.championId))
    .map(s => ({
      championId: s.championId!,
      role: (s.role || 'MID') as Role,
      roleConfirmed: s.isAssigned !== false,
    }));
}

/**
 * Computes marginal Pick Evolution & Counterfactual Impact comparing board BEFORE vs AFTER a pick.
 * Used identically by: Draft Evaluation, Live Recommendations, and Pick-by-Pick Evolution HUD.
 */
export function computePickEvolutionDelta(params: {
  allyTeamBefore: TeamCompositionParticipant[];
  allyTeamAfter: TeamCompositionParticipant[];
  enemyTeam: TeamCompositionParticipant[];
  side: Side;
  pickedChampId: string;
  pickedRole: Role;
  roleConfirmed?: boolean;
  laneScore: number;
  compScoreAfter?: number;
  bestAlternativeName?: string;
  bestAlternativeOverall?: number;
  roster?: Champion[];
  draft?: DraftState;
  boardIR?: DraftBoardIR;
  /** Cachés opcionales (sin cambio de resultado): evitan recomputar estado/comp 26× por recomendación. */
  precomputedCompBefore?: ReturnType<typeof evaluateCompositionValue>;
  precomputedCompAfter?: ReturnType<typeof evaluateCompositionValue>;
  precomputedStateBefore?: ReturnType<typeof computeTeamStrategicState>;
  precomputedStateAfter?: ReturnType<typeof computeTeamStrategicState>;
}): CounterfactualImpact {
  const {
    allyTeamBefore,
    allyTeamAfter,
    enemyTeam,
    side,
    pickedChampId,
    pickedRole,
    roleConfirmed = true,
    laneScore,
    compScoreAfter,
    bestAlternativeName,
    bestAlternativeOverall,
    roster,
    draft,
    boardIR,
    precomputedCompBefore,
    precomputedCompAfter,
    precomputedStateBefore,
    precomputedStateAfter,
  } = params;

  const pickedObj = resolveChampionObj(pickedChampId, roster);
  const pickedName = pickedObj.name || pickedChampId;

  const compBeforeEval =
    precomputedCompBefore ??
    (allyTeamBefore.length > 0
      ? evaluateCompositionValue({ allyTeam: allyTeamBefore, enemyTeam, allySide: side })
      : { compositionValue: 50, primaryWinCondition: 'UNRESOLVED', realizations: [] as string[] });
  const compAfterEval =
    precomputedCompAfter ??
    evaluateCompositionValue({ allyTeam: allyTeamAfter, enemyTeam, draft, boardIR, allySide: side });

  const round1 = (n: number) => Math.round(n * 10) / 10;
  const resolvedCompAfter = typeof compScoreAfter === 'number' ? round1(compScoreAfter) : compAfterEval.compositionValue;
  const deltaComp = round1(resolvedCompAfter - compBeforeEval.compositionValue);
  const deltaLane = round1(laneScore - 50); // Marginal gain/cost vs neutral lane baseline
  const overallBefore = allyTeamBefore.length > 0 ? computeOverallValue(50, compBeforeEval.compositionValue) : 50;
  const overallAfter = computeOverallValue(laneScore, resolvedCompAfter);
  const deltaOverall = round1(overallAfter - overallBefore);

  const stateBefore =
    precomputedStateBefore ??
    computeTeamStrategicState({
      allyTeam: allyTeamBefore,
      enemyTeam,
      side,
      roster,
    });
  const stateAfter =
    precomputedStateAfter ??
    computeTeamStrategicState({
      allyTeam: allyTeamAfter,
      enemyTeam,
      side,
      roster,
      draft,
      boardIR,
    });

  // Needs resolved by this pick
  const resolvedNeeds: string[] = [];
  for (const afterNeed of stateAfter.classifiedNeeds) {
    if (afterNeed.urgency === 'COVERED') {
      const beforeNeed = stateBefore.classifiedNeeds.find(n => n.id === afterNeed.id);
      if (!beforeNeed || beforeNeed.urgency !== 'COVERED') {
        resolvedNeeds.push(afterNeed.label);
      }
    }
  }

  // Remaining urgent or contradictory weaknesses
  const createdOrRemainingWeaknesses: string[] = [
    ...stateAfter.identity.contradictions,
    ...stateAfter.classifiedNeeds
      .filter(n => n.urgency === 'URGENT')
      .map(n => `Pendiente urgente: ${n.label}`),
  ].slice(0, 3);

  const primaryBefore = stateBefore.winConditions[0];
  const primaryAfter = stateAfter.winConditions[0];
  const beforeStatusEs = primaryBefore ? (WIN_CONDITION_STATUS_LABELS_ES[primaryBefore.status] || primaryBefore.status) : 'En definición';
  const afterStatusEs = primaryAfter ? (WIN_CONDITION_STATUS_LABELS_ES[primaryAfter.status] || primaryAfter.status) : 'En definición';
  const winConditionShift =
    primaryBefore && primaryAfter && (primaryBefore.labelEs !== primaryAfter.labelEs || primaryBefore.status !== primaryAfter.status)
      ? `${primaryBefore.labelEs} (${beforeStatusEs}) → ${primaryAfter.labelEs} (${afterStatusEs})`
      : `${primaryAfter?.labelEs || compAfterEval.primaryWinCondition} (${afterStatusEs})`;

  // Opportunity closed
  const pickedProf = getChampionRoleProfile(pickedObj.id, pickedObj.tags);
  const opportunityClosed =
    !roleConfirmed
      ? `${pickedName} queda registrado con rol sin confirmar (${pickedProf.plausibleRoles.join('/') || 'flex'}); su línea definitiva sigue siendo hipótesis hasta confirmación explícita.`
      : stateAfter.openRoles.length === 0
      ? `Completa el quinteto cerrando ${pickedRole}; ya no quedan huecos abiertos para corregir debilidades.`
      : !pickedProf.isFlex
      ? `Fija ${pickedRole} con ${pickedName}; cierra la ambigüedad flex sobre ese carril y reduce las posiciones abiertas a ${stateAfter.openRoles.join(', ')}.`
      : `Consume el turno en ${pickedRole} manteniendo flexibilidad multi-rol (${pickedProf.plausibleRoles.join('/')}); quedan ${stateAfter.openRoles.join(', ')} abiertos.`;

  // Enemy best response now
  let enemyBestResponseNow = 'El rival puede responder con contrapicks directos o ajustar su segunda fase de bans según los carriles que siguen abiertos.';
  if (stateAfter.damageBalance.distribution === 'ALL_PHYSICAL') {
    enemyBestResponseNow = 'El rival puede priorizar campeones con escalado de Armadura o tanques puros aprovechando la falta de daño mágico actual.';
  } else if (stateAfter.damageBalance.distribution === 'ALL_MAGIC') {
    enemyBestResponseNow = 'El rival puede castigar el perfil puramente mágico con ítems/campeones resistentes a daño mágico y presión temprana a torres.';
  } else if (stateAfter.accessAndControl.engageTaxonomy.some(e => e.mode === 'DASH') && !stateAfter.accessAndControl.engageTaxonomy.some(e => e.mode === 'BLINK')) {
    enemyBestResponseNow = 'El rival puede responder con herramientas anti-dash o grounding para frenar las entradas por desplazamiento.';
  } else if (stateAfter.classifiedNeeds.some(n => n.id === 'FRONTLINE' && n.urgency !== 'COVERED')) {
    enemyBestResponseNow = 'El rival puede buscar composiciones de poke o colapso rápido antes de que asegures una frontline real.';
  }

  // Next priority
  const nextUrgent = stateAfter.classifiedNeeds.find(n => n.urgency === 'URGENT') || stateAfter.classifiedNeeds.find(n => n.urgency === 'DEFERRABLE');
  const highestPriorityNextPick = nextUrgent
    ? `Priorizar ${nextUrgent.label} en ${nextUrgent.openRolesEligible.join(' / ') || 'los próximos turnos'}.`
    : stateAfter.openRoles.length > 0
    ? `Consolidar ${primaryAfter?.labelEs || 'el plan principal'} en ${stateAfter.openRoles.join(', ')}.`
    : 'Draft completo: enfocar ejecución en control de oleadas, visión y picos de poder.';

  const roleTag = roleConfirmed ? pickedRole : 'rol sin confirmar';
  const whatChanged =
    resolvedNeeds.length > 0
      ? `${pickedName} (${roleTag}) resuelve ${resolvedNeeds.join(', ')} (${deltaComp >= 0 ? '+' : ''}${deltaComp} pts comp) y orienta el equipo hacia ${primaryAfter?.labelEs || stateAfter.identity.primaryIdentity}.`
      : `${pickedName} (${roleTag}) ajusta el perfil colectivo (${deltaComp >= 0 ? '+' : ''}${deltaComp} pts comp) hacia ${stateAfter.identity.primaryIdentity}.`;

  const altDelta = typeof bestAlternativeOverall === 'number' ? round1(bestAlternativeOverall - overallAfter) : null;
  const alternativeComparison = bestAlternativeName
    ? altDelta !== null
      ? `Con ${bestAlternativeName} (${round1(bestAlternativeOverall!)}/100) el impacto global habría sido ${altDelta >= 0 ? '+' : ''}${altDelta} pts respecto a ${pickedName} (${round1(overallAfter)}/100).`
      : `Alternativa directa en ese turno: ${bestAlternativeName}.`
    : undefined;

  return {
    whatChanged,
    deltaLane,
    deltaComp,
    deltaOverall,
    resolvedNeeds,
    createdOrRemainingWeaknesses,
    winConditionShift,
    opportunityClosed,
    enemyBestResponseNow,
    highestPriorityNextPick,
    alternativeComparison,
  };
}
