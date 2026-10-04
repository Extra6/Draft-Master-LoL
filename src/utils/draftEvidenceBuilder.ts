/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DraftState,
  Role,
  Side,
  Champion,
  UserSettings,
  DRAFT_ORDER,
  DraftSlot
} from '../types';
import {
  DraftEvidencePackage,
  DraftTemporalContext,
  SelectedChampionEvidence,
  LaneEvidence,
  CompositionEvidence,
  ContextualMechanicalInteraction,
  EvaluatedCandidateAlternative,
  ScoreAuthority,
  WinConditionEvidence,
  RevealedSlot,
  DraftPhase
} from '../types/draftEvidence';
import { getChampionRoleProfile, ALL_ROLES } from './championRoles';
import { getChampionCapabilities, ChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile } from './championLaneProfiles';
import {
  calculateLaneValue,
  evaluateDuoLaneValue,
  evaluateSoloLaneValue,
  LaneVerdict,
  LaneVolatility
} from './laneValueEngine';
import {
  evaluateCompositionValue,
  identifyTeamWinConditions,
  TeamSystemProfile,
  TeamCompositionParticipant,
  CompositionValueAnalysis
} from './compositionValueEngine';
import { evaluateAllMechanicalInteractions, MechanicalInteractionResult } from './mechanicalInteractions';
import { OFFICIAL_173_CHAMPIONS } from './officialChampionsData';

/**
 * Distinguishes concrete mechanical interaction evidence from strategic composition value.
 * Contextualizes whether a mechanical synergy solves or compounds draft demands.
 */
export function evaluateStrategicSignificance(
  sourceChampId: string,
  targetChampId: string,
  inter: MechanicalInteractionResult,
  comp: CompositionValueAnalysis,
  allyParticipants: TeamCompositionParticipant[]
): { significance: string; weight: 'HIGH' | 'MODERATE' | 'LOW' | 'SITUATIONAL' } {
  const sourceCap = getChampionCapabilities(sourceChampId);
  const targetCap = getChampionCapabilities(targetChampId);

  // Check melee AD duplication without ranged siege (e.g. Yasuo + Yone)
  const bothMeleeCarries = Boolean(
    sourceCap?.isMelee && targetCap?.isMelee &&
    (sourceCap?.offensive.isAutoAttackReliant || sourceCap?.offensive.isOnHitHypercarry) &&
    (targetCap?.offensive.isAutoAttackReliant || targetCap?.offensive.isOnHitHypercarry)
  );

  const compLacksRangedCarry = !allyParticipants.some(p => {
    const c = getChampionCapabilities(p.championId);
    return c && !c.isMelee && (p.role === 'ADC' || p.role === 'MID') && c.attackRange >= 500;
  });

  if (bothMeleeCarries && compLacksRangedCarry) {
    return {
      weight: 'SITUATIONAL',
      significance: `Interacción mecánicamente funcional pero estratégicamente situacional: ${sourceChampId} y ${targetChampId} duplican daño físico cuerpo a cuerpo sin aportar asedio a distancia ni rango seguro, aumentando la exigencia de ejecución ante formaciones rivales con desenganche o acumulación de armadura.`
    };
  }

  // Check Hypercarry enable (e.g. peel / enchanter on hypercarry)
  const isTargetHypercarry = Boolean(targetCap?.offensive.isOnHitHypercarry || (!targetCap?.isMelee && targetCap?.offensive.isAutoAttackReliant && targetCap?.attackRange >= 525));
  const isSourcePeeler = Boolean(sourceCap?.utility.hasEnchanterSteroid || sourceCap?.crowdControl.hasDisengagePeel || sourceCap?.utility.inflatedResistancesTank);
  if (isTargetHypercarry && isSourcePeeler) {
    return {
      weight: 'HIGH',
      significance: `Valoración estratégica alta: La interacción protege y habilita directamente la condición de victoria de daño sostenido del equipo, garantizando la continuidad de impacto del tirador.`
    };
  }

  // Check Teamfight AoE layered combo
  if (comp.primaryWinCondition === 'WOMBO_COMBO' && inter.category === 'SYNERGY') {
    return {
      weight: 'HIGH',
      significance: `Valoración estratégica alta: Refuerza la condición primaria de pelea agrupada 5v5 al encadenar control masivo con seguimiento letal.`
    };
  }

  if (inter.intensity >= 4) {
    return {
      weight: 'MODERATE',
      significance: `Valoración estratégica moderada: Sinergia táctica relevante que aporta ventaja en escaramuzas coordinadas.`
    };
  }

  return {
    weight: 'LOW',
    significance: `Valoración estratégica baja: Beneficio mecánico menor con impacto limitado en la condición de victoria global.`
  };
}

/**
 * Derives current draft phase from turn index.
 */
function deriveDraftPhase(turnIndex: number): DraftPhase {
  if (turnIndex < 6) return 'FIRST_BAN';
  if (turnIndex < 12) return 'FIRST_PICK';
  if (turnIndex < 16) return 'SECOND_BAN';
  if (turnIndex < 20) return 'SECOND_PICK';
  return 'COMPLETE';
}

/**
 * Returns how many picks each side has completed up to turnIndex.
 */
function getPicksCountUpToTurn(turnIndex: number): { blue: number; red: number } {
  let blue = 0;
  let red = 0;
  for (let i = 0; i < turnIndex && i < DRAFT_ORDER.length; i++) {
    const turn = DRAFT_ORDER[i];
    if (turn.type === 'PICK') {
      if (turn.side === 'BLUE') blue++;
      else red++;
    }
  }
  return { blue, red };
}

/**
 * Extracts revealed slots for a side respecting draft order up to turnIndex.
 */
function getRevealedPicksForSide(
  slots: DraftSlot[] | undefined,
  side: Side,
  currentTurnIndex: number,
  isDraftComplete: boolean
): RevealedSlot[] {
  if (!slots || slots.length === 0) return [];
  if (isDraftComplete) {
    return slots
      .filter(s => s && s.championId && s.role)
      .map((s, idx) => ({
        championId: s.championId!,
        role: s.role!,
        turnIndex: idx
      }));
  }

  const counts = getPicksCountUpToTurn(currentTurnIndex);
  const maxPicksForSide = side === 'BLUE' ? counts.blue : counts.red;

  // Filter slots that have a championId and belong to the allowed count
  const validPicks = slots.filter(s => s && s.championId && s.role);
  return validPicks.slice(0, maxPicksForSide).map((s, idx) => ({
    championId: s.championId!,
    role: s.role!,
    turnIndex: idx
  }));
}

/**
 * Calculates deterministic blind pick lane stability when the direct opponent is not yet revealed.
 */
function calculateDeterministicBlindPickLaneValue(
  championId: string,
  role: Role,
  caps: ChampionCapabilities | null
): {
  score: number;
  verdict: LaneVerdict;
  volatility: LaneVolatility;
  keyFactors: string[];
  advantages: string[];
  disadvantages: string[];
  counterplay: string[];
  matchupExplanation: string;
} {
  const laneProfile = getChampionLaneProfile(championId);
  const roleProfile = getChampionRoleProfile(championId);

  let baseline = 62;
  const advantages: string[] = [];
  const disadvantages: string[] = [];
  const keyFactors: string[] = [];

  // Wave clear
  if (laneProfile?.waveclear === 'VERY_HIGH' || laneProfile?.waveclear === 'HIGH') {
    baseline += 5;
    advantages.push('Control y velocidad de oleada consistente para resetear líneas y mantener tempo');
    keyFactors.push('Fuerte gestión de oleada autónoma');
  } else if (laneProfile?.waveclear === 'LOW') {
    baseline -= 5;
    disadvantages.push('Limpieza de oleada lenta que cede iniciativa y control bajo torre ante empujes');
    keyFactors.push('Vulnerabilidad a ser asediado bajo torre');
  }

  // Survivability / escape
  if (laneProfile?.laneNeutralization === 'HIGH' || caps?.mobility?.hasBlinks || caps?.mobility?.dashIntensity === 'HIGH') {
    baseline += 5;
    advantages.push('Herramientas de escape o desenganche que amortiguan emboscadas enemigas tempranas');
    keyFactors.push('Alta seguridad frente a presión de jungla');
  } else if (laneProfile?.laneNeutralization === 'LOW' || caps?.utility?.lowMobilitySquishy) {
    baseline -= 6;
    disadvantages.push('Baja movilidad y fragilidad que facilitan gankeos y all-in coordinados del rival');
    keyFactors.push('Susceptible a ganks y control coordinado');
  }

  // Range and trading
  if (caps && !caps.isMelee && caps.attackRange >= 550) {
    baseline += 3;
    advantages.push('Rango de ataque cómodo para cosechar súbditos con bajo riesgo en fase neutral');
    keyFactors.push('Ventaja de alcance básico');
  } else if (caps?.isMelee && (!caps.mobility?.hasDashes && !caps.mobility?.hasLinearCharge)) {
    baseline -= 4;
    disadvantages.push('Cuerpo a cuerpo sin desplazamiento rápido expuesto a hostigamiento aéreo');
    keyFactors.push('Dificultad ante hostigamiento a distancia');
  }

  // Flex versatility
  if (roleProfile.isFlex) {
    baseline += 4;
    advantages.push('Naturaleza flex que oculta la asignación de carril definitiva e induce errores al rival');
    keyFactors.push('Flexibilidad táctica de carril');
  }

  // Clamping
  const score = Math.min(84, Math.max(45, baseline));
  let verdict: LaneVerdict = 'NEUTRAL';
  if (score >= 70) verdict = 'FAVORABLE';
  else if (score >= 58) verdict = 'SLIGHTLY_FAVORABLE';
  else if (score <= 48) verdict = 'SLIGHTLY_UNFAVORABLE';

  const volatility: LaneVolatility = caps?.utility?.lowMobilitySquishy ? 'HIGH' : 'MEDIUM';

  const counterplay = [
    'Establecer control de visión en accesos de río para prevenir intervenciones',
    'Administrar oleadas cerca del sector seguro propio antes de comprometer recursos'
  ];

  const matchupExplanation = `Selección a ciegas (blind pick) para ${championId} en ${role}. La estabilidad de la línea se evalúa con una base determinística de ${score}/100 debido a su ${laneProfile?.waveclear === 'HIGH' ? 'sólido despeje' : 'perfil de combate'} y ${roleProfile.isFlex ? 'valor flex de draft' : 'estabilidad general'}.`;

  return {
    score,
    verdict,
    volatility,
    keyFactors: keyFactors.length > 0 ? keyFactors : ['Estabilidad general en selección a ciegas'],
    advantages: advantages.length > 0 ? advantages : ['Mantiene opciones abiertas en el draft'],
    disadvantages: disadvantages.length > 0 ? disadvantages : ['Expuesto a counterpicks en selecciones posteriores'],
    counterplay,
    matchupExplanation
  };
}

/**
 * Builds the complete authoritative DraftEvidencePackage for a pick decision.
 */
export function buildDraftEvidencePackage(
  state: DraftState,
  selectedChamp: string,
  role: Role,
  allChampions: Champion[],
  goal?: string,
  settings?: UserSettings
): DraftEvidencePackage {
  const currentTurn = DRAFT_ORDER[state.turnIndex];
  const playerSide: Side = currentTurn?.side || state.playerSide || 'BLUE';
  const enemySide: Side = playerSide === 'BLUE' ? 'RED' : 'BLUE';
  const isDraftComplete = state.turnIndex >= DRAFT_ORDER.length;
  const isHistoricalDecision = state.turnIndex < (DRAFT_ORDER.length - 1) && !isDraftComplete;

  const currentTurnIndex = state.turnIndex;
  const turnLabel = currentTurn?.label || `Turn ${currentTurnIndex + 1}`;
  const draftPhase = deriveDraftPhase(currentTurnIndex);

  // R5 counterpick slot identification
  const isR5CounterpickSlot = currentTurnIndex === 19 || (playerSide === 'RED' && currentTurn?.label === 'R5');

  // Revealed bans
  const revealedBans = {
    blue: (state.blueBans || []).filter(Boolean),
    red: (state.redBans || []).filter(Boolean)
  };

  // Revealed picks up to this turn
  const rawAlliedPicks = playerSide === 'BLUE' ? state.bluePicks : state.redPicks;
  const rawEnemyPicks = playerSide === 'BLUE' ? state.redPicks : state.bluePicks;

  let alliedRevealed = getRevealedPicksForSide(rawAlliedPicks, playerSide, currentTurnIndex, isDraftComplete);
  const enemyRevealed = getRevealedPicksForSide(rawEnemyPicks, enemySide, currentTurnIndex, isDraftComplete);

  // Ensure current selected champion is in the allied team for evaluation
  const currentPickRevealedSlot: RevealedSlot = {
    championId: selectedChamp,
    role,
    turnIndex: currentTurnIndex,
    isCurrentPick: true
  };

  const existingAlliedIndex = alliedRevealed.findIndex(p => p.role === role);
  if (existingAlliedIndex >= 0) {
    alliedRevealed[existingAlliedIndex] = currentPickRevealedSlot;
  } else {
    alliedRevealed = [...alliedRevealed, currentPickRevealedSlot];
  }

  // Reactive pick: whether enemy has already locked their counterpart in this role
  const directOpponentSlot = enemyRevealed.find(p => p.role === role);
  const directOpponent = directOpponentSlot?.championId || null;
  const isReactivePick = Boolean(directOpponent);

  // Bot partner identification
  const alliedPartnerSlot = role === 'ADC'
    ? alliedRevealed.find(p => p.role === 'SUPPORT')
    : role === 'SUPPORT'
    ? alliedRevealed.find(p => p.role === 'ADC')
    : null;
  const alliedPartner = alliedPartnerSlot?.championId || null;

  const enemyPartnerSlot = role === 'ADC'
    ? enemyRevealed.find(p => p.role === 'SUPPORT')
    : role === 'SUPPORT'
    ? enemyRevealed.find(p => p.role === 'ADC')
    : null;
  const enemyPartner = enemyPartnerSlot?.championId || null;

  // Remaining picks
  const maxTeamPicks = 5;
  const remainingPicksCount = {
    ally: Math.max(0, maxTeamPicks - alliedRevealed.length),
    enemy: Math.max(0, maxTeamPicks - enemyRevealed.length)
  };

  const draftContext: DraftTemporalContext = {
    playerSide,
    currentTurnIndex,
    turnLabel,
    draftPhase,
    isHistoricalDecision,
    isDraftComplete,
    isR5CounterpickSlot,
    isReactivePick,
    alliedRevealedPicks: alliedRevealed,
    enemyRevealedPicks: enemyRevealed,
    revealedBans,
    remainingPicksCount
  };

  // Selected champion profile and capabilities
  const selectedProfile = getChampionRoleProfile(selectedChamp);
  const selectedCaps = getChampionCapabilities(selectedChamp);
  const findChampionObject = (id: string): Champion => {
    return allChampions.find(c => c.id.toLowerCase() === id.toLowerCase()) ||
      OFFICIAL_173_CHAMPIONS.find(c => c.id.toLowerCase() === id.toLowerCase()) || {
        id,
        name: id,
        title: id,
        image: '',
        tags: []
      };
  };

  const championObj = findChampionObject(selectedChamp);

  const selectedChampion: SelectedChampionEvidence = {
    championId: selectedChamp,
    championName: championObj.name || selectedChamp,
    role,
    primaryRole: selectedProfile.primaryRole,
    plausibleRoles: selectedProfile.plausibleRoles,
    isStandardPosition: selectedProfile.plausibleRoles.includes(role),
    isFlex: selectedProfile.isFlex,
    capabilitiesSummary: {
      attackRange: selectedCaps?.attackRange ?? 550,
      isMelee: Boolean(selectedCaps?.isMelee),
      damageStyle: selectedCaps?.offensive?.isAutoAttackReliant
        ? 'SUSTAINED_AUTO_ATTACK'
        : selectedCaps?.offensive?.isOnHitHypercarry
        ? 'ON_HIT_HYPERCARRY'
        : 'BURST',
      hasDashes: Boolean(selectedCaps?.mobility?.hasDashes),
      hasLinearCharge: Boolean(selectedCaps?.mobility?.hasLinearCharge),
      hasBlinks: Boolean(selectedCaps?.mobility?.hasBlinks),
      hasHardCC: Boolean(
        selectedCaps?.crowdControl?.hasKnockup ||
        selectedCaps?.crowdControl?.hasPointAndClickCC ||
        selectedCaps?.crowdControl?.hasWallStun ||
        selectedCaps?.crowdControl?.hasSuppression
      ),
      hasAOEInitiation: Boolean(selectedCaps?.offensive?.hasAOEInitiation),
      hasMajorProjectileUlt: Boolean(selectedCaps?.offensive?.hasMajorProjectileUlt),
      hasDisengagePeel: Boolean(selectedCaps?.crowdControl?.hasDisengagePeel),
      hasEnchanterSteroid: Boolean(selectedCaps?.utility?.hasEnchanterSteroid),
      isTank: Boolean(selectedCaps?.utility?.inflatedResistancesTank)
    }
  };

  // ---------------------------------------------------------------------------
  // 1. LANE EVIDENCE (Deterministic)
  // ---------------------------------------------------------------------------
  let laneEvidence: LaneEvidence;

  if (directOpponent) {
    if ((role === 'ADC' || role === 'SUPPORT') && alliedPartner && enemyPartner) {
      const duoAnalysis = role === 'ADC'
        ? evaluateDuoLaneValue(
            { championId: selectedChamp, role: 'ADC' },
            { championId: alliedPartner, role: 'SUPPORT' },
            { championId: directOpponent, role: 'ADC' },
            { championId: enemyPartner, role: 'SUPPORT' }
          )
        : evaluateDuoLaneValue(
            { championId: alliedPartner, role: 'ADC' },
            { championId: selectedChamp, role: 'SUPPORT' },
            { championId: enemyPartner, role: 'ADC' },
            { championId: directOpponent, role: 'SUPPORT' }
          );

      laneEvidence = {
        isOpponentRevealed: true,
        directOpponent,
        alliedPartner,
        enemyPartner,
        score: duoAnalysis.laneValue,
        verdict: duoAnalysis.laneVerdict,
        volatility: duoAnalysis.laneVolatility,
        keyFactors: duoAnalysis.keyFactors,
        advantages: duoAnalysis.advantages,
        disadvantages: duoAnalysis.disadvantages,
        counterplay: duoAnalysis.counterplay,
        matchupExplanation: duoAnalysis.matchupExplanation
      };
    } else {
      const soloAnalysis = calculateLaneValue({
        ally: { championId: selectedChamp, role },
        opponent: { championId: directOpponent, role }
      });

      laneEvidence = {
        isOpponentRevealed: true,
        directOpponent,
        alliedPartner,
        enemyPartner,
        score: soloAnalysis.laneValue,
        verdict: soloAnalysis.laneVerdict,
        volatility: soloAnalysis.laneVolatility,
        keyFactors: soloAnalysis.keyFactors,
        advantages: soloAnalysis.advantages,
        disadvantages: soloAnalysis.disadvantages,
        counterplay: soloAnalysis.counterplay,
        matchupExplanation: soloAnalysis.matchupExplanation
      };
    }
  } else {
    // Direct opponent unrevealed: deterministic blind pick safety
    const blindPick = calculateDeterministicBlindPickLaneValue(selectedChamp, role, selectedCaps);
    laneEvidence = {
      isOpponentRevealed: false,
      directOpponent: null,
      alliedPartner,
      enemyPartner: null,
      score: blindPick.score,
      verdict: blindPick.verdict,
      volatility: blindPick.volatility,
      keyFactors: blindPick.keyFactors,
      advantages: blindPick.advantages,
      disadvantages: blindPick.disadvantages,
      counterplay: blindPick.counterplay,
      matchupExplanation: blindPick.matchupExplanation
    };
  }

  // ---------------------------------------------------------------------------
  // 2. COMPOSITION EVIDENCE (Deterministic)
  // ---------------------------------------------------------------------------
  const allyTeamInput: TeamCompositionParticipant[] = alliedRevealed.map(p => ({
    championId: p.championId,
    role: p.role
  }));

  const enemyTeamInput: TeamCompositionParticipant[] = enemyRevealed.map(p => ({
    championId: p.championId,
    role: p.role
  }));

  const compAnalysis = evaluateCompositionValue({
    allyTeam: allyTeamInput,
    enemyTeam: enemyTeamInput
  });

  const allyProfileDummy: TeamSystemProfile = {
    participants: allyTeamInput,
    capabilities: new Map(),
    laneProfiles: new Map(),
    initiators: [],
    peelDisengageTools: [],
    flankDivers: [],
    frontlineAnchors: [],
    sustainedShredders: [],
    artilleryPokers: [],
    sideLaneDuelists: [],
    hypercarries: [],
    womboSetups: [],
    womboConsumers: []
  };

  const enemyProfileDummy: TeamSystemProfile = {
    participants: enemyTeamInput,
    capabilities: new Map(),
    laneProfiles: new Map(),
    initiators: [],
    peelDisengageTools: [],
    flankDivers: [],
    frontlineAnchors: [],
    sustainedShredders: [],
    artilleryPokers: [],
    sideLaneDuelists: [],
    hypercarries: [],
    womboSetups: [],
    womboConsumers: []
  };

  const winConPlans = identifyTeamWinConditions(allyProfileDummy, enemyProfileDummy);
  const detectedWinConditions: WinConditionEvidence[] = winConPlans.map(p => ({
    name: p.winCondition,
    realizable: p.realizable,
    score: p.score,
    responsibleChampions: p.responsibleChampions,
    plan: p.plan,
    prerequisites: p.prerequisites,
    counterplay: p.counterplay,
    reasons: p.reasons
  }));

  const notableMechanicalEvents = (compAnalysis.trace || [])
    .filter(t => t.accepted && Math.abs(t.netShift) >= 2.0)
    .slice(0, 8)
    .map(t => ({
      id: t.mechanicalEventId,
      category: t.category,
      sourceChampions: t.sourceChampions || [t.sourceChampionId],
      sourceMechanics: t.sourceMechanics || [t.sourceMechanic],
      targetChampions: t.targetChampions || [t.targetChampionId],
      targetMechanics: t.targetMechanics || [t.targetMechanic],
      consequence: t.consequence,
      netShift: t.netShift
    }));

  const winConditionRealizability: Record<string, boolean> = {};
  for (const plan of winConPlans) {
    winConditionRealizability[plan.winCondition] = plan.realizable;
  }

  const compositionEvidence: CompositionEvidence = {
    score: compAnalysis.compositionValue,
    verdict: compAnalysis.verdict,
    primaryWinCondition: compAnalysis.primaryWinCondition,
    secondaryWinCondition: compAnalysis.secondaryWinCondition || compAnalysis.potentialWinConditions.find(w => w !== compAnalysis.primaryWinCondition),
    enemyWinCondition: compAnalysis.enemyWinCondition,
    enemyCounterCondition: compAnalysis.enemyCounterCondition,
    detectedWinConditions,
    strategicAdvantages: compAnalysis.strategicAdvantages,
    strategicDisadvantages: compAnalysis.strategicDisadvantages,
    keyInteractions: compAnalysis.keyInteractions,
    notableMechanicalEvents,
    executionDependencies: compAnalysis.executionDependencies,
    mechanicalAdvantageCount: compAnalysis.mechanicalAdvantageCount,
    mechanicalIntensitySum: compAnalysis.mechanicalIntensitySum,
    roleEconomy: compAnalysis.roleEconomy,
    executionConstraints: compAnalysis.executionConstraints,
    winConditionRealizability,
    draftCompleteness: compAnalysis.draftCompleteness,
    confirmedAspects: compAnalysis.confirmedAspects,
    unresolvedAspects: compAnalysis.unresolvedAspects,
    conditionalRisks: compAnalysis.conditionalRisks,
    winConditionState: compAnalysis.winConditionState
  };

  // ---------------------------------------------------------------------------
  // 3. MECHANICAL INTERACTIONS (Deterministic Level 3 Mechanics)
  // ---------------------------------------------------------------------------
  const alliedSynergies: ContextualMechanicalInteraction[] = [];
  const enemyCounters: ContextualMechanicalInteraction[] = [];
  const enemyThreats: ContextualMechanicalInteraction[] = [];

  const selectedChampObj: Champion = findChampionObject(selectedChamp);

  // Allies
  for (const allySlot of alliedRevealed) {
    if (allySlot.championId.toLowerCase() === selectedChamp.toLowerCase()) continue;
    const allyChampObj: Champion = findChampionObject(allySlot.championId);

    const allyInteractions = evaluateAllMechanicalInteractions(selectedChampObj, allyChampObj, 'ALLY');
    for (const inter of allyInteractions) {
      if (inter.category === 'SYNERGY' || inter.interactionType.includes('SYNERGY') || inter.interactionType.includes('UPGRADE')) {
        const evalSig = evaluateStrategicSignificance(selectedChamp, allySlot.championId, inter, compAnalysis, allyTeamInput);
        alliedSynergies.push({
          interactionType: inter.interactionType,
          category: 'SYNERGY',
          intensity: inter.intensity,
          sourceChampion: selectedChamp,
          targetChampion: allySlot.championId,
          description: inter.description,
          mechanicalEvidence: inter.description,
          strategicSignificance: evalSig.significance,
          strategicWeight: evalSig.weight,
          isConditional: inter.isConditional,
          conditionalityDescription: inter.conditionalityDescription
        });
      }
    }
  }

  // Enemies
  for (const enemySlot of enemyRevealed) {
    const enemyChampObj: Champion = findChampionObject(enemySlot.championId);

    const enemyInteractions = evaluateAllMechanicalInteractions(selectedChampObj, enemyChampObj, 'ENEMY');
    for (const inter of enemyInteractions) {
      if (inter.advantagedChampId?.toLowerCase() === selectedChamp.toLowerCase()) {
        enemyCounters.push({
          interactionType: inter.interactionType,
          category: 'COUNTER',
          intensity: inter.intensity,
          sourceChampion: selectedChamp,
          targetChampion: enemySlot.championId,
          description: inter.description
        });
      } else {
        enemyThreats.push({
          interactionType: inter.interactionType,
          category: 'THREAT',
          intensity: inter.intensity,
          sourceChampion: enemySlot.championId,
          targetChampion: selectedChamp,
          description: inter.description
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. SCORE AUTHORITY & BOUNDS
  // ---------------------------------------------------------------------------
  const engineLaneValue = laneEvidence.score;
  const engineCompositionValue = compositionEvidence.score;
  const calculatedOverallValue = Math.min(
    100,
    Math.max(0, Math.round(engineLaneValue * 0.4 + engineCompositionValue * 0.6))
  );

  const scoreAuthority: ScoreAuthority = {
    engineLaneValue,
    engineCompositionValue,
    calculatedOverallValue,
    laneBounds: {
      min: Math.max(0, engineLaneValue - 6),
      max: Math.min(100, engineLaneValue + 6)
    },
    compositionBounds: {
      min: Math.max(0, engineCompositionValue - 6),
      max: Math.min(100, engineCompositionValue + 6)
    }
  };

  // ---------------------------------------------------------------------------
  // 5. EVALUATED CANDIDATE ALTERNATIVES (Deterministic)
  // ---------------------------------------------------------------------------
  const takenNames = new Set<string>();
  alliedRevealed.forEach(p => takenNames.add(p.championId.toLowerCase()));
  enemyRevealed.forEach(p => takenNames.add(p.championId.toLowerCase()));
  revealedBans.blue.forEach(b => takenNames.add(b.toLowerCase()));
  revealedBans.red.forEach(b => takenNames.add(b.toLowerCase()));
  takenNames.add(selectedChamp.toLowerCase());

  // Candidates for this role
  const candidatesForRole = OFFICIAL_173_CHAMPIONS.filter(c => {
    if (takenNames.has(c.id.toLowerCase())) return false;
    const prof = getChampionRoleProfile(c.id);
    return prof.plausibleRoles.includes(role);
  });

  const evaluatedCandidates: {
    champ: Champion;
    laneScore: number;
    compScore: number;
    overall: number;
    primaryWinCon: string;
    diffs: string[];
  }[] = [];

  // Evaluate up to 12 candidates deterministically to find top 3
  const poolToEvaluate = candidatesForRole.slice(0, 12);
  for (const cand of poolToEvaluate) {
    const candCaps = getChampionCapabilities(cand.id);

    // Candidate lane score
    let candLaneScore = 60;
    if (directOpponent) {
      const solo = calculateLaneValue({
        ally: { championId: cand.id, role },
        opponent: { championId: directOpponent, role }
      });
      candLaneScore = solo.laneValue;
    } else {
      const bp = calculateDeterministicBlindPickLaneValue(cand.id, role, candCaps);
      candLaneScore = bp.score;
    }

    // Candidate composition score (substitute candidate for selectedChamp)
    const candAllySquad: TeamCompositionParticipant[] = alliedRevealed.map(p => ({
      championId: p.role === role ? cand.id : p.championId,
      role: p.role
    }));

    const candComp = evaluateCompositionValue({
      allyTeam: candAllySquad,
      enemyTeam: enemyTeamInput
    });

    const candOverall = Math.round(candLaneScore * 0.4 + candComp.compositionValue * 0.6);

    const diffs: string[] = [];
    if (candCaps?.utility?.inflatedResistancesTank && !selectedCaps?.utility?.inflatedResistancesTank) {
      diffs.push('Aporta solidez de tanque y primera línea durable');
    }
    if (candCaps?.crowdControl?.hasKnockup && !selectedCaps?.crowdControl?.hasKnockup) {
      diffs.push('Aporta derribo aéreo e iniciación dura');
    }
    if (!candCaps?.isMelee && selectedCaps?.isMelee) {
      diffs.push('Aporta rango y control de espacio a distancia');
    }
    if (candLaneScore > engineLaneValue + 5) {
      diffs.push('Mayor dominancia y prioridad en fase de líneas');
    }
    if (candComp.compositionValue > engineCompositionValue + 5) {
      diffs.push('Mayor acople y sinergia en peleas 5v5');
    }
    if (diffs.length === 0) {
      diffs.push('Opción equilibrada con diferente perfil de escalado y daño');
    }

    evaluatedCandidates.push({
      champ: cand,
      laneScore: candLaneScore,
      compScore: candComp.compositionValue,
      overall: candOverall,
      primaryWinCon: candComp.primaryWinCondition,
      diffs
    });
  }

  // Sort by overall score descending and take top 3
  evaluatedCandidates.sort((a, b) => b.overall - a.overall);
  const top3 = evaluatedCandidates.slice(0, 3);

  const evaluatedAlternatives: EvaluatedCandidateAlternative[] = top3.map(c => ({
    championId: c.champ.id,
    championName: c.champ.name || c.champ.id,
    laneScore: c.laneScore,
    compositionScore: c.compScore,
    overallScore: c.overall,
    primaryWinCondition: c.primaryWinCon,
    isClearlySuperior: c.overall >= calculatedOverallValue + 8,
    strategicDifferences: c.diffs
  }));

  return {
    draftContext,
    selectedChampion,
    laneEvidence,
    compositionEvidence,
    mechanicalInteractions: {
      alliedSynergies,
      enemyCounters,
      enemyThreats
    },
    scoreAuthority,
    evaluatedAlternatives
  };
}
