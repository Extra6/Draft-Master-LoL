/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Role, RoleViabilityTier, Side } from '../types';
import { LaneVerdict, LaneVolatility } from '../utils/laneValueEngine';

export type DraftPhase = 'FIRST_BAN' | 'FIRST_PICK' | 'SECOND_BAN' | 'SECOND_PICK' | 'COMPLETE';

export type AnalysisOrigin = 'INTERNAL_ENGINE' | 'AI_ENHANCED';

/**
 * Single mathematical source of truth for Overall Draft Value across UI, server, and fallbacks.
 */
export function computeOverallValue(laneValue: number, compositionValue: number): number {
  const safeLane = Number.isFinite(laneValue) ? laneValue : 50;
  const safeComp = Number.isFinite(compositionValue) ? compositionValue : 50;
  return Math.max(0, Math.min(100, Math.round(safeLane * 0.4 + safeComp * 0.6)));
}

export interface BlindPickBreakdown {
  individualSafety: number;
  roleViabilityScore: number;
  viabilityTier: RoleViabilityTier;
  matchupUncertainty: 'LOW' | 'MEDIUM' | 'HIGH';
  structuralCost: string | null;
  executionRisk: string;
}

export interface DecisionTraceability {
  dataSourcesUsed: string[];
  relevantAbilities: { championId: string; ability: string; effect: string }[];
  satisfiedConditions: string[];
  hiddenOrUnknownInfo: string[];
  assumptions: string[];
  appliedRules: string[];
  uncertainAspects: string[];
  whatWouldChangeConclusion: string[];
}

export interface StrategicReasoningSummary {
  teamNeeds: string[];
  problemSolved: string;
  problemCreated: string;
  functioningConditions: string[];
  exploitableWeaknesses: string[];
  threatsToAvoid: string[];
  nextPickPriorities: string[];
  tradeOffSummary: string;
}

export interface EvaluationConfidence {
  score: number; // 0-100 independent epistemic confidence, separate from pick score
  level: 'HIGH' | 'MEDIUM' | 'LOW';
  factors: string[];
  caveats: string[];
}

export interface RevealedSlot {
  championId: string;
  role: Role | null;
  turnIndex: number;
  isCurrentPick?: boolean;
  isRoleConfirmed?: boolean;
}

export interface DraftTemporalContext {
  playerSide: Side;
  currentTurnIndex: number;
  turnLabel: string;
  draftPhase: DraftPhase;
  isHistoricalDecision: boolean;
  isDraftComplete: boolean;
  isR5CounterpickSlot: boolean;
  isReactivePick: boolean;
  alliedRevealedPicks: RevealedSlot[];
  enemyRevealedPicks: RevealedSlot[];
  revealedBans: {
    blue: string[];
    red: string[];
  };
  remainingPicksCount: {
    ally: number;
    enemy: number;
  };
}

export interface SelectedChampionEvidence {
  championId: string;
  championName: string;
  role: Role;
  primaryRole: Role;
  plausibleRoles: Role[];
  isStandardPosition: boolean;
  isFlex: boolean;
  viabilityTier?: RoleViabilityTier;
  flexScore?: number;
  capabilitiesSummary: {
    attackRange: number;
    isMelee: boolean;
    damageStyle: string;
    hasDashes: boolean;
    hasLinearCharge: boolean;
    hasBlinks: boolean;
    hasHardCC: boolean;
    hasAOEInitiation: boolean;
    hasMajorProjectileUlt: boolean;
    hasDisengagePeel: boolean;
    hasEnchanterSteroid: boolean;
    isTank: boolean;
  };
  damageProfile?: {
    primaryStyle: 'PHYSICAL' | 'MAGIC' | 'MIXED' | 'TRUE';
    dealsPhysical: boolean;
    dealsMagic: boolean;
    dealsTrue: boolean;
  };
}

export interface LaneEvidence {
  isOpponentRevealed: boolean;
  directOpponent: string | null;
  alliedPartner: string | null;
  enemyPartner: string | null;
  score: number; // Deterministic baseline 0-100
  verdict: LaneVerdict;
  volatility: LaneVolatility;
  keyFactors: string[];
  advantages: string[];
  disadvantages: string[];
  counterplay: string[];
  matchupExplanation: string;
  blindPickBreakdown?: BlindPickBreakdown;
}

export interface WinConditionEvidence {
  name: string;
  realizable: boolean;
  status?: 'UNRESOLVED' | 'WEAK' | 'VIABLE' | 'STRONG';
  score: number;
  responsibleChampions?: string[];
  plan?: string;
  prerequisites?: string[];
  limitations?: string[];
  counterEvidence?: string[];
  counterplay?: string[];
  reasons: string[];
}

export interface RoleResourceEconomyEvidence {
  unconventionalAssignments: {
    championId: string;
    role: Role;
    lostFunctions: string[];
    gainedFunctions: string[];
    resourceImpact: string;
    demandsOnOtherPositions: string[];
  }[];
  coherenceVerdict: 'COHERENT_COMPENSATION' | 'STRUCTURALLY_COSTLY' | 'STANDARD_DISTRIBUTION';
  missingCoreFunctions: string[];
  explanation: string;
}

export interface CompositionEvidence {
  score: number; // Deterministic baseline 0-100
  verdict: string;
  primaryWinCondition: string;
  secondaryWinCondition?: string;
  enemyWinCondition: string;
  enemyCounterCondition: string;
  detectedWinConditions: WinConditionEvidence[];
  strategicAdvantages: string[];
  strategicDisadvantages: string[];
  keyInteractions: string[];
  notableMechanicalEvents: {
    id: string;
    category: string;
    sourceChampions: string[];
    sourceMechanics: string[];
    targetChampions: string[];
    targetMechanics: string[];
    consequence: string;
    netShift: number;
  }[];
  executionDependencies: string[];
  mechanicalAdvantageCount?: number;
  mechanicalIntensitySum?: number;
  roleEconomy?: RoleResourceEconomyEvidence;
  executionConstraints?: string[];
  winConditionRealizability?: Record<string, boolean>;
  draftCompleteness?: {
    knownPicks: number;
    unknownSlots: number;
    knownEnemyPicks: number;
    unknownEnemySlots: number;
    draftPhase: 'EARLY' | 'MID' | 'LATE' | 'COMPLETE';
    isDraftComplete: boolean;
  };
  confirmedAspects?: string[];
  unresolvedAspects?: string[];
  conditionalRisks?: string[];
  winConditionState?: 'UNRESOLVED' | 'NO_WAR_CONDITION_YET' | 'WEAK_WIN_CONDITION' | 'CLEAR_WIN_CONDITION';
}

export interface ContextualMechanicalInteraction {
  interactionType: string;
  category: 'SYNERGY' | 'COUNTER' | 'THREAT' | 'UPGRADE';
  intensity: number;
  sourceChampion: string;
  targetChampion: string;
  sourceMechanics?: string[];
  targetMechanics?: string[];
  description: string;
  triggerState?: string;
  resultingState?: string;
  mechanicalEvidence?: string;
  strategicSignificance?: string;
  strategicWeight?: 'HIGH' | 'MODERATE' | 'LOW' | 'SITUATIONAL';
  isConditional?: boolean;
  conditionalityDescription?: string;
}

export interface EvaluatedCandidateAlternative {
  championId: string;
  championName: string;
  laneScore: number;
  compositionScore: number;
  overallScore: number;
  primaryWinCondition: string;
  isClearlySuperior: boolean;
  strategicDifferences: string[];
  viabilityTier?: RoleViabilityTier;
  flexScore?: number;
  improves?: string[];
  sacrifices?: string[];
  bestContext?: string;
  supportingEvidence?: string[];
}

export interface DamageContributionEvidence {
  championContribution: {
    championId: string;
    role: Role;
    primaryStyle: 'PHYSICAL' | 'MAGIC' | 'MIXED' | 'TRUE';
    isHybridChampion: boolean;
    damageDescription: string;
  };
  compositionContribution: {
    distributionType: 'ALL_PHYSICAL' | 'ALL_MAGIC' | 'DUAL_PHYSICAL_MAGIC' | 'MIXED_HYBRID' | 'UNRESOLVED';
    knownPhysicalCarries: string[];
    knownMagicCarries: string[];
    knownMixedCarries: string[];
    summary: string;
  };
}

export interface ScoreAuthority {
  engineLaneValue: number;
  engineCompositionValue: number;
  calculatedOverallValue: number;
  laneBounds: { min: number; max: number };
  compositionBounds: { min: number; max: number };
  confidence?: EvaluationConfidence;
  breakdown?: {
    pickFit: number;
    matchup: number;
    composition: number;
    flexibility: number;
    strategicRisk: number;
  };
}

export type WinConditionStatusV2 =
  | 'VIABLE'
  | 'VIABLE_WITH_REQUIREMENTS'
  | 'SECONDARY'
  | 'CONTRADICTORY'
  | 'UNRESOLVED';

export interface WinConditionAssessment {
  winCondition: string;
  labelEs: string;
  status: WinConditionStatusV2;
  score: number;
  responsibleChampions: string[];
  requiredTools: string[];
  missingTools: string[];
  executionDependencies: string[];
  futureStrengtheners: string[];
  summary: string;
}

export interface TeamIdentityCoherence {
  primaryIdentity: string;
  secondaryIdentities: string[];
  structuralSupport: 'STRONG' | 'EMERGING' | 'FRAGMENTED' | 'UNRESOLVED';
  contradictions: string[];
  summary: string;
}

export interface TempoScalingProfile {
  earlyScore: number;
  midScore: number;
  lateScore: number;
  dominantWindow: 'EARLY' | 'MID' | 'LATE' | 'BALANCED' | 'UNRESOLVED';
  spikeDependencies: string[];
  snowballVsStabilization: string;
}

export type EngageDeliveryMode =
  | 'DASH'
  | 'BLINK'
  | 'LINEAR_CHARGE'
  | 'LONG_RANGE_CATCH'
  | 'HOOK'
  | 'WALK_APPROACH';

export interface EngageToolTaxonomy {
  championId: string;
  /** 'UNKNOWN' cuando el rol del campeón aún no está confirmado. */
  role: Role | 'UNKNOWN';
  mode: EngageDeliveryMode;
  reliable: boolean;
  description: string;
}

export interface AccessAndControlProfile {
  engageTaxonomy: EngageToolTaxonomy[];
  primaryEngageCount: number;
  secondaryFollowupCount: number;
  peelDisengageCount: number;
  backlineAccessRating: 'HIGH' | 'MODERATE' | 'LOW' | 'UNRESOLVED';
  damageProtectionNote: string;
}

export interface ClassifiedNeed {
  id: string;
  label: string;
  urgency: 'COVERED' | 'URGENT' | 'DEFERRABLE';
  reason: string;
  openRolesEligible: Role[];
}

export interface TeamStrategicState {
  side: Side;
  knownCount: number;
  openRoles: Role[];
  confirmedPicksSummary: string[];
  unconfirmedEnemyRoles: string[];
  identity: TeamIdentityCoherence;
  tempo: TempoScalingProfile;
  accessAndControl: AccessAndControlProfile;
  damageBalance: {
    distribution: 'ALL_PHYSICAL' | 'ALL_MAGIC' | 'DUAL' | 'MIXED' | 'UNRESOLVED';
    tankShredAvailable: boolean;
    sustainedDpsAvailable: boolean;
    backlineAccessNote: string;
  };
  classifiedNeeds: ClassifiedNeed[];
  urgentThreats: string[];
  enemyChokeRisks: string[];
  waitingRisk: {
    level: 'LOW' | 'MEDIUM' | 'HIGH';
    reason: string;
  };
  winConditions: WinConditionAssessment[];
}

export interface CounterfactualImpact {
  whatChanged: string;
  deltaLane: number;
  deltaComp: number;
  deltaOverall: number;
  resolvedNeeds: string[];
  createdOrRemainingWeaknesses: string[];
  winConditionShift: string;
  opportunityClosed: string;
  enemyBestResponseNow: string;
  highestPriorityNextPick: string;
  alternativeComparison?: string;
}

export interface InteractionClassificationSummary {
  confirmedMechanical: string[];
  probableStrategic: string[];
  conditionalSynergy: string[];
  lowRelevance: string[];
}

export interface DraftEvidencePackage {
  draftContext: DraftTemporalContext;
  selectedChampion: SelectedChampionEvidence;
  laneEvidence: LaneEvidence;
  compositionEvidence: CompositionEvidence;
  mechanicalInteractions: {
    alliedSynergies: ContextualMechanicalInteraction[];
    enemyCounters: ContextualMechanicalInteraction[];
    enemyThreats: ContextualMechanicalInteraction[];
  };
  scoreAuthority: ScoreAuthority;
  confidence?: EvaluationConfidence;
  evaluatedAlternatives: EvaluatedCandidateAlternative[];
  damageContribution?: DamageContributionEvidence;
  strategicReasoning?: StrategicReasoningSummary;
  decisionTrace?: DecisionTraceability;
  analysisOrigin?: AnalysisOrigin;
  teamStrategicState?: TeamStrategicState;
  enemyStrategicState?: TeamStrategicState;
  pickEvolutionDelta?: CounterfactualImpact;
  interactionClassification?: InteractionClassificationSummary;
  scenarioMatrix?: import('../engines/composition/scenarioReasoningEngine').ScenarioMatrixResult;
  coachingPlan?: import('../engines/composition/scenarioReasoningEngine').ConcreteCoachingPlan;
  auditReport?: import('../engines/composition/draftAuditEngine').DraftAuditReport;
}
