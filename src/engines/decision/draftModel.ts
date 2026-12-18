/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Modelo de estado de draft: legalidad, aplicación inmutable de acciones,
 * turnos, clave canónica y construcción del CompetitiveDraftState.
 *
 * `slot.role` sigue siendo la única fuente de verdad para el rol asignado.
 * Los tags de Riot jamás invalidan un rol off-meta.
 */

import {
  Champion,
  DraftSlot,
  DraftState,
  DRAFT_ORDER,
  Role,
  Side,
  TurnType,
  advanceToNextUncompletedTurn,
} from '../../types';
import { OFFICIAL_173_CHAMPIONS } from '../../utils/officialChampionsData';
import { ALL_ROLES, getChampionRoleProfile } from '../../utils/championRoles';
import {
  computeTeamStrategicState,
  extractSideParticipants,
} from '../strategicStateEngine';
import type {
  ActiveTurn,
  CompetitiveDraftState,
  DecisionAction,
  DraftPhase,
  SidePickInfo,
  SideState,
} from './types';
import {
  bansOf,
  draftKey,
  filledPicks,
  nextTurn,
  norm,
  phaseOf,
  picksOf,
  resolveSideRoleConstraints,
  type ResolvedRoleConstraint,
} from './draftCoreHelpers';

export {
  bansOf,
  draftKey,
  filledPicks,
  nextTurn,
  norm,
  phaseOf,
  picksOf,
  resolveSideRoleConstraints,
  type ResolvedRoleConstraint,
};

export function resolveRoster(roster?: Champion[]): Champion[] {
  return roster && roster.length > 0 ? roster : OFFICIAL_173_CHAMPIONS;
}

const rosterNameCache = new WeakMap<Champion[], Map<string, Champion>>();
export function championIndex(roster: Champion[]): Map<string, Champion> {
  let idx = rosterNameCache.get(roster);
  if (!idx) {
    idx = new Map();
    for (const c of roster) {
      idx.set(norm(c.id), c);
      idx.set(norm(c.name), c);
    }
    rosterNameCache.set(roster, idx);
  }
  return idx;
}

export function championName(id: string, roster: Champion[]): string {
  return championIndex(roster).get(norm(id))?.name || id;
}

/* ───────────────────────── Slots y disponibilidad ───────────────────────── */

export function openRolesOf(draft: DraftState, side: Side): Role[] {
  const filled = filledPicks(draft, side);
  if (filled.length >= 5) return [];
  const confirmed = new Set<Role>(
    filled.filter(p => p.isAssigned !== false && p.role).map(p => p.role as Role)
  );
  return ALL_ROLES.filter(r => !confirmed.has(r));
}

export function getSideRoleConstraintMap(slots: DraftSlot[]): Map<string, ResolvedRoleConstraint> {
  const map = new Map<string, ResolvedRoleConstraint>();
  for (const item of resolveSideRoleConstraints(slots)) {
    map.set(norm(item.championId), item);
  }
  return map;
}

export function takenSet(draft: DraftState): Set<string> {
  const s = new Set<string>();
  for (const side of ['BLUE', 'RED'] as Side[]) {
    filledPicks(draft, side).forEach(p => s.add(norm(p.championId)));
    bansOf(draft, side).forEach(b => s.add(norm(b)));
  }
  for (const locked of draft.fearlessLockedIds || []) {
    if (locked) s.add(norm(locked));
  }
  return s;
}

export function availableChampions(draft: DraftState, roster: Champion[]): Champion[] {
  const taken = takenSet(draft);
  return roster.filter(c => !taken.has(norm(c.id)) && !taken.has(norm(c.name)));
}

/* ───────────────────────── Turnos ───────────────────────── */

export function getActiveTurn(
  draft: DraftState,
  forced?: { side: Side; type: TurnType }
): ActiveTurn | null {
  if (forced) {
    return { side: forced.side, type: forced.type, index: -1, label: `${forced.side === 'BLUE' ? 'Azul' : 'Rojo'} · ${forced.type === 'PICK' ? 'Pick' : 'Ban'}`, forced: true };
  }
  const t = nextTurn(draft);
  return t ? { ...t, forced: false } : null;
}

/* ───────────────────────── Acciones ───────────────────────── */

/**
 * Aplica una acción sobre un clon del draft y avanza al siguiente turno no completado.
 * Devuelve null si la acción es ilegal (campeón repetido, rol ocupado, etc.).
 */
export function applyAction(draft: DraftState, action: DecisionAction): DraftState | null {
  const taken = takenSet(draft);
  if (!action.championId || taken.has(norm(action.championId))) return null;

  if (action.kind === 'BAN') {
    const key = action.side === 'BLUE' ? 'blueBans' : 'redBans';
    const bans = [...((draft[key] as string[]) || [])];
    const emptyIdx = bans.findIndex(b => !b);
    if (emptyIdx >= 0) bans[emptyIdx] = action.championId;
    else {
      if (bans.filter(Boolean).length >= 5) return null;
      bans.push(action.championId);
    }
    return advanceToNextUncompletedTurn({ ...draft, [key]: bans } as DraftState);
  }

  if (!action.role) return null;
  const key = action.side === 'BLUE' ? 'bluePicks' : 'redPicks';
  const slots = picksOf(draft, action.side);
  const count = slots.filter(s => Boolean(s?.championId)).length;
  if (count >= 5) return null;

  let slotIdx = slots.findIndex(s => s.role === action.role && !s.championId);
  let base = [...slots];
  if (slotIdx < 0) {
    const occupiedIdx = base.findIndex(s => s.role === action.role && Boolean(s.championId));
    if (occupiedIdx >= 0) {
      const displaced = base[occupiedIdx];
      // Si el rol ya está confirmado por otro campeón, solo se reubica si la acción pide un swap flex explícito (`displacedRole`) hacia un rol abierto.
      if (displaced.isAssigned !== false) {
        if (!action.displacedRole || action.displacedRole === action.role) return null;
        const alreadyTakenDest = base.some(s => s.role === action.displacedRole && Boolean(s.championId));
        if (alreadyTakenDest) return null;
        const destEmptyIdx = base.findIndex(s => !s.championId && s.role === action.displacedRole);
        if (destEmptyIdx >= 0) {
          base[destEmptyIdx] = { ...displaced, role: action.displacedRole, isAssigned: true };
        } else {
          const fallbackEmptyIdx = base.findIndex(s => !s.championId);
          if (fallbackEmptyIdx >= 0) {
            base[fallbackEmptyIdx] = { ...displaced, role: action.displacedRole, isAssigned: true };
          } else {
            base.push({ ...displaced, role: action.displacedRole, isAssigned: true });
          }
        }
        slotIdx = occupiedIdx;
      } else {
        // Si es un pick con rol SIN confirmar, lo reubicamos en un slot/rol libre manteniendo isAssigned: false.
        const plausible = displaced.typicalRoles?.length
          ? displaced.typicalRoles
          : getChampionRoleProfile(displaced.championId!).plausibleRoles;
        let emptyIdx = base.findIndex(s => !s.championId && s.role && plausible.includes(s.role));
        if (emptyIdx < 0) emptyIdx = base.findIndex(s => !s.championId);
        if (emptyIdx >= 0) {
          base[emptyIdx] = { ...displaced, role: base[emptyIdx].role, isAssigned: false };
        } else {
          const usedRoles = new Set<Role>(base.map(s => s.role).filter((r): r is Role => Boolean(r)));
          const fallbackRole = plausible.find(r => !usedRoles.has(r)) || ALL_ROLES.find(r => !usedRoles.has(r));
          if (!fallbackRole) return null;
          base.push({ ...displaced, role: fallbackRole, isAssigned: false });
        }
        slotIdx = occupiedIdx;
      }
    } else {
      // Tableros reconstruidos (Draft Replay) pueden traer solo los slots ocupados: se agrega el slot del rol libre.
      base.push({ championId: null, role: action.role, isAssigned: false });
      slotIdx = base.length - 1;
    }
  }
  const prof = getChampionRoleProfile(action.championId);
  const confirmedAfter = new Set<Role>(
    base
      .filter((s, i) => i !== slotIdx && Boolean(s.championId) && s.isAssigned !== false && Boolean(s.role))
      .map((s) => s.role as Role)
  );
  const openViableCount = prof.plausibleRoles.filter((r) => !confirmedAfter.has(r)).length;
  const keepAmbiguous = Boolean(action.preserveFlexAmbiguity && prof.isFlex && openViableCount >= 2);
  const nextSlots = base.map((s, i) =>
    i === slotIdx
      ? { ...s, championId: action.championId, isAssigned: !keepAmbiguous, pickNumber: count + 1, typicalRoles: prof.plausibleRoles }
      : s
  );
  return advanceToNextUncompletedTurn({ ...draft, [key]: nextSlots } as DraftState);
}

/** Cantidad de acciones legales en el turno (sin filtrar por viabilidad). */
export function countLegalActions(draft: DraftState, roster: Champion[], side: Side, type: TurnType): number {
  const avail = availableChampions(draft, roster).length;
  if (type === 'BAN') return bansOf(draft, side).length >= 5 ? 0 : avail;
  return avail * openRolesOf(draft, side).length;
}

/* ───────────────────────── Legalidad y clave canónica ───────────────────────── */

export function validateDraft(draft: DraftState, roster?: Champion[]): string[] {
  const issues: string[] = [];
  const known = championIndex(resolveRoster(roster));
  const seen = new Map<string, string>();
  const fearless = new Set((draft.fearlessLockedIds || []).filter(Boolean).map(norm));
  const note = (id: string, where: string) => {
    if (!id) return;
    const k = norm(id);
    if (fearless.has(k)) {
      issues.push(`Campeón bloqueado por Fearless Draft: ${id} (${where}).`);
    }
    if (seen.has(k)) issues.push(`Campeón repetido: ${id} (${seen.get(k)} y ${where}).`);
    else seen.set(k, where);
    if (!known.has(k)) issues.push(`Campeón desconocido: ${id}.`);
  };
  for (const side of ['BLUE', 'RED'] as Side[]) {
    const label = side === 'BLUE' ? 'Azul' : 'Rojo';
    const roles = new Set<string>();
    const filled = filledPicks(draft, side);
    if (filled.length > 5) issues.push(`${label} tiene más de 5 picks.`);
    filled.forEach(p => {
      note(p.championId!, `pick ${label}`);
      if (!p.role) issues.push(`Pick sin rol: ${p.championId}.`);
      else if (roles.has(p.role)) issues.push(`Rol repetido en ${label}: ${p.role}.`);
      roles.add(p.role as string);
    });
    const bans = bansOf(draft, side);
    if (bans.length > 5) issues.push(`${label} tiene más de 5 bans.`);
    bans.forEach(b => note(b, `ban ${label}`));
  }
  return issues;
}

/* ───────────────────────── Acciones / Legalidad ───────────────────────── */

/* ───────────────────────── Estado competitivo unificado ───────────────────────── */

function buildSideState(
  draft: DraftState,
  side: Side,
  roster: Champion[]
): SideState {
  const enemy: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const strategic = computeTeamStrategicState({
    allyTeam: extractSideParticipants(draft, side),
    enemyTeam: extractSideParticipants(draft, enemy),
    side,
    roster,
  });
  const filled = filledPicks(draft, side);
  const constraintMap = getSideRoleConstraintMap(filled);
  const picks: SidePickInfo[] = filled.map(p => {
    const prof = getChampionRoleProfile(p.championId!);
    const roleConfirmed = p.isAssigned !== false;
    const c = constraintMap.get(norm(p.championId));
    return {
      championId: p.championId!,
      role: roleConfirmed ? ((p.role || 'MID') as Role) : 'UNKNOWN',
      roleConfirmed,
      plausibleRoles: !roleConfirmed && c?.possibleRoles.length ? c.possibleRoles : prof.plausibleRoles,
      determinedRole: roleConfirmed ? ((p.role || null) as Role | null) : (c?.determinedRole ?? null),
      isFlex: prof.isFlex,
    };
  });
  return {
    side,
    picks,
    bans: bansOf(draft, side),
    openRoles: openRolesOf(draft, side),
    unknownRoleSlots: picks.filter(p => !p.roleConfirmed).map(p => p.championId),
    flexPicks: picks
      .filter(p => !p.roleConfirmed && p.plausibleRoles.length > 1)
      .map(p => ({ championId: p.championId, plausibleRoles: p.plausibleRoles })),
    strategic,
    urgentNeeds: strategic.classifiedNeeds.filter(n => n.urgency === 'URGENT').map(n => n.id),
    deferrableNeeds: strategic.classifiedNeeds.filter(n => n.urgency === 'DEFERRABLE').map(n => n.id),
    threats: strategic.urgentThreats,
    winConditions: strategic.winConditions,
  };
}

/**
 * Representación centralizada del draft. Todos los módulos (HUD, Decision Center,
 * búsqueda, replay) deben leer de aquí para no mantener versiones contradictorias.
 */
export function buildCompetitiveState(
  draft: DraftState,
  roster?: Champion[],
  forcedTurn?: { side: Side; type: TurnType }
): CompetitiveDraftState {
  const champs = resolveRoster(roster);
  const turn = getActiveTurn(draft, forcedTurn);
  const adv = advanceToNextUncompletedTurn(draft);
  const taken = takenSet(draft);
  const sides = {
    BLUE: buildSideState(draft, 'BLUE', champs),
    RED: buildSideState(draft, 'RED', champs),
  };

  const known: string[] = [];
  const unknown: string[] = [];
  const currentPlayerSide = draft.playerSide || 'BLUE';
  (['BLUE', 'RED'] as Side[]).forEach(s => {
    const label = s === 'BLUE' ? 'Azul' : 'Rojo';
    known.push(`${label}: ${sides[s].picks.length}/5 picks, ${sides[s].bans.length}/5 bans públicos.`);
    if (sides[s].unknownRoleSlots.length) {
      unknown.push(`${label}: rol sin confirmar para ${sides[s].unknownRoleSlots.map(id => championName(id, champs)).join(', ')}.`);
    }
    const remainingPicks = Math.max(0, 5 - sides[s].picks.length);
    if (remainingPicks > 0) {
      const hasExplicitEnemyRoles = picksOf(draft, s).some(p => Boolean(p.championId) && p.isAssigned !== false);
      if (sides[s].unknownRoleSlots.length === 0 && (s === currentPlayerSide || hasExplicitEnemyRoles)) {
        unknown.push(`${label}: picks futuros desconocidos para ${sides[s].openRoles.join(', ')}.`);
      } else {
        unknown.push(`${label}: falta revelar ${remainingPicks} pick(s) futuro(s) (asignación de roles aún abierta).`);
      }
    }
  });
  const fearlessIds = (draft.fearlessLockedIds || []).filter(Boolean);
  if (fearlessIds.length) {
    known.push(`Fearless Draft: ${fearlessIds.length} campeón(es) bloqueado(s) globalmente (${fearlessIds.map(id => championName(id, champs)).join(', ')}).`);
  }
  unknown.push('Preferencias personales y pools de los jugadores rivales (no se asumen).');

  return {
    turn,
    phase: phaseOf(adv.turnIndex),
    remainingTurns: DRAFT_ORDER.slice(adv.turnIndex).map(t => ({ side: t.side, type: t.type, label: t.label })),
    playerSide: draft.playerSide || 'BLUE',
    availableIds: champs.filter(c => !taken.has(norm(c.id)) && !taken.has(norm(c.name))).map(c => c.id),
    unavailableIds: [...taken],
    sides,
    knownInformation: known,
    unknownInformation: unknown,
    issues: validateDraft(draft, champs),
    key: draftKey(draft),
  };
}
