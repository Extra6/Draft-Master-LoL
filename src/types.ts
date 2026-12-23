/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Champion {
  id: string;
  key?: string;
  name: string;
  title: string;
  image: string;
  tags: string[];
  winRate?: number;
  pickRate?: number;
}

import {
  DraftEvidencePackage,
  EvaluationConfidence,
  AnalysisOrigin,
  DecisionTraceability,
  StrategicReasoningSummary,
  BlindPickBreakdown,
  TeamStrategicState,
  CounterfactualImpact,
} from './types/draftEvidence';

export type Role = 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT';

export type ActiveSlot = 
  | { type: 'PICK'; role: Role; side: Side }
  | { type: 'BAN'; index: number; side: Side };

export interface UserSettings {
  preferredRoles: Role[];
  comfortChampions: string[];
  autoBanChampions: string[];
}

export type RoleViabilityTier =
  | 'PRIMARY_STANDARD'
  | 'VIABLE_FLEX'
  | 'SITUATIONAL_FLEX'
  | 'OFF_META_PLAYABLE'
  | 'STRUCTURALLY_COSTLY'
  | 'NON_VIABLE';

export interface RoleViabilityAssessment {
  tier: RoleViabilityTier;
  label: string;
  flexScore: number; // 0-100 structural role fit & ambiguity score
  isFlexAmbiguityRelevant: boolean;
  justification: string;
  costSummary: string | null;
  structuralScore?: number;
  empiricalShare?: number | null;
  empiricalSample?: number;
  empiricalSource?: string;
}

export interface ChampionRoleProfile {
  primaryRole: Role;
  plausibleRoles: Role[];
  isFlex: boolean;
}

export type DecisionActor = 'USER' | 'AI' | 'OPPONENT' | 'PRE_REVEALED';

export type BanEfficiency = 'EFFICIENT' | 'NEUTRAL' | 'LOW_IMPACT';

export type BanClassification =
  | 'DIRECT_THREAT'
  | 'PREVENTIVE'
  | 'SYNERGY_DENIAL'
  | 'COMFORT_EXCLUSION'
  | 'LOW_EFFICIENCY';

export interface UserBanFeedback {
  championId: string;
  turnIndex: number;
  classification?: BanClassification;
  inferredMotivation: string;
  mechanicalJustification: string;
  impactLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  efficiency: BanEfficiency;
  relevantAlternativeLeftOpen: string;
  temporalContext: {
    inferableAtBanTime: string;
    hindsightOutcome?: string;
  };
}

export interface DraftSlot {
  championId: string | null;
  role: Role | null;
  isAssigned: boolean;
  pickNumber?: number;
  typicalRoles?: Role[];
  actor?: DecisionActor;
}

export type Side = 'BLUE' | 'RED';
export type TurnType = 'PICK' | 'BAN';

export interface DraftTurn {
  side: Side;
  type: TurnType;
  label: string;
}

export type DraftEventActionType = 'PICK' | 'BAN' | 'ROLE_SWAP';

export interface DraftTimelineEvent {
  turnNumber: number;
  actionType: DraftEventActionType;
  side: Side;
  championId: string;
  provisionalRole?: Role | null;
  finalRole?: Role | null;
  isManualSwap?: boolean;
  confidence?: number;
  actor?: DecisionActor;
}

export interface DraftState {
  bluePicks: DraftSlot[];
  redPicks: DraftSlot[];
  blueBans: string[];
  redBans: string[];
  turnIndex: number; // Current index in the DRAFT_ORDER
  playerSide: Side;
  banAttributions?: Record<string, DecisionActor>;
  /** Campeones bloqueados globalmente por Fearless Draft en juegos previos de la serie (no elegibles ni baneables). */
  fearlessLockedIds?: string[];
  /** Registro cronológico verificable de picks, bans y swaps manuales de rol. */
  timeline?: DraftTimelineEvent[];
}

export interface DecisionInsight {
  verdict: 'EXCELLENT' | 'SOLID' | 'RISKY' | 'BLUNDER';
  keyReason: string;
  whatYouSawRight: string;
  whatYouMissed: string;
  betterAlternative: {
    championId: string;
    reason: string;
    isClearlySuperior?: boolean;
  } | null;
  strategicConcept: string;
}

export interface DraftDecisionHistoryItem {
  turnIndex: number;
  type: TurnType;
  side: Side;
  championId: string;
  role?: Role;
  score?: number;
  laneValue?: number;
  compositionValue?: number;
  overallValue?: number;
  insight?: DecisionInsight | null;
  scenarioId?: string;
  archetype?: string;
  actor?: DecisionActor;
  banFeedback?: UserBanFeedback;
}

export interface DraftLearningSummary {
  overallDraftValue?: number;
  whatYouDidWell?: string[];
  keyMistakes?: string[];
  draftEvolution?: string;
  compositionEvolution?: string;
  winConditions?: {
    blue: string;
    red: string;
  };
  keyDecisions?: string[];
  nextFocus?: string[];
  strongestDecision: {
    championId: string;
    role?: Role;
    turnIndex: number;
    whyItWorked: string;
    conceptMastered: string;
    actor?: DecisionActor;
  } | null;
  biggestMistake: {
    championId: string;
    role?: Role;
    turnIndex: number;
    whatWentWrong: string;
    criticalBlindspot: string;
    betterPick: string | null;
    actor?: DecisionActor;
  } | null;
  userBansFeedback?: UserBanFeedback[];
  recurringPattern: string;
  keyLesson: string;
  isUnavailable?: boolean;
  sessionMode?: 'COMPLETE_USER' | 'PARTIAL_USER' | 'SIMULATION_ONLY';
  userActionCount?: number;
  expectedUserActionCount?: number;
  sessionNotice?: string;
}

export interface DraftEvaluation {
  score: number; // Primary evaluation score (equal to overallValue)
  explanation: string;
  pros: string[];
  cons: string[];
  alternativeSuggestions: string[];
  tacticalTips: string[];
  isUnavailable?: boolean;
  laneValue?: number; // Generated by AI engine evaluating pure direct lane matchup
  laneAnalysis?: string;
  compositionValue?: number; // Generated by AI engine evaluating full 5v5 team dynamics
  compositionAnalysis?: string;
  overallValue?: number; // Deterministically computed by backend: round(laneValue * 0.4 + compositionValue * 0.6) clamped 0-100
  overallAnalysis?: string; // Qualitative strategic synthesis generated by AI engine
  insight?: DecisionInsight | null; // Post-decision deep educational learning insight
  evidencePackage?: DraftEvidencePackage; // Authoritative deterministic evidence package
  confidence?: EvaluationConfidence; // Explicitly decoupled evaluation confidence
  analysisOrigin?: AnalysisOrigin;
  strategicReasoning?: StrategicReasoningSummary;
  decisionTrace?: DecisionTraceability;
  blindPickBreakdown?: BlindPickBreakdown;
  teamStrategicState?: TeamStrategicState;
  pickEvolutionDelta?: CounterfactualImpact;
  scenarioMatrix?: import('./engines/composition/scenarioReasoningEngine').ScenarioMatrixResult;
  coachingPlan?: import('./engines/composition/scenarioReasoningEngine').ConcreteCoachingPlan;
  auditReport?: import('./engines/composition/draftAuditEngine').DraftAuditReport;
}

export interface DebateResponse {
  finalScore: number;
  aiVerdict: string;
  agreesWithUser: boolean;
}

export interface SynergyIndicator {
  champA: string;
  champB: string;
  type: 'SYNERGY' | 'COUNTER';
  description: string;
  intensity: number; // 1-5
}

export interface TeamAnalysis {
  synergy: string;
  strengths: string[];
  weaknesses: string[];
  archetype: string;
  pairSynergies?: SynergyIndicator[];
}

export interface BuilderRecommendation {
  championId: string;
  reasoning: string;
  tier?: string;
  playstyle?: string;
  winCondition?: string;
  difficulty?: string;
  damageType?: string;
  countersWhat?: string;
  synergizesWithWord?: string;
  overallScore?: number;
  /** Puntaje absoluto (0–100) de la línea: cruce con el rival directo de esa posición (50 = neutro). */
  laneScore?: number;
  /** Puntaje absoluto (0–100) de la composición del equipo con este pick, contando aliados y enemigos ya elegidos (50 = neutro). */
  compScore?: number;
  deltaLane?: number;
  deltaComp?: number;
  deltaOverall?: number;
  resolvedNeeds?: string[];
  unresolvedWeaknesses?: string[];
  enemyResponseRisk?: string;
  timingCost?: string;
  marginalTradeOff?: string;
  equivalenceNote?: string;
  /** Etapa 2: top 2–3 contribuciones reales cuantificadas al puntaje (de CanonicalChampionIR y score). */
  causalReasons?: import('./engines/causalReasons').CausalReason[];
  /** Etapa 2: desglose aditivo completo reconciliado con `sortScore`. */
  scoreBreakdown?: import('./engines/causalReasons').RecommendationScoreBreakdown;
}

export interface CompositionAnalysis {
  blueTeam: TeamAnalysis;
  redTeam: TeamAnalysis;
  overallVerdict: string;
  winner?: 'BLUE' | 'RED';
  winningReason?: string;
  crossCounters?: SynergyIndicator[];
  analysisOrigin?: AnalysisOrigin;
  blueWinConditions?: string[];
  redWinConditions?: string[];
  scenarioMatrix?: import('./engines/composition/scenarioReasoningEngine').ScenarioMatrixResult;
  blueCoachingPlan?: import('./engines/composition/scenarioReasoningEngine').ConcreteCoachingPlan;
  redCoachingPlan?: import('./engines/composition/scenarioReasoningEngine').ConcreteCoachingPlan;
  auditReport?: import('./engines/composition/draftAuditEngine').DraftAuditReport;
}

export interface SavedComposition {
  id: string;
  name: string;
  createdAt: string;
  bluePicks: DraftSlot[];
  redPicks: DraftSlot[];
  blueBans: string[];
  redBans: string[];
  overallVerdict?: string;
  /** Etiquetas libres para buscar y filtrar (máx. 5). */
  tags?: string[];
}

export interface TacticalDecisionRecord {
  id: string;
  timestamp: string;

  scenarioId?: string;
  archetype?: string;

  turnIndex: number;
  turnLabel?: string;

  decisionType: 'PICK' | 'BAN';
  side: 'BLUE' | 'RED';

  championId: string;
  role?: Role;

  boardStateSnapshot: {
    bluePicks: string[];
    redPicks: string[];
    blueBans: string[];
    redBans: string[];
    turnIndex: number;
  };

  score: number;
  laneValue?: number;
  compositionValue?: number;

  verdict: 'EXCELLENT' | 'SOLID' | 'RISKY' | 'BLUNDER';

  strategicConcept: string;
  missedBlindspot: string;
}

export interface LongitudinalDimensionSummary {
  dimensionType: 'concept' | 'decisionType' | 'role' | 'archetype' | 'draftPhase';
  key: string;
  label: string;
  totalDecisions: number;
  averageScore: number;
  verdictDistribution: {
    EXCELLENT: number;
    SOLID: number;
    RISKY: number;
    BLUNDER: number;
  };
  sampleSufficient: boolean;
  observationText: string;
  blindspotExamples: string[];
  temporalTrend?: 'IMPROVING' | 'STABLE' | 'DECLINING' | 'INSUFFICIENT_DATA';
  temporalDelta?: number;
}

export interface BehavioralPatternObservation {
  id: string;
  label: string;
  evidenceCount: number;
  totalRelevant: number;
  ratePct: number;
  observation: string;
}

export interface LongitudinalLearningSummary {
  totalScenarios: number;
  totalDecisions: number;
  overallAverageScore: number;
  verdictDistribution: {
    EXCELLENT: number;
    SOLID: number;
    RISKY: number;
    BLUNDER: number;
  };
  sufficientSampleAvailable: boolean;
  globalNotice: string;
  qualifiedDimensions: LongitudinalDimensionSummary[];
  unqualifiedDimensions: { key: string; label: string; currentCount: number; neededCount: number }[];
  behavioralPatterns?: BehavioralPatternObservation[];
}

export interface DraftScenario {
  id: string;
  archetype?: string;
  title: string;
  description: string;
  draftComplexity?: {
    decisionClarity: 'OBVIOUS' | 'BALANCED_ALTERNATIVES' | 'HIGH_TRADE_OFFS' | 'FLEX_UNCERTAINTY' | 'OFF_META_CONTEXT';
    synergyProfile: 'OBVIOUS_COMBO' | 'SUBTLE_DISTRIBUTED';
    tacticalDilemma?: string;
  };
  goal: string;
  decisionType?: TurnType;
  decisionPhase?: 'EARLY' | 'MID' | 'LATE';
  targetTurnIndex?: number;
  targetRole?: Role;
  targetEnemyChampionId?: string;
  targetEnemyRole?: Role;
  playerSide?: Side;
  hideEnemyRoles?: boolean;
  initialState: {
    bluePicks: { championId: string; role: Role }[];
    redPicks: { championId: string; role: Role }[];
    blueBans: string[];
    redBans: string[];
    currentTurn: Side;
  };
}

export const DRAFT_ORDER: DraftTurn[] = [
  // Phase 1 Bans
  { side: 'BLUE', type: 'BAN', label: 'B1' },
  { side: 'RED', type: 'BAN', label: 'R1' },
  { side: 'BLUE', type: 'BAN', label: 'B2' },
  { side: 'RED', type: 'BAN', label: 'R2' },
  { side: 'BLUE', type: 'BAN', label: 'B3' },
  { side: 'RED', type: 'BAN', label: 'R3' },
  // Phase 1 Picks
  { side: 'BLUE', type: 'PICK', label: 'B1' },
  { side: 'RED', type: 'PICK', label: 'R1' },
  { side: 'RED', type: 'PICK', label: 'R2' },
  { side: 'BLUE', type: 'PICK', label: 'B2' },
  { side: 'BLUE', type: 'PICK', label: 'B3' },
  { side: 'RED', type: 'PICK', label: 'R3' },
  // Phase 2 Bans
  { side: 'RED', type: 'BAN', label: 'R4' },
  { side: 'BLUE', type: 'BAN', label: 'B4' },
  { side: 'RED', type: 'BAN', label: 'R5' },
  { side: 'BLUE', type: 'BAN', label: 'B5' },
  // Phase 2 Picks
  { side: 'RED', type: 'PICK', label: 'R4' },
  { side: 'BLUE', type: 'PICK', label: 'B4' },
  { side: 'BLUE', type: 'PICK', label: 'B5' },
  { side: 'RED', type: 'PICK', label: 'R5' },
];

export function getTurnSequenceNumber(turnIndex: number): number {
  const targetTurn = DRAFT_ORDER[turnIndex];
  if (!targetTurn) return 0;
  let count = 0;
  for (let i = 0; i <= turnIndex; i++) {
    const turn = DRAFT_ORDER[i];
    if (turn.side === targetTurn.side && turn.type === targetTurn.type) {
      count++;
    }
  }
  return count;
}

export function isTurnCompleted(state: DraftState, turnIndex: number): boolean {
  if (turnIndex >= DRAFT_ORDER.length) return true;
  const turn = DRAFT_ORDER[turnIndex];
  const seqNum = getTurnSequenceNumber(turnIndex);
  
  if (turn.type === 'BAN') {
    const bans = turn.side === 'BLUE' ? (state?.blueBans || []) : (state?.redBans || []);
    const completedBansCount = (bans || []).filter(Boolean).length;
    return seqNum <= completedBansCount;
  } else {
    const picks = turn.side === 'BLUE' ? (state?.bluePicks || []) : (state?.redPicks || []);
    const assignedCount = (picks || []).filter(p => p && p.championId).length;
    return seqNum <= assignedCount;
  }
}

export function advanceToNextUncompletedTurn(state: DraftState): DraftState {
  const nextState = { ...state };
  while (nextState.turnIndex < DRAFT_ORDER.length && isTurnCompleted(nextState, nextState.turnIndex)) {
    nextState.turnIndex++;
  }
  return nextState;
}
