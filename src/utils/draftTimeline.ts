/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Utilidades puras para trazabilidad cronológica del draft (picks, bans y swaps manuales)
 * y normalización segura de numeración de pick por equipo (1..5).
 */

import {
  DRAFT_ORDER,
  DraftSlot,
  DraftTimelineEvent,
  Role,
  Side,
} from '../types';
import { getChampionRoleProfile } from './championRoles';

export function appendTimelineEvent(
  timeline: DraftTimelineEvent[] | undefined,
  event: DraftTimelineEvent
): DraftTimelineEvent[] {
  return [...(timeline || []), event];
}

export function computeSlotRoleConfidence(slot: DraftSlot, allSideSlots?: DraftSlot[]): number {
  if (!slot.championId) return 0;
  if (slot.isAssigned !== false && slot.role) return 100;
  const confirmedRoles = new Set<Role>(
    (allSideSlots || [])
      .filter((s) => Boolean(s?.championId) && s.isAssigned !== false && s.role)
      .map((s) => s.role as Role)
  );
  const rawPossible =
    slot.typicalRoles?.length
      ? slot.typicalRoles
      : getChampionRoleProfile(slot.championId).plausibleRoles;
  const openPossible = rawPossible.filter((r) => !confirmedRoles.has(r));
  const count = Math.max(1, openPossible.length || rawPossible.length || 1);
  return Math.round(100 / count);
}

export function syncTimelineFinalRoles(
  timeline: DraftTimelineEvent[] | undefined,
  side: Side,
  slots: DraftSlot[]
): DraftTimelineEvent[] | undefined {
  if (!timeline || timeline.length === 0) return timeline;
  const byChamp = new Map<string, DraftSlot>();
  for (const s of slots) {
    if (s?.championId) byChamp.set(s.championId.toLowerCase(), s);
  }
  return timeline.map((ev) => {
    if (ev.side !== side || ev.actionType !== 'PICK') return ev;
    const slot = byChamp.get(ev.championId.toLowerCase());
    if (!slot) return ev;
    if (slot.isAssigned !== false && slot.role) {
      return {
        ...ev,
        finalRole: slot.role,
        confidence: 100,
      };
    }
    return {
      ...ev,
      confidence: computeSlotRoleConfidence(slot, slots),
    };
  });
}

/**
 * Convierte un `pickNumber` (1..5 por equipo, o legado 0..4 / turnIndex 6..19)
 * al número de pick del equipo en rango estricto 1..5. Nunca devuelve 6..20.
 */
export function resolveTeamPickNumber(
  rawPickNumber: number | undefined,
  side: Side
): number | undefined {
  if (typeof rawPickNumber !== 'number' || !Number.isFinite(rawPickNumber)) return undefined;
  const n = Math.trunc(rawPickNumber);
  if (n >= 6 && n < DRAFT_ORDER.length) {
    const teamPickRank = DRAFT_ORDER.slice(0, n + 1).filter(
      (t) => t.side === side && t.type === 'PICK'
    ).length;
    return Math.max(1, Math.min(5, teamPickRank || 1));
  }
  if (n === 0) return 1;
  return Math.max(1, Math.min(5, n));
}
