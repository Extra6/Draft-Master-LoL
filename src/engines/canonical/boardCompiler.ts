/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * DraftBoardIR Compiler — Construye la representación canónica del tablero de draft
 * sobre CanonicalChampionIR y propagación exacta de restricciones de rol.
 */

import {
  advanceToNextUncompletedTurn,
  DRAFT_ORDER,
  type DraftSlot,
  type DraftState,
  type Role,
  type Side,
} from '../../types';
import { ALL_ROLES } from '../../utils/championRoles';
import { DATA_DRAGON_VERSION } from '../interactions/abilityModels';
import { EmpiricalDataPolicy, TARGET_PATCH } from '../evidence/empiricalPolicy';
import {
  draftKey,
  nextTurn,
  phaseOf,
  resolveSideRoleConstraints,
} from '../decision/draftCoreHelpers';
import { getCanonicalChampionIR, normKey } from './compiler';
import type { CanonicalChampionIR } from './types';
import type {
  DraftBanIR,
  DraftBoardIR,
  DraftSideIR,
  DraftSlotIR,
  SideRoleUncertaintySummary,
} from './boardTypes';

const BOARD_IR_VERSION = '2.0.0-m2';

function buildSideIR(draft: DraftState, side: Side): DraftSideIR {
  const rawPicks: DraftSlot[] = (side === 'BLUE' ? draft.bluePicks : draft.redPicks) || [];
  const rawBans: string[] = (side === 'BLUE' ? draft.blueBans : draft.redBans) || [];
  const filledRaw = rawPicks.filter(s => Boolean(s?.championId));
  const constraints = resolveSideRoleConstraints(filledRaw);
  const constraintByNorm = new Map(constraints.map(c => [normKey(c.championId), c]));

  const confirmedRolesSet = new Set<Role>();
  for (const p of filledRaw) {
    if (p.isAssigned !== false && p.role) {
      confirmedRolesSet.add(p.role);
    }
  }
  const confirmedRoles = ALL_ROLES.filter(r => confirmedRolesSet.has(r));
  const openRoles = filledRaw.length >= 5 ? [] : ALL_ROLES.filter(r => !confirmedRolesSet.has(r));

  const totalSlots = Math.max(5, rawPicks.length);
  const slots: DraftSlotIR[] = [];
  let confirmedRoleCount = 0;
  let plausibleRoleHypothesisCount = 0;
  let unknownSlotCount = 0;
  let unknownMechanicsCount = 0;
  let conflictingMechanicsCount = 0;
  const flexHypotheses: DraftSideIR['flexHypotheses'] = [];

  for (let i = 0; i < totalSlots; i++) {
    const raw = rawPicks[i];
    if (raw && raw.championId) {
      const champIR = getCanonicalChampionIR(raw.championId);
      const c = constraintByNorm.get(normKey(raw.championId));
      const roleConfirmed = raw.isAssigned !== false && Boolean(raw.role);
      const irPlausible =
        champIR.roles.plausibleRoles.value !== 'UNKNOWN' ? champIR.roles.plausibleRoles.value : [];
      const plausibleRoles = roleConfirmed
        ? [raw.role as Role]
        : c?.possibleRoles.length
        ? c.possibleRoles
        : irPlausible;
      const determinedRole = roleConfirmed ? (raw.role as Role) : c?.determinedRole ?? null;
      const isFlex =
        (champIR.roles.isFlex.value !== 'UNKNOWN' && champIR.roles.isFlex.value) ||
        plausibleRoles.length > 1;

      if (roleConfirmed) {
        confirmedRoleCount++;
      } else {
        plausibleRoleHypothesisCount++;
        flexHypotheses.push({
          championId: champIR.championId,
          plausibleRoles,
          determinedRole,
        });
      }

      unknownMechanicsCount += champIR.verificationSummary.counts.UNKNOWN;
      conflictingMechanicsCount += champIR.verificationSummary.counts.CONFLICTING;

      slots.push({
        slotIndex: i,
        occupancy: 'FILLED',
        championId: champIR.championId,
        champion: champIR,
        pickNumber: raw.pickNumber ?? null,
        actor: raw.actor ?? null,
        roleAssignment: {
          status: roleConfirmed ? 'CONFIRMED' : plausibleRoles.length > 0 ? 'PLAUSIBLE_HYPOTHESIS' : 'UNKNOWN',
          confirmedRole: roleConfirmed ? (raw.role as Role) : null,
          assignedSlotRole: raw.role ?? null,
          plausibleRoles,
          determinedRole,
          isFlex,
        },
      });
    } else {
      unknownSlotCount++;
      slots.push({
        slotIndex: i,
        occupancy: 'EMPTY',
        championId: null,
        champion: null,
        pickNumber: null,
        actor: null,
        roleAssignment: {
          status: 'UNKNOWN',
          confirmedRole: null,
          assignedSlotRole: raw?.role ?? null,
          plausibleRoles: [...openRoles],
          determinedRole: null,
          isFlex: false,
        },
      });
    }
  }

  const totalBans = Math.max(5, rawBans.length);
  const bans: DraftBanIR[] = [];
  for (let i = 0; i < totalBans; i++) {
    const bId = rawBans[i];
    if (bId) {
      const ir = getCanonicalChampionIR(bId);
      bans.push({
        banIndex: i,
        status: 'BANNED',
        championId: ir.championId,
        champion: ir,
        actor: draft.banAttributions?.[bId] ?? draft.banAttributions?.[ir.championId] ?? null,
      });
    } else {
      bans.push({
        banIndex: i,
        status: 'EMPTY',
        championId: null,
        champion: null,
        actor: null,
      });
    }
  }

  const filledCount = filledRaw.length;
  const emptySlotCount = Math.max(0, 5 - filledCount);
  const unconfirmedRolesCount = slots.filter(
    s => s.occupancy === 'FILLED' && s.roleAssignment.status !== 'CONFIRMED'
  ).length;
  const hasEmptySlots = emptySlotCount > 0;

  return {
    side,
    slots,
    bans,
    filledCount,
    emptySlotCount,
    confirmedRoles,
    unconfirmedRolesCount,
    openRoles,
    flexHypotheses,
    emptySlotUncertainty: {
      hasEmptySlots,
      emptySlotCount,
      unrevealedPicksCount: emptySlotCount,
      canProveChampionAbsent: !hasEmptySlots,
      canProveRoleAbsent: !hasEmptySlots,
      canProveThreatAbsent: !hasEmptySlots,
      explanation: hasEmptySlots
        ? `${side} mantiene ${emptySlotCount} slot(s) vacío(s): no se puede descartar ausencia de campeones, roles abiertos ni amenazas futuras.`
        : `${side} completó sus 5 picks: la lista de campeones seleccionados está cerrada.`,
    },
    epistemicSummary: {
      confirmedRoleCount,
      plausibleRoleHypothesisCount,
      unknownSlotCount,
      unknownMechanicsCount,
      conflictingMechanicsCount,
    },
  };
}

function summarizeRoleUncertainty(sideIR: DraftSideIR): SideRoleUncertaintySummary {
  const unresolved = sideIR.slots.filter(
    s => s.occupancy === 'FILLED' && s.roleAssignment.status !== 'CONFIRMED'
  );
  return {
    unconfirmedCount: unresolved.length,
    flexCount: sideIR.flexHypotheses.filter(h => h.plausibleRoles.length > 1).length,
    openFuturePicks: sideIR.emptySlotCount,
    unresolvedChampions: unresolved.map(s => s.championId!).filter(Boolean),
  };
}

export function compileDraftBoardIR(draft: DraftState): DraftBoardIR {
  const adv = advanceToNextUncompletedTurn(draft);
  const turn = nextTurn(draft);
  const phase = phaseOf(adv.turnIndex);
  const blue = buildSideIR(draft, 'BLUE');
  const red = buildSideIR(draft, 'RED');

  const fearlessLockedIds = (draft.fearlessLockedIds || []).filter(Boolean);
  const takenNormSet = new Set<string>();
  const takenChampionIds: string[] = [];
  const pushTaken = (id: string | null) => {
    if (!id) return;
    const k = normKey(id);
    if (!k || takenNormSet.has(k)) return;
    takenNormSet.add(k);
    takenChampionIds.push(id);
  };
  for (const s of [...blue.slots, ...red.slots]) pushTaken(s.championId);
  for (const b of [...blue.bans, ...red.bans]) pushTaken(b.championId);
  for (const fl of fearlessLockedIds) pushTaken(fl);

  const playerSide: Side = draft.playerSide || 'BLUE';
  const opponentSide: Side = playerSide === 'BLUE' ? 'RED' : 'BLUE';
  const opponentIR = opponentSide === 'BLUE' ? blue : red;

  const isComplete = blue.filledCount === 5 && red.filledCount === 5 && phase === 'COMPLETO';
  const isPartialDraft =
    !isComplete ||
    blue.emptySlotCount > 0 ||
    red.emptySlotCount > 0 ||
    blue.unconfirmedRolesCount > 0 ||
    red.unconfirmedRolesCount > 0;

  const blueUnc = summarizeRoleUncertainty(blue);
  const redUnc = summarizeRoleUncertainty(red);
  const patchDriftDetected = !EmpiricalDataPolicy.isPatchMatchingTarget(DATA_DRAGON_VERSION, TARGET_PATCH);

  const confirmedFacts =
    blue.filledCount +
    red.filledCount +
    blue.bans.filter(b => b.status === 'BANNED').length +
    red.bans.filter(b => b.status === 'BANNED').length +
    blue.epistemicSummary.confirmedRoleCount +
    red.epistemicSummary.confirmedRoleCount;

  const plausibleHypotheses =
    blue.epistemicSummary.plausibleRoleHypothesisCount +
    red.epistemicSummary.plausibleRoleHypothesisCount;

  const unknownFields =
    blue.emptySlotCount +
    red.emptySlotCount +
    blue.epistemicSummary.unknownMechanicsCount +
    red.epistemicSummary.unknownMechanicsCount;

  const conflictingFields =
    blue.epistemicSummary.conflictingMechanicsCount +
    red.epistemicSummary.conflictingMechanicsCount;

  return {
    boardVersion: BOARD_IR_VERSION,
    boardKey: draftKey(draft),
    turnIndex: adv.turnIndex,
    phase,
    nextTurn: turn,
    remainingTurns: DRAFT_ORDER.slice(adv.turnIndex).map((t, offset) => ({
      index: adv.turnIndex + offset,
      side: t.side,
      type: t.type,
      label: t.label,
    })),
    playerSide,
    isPartialDraft,
    isComplete,
    blue,
    red,
    fearlessLockedIds,
    takenChampionIds,
    timeline: [...(draft.timeline || [])],
    uncertainty: {
      blueRoleUncertainty: blueUnc,
      redRoleUncertainty: redUnc,
      opponentSide,
      opponentFuturePicksCount: opponentIR.emptySlotCount,
      opponentUnresolvedRolesCount: opponentIR.unconfirmedRolesCount,
      epistemicTotals: {
        confirmedFacts,
        plausibleHypotheses,
        unknownFields,
        conflictingFields,
      },
    },
    versionGuard: {
      empiricalTargetPatch: TARGET_PATCH,
      dataDragonVersion: DATA_DRAGON_VERSION,
      capabilityRegistryVersion: '16.19.1',
      roleProfilesVersion: '26.23',
      empiricalPolicyEnforced: true,
      patchDriftDetected,
      incompatibleVersionsSilentMergePrevented: true,
      guardNote: patchDriftDetected
        ? `Data Dragon (${DATA_DRAGON_VERSION}) difiere del patch objetivo empírico (${TARGET_PATCH}) y CAPABILITY_REGISTRY (16.19.1): la procedencia se mantiene separada por fuente sin fusión silenciosa.`
        : `Fuentes alineadas con el patch objetivo (${TARGET_PATCH}).`,
    },
  };
}

/**
 * Devuelve true solo si puede demostrarse que `championId` NO estará en `side`:
 * - Está baneado, bloqueado por Fearless o ya fue pickeado en el lado contrario, O
 * - `side` tiene sus 5 slots ocupados y ninguno es `championId`.
 * Un slot vacío en `side` con `championId` disponible NUNCA permite afirmar ausencia.
 */
export function isChampionProvenAbsent(
  board: DraftBoardIR,
  side: Side,
  championId: string
): boolean {
  const k = normKey(championId);
  const sideIR = side === 'BLUE' ? board.blue : board.red;
  if (sideIR.slots.some(s => s.occupancy === 'FILLED' && s.champion && normKey(s.champion.championId) === k)) {
    return false;
  }
  const otherSideIR = side === 'BLUE' ? board.red : board.blue;
  if (
    otherSideIR.slots.some(s => s.occupancy === 'FILLED' && s.champion && normKey(s.champion.championId) === k) ||
    board.blue.bans.some(b => b.status === 'BANNED' && b.champion && normKey(b.champion.championId) === k) ||
    board.red.bans.some(b => b.status === 'BANNED' && b.champion && normKey(b.champion.championId) === k) ||
    board.fearlessLockedIds.some(id => normKey(id) === k)
  ) {
    return true;
  }
  return sideIR.emptySlotUncertainty.canProveChampionAbsent;
}

/**
 * Un slot vacío NUNCA prueba que un rol esté ausente en el lado evaluado.
 * Incluso con 5 picks, si hay hipótesis plausibles sin confirmar que cubran el rol,
 * tampoco se considera ausente.
 */
export function isRoleProvenAbsent(board: DraftBoardIR, side: Side, role: Role): boolean {
  const sideIR = side === 'BLUE' ? board.blue : board.red;
  if (sideIR.emptySlotUncertainty.hasEmptySlots) return false;
  return !sideIR.slots.some(
    s =>
      s.roleAssignment.confirmedRole === role ||
      s.roleAssignment.plausibleRoles.includes(role)
  );
}

/**
 * Un slot vacío NUNCA prueba que una amenaza mecánica esté ausente en un equipo.
 */
export function isThreatProvenAbsent(
  board: DraftBoardIR,
  side: Side,
  predicate: (champ: CanonicalChampionIR) => boolean
): boolean {
  const sideIR = side === 'BLUE' ? board.blue : board.red;
  if (!sideIR.emptySlotUncertainty.canProveThreatAbsent) return false;
  return !sideIR.slots.some(s => s.occupancy === 'FILLED' && s.champion && predicate(s.champion));
}
