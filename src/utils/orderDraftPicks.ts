/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { DraftSlot, Role } from "../types";

const ROLE_ORDER: Role[] = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];

/**
 * Orden de visualización de los picks de un lado: con el draft completo (y sin pedir orden de pick) por rol;
 * en curso, los ya elegidos por número de pick y los vacíos al final.
 */
export function orderDraftPicks(picks: DraftSlot[], isCompleted: boolean, keepPickOrder = false): DraftSlot[] {
  if (isCompleted && !keepPickOrder) {
    return [...picks].sort((a, b) => {
      const idxA = a.role ? ROLE_ORDER.indexOf(a.role) : 0;
      const idxB = b.role ? ROLE_ORDER.indexOf(b.role) : 0;
      return idxA - idxB;
    });
  }
  const filled = picks
    .filter((p) => p.championId)
    .sort((a, b) => (a.pickNumber ?? 0) - (b.pickNumber ?? 0));
  const empty = picks.filter((p) => !p.championId);
  return [...filled, ...empty];
}
