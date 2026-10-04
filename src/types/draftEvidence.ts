/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Role, Side } from '../types';
import { LaneVerdict, LaneVolatility } from '../utils/laneValueEngine';

export type DraftPhase = 'FIRST_BAN' | 'FIRST_PICK' | 'SECOND_BAN' | 'SECOND_PICK' | 'COMPLETE';

export interface RevealedSlot {
  championId: string;
  role: Role;
  turnIndex: number;
  isCurrentPick?: boolean;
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
}

export interface WinConditionEvidence {
  name: string;
  realizable: boolean;
  score: number;
  responsibleChampions?: string[];
  plan?: string;
  prerequisites?: string[];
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
}

export interface ScoreAuthority {
  engineLaneValue: number;
  engineCompositionValue: number;
  calculatedOverallValue: number;
  laneBounds: { min: number; max: number };
  compositionBounds: { min: number; max: number };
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
  evaluatedAlternatives: EvaluatedCandidateAlternative[];
}
