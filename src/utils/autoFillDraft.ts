/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Champion, DraftState, Role } from "../types";
import { ensureUniqueSlotRoles } from "./dynamicRoleResolver";

export interface AutoFillOptions {
  /** Campeones bloqueados por Fearless (ids). */
  fearlessLockedIds: string[];
  /** Mismos bloqueos en minúsculas, para comparar sin importar capitalización. */
  fearlessLockedLower: Set<string>;
  getRoles: (c: Champion) => Role[];
  random?: () => number;
}

/**
 * Completa al azar picks y bans vacíos respetando duplicados y Fearless; los picks nuevos quedan atribuidos a la IA/rival,
 * nunca al usuario. No muta el draft recibido ni avanza el turno.
 */
export function autoFillRandomDraft(draft: DraftState, champions: Champion[], options: AutoFillOptions): DraftState {
  const opts = { ...options, random: options.random ?? Math.random };
    const nextDraft: DraftState = {
      ...draft,
      bluePicks: ensureUniqueSlotRoles(draft.bluePicks.map(p => ({ ...p }))),
      redPicks: ensureUniqueSlotRoles(draft.redPicks.map(p => ({ ...p }))),
    };
    const usedIds = new Set<string>();
    const lockedLower = opts.fearlessLockedLower;

    // Collect pre-existing picks & Fearless lockouts to preserve legality
    opts.fearlessLockedIds.forEach((id) => usedIds.add(id));
    nextDraft.bluePicks.forEach((p) => {
      if (p.championId) usedIds.add(p.championId);
    });
    nextDraft.redPicks.forEach((p) => {
      if (p.championId) usedIds.add(p.championId);
    });
    nextDraft.blueBans.forEach((b) => {
      if (b) usedIds.add(b);
    });
    nextDraft.redBans.forEach((b) => {
      if (b) usedIds.add(b);
    });

    const getUnusedChampId = (role?: Role): string => {
      let candidates = champions.filter(
        (c) => !usedIds.has(c.id) && !lockedLower.has(c.id.toLowerCase()),
      );
      if (role) {
        // Find champions of that role
        const roleCandidates = candidates.filter((c) =>
          opts.getRoles(c).includes(role),
        );
        if (roleCandidates.length > 0) {
          candidates = roleCandidates;
        }
      }
      if (candidates.length === 0) {
        // Fallback to absolute unused champions (still respecting Fearless)
        candidates = champions.filter(
          (c) => !usedIds.has(c.id) && !lockedLower.has(c.id.toLowerCase()),
        );
      }
      if (candidates.length === 0) {
        candidates = champions.filter((c) => !lockedLower.has(c.id.toLowerCase()));
      }
      if (candidates.length === 0) {
        candidates = champions;
      }
      const randomIndex = Math.floor(opts.random() * candidates.length);
      const chosen = candidates[randomIndex];
      usedIds.add(chosen.id);
      return chosen.id;
    };

    const pSide = nextDraft.playerSide || "BLUE";
    // Fill empty bluePicks with their respective roles attributed to AI/OPPONENT (never USER)
    nextDraft.bluePicks = ensureUniqueSlotRoles(nextDraft.bluePicks.map((p) => {
      if (!p.championId) {
        return {
          ...p,
          championId: getUnusedChampId(p.role || undefined),
          isAssigned: true,
          actor: pSide === "BLUE" ? "AI" : "OPPONENT",
        };
      }
      return p;
    }));

    // Fill empty redPicks with their respective roles attributed to AI/OPPONENT (never USER)
    nextDraft.redPicks = ensureUniqueSlotRoles(nextDraft.redPicks.map((p) => {
      if (!p.championId) {
        return {
          ...p,
          championId: getUnusedChampId(p.role || undefined),
          isAssigned: true,
          actor: pSide === "RED" ? "AI" : "OPPONENT",
        };
      }
      return p;
    }));

    const nextBanAttributions = { ...(nextDraft.banAttributions || {}) };

    // Fill draft blueBans to 5 slots
    const newBlueBans = [...nextDraft.blueBans];
    for (let i = 0; i < 5; i++) {
      if (!newBlueBans[i]) {
        const bId = getUnusedChampId();
        newBlueBans[i] = bId;
        nextBanAttributions[bId] = pSide === "BLUE" ? "AI" : "OPPONENT";
      }
    }
    nextDraft.blueBans = newBlueBans;

    // Fill draft redBans to 5 slots
    const newRedBans = [...nextDraft.redBans];
    for (let i = 0; i < 5; i++) {
      if (!newRedBans[i]) {
        const bId = getUnusedChampId();
        newRedBans[i] = bId;
        nextBanAttributions[bId] = pSide === "RED" ? "AI" : "OPPONENT";
      }
    }
    nextDraft.redBans = newRedBans;
    nextDraft.banAttributions = nextBanAttributions;
  return nextDraft;
}
