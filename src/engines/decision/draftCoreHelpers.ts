/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pure draft-state slot, turn, key, and bipartite role-constraint helpers.
 * Extracted as a leaf module so canonical/boardCompiler.ts can depend on it
 * without creating runtime circular imports through strategicStateEngine.ts.
 */

import {
  advanceToNextUncompletedTurn,
  DRAFT_ORDER,
  DraftSlot,
  DraftState,
  Role,
  Side,
  TurnType,
} from '../../types';
import { ALL_ROLES, getChampionRoleProfile } from '../../utils/championRoles';
import type { DraftPhase } from './types';

export const norm = (id: string | null | undefined): string => (id || '').toLowerCase();

export function picksOf(draft: DraftState, side: Side): DraftSlot[] {
  return (side === 'BLUE' ? draft.bluePicks : draft.redPicks) || [];
}

export function bansOf(draft: DraftState, side: Side): string[] {
  return ((side === 'BLUE' ? draft.blueBans : draft.redBans) || []).filter(Boolean);
}

export function filledPicks(draft: DraftState, side: Side): DraftSlot[] {
  return picksOf(draft, side).filter(p => Boolean(p?.championId));
}

export interface ResolvedRoleConstraint {
  championId: string;
  slotRole: Role | null;
  roleConfirmed: boolean;
  possibleRoles: Role[];
  determinedRole: Role | null;
}

/**
 * Propagación exacta de restricciones (backtracking bipartito sobre máx. 5 slots)
 * para picks con rol sin confirmar (`isAssigned === false`).
 */
export function resolveSideRoleConstraints(slots: DraftSlot[]): ResolvedRoleConstraint[] {
  const filled = (slots || []).filter(p => Boolean(p?.championId));
  if (!filled.length) return [];

  const confirmedRoles = new Set<Role>(
    filled.filter(p => p.isAssigned !== false && p.role).map(p => p.role as Role)
  );
  const openRoles = ALL_ROLES.filter(r => !confirmedRoles.has(r));

  const unconfirmedEntries = filled
    .map((slot, idx) => ({ slot, idx }))
    .filter(({ slot }) => slot.isAssigned === false);

  const possibleByIdx = new Map<number, Set<Role>>();
  if (unconfirmedEntries.length > 0) {
    const candidatesPerEntry = unconfirmedEntries.map(({ slot }) => {
      const prof = getChampionRoleProfile(slot.championId!);
      const raw = slot.typicalRoles?.length ? slot.typicalRoles : prof.plausibleRoles;
      const inOpen = raw.filter(r => openRoles.includes(r));
      return inOpen.length ? inOpen : openRoles;
    });

    unconfirmedEntries.forEach(({ idx }) => possibleByIdx.set(idx, new Set<Role>()));

    const used = new Set<Role>();
    const chosen: Role[] = new Array(unconfirmedEntries.length);
    let foundAny = false;

    const dfs = (pos: number) => {
      if (pos === unconfirmedEntries.length) {
        foundAny = true;
        for (let i = 0; i < chosen.length; i++) {
          possibleByIdx.get(unconfirmedEntries[i].idx)!.add(chosen[i]);
        }
        return;
      }
      for (const r of candidatesPerEntry[pos]) {
        if (used.has(r)) continue;
        used.add(r);
        chosen[pos] = r;
        dfs(pos + 1);
        used.delete(r);
      }
    };
    dfs(0);

    if (!foundAny) {
      unconfirmedEntries.forEach(({ idx }, pos) => {
        const set = possibleByIdx.get(idx)!;
        for (const r of candidatesPerEntry[pos]) set.add(r);
      });
    }
  }

  return filled.map((slot, idx) => {
    const roleConfirmed = slot.isAssigned !== false;
    if (roleConfirmed) {
      const confirmedRole = (slot.role || null) as Role | null;
      return {
        championId: slot.championId!,
        slotRole: confirmedRole,
        roleConfirmed: true,
        possibleRoles: confirmedRole ? [confirmedRole] : [],
        determinedRole: confirmedRole,
      };
    }
    const rawSet = possibleByIdx.get(idx);
    const possibleRoles =
      rawSet && rawSet.size > 0
        ? ALL_ROLES.filter(r => rawSet.has(r))
        : getChampionRoleProfile(slot.championId!).plausibleRoles;
    return {
      championId: slot.championId!,
      slotRole: (slot.role || null) as Role | null,
      roleConfirmed: false,
      possibleRoles,
      determinedRole: possibleRoles.length === 1 ? possibleRoles[0] : null,
    };
  });
}

export function nextTurn(draft: DraftState): { side: Side; type: TurnType; index: number; label: string } | null {
  const adv = advanceToNextUncompletedTurn(draft);
  const t = DRAFT_ORDER[adv.turnIndex];
  if (!t) return null;
  return { side: t.side, type: t.type, index: adv.turnIndex, label: t.label };
}

export function phaseOf(turnIndex: number): DraftPhase {
  if (turnIndex >= DRAFT_ORDER.length) return 'COMPLETO';
  if (turnIndex < 6) return 'BANS_1';
  if (turnIndex < 12) return 'PICKS_1';
  if (turnIndex < 16) return 'BANS_2';
  return 'PICKS_2';
}

/** Clave canónica: independiente del orden interno de los arrays. */
export function draftKey(draft: DraftState): string {
  const side = (s: Side) =>
    filledPicks(draft, s)
      .map(p => `${norm(p.championId)}@${p.role}${p.isAssigned === false ? '?' : ''}`)
      .sort()
      .join(',');
  const bans = (s: Side) => bansOf(draft, s).map(norm).sort().join(',');
  const fl = (draft.fearlessLockedIds || []).filter(Boolean).map(norm);
  const flPart = fl.length ? `fl[${[...new Set(fl)].sort().join(',')}]` : '';
  return `B[${side('BLUE')}]R[${side('RED')}]bb[${bans('BLUE')}]rb[${bans('RED')}]${flPart}`;
}
