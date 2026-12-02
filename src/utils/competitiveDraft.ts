/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { advanceToNextUncompletedTurn } from "../types";
import type { DraftSlot, DraftState, DecisionActor, Role, Side } from "../types";
import { getChampionRoleProfile } from "../utils/championRoles";

const ROLES: Role[] = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];

/**
 * Draft de entrada al Modo Competitivo: fija nuestro lado, conserva picks y bans, deja los picks rivales con rol sin
 * confirmar (se deducen por jugabilidad) y reubica el turno. Sin draft previo, crea uno vacío.
 */
export function buildCompetitiveDraft(prev: DraftState | null, sideOverride?: Side): DraftState {
  const targetOurSide: Side = sideOverride || prev?.playerSide || "BLUE";
  const enemySide: Side = targetOurSide === "BLUE" ? "RED" : "BLUE";
  if (!prev) {
    return {
      bluePicks: ROLES.map((role) => ({
        championId: null,
        role,
        isAssigned: false,
      })),
      redPicks: ROLES.map((role) => ({
        championId: null,
        role,
        isAssigned: false,
      })),
      blueBans: [],
      redBans: [],
      turnIndex: 0,
      playerSide: targetOurSide,
    };
  }
  const sanitizeEnemySlots = (slots: DraftSlot[]) =>
    slots.map((s) => {
      if (!s.championId) return { ...s, isAssigned: false };
      const prof = getChampionRoleProfile(s.championId);
      return {
        ...s,
        isAssigned: false,
        typicalRoles: [...prof.plausibleRoles],
        actor: "OPPONENT" as DecisionActor,
      };
    });
  const base: DraftState = {
    ...prev,
    playerSide: targetOurSide,
    blueBans: (prev.blueBans || []).filter(Boolean),
    redBans: (prev.redBans || []).filter(Boolean),
    bluePicks: enemySide === "BLUE" ? sanitizeEnemySlots(prev.bluePicks) : prev.bluePicks,
    redPicks: enemySide === "RED" ? sanitizeEnemySlots(prev.redPicks) : prev.redPicks,
    turnIndex: 0,
  };
  return advanceToNextUncompletedTurn(base);
}
