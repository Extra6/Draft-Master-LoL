/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Champion,
  DRAFT_ORDER,
  DraftDecisionHistoryItem,
  DraftSlot,
  DraftState,
  Role,
} from '../types';
import {
  computePickEvolutionDelta,
  computeTeamStrategicState,
  extractSideParticipants,
} from '../engines/strategicStateEngine';
import { evaluateCompositionValue } from './compositionValueEngine';
import { calculateLaneValue } from './laneValueEngine';
import { calculateDeterministicBlindPickLaneValue } from './draftEvidenceBuilder';
import { getChampionCapabilities } from './championCapabilities';

export interface ReplayActedChampion {
  championId: string;
  role: Role | null;
  roleConfirmed: boolean;
  actor: string;
}

export function formatReplaySlotRole(slot: DraftSlot): string {
  return slot.isAssigned !== false && slot.role ? slot.role : 'Rol sin confirmar';
}

export function resolveReplayActedChampion(params: {
  boardAtTurn: DraftState | null;
  turnMeta: (typeof DRAFT_ORDER)[number] | undefined;
  step: number;
  logEntry: DraftDecisionHistoryItem | null;
}): ReplayActedChampion | null {
  const { boardAtTurn, turnMeta, step, logEntry } = params;
  if (!boardAtTurn || !turnMeta) return null;

  if (turnMeta.type === 'BAN') {
    if (logEntry) {
      return {
        championId: logEntry.championId,
        role: null,
        roleConfirmed: true,
        actor: logEntry.actor || 'USER',
      };
    }
    const idx =
      DRAFT_ORDER.slice(0, step + 1).filter(
        (t) => t.side === turnMeta.side && t.type === 'BAN'
      ).length - 1;
    const bans = turnMeta.side === 'BLUE' ? boardAtTurn.blueBans : boardAtTurn.redBans;
    const champId = bans[idx];
    return champId ? { championId: champId, role: null, roleConfirmed: true, actor: 'AI' } : null;
  }

  const picks = turnMeta.side === 'BLUE' ? boardAtTurn.bluePicks : boardAtTurn.redPicks;
  if (logEntry) {
    const slot = picks.find(
      (p) => p?.championId?.toLowerCase() === logEntry.championId.toLowerCase()
    );
    const roleConfirmed = slot ? slot.isAssigned !== false : Boolean(logEntry.role);
    return {
      championId: logEntry.championId,
      role: roleConfirmed ? ((logEntry.role || slot?.role || null) as Role | null) : null,
      roleConfirmed,
      actor: logEntry.actor || slot?.actor || 'USER',
    };
  }

  const idx =
    DRAFT_ORDER.slice(0, step + 1).filter(
      (t) => t.side === turnMeta.side && t.type === 'PICK'
    ).length - 1;
  const slot = picks[idx];
  if (!slot?.championId) return null;
  const roleConfirmed = slot.isAssigned !== false;
  return {
    championId: slot.championId,
    role: roleConfirmed ? (slot.role || null) : null,
    roleConfirmed,
    actor: slot.actor || 'AI',
  };
}

export function computeReplayTurnSnapshot(params: {
  boardAtTurn: DraftState | null;
  boardBeforeTurn: DraftState | null;
  turnMeta: (typeof DRAFT_ORDER)[number] | undefined;
  actedChampion: ReplayActedChampion | null;
  logEntry: DraftDecisionHistoryItem | null;
  allChampions: Champion[];
}) {
  const { boardAtTurn, boardBeforeTurn, turnMeta, actedChampion, logEntry, allChampions } = params;
  if (!boardAtTurn || !turnMeta) return null;

  const activeSide = turnMeta.side;
  const enemySide = activeSide === 'BLUE' ? 'RED' : 'BLUE';
  const allyAfter = extractSideParticipants(boardAtTurn, activeSide);
  const enemyAfter = extractSideParticipants(boardAtTurn, enemySide);

  const stateAfter = computeTeamStrategicState({
    allyTeam: allyAfter,
    enemyTeam: enemyAfter,
    side: activeSide,
    roster: allChampions,
  });

  let pickDelta = null;
  if (turnMeta.type === 'PICK' && actedChampion?.championId && boardBeforeTurn) {
    const allyBefore = extractSideParticipants(boardBeforeTurn, activeSide);
    const confirmedRole = actedChampion.roleConfirmed && actedChampion.role ? actedChampion.role : null;
    let laneScore = 50;
    if (typeof logEntry?.laneValue === 'number' && confirmedRole) {
      laneScore = logEntry.laneValue;
    } else if (confirmedRole) {
      const directOpp = enemyAfter.find(e => e.role === confirmedRole && e.roleConfirmed !== false);
      const cap = getChampionCapabilities(actedChampion.championId);
      laneScore = directOpp
        ? calculateLaneValue({
            ally: { championId: actedChampion.championId, role: confirmedRole },
            opponent: { championId: directOpp.championId, role: confirmedRole },
          }).laneValue
        : calculateDeterministicBlindPickLaneValue(actedChampion.championId, confirmedRole, cap).score;
    }

    const compAfterScore =
      typeof logEntry?.compositionValue === 'number'
        ? logEntry.compositionValue
        : evaluateCompositionValue({ allyTeam: allyAfter, enemyTeam: enemyAfter, draft: boardAtTurn, allySide: activeSide }).compositionValue;

    pickDelta = computePickEvolutionDelta({
      allyTeamBefore: allyBefore,
      allyTeamAfter: allyAfter,
      enemyTeam: enemyAfter,
      side: activeSide,
      pickedChampId: actedChampion.championId,
      pickedRole: confirmedRole || 'MID',
      roleConfirmed: Boolean(confirmedRole),
      laneScore,
      compScoreAfter: compAfterScore,
      bestAlternativeName: logEntry?.insight?.betterAlternative?.championId,
      roster: allChampions,
      draft: boardAtTurn,
    });
  }

  return { stateAfter, pickDelta };
}
