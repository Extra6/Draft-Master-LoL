/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TeamSystemProfile, PlanViability } from '../../utils/compositionValueTypes';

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
  frontliners: string[];
  reliableEngagers: string[];
  antiDashPeelers: string[];
  disengagePeelers: string[];
  backlineDivers: string[];
  artilleryPokers: string[];
  sustainedDpsCarries: string[];
  tankMelters: string[];
  aoeBursters: string[];
  waveclearers: string[];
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
    frontliners: [],
    reliableEngagers: [],
    antiDashPeelers: [],
    disengagePeelers: [],
    backlineDivers: [],
    artilleryPokers: [],
    sustainedDpsCarries: [],
    tankMelters: [],
    aoeBursters: [],
    waveclearers: [],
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

    if (cap.utility.inflatedResistancesTank || isMeleeFrontliner) {
      vec.frontliners.push(p.championId);
    }

    if (
      !isSlowDefensiveWarden &&
      (
        cap.offensive.hasAOEInitiation ||
        cap.crowdControl.hasHook ||
        (cap.crowdControl.hasPointAndClickCC && (cap.mobility.hasDashes || cap.mobility.hasLinearCharge)) ||
        (cap.crowdControl.hasKnockup && (cap.mobility.hasDashes || cap.mobility.hasLinearCharge))
      )
    ) {
      vec.reliableEngagers.push(p.championId);
    }

    if (cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding) {
      vec.antiDashPeelers.push(p.championId);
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
    }

    const hasArtilleryOrPoke = !cap.isMelee && (cap.attackRange >= 575 || lane?.poke === 'HIGH' || lane?.poke === 'VERY_HIGH');
    if (hasArtilleryOrPoke) {
      vec.artilleryPokers.push(p.championId);
    }

    if (!cap.isMelee && cap.offensive.isAutoAttackReliant && (cap.attackRange >= 525 || cap.offensive.isOnHitHypercarry)) {
      vec.sustainedDpsCarries.push(p.championId);
    }

    if (cap.offensive.hasPercentMaxHp || cap.offensive.hasTrueDamage || cap.offensive.hasResistanceSteal || cap.offensive.isOnHitHypercarry) {
      vec.tankMelters.push(p.championId);
    }

    if (cap.offensive.hasAOEInitiation || (hasArtilleryOrPoke && cap.damageProfile.primaryStyle === 'MAGIC')) {
      vec.aoeBursters.push(p.championId);
    }

    if (lane?.waveclear === 'HIGH' || lane?.waveclear === 'VERY_HIGH') {
      vec.waveclearers.push(p.championId);
    }

    if (lane?.earlyPower === 'HIGH' || lane?.earlyPower === 'VERY_HIGH') {
      vec.earlyPrioPicks.push(p.championId);
    }

    if (lane?.latePower === 'HIGH' || lane?.latePower === 'VERY_HIGH' || cap.offensive.isOnHitHypercarry) {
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

  const scenarios: ScenarioAssessment[] = [];
  const tacticalConflicts: string[] = [];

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
    const blueScore = clamp100(blueRaw);
    const redScore = clamp100(redRaw);
    const diff = blueScore - redScore;
    const advantagedSide: ScenarioAssessment['advantagedSide'] =
      diff >= 7 ? 'BLUE' : diff <= -7 ? 'RED' : 'EVEN';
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

  // 1. FRONT_TO_BACK_TEAMFIGHT
  const bFtb = 40 + b.frontliners.length * 10 + b.reliableEngagers.length * 9 + b.sustainedDpsCarries.length * 12 + (b.tankMelters.length > 0 ? 7 : 0);
  const rFtb = 40 + r.frontliners.length * 10 + r.reliableEngagers.length * 9 + r.sustainedDpsCarries.length * 12 + (r.tankMelters.length > 0 ? 7 : 0);
  pushScenario(
    'FRONT_TO_BACK_TEAMFIGHT',
    'Pelea frontal 5v5 ordenada',
    bFtb,
    rFtb,
    b.frontliners.length > 0 && r.frontliners.length > 0 ? 'HIGH' : 'MEDIUM',
    `Azul apoya su línea frontal con ${b.reliableEngagers.length} iniciador(es) fiables y ${b.sustainedDpsCarries.length} tirador(es); Rojo aporta ${r.frontliners.length} cuerpos frontales y ${r.sustainedDpsCarries.length} focos de DPS sostenido.`,
    [
      'Mantener distancia de seguridad entre línea frontal y carries para evitar colapsos simultáneos.',
      'Conservar herramientas de corte de armadura/vida máxima en peleas extendidas.'
    ]
  );

  // 2. EXTENDED_FIGHT
  const bExt = 42 + b.sustainedDpsCarries.length * 13 + b.frontliners.length * 8 + b.tankMelters.length * 6;
  const rExt = 42 + r.sustainedDpsCarries.length * 13 + r.frontliners.length * 8 + r.tankMelters.length * 6;
  pushScenario(
    'EXTENDED_FIGHT',
    'Combate prolongado y desgaste sostenido',
    bExt,
    rExt,
    b.sustainedDpsCarries.length > 0 || r.sustainedDpsCarries.length > 0 ? 'HIGH' : 'MEDIUM',
    `En intercambios de >6s pesan la persistencia de línea frontal y los carries de ataque sostenido (Azul: ${b.sustainedDpsCarries.length}, Rojo: ${r.sustainedDpsCarries.length}).`,
    [
      'Evitar gastar las definitivas de control al vacío antes de que el combate quede comprometido.'
    ]
  );

  // 3. BURST_TEAMFIGHT
  const bBurst = 42 + b.aoeBursters.length * 10 + b.reliableEngagers.length * 8 + (b.backlineDivers.length > 0 ? 6 : 0) - r.rescueOrShielders.length * 5;
  const rBurst = 42 + r.aoeBursters.length * 10 + r.reliableEngagers.length * 8 + (r.backlineDivers.length > 0 ? 6 : 0) - b.rescueOrShielders.length * 5;
  pushScenario(
    'BURST_TEAMFIGHT',
    'Explosión coordinada en pelea grupal',
    bBurst,
    rBurst,
    b.aoeBursters.length >= 2 || r.aoeBursters.length >= 2 ? 'HIGH' : 'MEDIUM',
    `La ráfaga conjunta depende de sincronizar iniciación en área con seguimiento de daño explosivo antes de que entren escudos o curaciones.`,
    [
      'No agruparse en pasillos estrechos frente a habilidades de control en área.',
      'Forzar destellos o herramientas de salvación antes del combo principal.'
    ]
  );

  // 4. POKE_AND_SIEGE
  const bPoke = 40 + b.artilleryPokers.length * 14 + b.waveclearers.length * 5 - r.reliableEngagers.length * 4;
  const rPoke = 40 + r.artilleryPokers.length * 14 + r.waveclearers.length * 5 - b.reliableEngagers.length * 4;
  const pokeRelevant = b.artilleryPokers.length >= 2 || r.artilleryPokers.length >= 2;
  const pokeConflict =
    r.artilleryPokers.length >= 2 && b.reliableEngagers.length >= 1
      ? 'Tensión táctica clave: el bando con asedio/desgaste debe reducir barras de vida antes del choque, mientras el bando con iniciación forzada necesita flanquear o cortar líneas de visión antes de quedar desgastado.'
      : undefined;
  pushScenario(
    'POKE_AND_SIEGE',
    'Asedio de torres y desgaste previo',
    bPoke,
    rPoke,
    pokeRelevant ? 'CRITICAL' : 'MEDIUM',
    `Azul cuenta con ${b.artilleryPokers.length} fuente(s) de desgaste de largo alcance frente a ${r.artilleryPokers.length} en Rojo; el control de la primera línea define quién dicta el ritmo alrededor de torretas y objetivos.`,
    [
      'Priorizar empuje central para instalar visión en flancos antes de asediar.',
      'No entregar iniciaciones gratuitas al avanzar por rango de proyectiles.'
    ],
    pokeConflict
  );

  // 5. PICK_AND_VISION
  const bPick = 42 + b.pickMakers.length * 10 + b.backlineDivers.length * 6 - r.rescueOrShielders.length * 4;
  const rPick = 42 + r.pickMakers.length * 10 + r.backlineDivers.length * 6 - b.rescueOrShielders.length * 4;
  pushScenario(
    'PICK_AND_VISION',
    'Cazadas y castigo en niebla de guerra',
    bPick,
    rPick,
    b.pickMakers.length >= 2 || r.pickMakers.length >= 2 ? 'HIGH' : 'MEDIUM',
    `Con ${b.pickMakers.length} herramientas de cazada en Azul y ${r.pickMakers.length} en Rojo, limpiar visión lateral castiga rotaciones aisladas.`,
    [
      'Cruzar el río acompañado por la línea frontal al disputar centinelas.'
    ]
  );

  // 6. BACKLINE_DIVE_FLANK
  // Partial counterplay attenuation: a single anti-dash zone only covers ~2s on one flank, so multiple dive/engage vectors retain real threat
  const bAntiDashDiscount = Math.min(r.antiDashPeelers.length, 1) * 10 + Math.max(0, r.antiDashPeelers.length - 1) * 6;
  const rAntiDashDiscount = Math.min(b.antiDashPeelers.length, 1) * 10 + Math.max(0, b.antiDashPeelers.length - 1) * 6;
  const bDive = 42 + b.backlineDivers.length * 15 + (b.reliableEngagers.length > 0 ? 8 : 0) + (r.fragileBackliners.length >= 2 ? 8 : 0) - bAntiDashDiscount - r.rescueOrShielders.length * 5;
  const rDive = 42 + r.backlineDivers.length * 15 + (r.reliableEngagers.length > 0 ? 8 : 0) + (b.fragileBackliners.length >= 2 ? 8 : 0) - rAntiDashDiscount - b.rescueOrShielders.length * 5;
  const diveRelevant = b.backlineDivers.length > 0 || r.backlineDivers.length > 0;
  const diveConflict =
    b.backlineDivers.length >= 1 && r.antiDashPeelers.length >= 1
      ? 'Conflicto de acceso vs peel: la zona anti-dash rival solo bloquea dashes en su perímetro durante ~2s por enfriamiento; entrar en ángulos escalonados o tras forzar su cooldown abre la retaguardia frágil.'
      : undefined;
  pushScenario(
    'BACKLINE_DIVE_FLANK',
    'Inmersión y flanqueo a retaguardia',
    bDive,
    rDive,
    diveRelevant ? 'CRITICAL' : 'LOW',
    `La amenaza de flanqueo sobre carries sin alta movilidad (${r.fragileBackliners.length} en Rojo, ${b.fragileBackliners.length} en Azul) depende de cebar o esquivar el perímetro de peel antes de comprometer los dashes.`,
    [
      'Entrar en segundo tiempo o desde ángulos laterales tras forzar herramientas defensivas.',
      'Aprovechar Destello/blinks o aproximación en niebla fuera del perímetro anti-dash.'
    ],
    diveConflict
  );

  // 7. COUNTERENGAGE_DISENGAGE
  const bCounter = 44 + b.disengagePeelers.length * 11 + b.antiDashPeelers.length * 6;
  const rCounter = 44 + r.disengagePeelers.length * 11 + r.antiDashPeelers.length * 6;
  pushScenario(
    'COUNTERENGAGE_DISENGAGE',
    'Contrainiciación y desenganche defensivo',
    bCounter,
    rCounter,
    b.disengagePeelers.length > 0 || r.disengagePeelers.length > 0 ? 'HIGH' : 'LOW',
    `Rojo dispone de ${r.disengagePeelers.length} herramienta(s) de desenganche/rescate frente a ${b.disengagePeelers.length} en Azul, penalizando entradas frontales previsibles.`,
    [
      'No amontonar múltiples saltos sobre la misma ventana de interrupción defensiva.'
    ]
  );

  // 8. NEUTRAL_OBJECTIVES_SETUP
  const bObj = 42 + b.frontliners.length * 8 + b.reliableEngagers.length * 8 + b.artilleryPokers.length * 6 + b.waveclearers.length * 5;
  const rObj = 42 + r.frontliners.length * 8 + r.reliableEngagers.length * 8 + r.artilleryPokers.length * 6 + r.waveclearers.length * 5;
  pushScenario(
    'NEUTRAL_OBJECTIVES_SETUP',
    'Disputa de objetivos neutrales en río',
    bObj,
    rObj,
    'HIGH',
    `Llegar 30s antes al foso permite convertir empuje de oleadas y control de área en ventaja posicional directa.`,
    [
      'Empujar carril central antes de girar al río para negar visión gratuita.',
      'Mantener una ruta de flanqueo limpia para evitar encerronas en el foso.'
    ]
  );

  // 9. SIDE_LANE_1_3_1
  const bSide = 44 + b.sideDuelists.length * 14 + (b.waveclearers.length >= 2 ? 6 : 0);
  const rSide = 44 + r.sideDuelists.length * 14 + (r.waveclearers.length >= 2 ? 6 : 0);
  const sideConflict =
    b.sideDuelists.length >= 2 && r.sideDuelists.length <= 1
      ? 'Presión asimétrica de carriles laterales: el equipo con duelistas móviles puede partir el mapa en 1-3-1 para estirar la protección defensiva rival.'
      : undefined;
  pushScenario(
    'SIDE_LANE_1_3_1',
    'Presión en carriles laterales (1-3-1 / split)',
    bSide,
    rSide,
    b.sideDuelists.length >= 1 || r.sideDuelists.length >= 1 ? 'HIGH' : 'MEDIUM',
    `Azul cuenta con ${b.sideDuelists.length} duelista(s) lateral(es) frente a ${r.sideDuelists.length} en Rojo; dividir amenazas obliga a separar al núcleo protector enemigo.`,
    [
      'Sincronizar el empuje lateral con la presencia del grupo en el lado opuesto para impedir respuestas numéricas gratis.'
    ],
    sideConflict
  );

  // 10. WAVE_AND_LANE_PRIO
  const bWave = 42 + b.waveclearers.length * 10 + b.earlyPrioPicks.length * 7;
  const rWave = 42 + r.waveclearers.length * 10 + r.earlyPrioPicks.length * 7;
  pushScenario(
    'WAVE_AND_LANE_PRIO',
    'Limpieza de oleadas y prioridad de rotación',
    bWave,
    rWave,
    'HIGH',
    `La prioridad de oleada en mid y bot determina quién rota primero a larvas, cangrejos y dragones tempranos.`,
    [
      'Cuando se pierde limpieza de oleada, evitar escaramuzas en río con oleadas bajo torre.'
    ]
  );

  // 11. LATE_SCALING_TRANSITION
  const bScale = 44 + b.lateScalers.length * 11 + b.sustainedDpsCarries.length * 6;
  const rScale = 44 + r.lateScalers.length * 11 + r.sustainedDpsCarries.length * 6;
  pushScenario(
    'LATE_SCALING_TRANSITION',
    'Escalamiento a juego tardío (3+ ítems)',
    bScale,
    rScale,
    'MEDIUM',
    `Azul suma ${b.lateScalers.length} perfil(es) de escalado tardío frente a ${r.lateScalers.length} en Rojo.`,
    [
      'Garantizar penetración defensiva (Últimas Palabras / Bastón del Vacío) antes del cuarto objeto si hay doble línea frontal.'
    ]
  );

  // 12. PLAYING_FROM_BEHIND
  const bBehind = 42 + b.waveclearers.length * 9 + b.pickMakers.length * 9 + b.disengagePeelers.length * 5;
  const rBehind = 42 + r.waveclearers.length * 9 + r.pickMakers.length * 9 + r.disengagePeelers.length * 5;
  pushScenario(
    'PLAYING_FROM_BEHIND',
    'Juego en desventaja y defensa de base',
    bBehind,
    rBehind,
    'MEDIUM',
    `En déficit de oro, limpiar oleadas a distancia y cazar sobreextensiones enemigas ofrece mejores retornos que aceptar 5v5 frontales.`,
    [
      'Buscar cazadas 3v2 o castigar empujes laterales sin visión antes de conceder objetivos.'
    ]
  );

  // 13. CLOSING_FROM_AHEAD
  const bClose = 42 + b.artilleryPokers.length * 9 + b.reliableEngagers.length * 8 + b.sustainedDpsCarries.length * 7;
  const rClose = 42 + r.artilleryPokers.length * 9 + r.reliableEngagers.length * 8 + r.sustainedDpsCarries.length * 7;
  pushScenario(
    'CLOSING_FROM_AHEAD',
    'Cierre de partida con ventaja',
    bClose,
    rClose,
    'MEDIUM',
    `Cerrar una ventaja exige asediar estructuras con oleadas sincronizadas o forzar el Barón con superioridad numérica.`,
    [
      'No forzar bajo inhibidores enemigos mientras herramientas de desenganche o anti-dash rivales sigan disponibles.'
    ]
  );

  const decisiveScenarios = scenarios
    .filter(s => s.relevance === 'CRITICAL' || Math.abs(s.blueScore - s.redScore) >= 12)
    .slice(0, 5)
    .map(s => s.scenarioId);

  const blueFavoredCount = scenarios.filter(s => s.advantagedSide === 'BLUE').length;
  const redFavoredCount = scenarios.filter(s => s.advantagedSide === 'RED').length;
  const summaryEs =
    `Matriz multi-escenario (${scenarios.length} contextos): Azul lidera en ${blueFavoredCount} escenarios, Rojo en ${redFavoredCount} y ${scenarios.length - blueFavoredCount - redFavoredCount} resultan parejos. La partida se decide en ${decisiveScenarios.length > 0 ? decisiveScenarios.join(', ') : 'ejecución posicional'}.`;

  return {
    scenarios,
    decisiveScenarios,
    tacticalConflicts,
    summaryEs,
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
