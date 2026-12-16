/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * DraftBoardIR — Representación canónica del estado actual del draft (Stage 2, Milestone 2).
 * Distingue estrictamente hechos confirmados, hipótesis plausibles (flex/no confirmados)
 * e información desconocida (UNKNOWN / slots vacíos).
 *
 * Regla invariante: un slot vacío NUNCA prueba ausencia de campeón, rol ni amenaza.
 */

import type { DecisionActor, DraftTimelineEvent, Role, Side, TurnType } from '../../types';
import type { DraftPhase } from '../decision/types';
import type { CanonicalChampionIR } from './types';

export type SlotOccupancy = 'FILLED' | 'EMPTY';
export type RoleAssignmentStatus = 'CONFIRMED' | 'PLAUSIBLE_HYPOTHESIS' | 'UNKNOWN';

export interface EmptySlotUncertainty {
  hasEmptySlots: boolean;
  emptySlotCount: number;
  unrevealedPicksCount: number;
  canProveChampionAbsent: boolean;
  canProveRoleAbsent: boolean;
  canProveThreatAbsent: boolean;
  explanation: string;
}

export interface DraftRoleAssignmentIR {
  status: RoleAssignmentStatus;
  confirmedRole: Role | null;
  assignedSlotRole: Role | null;
  plausibleRoles: Role[];
  determinedRole: Role | null;
  isFlex: boolean;
}

export interface DraftSlotIR {
  slotIndex: number;
  occupancy: SlotOccupancy;
  championId: string | null;
  champion: CanonicalChampionIR | null;
  pickNumber: number | null;
  actor: DecisionActor | null;
  roleAssignment: DraftRoleAssignmentIR;
}

export interface DraftBanIR {
  banIndex: number;
  status: 'BANNED' | 'EMPTY';
  championId: string | null;
  champion: CanonicalChampionIR | null;
  actor: DecisionActor | null;
}

export interface DraftSideIR {
  side: Side;
  slots: DraftSlotIR[];
  bans: DraftBanIR[];
  filledCount: number;
  emptySlotCount: number;
  confirmedRoles: Role[];
  unconfirmedRolesCount: number;
  openRoles: Role[];
  flexHypotheses: Array<{
    championId: string;
    plausibleRoles: Role[];
    determinedRole: Role | null;
  }>;
  emptySlotUncertainty: EmptySlotUncertainty;
  epistemicSummary: {
    confirmedRoleCount: number;
    plausibleRoleHypothesisCount: number;
    unknownSlotCount: number;
    unknownMechanicsCount: number;
    conflictingMechanicsCount: number;
  };
}

export interface SideRoleUncertaintySummary {
  unconfirmedCount: number;
  flexCount: number;
  openFuturePicks: number;
  unresolvedChampions: string[];
}

export interface DraftBoardIR {
  boardVersion: string;
  boardKey: string;
  turnIndex: number;
  phase: DraftPhase;
  nextTurn: {
    side: Side;
    type: TurnType;
    index: number;
    label: string;
  } | null;
  remainingTurns: Array<{
    index: number;
    side: Side;
    type: TurnType;
    label: string;
  }>;
  playerSide: Side;
  isPartialDraft: boolean;
  isComplete: boolean;
  blue: DraftSideIR;
  red: DraftSideIR;
  fearlessLockedIds: string[];
  takenChampionIds: string[];
  timeline: DraftTimelineEvent[];
  uncertainty: {
    blueRoleUncertainty: SideRoleUncertaintySummary;
    redRoleUncertainty: SideRoleUncertaintySummary;
    opponentSide: Side;
    opponentFuturePicksCount: number;
    opponentUnresolvedRolesCount: number;
    epistemicTotals: {
      confirmedFacts: number;
      plausibleHypotheses: number;
      unknownFields: number;
      conflictingFields: number;
    };
  };
  versionGuard: {
    empiricalTargetPatch: string;
    dataDragonVersion: string;
    capabilityRegistryVersion: string;
    roleProfilesVersion: string;
    empiricalPolicyEnforced: boolean;
    patchDriftDetected: boolean;
    incompatibleVersionsSilentMergePrevented: boolean;
    guardNote: string;
  };
}
