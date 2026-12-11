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
  DraftPhase,
  DamageContributionEvidence,
  EvaluationConfidence,
  BlindPickBreakdown,
  computeOverallValue
} from '../types/draftEvidence';
import {
  getChampionRoleProfile,
  getRoleViabilityAssessment,
  evaluateFlexAmbiguityValue,
  ALL_ROLES
} from './championRoles';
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
import {
  computeTeamStrategicState,
  computePickEvolutionDelta,
  classifyMechanicalInteractions,
  WIN_CONDITION_LABELS_ES,
} from '../engines/strategicStateEngine';
import { ladderRoleTier, ladderRoleShare, ladderAvailable } from './ladderMeta';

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
 * Extracts revealed slots for a side respecting draft order up to turnIndex,
 * preserving PRE_REVEALED board fixtures and masking unconfirmed hidden roles.
 */
function getRevealedPicksForSide(
  slots: DraftSlot[] | undefined,
  side: Side,
  currentTurnIndex: number,
  isDraftComplete: boolean
): RevealedSlot[] {
  if (!slots || slots.length === 0) return [];

  const populatedSlots = slots.filter(s => s && s.championId);
  if (populatedSlots.length === 0) return [];

  const mapSlot = (s: DraftSlot, idx: number): RevealedSlot => {
    const isRoleConfirmed = Boolean(s.role) && s.isAssigned !== false;
    return {
      championId: s.championId!,
      role: isRoleConfirmed ? s.role! : null,
      turnIndex: idx,
      isRoleConfirmed
    };
  };

  if (isDraftComplete) {
    return populatedSlots.map(mapSlot);
  }

  const counts = getPicksCountUpToTurn(currentTurnIndex);
  const maxPicksForSide = side === 'BLUE' ? counts.blue : counts.red;

  // Scenario / sandbox fixtures initialized before pick phase (turnIndex < 6 => counts 0/0)
  if (counts.blue === 0 && counts.red === 0) {
    return populatedSlots.map(mapSlot);
  }

  const preRevealed = populatedSlots.filter(s => s.actor === 'PRE_REVEALED');
  const nonPreRevealed = populatedSlots.filter(s => s.actor !== 'PRE_REVEALED');
  const remainingAllowance = Math.max(0, maxPicksForSide - preRevealed.length);
  const allowedSlots = [...preRevealed, ...nonPreRevealed.slice(0, remainingAllowance)];

  return allowedSlots.map(mapSlot);
}

/**
 * Calculates deterministic blind pick lane stability when the direct opponent is not yet revealed.
 * Explicitly separates:
 * - individualSafety: waveclear, escape/neutralization, range
 * - roleViabilityScore: factual positional suitability in `role`
 * - executionRisk & structuralCost: concrete positional hazards when blind-picking
 */
export function calculateDeterministicBlindPickLaneValue(
  championId: string,
  role: Role,
  caps: ChampionCapabilities | null,
  options?: { unconfirmedCandidatesInRole?: string[] }
): {
  score: number;
  verdict: LaneVerdict;
  volatility: LaneVolatility;
  keyFactors: string[];
  advantages: string[];
  disadvantages: string[];
  counterplay: string[];
  matchupExplanation: string;
  blindPickBreakdown: BlindPickBreakdown;
} {
  const laneProfile = getChampionLaneProfile(championId);
  const roleProfile = getChampionRoleProfile(championId);
  const viability = getRoleViabilityAssessment(championId, role);

  let individualSafety = 58;
  const advantages: string[] = [];
  const disadvantages: string[] = [];
  const keyFactors: string[] = [];

  // 1. Wave clear
  if (laneProfile?.waveclear === 'VERY_HIGH' || laneProfile?.waveclear === 'HIGH') {
    individualSafety += 6;
    advantages.push('Control y velocidad de oleada consistente para resetear líneas y mantener tempo');
    keyFactors.push('Fuerte gestión de oleada autónoma');
  } else if (laneProfile?.waveclear === 'LOW' || laneProfile?.waveclear === 'NONE') {
    individualSafety -= 6;
    disadvantages.push('Limpieza de oleada lenta que cede iniciativa y control bajo torre ante empujes');
    keyFactors.push('Vulnerabilidad a ser asediado bajo torre');
  }

  // 2. Survivability / escape
  if (laneProfile?.laneNeutralization === 'HIGH' || caps?.mobility?.hasBlinks || caps?.mobility?.dashIntensity === 'HIGH') {
    individualSafety += 5;
    advantages.push('Herramientas de escape o desenganche que amortiguan emboscadas enemigas tempranas');
    keyFactors.push('Alta seguridad frente a presión de jungla');
  } else if (laneProfile?.laneNeutralization === 'LOW' || caps?.utility?.lowMobilitySquishy) {
    individualSafety -= 6;
    disadvantages.push('Baja movilidad y fragilidad que facilitan gankeos y all-in coordinados del rival');
    keyFactors.push('Susceptible a ganks y control coordinado');
  }

  // 3. Range and trading
  if (caps && !caps.isMelee && caps.attackRange >= 550) {
    individualSafety += 4;
    advantages.push('Rango de ataque cómodo para cosechar súbditos con bajo riesgo en fase neutral');
    keyFactors.push('Ventaja de alcance básico');
  } else if (caps?.isMelee && (!caps.mobility?.hasDashes && !caps.mobility?.hasLinearCharge)) {
    individualSafety -= 5;
    disadvantages.push('Perfil cuerpo a cuerpo sin desplazamiento básico expuesto a hostigamiento a distancia');
    keyFactors.push('Dificultad ante hostigamiento a distancia');
  }

  individualSafety = Math.min(84, Math.max(32, individualSafety));

  // 4. Real flex ambiguity bonus ONLY if the assigned role itself is part of a genuine flex matrix
  const isTrueFlexInRole = roleProfile.isFlex && roleProfile.plausibleRoles.includes(role);
  const flexBlindBonus = isTrueFlexInRole ? 4 : 0;
  if (isTrueFlexInRole) {
    advantages.push(`Naturaleza flex (${roleProfile.plausibleRoles.join('/')}) que oculta la asignación definitiva e induce errores al rival`);
    keyFactors.push('Flexibilidad táctica de carril');
  }

  // 5. Positional viability & execution risk in `role` (without blanket universal bans)
  let positionalAdjustment = 0;
  let executionRisk = 'Riesgo estándar de selección a ciegas; sujeto a counterpick directo.';

  if (viability.tier === 'NON_VIABLE') {
    positionalAdjustment = -20;
    executionRisk = `Riesgo crítico de ejecución en ${role}: ${viability.justification}`;
    disadvantages.push(executionRisk);
    keyFactors.push(`Alta fricción posicional en ${role}`);
  } else if (viability.tier === 'STRUCTURALLY_COSTLY') {
    positionalAdjustment = -15;
    executionRisk = `Riesgo elevado en selección a ciegas de ${role}: ${viability.justification}`;
    disadvantages.push(executionRisk);
    keyFactors.push(`Coste posicional en ${role}`);
  } else if (viability.tier === 'OFF_META_PLAYABLE') {
    positionalAdjustment = -4;
    executionRisk = `Pick off-meta jugable en ${role}: depende de ejecutar su condición específica (${viability.justification}).`;
    keyFactors.push(`Ejecución off-meta situacional en ${role}`);
  } else if (viability.tier === 'VIABLE_FLEX') {
    positionalAdjustment = 3;
    executionRisk = `Bajo riesgo estructural en ${role}: kit versátil con estabilidad probada en selección temprana.`;
  }

  const score = Math.min(84, Math.max(22, individualSafety + flexBlindBonus + positionalAdjustment));

  let verdict: LaneVerdict = 'NEUTRAL';
  if (score >= 58) verdict = 'FAVORABLE';
  else if (score >= 53) verdict = 'SLIGHTLY_FAVORABLE';
  else if (score <= 42) verdict = 'UNFAVORABLE';
  else if (score <= 47) verdict = 'SLIGHTLY_UNFAVORABLE';

  const volatility: LaneVolatility =
    (caps?.utility?.lowMobilitySquishy || viability.tier === 'NON_VIABLE' || viability.tier === 'STRUCTURALLY_COSTLY')
      ? 'HIGH'
      : 'MEDIUM';

  const matchupUncertainty: BlindPickBreakdown['matchupUncertainty'] =
    (viability.tier === 'NON_VIABLE' || viability.tier === 'STRUCTURALLY_COSTLY' || role === 'ADC' || role === 'SUPPORT')
      ? 'HIGH'
      : 'MEDIUM';

  const counterplay = [
    'Establecer control de visión en accesos de río para prevenir intervenciones tempranas',
    'Administrar oleadas cerca del sector seguro propio antes de comprometer recursos'
  ];

  const unconfirmedCandidates = options?.unconfirmedCandidatesInRole || [];
  const matchupExplanation = unconfirmedCandidates.length > 0
    ? `Emparejamiento en ${role} pendiente de confirmación rival (posibles flex ya visibles: ${unconfirmedCandidates.join(', ')}) (${viability.label}). Seguridad individual: ${individualSafety}/100; encaje posicional: ${viability.flexScore}/100; valor provisional de línea: ${score}/100.`
    : `Selección a ciegas (blind pick) para ${championId} en ${role} (${viability.label}). Seguridad individual: ${individualSafety}/100; encaje posicional: ${viability.flexScore}/100; valor resultante de línea: ${score}/100.`;

  return {
    score,
    verdict,
    volatility,
    keyFactors: keyFactors.length > 0 ? keyFactors : ['Estabilidad general en selección a ciegas'],
    advantages: advantages.length > 0 ? advantages : ['Mantiene opciones abiertas en el draft'],
    disadvantages: disadvantages.length > 0 ? disadvantages : ['Expuesto a counterpicks en selecciones posteriores'],
    counterplay,
    matchupExplanation,
    blindPickBreakdown: {
      individualSafety,
      roleViabilityScore: viability.flexScore,
      viabilityTier: viability.tier,
      matchupUncertainty,
      structuralCost: viability.costSummary,
      executionRisk
    }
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
  const playerSide: Side = state.playerSide || currentTurn?.side || 'BLUE';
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
    isCurrentPick: true,
    isRoleConfirmed: true
  };

  const existingAlliedIndex = alliedRevealed.findIndex(p => p.role === role);
  if (existingAlliedIndex >= 0) {
    alliedRevealed[existingAlliedIndex] = currentPickRevealedSlot;
  } else {
    alliedRevealed = [...alliedRevealed, currentPickRevealedSlot];
  }

  // Reactive pick: ONLY if enemy has locked AND role-confirmed their counterpart in this role
  const directOpponentSlot = enemyRevealed.find(p => p.isRoleConfirmed !== false && p.role === role);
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
    ? enemyRevealed.find(p => p.isRoleConfirmed !== false && p.role === 'SUPPORT')
    : role === 'SUPPORT'
    ? enemyRevealed.find(p => p.isRoleConfirmed !== false && p.role === 'ADC')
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
  const selectedViability = getRoleViabilityAssessment(selectedChamp, role, championObj.tags);
  const selectedOpenRoles = ALL_ROLES.filter(r => !alliedRevealed.some(p => p.role === r));
  const selectedFlexEval = evaluateFlexAmbiguityValue(selectedChamp, role, {
    openAllyRoles: selectedOpenRoles,
    knownEnemyPicksCount: enemyRevealed.length
  });

  const selectedChampion: SelectedChampionEvidence = {
    championId: selectedChamp,
    championName: championObj.name || selectedChamp,
    role,
    primaryRole: selectedProfile.primaryRole,
    plausibleRoles: selectedProfile.plausibleRoles,
    isStandardPosition: selectedProfile.plausibleRoles.includes(role),
    isFlex: selectedProfile.isFlex,
    viabilityTier: selectedViability.tier,
    flexScore: selectedFlexEval.score,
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
    },
    damageProfile: {
      primaryStyle: selectedCaps?.damageProfile?.primaryStyle ?? 'PHYSICAL',
      dealsPhysical: Boolean(selectedCaps?.damageProfile?.dealsPhysical),
      dealsMagic: Boolean(selectedCaps?.damageProfile?.dealsMagic),
      dealsTrue: Boolean(selectedCaps?.damageProfile?.dealsTrue)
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
    // Direct opponent unrevealed or ambiguous among already-revealed unconfirmed picks
    const unconfirmedEnemyCandidatesForRole = enemyRevealed
      .filter(p => p.isRoleConfirmed === false || p.role === null)
      .filter(p => {
        const assess = getRoleViabilityAssessment(p.championId, role);
        return (
          assess.tier === 'PRIMARY_STANDARD' ||
          assess.tier === 'VIABLE_FLEX' ||
          assess.tier === 'SITUATIONAL_FLEX' ||
          assess.isFlexAmbiguityRelevant
        );
      })
      .map(p => p.championId);
    const blindPick = calculateDeterministicBlindPickLaneValue(selectedChamp, role, selectedCaps, {
      unconfirmedCandidatesInRole: unconfirmedEnemyCandidatesForRole
    });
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
      matchupExplanation: blindPick.matchupExplanation,
      blindPickBreakdown: blindPick.blindPickBreakdown
    };
  }

  // ---------------------------------------------------------------------------
  // 2. COMPOSITION EVIDENCE (Deterministic)
  // ---------------------------------------------------------------------------
  const allyTeamInput: TeamCompositionParticipant[] = alliedRevealed.map(p => ({
    championId: p.championId,
    role: p.role || role,
    roleConfirmed: true
  }));

  const enemyTeamInput: TeamCompositionParticipant[] = enemyRevealed.map(p => ({
    championId: p.championId,
    role: p.role || getChampionRoleProfile(p.championId).primaryRole,
    roleConfirmed: p.isRoleConfirmed !== false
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
    status: p.status,
    score: p.score,
    responsibleChampions: p.responsibleChampions,
    plan: p.plan,
    prerequisites: p.prerequisites,
    limitations: p.limitations,
    counterEvidence: p.counterEvidence,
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
  // 4. SCORE AUTHORITY, BOUNDS & SEPARATE EPISTEMIC CONFIDENCE
  // ---------------------------------------------------------------------------
  const engineLaneValue = laneEvidence.score;
  const engineCompositionValue = compositionEvidence.score;
  const calculatedOverallValue = computeOverallValue(engineLaneValue, engineCompositionValue);

  const hasUnconfirmedEnemyRoles = enemyRevealed.some(p => p.isRoleConfirmed === false || p.role === null);
  const unconfirmedEnemyCandidatesForRole = !directOpponent
    ? enemyRevealed
        .filter(p => p.isRoleConfirmed === false || p.role === null)
        .filter(p => getRoleViabilityAssessment(p.championId, role).tier !== 'NON_VIABLE')
        .map(p => p.championId)
    : [];
  const confFactors: string[] = [];
  const confCaveats: string[] = [];
  let confScore = 30 + Math.min(28, alliedRevealed.length * 6) + Math.min(28, enemyRevealed.length * 6);

  if (directOpponent) {
    confScore += 12;
    confFactors.push(`Matchup directo confirmado contra ${directOpponent} en ${role}.`);
  } else if (unconfirmedEnemyCandidatesForRole.length > 0) {
    confScore -= 6;
    confCaveats.push(`Asignación rival en ${role} pendiente de confirmación (entre picks visibles sin fijar: ${unconfirmedEnemyCandidatesForRole.join(', ')} o cierre rival); el valor de línea refleja estabilidad provisional.`);
  } else {
    confScore -= 6;
    confCaveats.push(`Oponente directo de ${role} aún no revelado; el valor de línea refleja estabilidad a ciegas.`);
  }

  if (hasUnconfirmedEnemyRoles) {
    confScore -= 12;
    if (unconfirmedEnemyCandidatesForRole.length === 0) {
      confCaveats.push('Algunas asignaciones de carril rivales permanecen ocultas; interacciones directas sujetas a la rotación real.');
    }
  }

  if ((role === 'ADC' || role === 'SUPPORT') && !alliedPartner) {
    confScore -= 8;
    confCaveats.push(`Sin compañero de bot revelado; la sinergia 2v2 en carril inferior sigue abierta.`);
  }

  if (alliedRevealed.length < 3 || enemyRevealed.length < 3) {
    confCaveats.push(`Draft en fase ${draftContext.draftPhase}: faltan ${remainingPicksCount.ally} picks aliados y ${remainingPicksCount.enemy} rivales.`);
  } else {
    confFactors.push(`Base sólida del draft observada (${alliedRevealed.length}/5 aliados, ${enemyRevealed.length}/5 rivales).`);
  }

  confScore = Math.max(20, Math.min(98, confScore));
  const confLevel: EvaluationConfidence['level'] = confScore >= 75 ? 'HIGH' : confScore >= 50 ? 'MEDIUM' : 'LOW';

  const confidence: EvaluationConfidence = {
    score: confScore,
    level: confLevel,
    factors: confFactors.length > 0 ? confFactors : ['Evaluación basada en datos mecánicos verificados del estado actual.'],
    caveats: confCaveats
  };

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
    },
    confidence,
    breakdown: {
      pickFit: selectedFlexEval.score,
      matchup: engineLaneValue,
      composition: engineCompositionValue,
      flexibility: selectedFlexEval.score,
      strategicRisk: Math.max(5, 100 - Math.round((engineLaneValue + engineCompositionValue) / 2))
    }
  };

  // ---------------------------------------------------------------------------
  // 4b. DAMAGE PROFILE ATTRIBUTION (Explicit Champion vs Composition)
  // ---------------------------------------------------------------------------
  const selDamageStyle = selectedCaps?.damageProfile?.primaryStyle ?? 'PHYSICAL';
  const isSelectedHybrid = selDamageStyle === 'MIXED';
  const selStyleLabel = selDamageStyle === 'MAGIC' ? 'daño mágico' : selDamageStyle === 'PHYSICAL' ? 'daño físico' : selDamageStyle === 'TRUE' ? 'daño verdadero' : 'daño mixto/híbrido';

  const knownAd = alliedRevealed.filter(p => {
    const caps = getChampionCapabilities(p.championId);
    return caps?.damageProfile?.primaryStyle === 'PHYSICAL';
  }).map(p => p.championId);

  const knownAp = alliedRevealed.filter(p => {
    const caps = getChampionCapabilities(p.championId);
    return caps?.damageProfile?.primaryStyle === 'MAGIC';
  }).map(p => p.championId);

  const knownMixed = alliedRevealed.filter(p => {
    const caps = getChampionCapabilities(p.championId);
    return caps?.damageProfile?.primaryStyle === 'MIXED';
  }).map(p => p.championId);

  let compDistType: 'ALL_PHYSICAL' | 'ALL_MAGIC' | 'DUAL_PHYSICAL_MAGIC' | 'MIXED_HYBRID' | 'UNRESOLVED' = 'UNRESOLVED';
  if (alliedRevealed.length >= 2) {
    if (knownAd.length > 0 && knownAp.length > 0) compDistType = 'DUAL_PHYSICAL_MAGIC';
    else if (knownAd.length > 0 && knownMixed.length > 0) compDistType = 'MIXED_HYBRID';
    else if (knownAd.length > 0) compDistType = 'ALL_PHYSICAL';
    else if (knownAp.length > 0) compDistType = 'ALL_MAGIC';
  }

  const compSummary = compDistType === 'DUAL_PHYSICAL_MAGIC'
    ? `La composición actual combina fuentes de daño físico (${knownAd.join(', ')}) y daño mágico (${knownAp.join(', ')}), diversificando el perfil colectivo y dificultando que el rival optimice una única resistencia defensiva.`
    : compDistType === 'ALL_PHYSICAL'
    ? `La composición conocida depende predominantemente de daño físico (${knownAd.join(', ')}), permitiendo al rival optimizar armadura si no se incorpora daño mágico en picks restantes.`
    : compDistType === 'ALL_MAGIC'
    ? `La composición conocida depende predominantemente de daño mágico (${knownAp.join(', ')}), susceptible a acumulación de resistencia mágica si no se incorpora daño físico en picks restantes.`
    : `Distribución de daño de la composición en definición sujeta a las selecciones pendientes.`;

  const damageContribution: DamageContributionEvidence = {
    championContribution: {
      championId: selectedChamp,
      role,
      primaryStyle: selDamageStyle,
      isHybridChampion: isSelectedHybrid,
      damageDescription: isSelectedHybrid
        ? `${selectedChamp} aporta individualmente un perfil de daño híbrido con fuentes físicas y mágicas en su propio kit.`
        : `${selectedChamp} aporta individualmente ${selStyleLabel} (${selectedChamp} NO posee un perfil de daño híbrido por sí mismo).`
    },
    compositionContribution: {
      distributionType: compDistType,
      knownPhysicalCarries: knownAd,
      knownMagicCarries: knownAp,
      knownMixedCarries: knownMixed,
      summary: compSummary
    }
  };

  // ---------------------------------------------------------------------------
  // 5. EVALUATED CANDIDATE ALTERNATIVES (Full-Roster, 9-Criteria, Comparative)
  // ---------------------------------------------------------------------------
  const takenNames = new Set<string>();
  alliedRevealed.forEach(p => takenNames.add(p.championId.toLowerCase()));
  enemyRevealed.forEach(p => takenNames.add(p.championId.toLowerCase()));
  revealedBans.blue.forEach(b => takenNames.add(b.toLowerCase()));
  revealedBans.red.forEach(b => takenNames.add(b.toLowerCase()));
  takenNames.add(selectedChamp.toLowerCase());

  const goalLower = (goal || '').toLowerCase();
  const requiresFlexibility = /\b(flex|flexible|flexibilidad|ambiguity|ambig[uü]edad|hidden|ocult|uncertain|incertidumbre|multiple roles?|rotat)\b/i.test(goalLower);
  const requiresBlindSafety = /\b(blind|safe|stability|segur|estabilidad|a ciegas|neutral|resilien|safe first)\b/i.test(goalLower);
  const requiresFrontline = /\b(frontline|tank|durab|tanque|mitigat|absorb|primera l[ií]nea)\b/i.test(goalLower);
  const requiresUtility = /\b(utility|utilidad|peel|pelado|support|protect|protecci[oó]n|steroid|anti-?dive|disengage)\b/i.test(goalLower);
  const requiresEngage = /\b(engage|initiat|iniciaci[oó]n|catch|atrapar|wombo|dive)\b/i.test(goalLower);
  const requiresCounter = /\b(counter|disrupt|punish|respuesta|castigar|deneg|neutraliz)\b/i.test(goalLower);
  const requiresSplit = /\b(split|sidelane|lateral|duel)\b/i.test(goalLower);
  const requiresPoke = /\b(poke|siege|asedio|hostig|range)\b/i.test(goalLower);

  const alliedOtherThanCurrent = alliedRevealed.filter(p => p.role !== role);
  const needsMagicDamage = alliedOtherThanCurrent.length >= 1 && alliedOtherThanCurrent.every(p => getChampionCapabilities(p.championId)?.damageProfile?.primaryStyle === 'PHYSICAL');
  const needsPhysicalDamage = alliedOtherThanCurrent.length >= 1 && alliedOtherThanCurrent.every(p => getChampionCapabilities(p.championId)?.damageProfile?.primaryStyle === 'MAGIC');
  const needsFrontlineInComp = alliedOtherThanCurrent.length >= 2 && !alliedOtherThanCurrent.some(p => getChampionCapabilities(p.championId)?.utility?.inflatedResistancesTank);

  // Screen across the ENTIRE 173-champion roster without arbitrary positional exclusion
  const availablePool = OFFICIAL_173_CHAMPIONS.filter(c => !takenNames.has(c.id.toLowerCase()));
  const openRolesForFlex = ALL_ROLES.filter(r => !alliedRevealed.some(p => p.role === r && p.role !== role));

  const preScreenedRaw = availablePool.map(cand => {
    const prof = getChampionRoleProfile(cand.id, cand.tags);
    const caps = getChampionCapabilities(cand.id);
    const laneProf = getChampionLaneProfile(cand.id);
    const viability = getRoleViabilityAssessment(cand.id, role, cand.tags);
    const ladTier = ladderRoleTier(cand.id, role);
    const ladShare = ladderRoleShare(cand.id, role);
    const flexEval = evaluateFlexAmbiguityValue(cand.id, role, {
      openAllyRoles: openRolesForFlex,
      knownEnemyPicksCount: enemyRevealed.length
    });

    const isPrimaryOrHighShareRole =
      prof.primaryRole === role ||
      viability.tier === 'PRIMARY_STANDARD' ||
      viability.label === 'Posición estándar focalizada' ||
      (ladShare !== null && ladShare.share >= 0.35);

    let fitness = 0;
    if (isPrimaryOrHighShareRole) fitness += 38;
    else if (viability.tier === 'VIABLE_FLEX') fitness += (ladShare !== null && ladShare.share < 0.2 ? 20 : 32);
    else if (viability.tier === 'SITUATIONAL_FLEX') fitness += (ladShare !== null && ladShare.share < 0.08 ? 10 : 18);
    else if (viability.tier === 'OFF_META_PLAYABLE') fitness += (ladTier === 'RARE' ? -15 : 4);
    else if (viability.tier === 'STRUCTURALLY_COSTLY') fitness += -10;
    else fitness -= 45;

    if (ladTier === 'RARE' && viability.empiricalSample >= 100 && (viability.empiricalShare ?? 0) < 0.01) {
      fitness -= 18;
    }

    if (requiresFlexibility) {
      fitness += flexEval.preservesAmbiguity ? 45 : (prof.isFlex ? 25 : -10);
    }
    if (requiresBlindSafety) {
      if (laneProf?.laneNeutralization === 'HIGH' || laneProf?.waveclear === 'HIGH' || laneProf?.waveclear === 'VERY_HIGH') fitness += 18;
      if (laneProf?.earlyPower === 'HIGH' || laneProf?.earlyPower === 'VERY_HIGH') fitness += 12;
      if (caps?.mobility?.hasDashes || caps?.mobility?.hasBlinks) fitness += 8;
      if (!caps?.isMelee && (caps?.attackRange ?? 0) >= 525) fitness += 8;
    }
    if (requiresFrontline || needsFrontlineInComp) {
      if (caps?.utility?.inflatedResistancesTank) fitness += 32;
    }
    if (requiresUtility) {
      if (caps?.utility?.hasEnchanterSteroid || caps?.crowdControl?.hasDisengagePeel || caps?.crowdControl?.createsAntiDashZone || caps?.defensive?.hasAllyRescue) fitness += 28;
    }
    if (requiresEngage) {
      if (caps?.offensive?.hasAOEInitiation || caps?.crowdControl?.hasKnockup || caps?.crowdControl?.hasHook) fitness += 26;
    }
    if (requiresSplit && (laneProf?.sideLanePressure === 'HIGH' || laneProf?.sideLanePressure === 'VERY_HIGH')) {
      fitness += 28;
    }
    if (requiresPoke && !caps?.isMelee && (caps?.attackRange ?? 0) >= 575) {
      fitness += 26;
    }
    if (needsMagicDamage && caps?.damageProfile?.primaryStyle === 'MAGIC') fitness += 16;
    if (needsPhysicalDamage && caps?.damageProfile?.primaryStyle === 'PHYSICAL') fitness += 16;

    // Quick enemy mechanical interaction check during full-roster screening
    if (directOpponent) {
      const oppCap = getChampionCapabilities(directOpponent);
      if (oppCap?.mobility?.hasDashes && (caps?.crowdControl?.createsAntiDashZone || caps?.crowdControl?.hasGrounding || caps?.crowdControl?.hasPointAndClickCC)) {
        fitness += 24;
      }
      if (oppCap?.offensive?.isAutoAttackReliant && caps?.defensive?.hasBasicAttackImmunity) fitness += 20;
      if (oppCap?.offensive?.hasMajorProjectileUlt && caps?.defensive?.hasProjectileWall) fitness += 18;
    }
    if (requiresCounter && enemyRevealed.length > 0) {
      for (const e of enemyRevealed) {
        const oppCap = getChampionCapabilities(e.championId);
        if (oppCap?.mobility?.hasDashes && (caps?.crowdControl?.createsAntiDashZone || caps?.crowdControl?.hasGrounding)) fitness += 12;
      }
    }

    const isLowShareOffMeta =
      (viability.tier === 'OFF_META_PLAYABLE' || viability.tier === 'STRUCTURALLY_COSTLY') &&
      ladderAvailable() &&
      (ladTier === 'RARE' || (ladShare !== null && ladShare.total >= 100 && ladShare.share < 0.015));

    return { cand, prof, caps, laneProf, viability, flexEval, fitness, isPrimaryOrHighShareRole, isLowShareOffMeta };
  }).filter(item => item.viability.tier !== 'NON_VIABLE');

  const establishedRolePool = preScreenedRaw.filter(item =>
    !item.isLowShareOffMeta &&
    item.viability.tier !== 'STRUCTURALLY_COSTLY' &&
    (!requiresFlexibility || item.viability.tier !== 'OFF_META_PLAYABLE')
  );
  const preScreenedPool = establishedRolePool.length >= 6 ? establishedRolePool : preScreenedRaw;

  preScreenedPool.sort((a, b) => b.fitness - a.fitness);
  // Evaluate top 28 candidates cleanly across standard, flex, and goal-coherent role fits
  const poolToEvaluate = preScreenedPool.slice(0, 28);

  const evaluatedCandidates: {
    champ: Champion;
    laneScore: number;
    compScore: number;
    overall: number;
    rankingScore: number;
    primaryWinCon: string;
    viabilityTier: SelectedChampionEvidence['viabilityTier'];
    flexScore: number;
    improves: string[];
    sacrifices: string[];
    bestContext: string;
    supportingEvidence: string[];
    diffs: string[];
    hasArchetypeTradeOff?: boolean;
  }[] = [];

  for (const entry of poolToEvaluate) {
    const { cand, prof: candProf, caps: candCaps, laneProf: candLaneProf, viability, flexEval } = entry;

    // Candidate lane score (strictly against confirmed direct opponent or blind pick stability)
    let candLaneScore = 60;
    let laneCounterAdvantages = 0;
    if (directOpponent) {
      const solo = calculateLaneValue({
        ally: { championId: cand.id, role },
        opponent: { championId: directOpponent, role }
      });
      candLaneScore = solo.laneValue;
      laneCounterAdvantages = solo.advantages.length;
    } else {
      const bp = calculateDeterministicBlindPickLaneValue(cand.id, role, candCaps);
      candLaneScore = bp.score;
    }

    // Candidate composition score
    const candAllySquad: TeamCompositionParticipant[] = alliedRevealed.map(p => ({
      championId: p.role === role ? cand.id : p.championId,
      role: p.role || role,
      roleConfirmed: true
    }));

    const candComp = evaluateCompositionValue({
      allyTeam: candAllySquad,
      enemyTeam: enemyTeamInput
    });

    const candOverall = computeOverallValue(candLaneScore, candComp.compositionValue);

    // Count mechanical edges against known enemies & synergies with allies
    let mechAdvantageCount = 0;
    const mechEvidenceNotes: string[] = [];
    for (const enemySlot of enemyRevealed) {
      const enemyObj = findChampionObject(enemySlot.championId);
      const inters = evaluateAllMechanicalInteractions(cand, enemyObj, 'ENEMY');
      for (const i of inters) {
        if (i.advantagedChampId?.toLowerCase() === cand.id.toLowerCase()) {
          mechAdvantageCount++;
          if (mechEvidenceNotes.length < 2) mechEvidenceNotes.push(i.description);
        }
      }
    }

    const improves: string[] = [];
    const sacrifices: string[] = [];
    const supportingEvidence: string[] = [...mechEvidenceNotes];

    const round1 = (n: number) => Math.round(n * 10) / 10;
    const laneDiff = round1(candLaneScore - engineLaneValue);
    if (laneDiff > 3) {
      improves.push(`Valor de línea superior (+${laneDiff} pts vs ${selectedChamp}) en ${role}.`);
    } else if (laneDiff < -3) {
      sacrifices.push(`Cede estabilidad/presión de línea (${laneDiff} pts vs ${selectedChamp}).`);
    }

    const compDiff = round1(candComp.compositionValue - engineCompositionValue);
    if (compDiff > 3) {
      improves.push(`Mayor encaje estructural 5v5 (+${compDiff} pts de composición).`);
    } else if (compDiff < -3) {
      sacrifices.push(`Menor aporte colectivo en 5v5 (${compDiff} pts).`);
    }

    if (requiresFlexibility) {
      if (flexEval.preservesAmbiguity || candProf.plausibleRoles.length >= 2) {
        improves.push(`Flexibilidad táctica multi-rol (${candProf.plausibleRoles.join('/')}) que preserva ambigüedad estratégica ante carriles ocultos.`);
        supportingEvidence.push(flexEval.reason);
      } else {
        sacrifices.push(`Fija el carril ${role} de inmediato sin ocultar asignación al rival.`);
        improves.push(`Compensa con estabilidad y control de oleadas para amortiguar emparejamientos desconocidos en ${role}.`);
      }
    } else if (selectedProfile.isFlex && !candProf.isFlex) {
      sacrifices.push(`Pierde la ambigüedad multi-rol de ${selectedChamp}.`);
    }

    if (requiresBlindSafety) {
      if (candLaneProf?.waveclear === 'HIGH' || candLaneProf?.waveclear === 'VERY_HIGH') {
        improves.push(`Alta estabilidad a ciegas y despeje seguro para neutralizar presiones desconocidas.`);
      }
    }

    if (candCaps?.utility?.inflatedResistancesTank && !selectedCaps?.utility?.inflatedResistancesTank) {
      improves.push('Aporta ancla frontal y mitigación resistente para absorber embestidas.');
    } else if (!candCaps?.utility?.inflatedResistancesTank && selectedCaps?.utility?.inflatedResistancesTank) {
      sacrifices.push('Reduce la absorción frontal dedicada respecto a un tanque puro.');
    }

    if (!candCaps?.isMelee && selectedCaps?.isMelee) {
      improves.push('Aporta rango y control de espacio a distancia.');
    } else if (candCaps?.isMelee && !selectedCaps?.isMelee) {
      sacrifices.push('Pasa a perfil cuerpo a cuerpo con menor alcance de asedio.');
    }

    if (candCaps?.crowdControl?.hasKnockup && !selectedCaps?.crowdControl?.hasKnockup) {
      improves.push('Suma derribo aéreo e iniciación de control en área.');
    }

    // Comparative team opportunity-cost check (zero champion names): detect lost backline dive/flank access & immobile squishy stacking
    const selectedProvidesDiveAccess = Boolean(
      selectedCaps?.isMelee &&
      (selectedCaps?.mobility?.dashIntensity === 'HIGH' || selectedCaps?.mobility?.hasBlinks) &&
      !selectedCaps?.utility?.inflatedResistancesTank
    );
    const candProvidesDiveAccess = Boolean(
      candCaps?.isMelee &&
      (candCaps?.mobility?.dashIntensity === 'HIGH' || candCaps?.mobility?.hasBlinks) &&
      !candCaps?.utility?.inflatedResistancesTank
    );
    const otherAlliesWithDiveAccess = alliedRevealed.filter(p => {
      if (p.role === role) return false;
      const c = getChampionCapabilities(p.championId);
      return Boolean(c.isMelee && (c.mobility.dashIntensity === 'HIGH' || c.mobility.hasBlinks) && !c.utility.inflatedResistancesTank);
    }).length;
    const enemyFragileBacklinersCount = enemyRevealed.filter(e => {
      const c = getChampionCapabilities(e.championId);
      return Boolean(!c.isMelee && !c.utility.inflatedResistancesTank);
    }).length;

    const MIN_FRAGILE_TARGETS_FOR_DIVE_LOSS = 2;
    const MIN_IMMOBILE_SQUISHY_STACK = 2;
    const losesOnlyBacklineDive = selectedProvidesDiveAccess && !candProvidesDiveAccess && otherAlliesWithDiveAccess === 0 && enemyFragileBacklinersCount >= MIN_FRAGILE_TARGETS_FOR_DIVE_LOSS;
    const losesDivePressure = selectedProvidesDiveAccess && !candProvidesDiveAccess;
    const otherImmobileBackliners = alliedRevealed.filter(p => {
      if (p.role === role) return false;
      const c = getChampionCapabilities(p.championId);
      return Boolean(!c.isMelee && !c.utility.inflatedResistancesTank && c.mobility.dashIntensity !== 'HIGH' && !c.mobility.hasBlinks);
    }).length;
    const candIsImmobileSquishy = Boolean(
      candCaps &&
      !candCaps.isMelee &&
      !candCaps.utility.inflatedResistancesTank &&
      candCaps.mobility.dashIntensity !== 'HIGH' &&
      !candCaps.mobility.hasBlinks
    );
    const stacksImmobileSquishies = candIsImmobileSquishy && otherImmobileBackliners >= MIN_IMMOBILE_SQUISHY_STACK && !selectedCaps?.utility?.inflatedResistancesTank && selectedCaps?.isMelee;

    if (losesOnlyBacklineDive) {
      sacrifices.push(
        `Elimina la única amenaza de inmersión/flanqueo sobre la retaguardia rival (${enemyFragileBacklinersCount} objetivos frágiles a distancia) y reduce presión lateral.`
      );
    } else if (losesDivePressure) {
      sacrifices.push('Cede amenaza directa de flanqueo/inmersión sobre carries a distancia y presión de carril lateral.');
    }
    if (stacksImmobileSquishies) {
      sacrifices.push(`Acumula ${otherImmobileBackliners + 1} perfiles frágiles sin movilidad alta, elevando exposición ante asedio o cazadas.`);
    }

    if (mechAdvantageCount > 0) {
      supportingEvidence.push(`${mechAdvantageCount} interacción(es) mecánica(s) favorable(s) verificada(s) contra picks rivales revelados.`);
    }

    const candWinConEs = WIN_CONDITION_LABELS_ES[candComp.primaryWinCondition] || candComp.primaryWinCondition;
    if (viability.costSummary && viability.tier !== 'SITUATIONAL_FLEX' && viability.tier !== 'PRIMARY_STANDARD') {
      sacrifices.push(viability.costSummary);
    }
    if (sacrifices.length === 0) {
      if (candComp.primaryWinCondition !== compositionEvidence.primaryWinCondition) {
        sacrifices.push(`Ajusta prioridades hacia ${candWinConEs} en lugar del perfil de ${selectedChamp}.`);
      } else if (candCaps?.damageProfile?.primaryStyle && candCaps.damageProfile.primaryStyle !== selDamageStyle) {
        const lostDmgLabel = selDamageStyle === 'MAGIC' ? 'daño mágico' : selDamageStyle === 'PHYSICAL' ? 'daño físico' : 'daño mixto';
        sacrifices.push(`Desplaza el perfil de ${lostDmgLabel} de ${selectedChamp} dentro de ${role}.`);
      } else {
        sacrifices.push(`Varía herramientas tácticas respecto a ${selectedChamp} manteniendo la misma condición de victoria principal.`);
      }
    }
    if (improves.length === 0) {
      if (candCaps?.utility?.hasEnchanterSteroid || candCaps?.defensive?.hasAllyRescue) {
        improves.push('Aporta protección directa, escudos o rescate para sostener a los carries aliados.');
      } else if (candCaps?.crowdControl?.hasDisengagePeel || candCaps?.crowdControl?.createsAntiDashZone) {
        improves.push('Suma herramientas reactivas de desenganche y control contra entradas rivales.');
      } else if (candCaps?.offensive?.hasAOEInitiation || candCaps?.crowdControl?.hasHook) {
        improves.push('Ofrece mayor presión de captura o iniciación coordinada para abrir peleas.');
      } else if (candCaps?.damageProfile?.primaryStyle && candCaps.damageProfile.primaryStyle !== selDamageStyle) {
        const altDmgLabel = candCaps.damageProfile.primaryStyle === 'MAGIC' ? 'mágico' : candCaps.damageProfile.primaryStyle === 'PHYSICAL' ? 'físico' : 'mixto';
        improves.push(`Varía el perfil de daño hacia aporte ${altDmgLabel} dentro de ${role}.`);
      } else if (candLaneProf?.latePower === 'VERY_HIGH' || candLaneProf?.latePower === 'HIGH') {
        improves.push(`Refuerza el escalado hacia minuto avanzado manteniendo encaje en ${candWinConEs}.`);
      } else {
        improves.push(`Aporta herramientas orientadas a ${candWinConEs} en ${role}.`);
      }
    }

    const bestContext = directOpponent
      ? `Preferible si buscás responder directamente a ${directOpponent} en ${role} priorizando ${candWinConEs}.`
      : requiresFlexibility
      ? `Preferible cuando el equipo quiere mantener opciones abiertas en ${candProf.plausibleRoles.join('/')} sin exponer el matchup de ${role}.`
      : `Preferible cuando el equipo necesita consolidar ${candWinConEs} con bajo riesgo estructural.`;

    const diffs = [...improves, ...(sacrifices.slice(0, 1))];
    if (supportingEvidence.length === 0) {
      supportingEvidence.push(`Tier posicional en ${role}: ${viability.label}.`);
    }

    const roleConsistencyAdj = entry.isPrimaryOrHighShareRole
      ? 4
      : viability.tier === 'VIABLE_FLEX'
      ? 2
      : viability.tier === 'SITUATIONAL_FLEX'
      ? 0
      : -6;
    const rankingScore =
      candOverall +
      roleConsistencyAdj +
      Math.min(5, entry.fitness * 0.05) +
      Math.min(4, mechAdvantageCount * 1.5) +
      Math.min(3, laneCounterAdvantages * 1.0);

    evaluatedCandidates.push({
      champ: cand,
      laneScore: candLaneScore,
      compScore: candComp.compositionValue,
      overall: candOverall,
      rankingScore,
      primaryWinCon: candComp.primaryWinCondition,
      viabilityTier: viability.tier,
      flexScore: flexEval.score,
      improves,
      sacrifices,
      bestContext,
      supportingEvidence,
      diffs,
      hasArchetypeTradeOff: Boolean(losesOnlyBacklineDive || stacksImmobileSquishies || (losesDivePressure && otherImmobileBackliners >= 2))
    });
  }

  evaluatedCandidates.sort((a, b) => b.rankingScore - a.rankingScore);
  const top3 = evaluatedCandidates.slice(0, 3);

  const STANDARD_SUPERIORITY_MARGIN = 8;
  const ARCHETYPE_TRADEOFF_SUPERIORITY_MARGIN = 18;
  const evaluatedAlternatives: EvaluatedCandidateAlternative[] = top3.map(c => ({
    championId: c.champ.id,
    championName: c.champ.name || c.champ.id,
    laneScore: c.laneScore,
    compositionScore: c.compScore,
    overallScore: c.overall,
    primaryWinCondition: c.primaryWinCon,
    // When swapping archetypes sacrifices a vital team vector (e.g. only backline dive vs fragile ranged core),
    // treat as strategic trade-off unless marginal gain covers a full tier gap (+18+)
    isClearlySuperior: c.hasArchetypeTradeOff
      ? c.overall >= calculatedOverallValue + ARCHETYPE_TRADEOFF_SUPERIORITY_MARGIN
      : c.overall >= calculatedOverallValue + STANDARD_SUPERIORITY_MARGIN,
    strategicDifferences: c.diffs,
    viabilityTier: c.viabilityTier,
    flexScore: c.flexScore,
    improves: c.improves,
    sacrifices: c.sacrifices,
    bestContext: c.bestContext,
    supportingEvidence: c.supportingEvidence
  }));

  const teamStrategicState = computeTeamStrategicState({
    allyTeam: allyTeamInput,
    enemyTeam: enemyTeamInput,
    side: playerSide,
    roster: allChampions,
  });

  const enemyStrategicState = computeTeamStrategicState({
    allyTeam: enemyTeamInput,
    enemyTeam: allyTeamInput,
    side: playerSide === 'BLUE' ? 'RED' : 'BLUE',
    roster: allChampions,
  });

  const interactionClassification = classifyMechanicalInteractions(
    alliedSynergies,
    allyTeamInput.map(p => ({
      championId: p.championId,
      championName: p.championId,
      role: p.role,
      roleConfirmed: p.roleConfirmed !== false,
      cap: getChampionCapabilities(p.championId),
      prof: getChampionLaneProfile(p.championId),
    })),
    teamStrategicState.identity
  );

  const allyTeamBefore = allyTeamInput.filter(p => p.role !== role);
  const topAlternative = evaluatedAlternatives[0];
  const pickEvolutionDelta = computePickEvolutionDelta({
    allyTeamBefore,
    allyTeamAfter: allyTeamInput,
    enemyTeam: enemyTeamInput,
    side: playerSide,
    pickedChampId: selectedChamp,
    pickedRole: role,
    laneScore: engineLaneValue,
    compScoreAfter: engineCompositionValue,
    bestAlternativeName: topAlternative?.championName,
    bestAlternativeOverall: topAlternative?.overallScore,
    roster: allChampions,
  });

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
    confidence,
    evaluatedAlternatives,
    damageContribution,
    teamStrategicState,
    enemyStrategicState,
    pickEvolutionDelta,
    interactionClassification,
    scenarioMatrix: compAnalysis.scenarioMatrix,
    coachingPlan: compAnalysis.coachingPlan,
  };
}
