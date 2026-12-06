/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Convierte la sesión de champ select del cliente de LoL (API local LCU `/lol-champ-select/v1/session`)
 * en un DraftState de Draftmaster. Función pura: sin red, sin DOM.
 */
import type { DraftSlot, DraftState, Role, Side } from '../types';
import { DRAFT_ORDER } from '../types';
import { resolveDraftmasterChampionId } from '../utils/championNumericKeys';
import { getChampionRoleProfile } from '../utils/championRoles';

export interface LcuAction {
  id?: number;
  actorCellId: number;
  championId: number;
  completed: boolean;
  isAllyAction?: boolean;
  isInProgress?: boolean;
  type: string; // 'ban' | 'pick' | 'ten_bans_reveal'
}
export interface LcuPlayer {
  cellId: number;
  championId: number;
  championPickIntent?: number;
  assignedPosition?: string; // top | jungle | middle | bottom | utility | ''
  team?: number; // 1 = azul, 2 = rojo
  summonerId?: number;
}
export interface LcuSession {
  actions?: LcuAction[][];
  bans?: { myTeamBans?: number[]; theirTeamBans?: number[] };
  myTeam?: LcuPlayer[];
  theirTeam?: LcuPlayer[];
  localPlayerCellId?: number;
  timer?: { phase?: string; adjustedTimeLeftInPhase?: number; totalTimeInPhase?: number };
}

export type CompanionPhase = 'PLANNING' | 'BAN' | 'PICK' | 'FINALIZATION' | 'UNKNOWN';

export interface CompanionPlayerView {
  cellId: number;
  championId: string | null;
  intentChampionId: string | null;
  role: Role | null;
  isMe: boolean;
}

export interface CompanionState {
  draft: DraftState;
  mySide: Side;
  myRole: Role | null;
  myCellId: number;
  phase: CompanionPhase;
  /** Qué debe hacer el usuario ahora mismo: banear, elegir o nada (espera). */
  myTurn: 'BAN' | 'PICK' | null;
  timeLeftMs: number | null;
  allies: CompanionPlayerView[];
  enemyPickedIds: string[];
  /** Números de pick del rival tal como se muestran: solo "Pick N", sin rol. */
  enemyPickCount: number;
}

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export function lcuPositionToRole(pos: string | undefined | null): Role | null {
  switch ((pos || '').toLowerCase()) {
    case 'top': return 'TOP';
    case 'jungle': return 'JUNGLE';
    case 'middle': case 'mid': return 'MID';
    case 'bottom': case 'adc': return 'ADC';
    case 'utility': case 'support': return 'SUPPORT';
    default: return null;
  }
}

const idOf = (key: number | undefined | null, dynamicKeyMap?: ReadonlyMap<number, string> | null): string | null =>
  key && key > 0 ? resolveDraftmasterChampionId({ numericKey: key, dynamicKeyMap }) : null;

function emptySlots(): DraftSlot[] {
  return ROLES.map((role) => ({ championId: null, role, isAssigned: false }));
}

export function mapLcuSession(session: LcuSession, dynamicKeyMap?: ReadonlyMap<number, string> | null): CompanionState {
  const my = session.myTeam ?? [];
  const their = session.theirTeam ?? [];
  const localCell = session.localPlayerCellId ?? -1;
  const mySide: Side = my[0]?.team === 2 ? 'RED' : 'BLUE';

  // --- Aliados: cada uno en la ranura de su rol; sin rol asignado, en la primera libre.
  const allySlots = emptySlots();
  const allies: CompanionPlayerView[] = [];
  const unplaced: { champ: string | null }[] = [];
  for (const p of my) {
    const role = lcuPositionToRole(p.assignedPosition);
    const champ = idOf(p.championId, dynamicKeyMap);
    const intent = idOf(p.championPickIntent, dynamicKeyMap);
    allies.push({ cellId: p.cellId, championId: champ, intentChampionId: intent, role, isMe: p.cellId === localCell });
    if (role) {
      const idx = ROLES.indexOf(role);
      allySlots[idx] = { championId: champ, role, isAssigned: true, ...(p.cellId === localCell ? { actor: 'USER' as const } : {}) };
    } else if (champ) {
      unplaced.push({ champ });
    }
  }
  for (const u of unplaced) {
    const free = allySlots.findIndex((s) => !s.championId && !allies.some((a) => a.role === s.role));
    if (free >= 0) allySlots[free] = { championId: u.champ, role: ROLES[free], isAssigned: false };
  }

  // --- Rival: solo se conocen los campeones; el rol nunca se muestra ni se asume (se deduce por jugabilidad).
  const enemySlots = emptySlots();
  const enemyPickedIds: string[] = [];
  for (const p of their) {
    const champ = idOf(p.championId, dynamicKeyMap);
    if (champ) enemyPickedIds.push(champ);
  }
  enemyPickedIds.forEach((id, i) => {
    enemySlots[i] = {
      championId: id,
      role: ROLES[i],
      isAssigned: false,
      typicalRoles: [...getChampionRoleProfile(id).plausibleRoles],
      actor: 'OPPONENT',
    } as DraftSlot;
  });

  // --- Bans: del objeto `bans` y de las acciones completadas (la unión es la más robusta).
  const banSet = (mine: boolean): string[] => {
    const out: string[] = [];
    const fromObj = mine ? session.bans?.myTeamBans : session.bans?.theirTeamBans;
    for (const k of fromObj ?? []) { const id = idOf(k, dynamicKeyMap); if (id && !out.includes(id)) out.push(id); }
    for (const a of (session.actions ?? []).flat()) {
      if (a.type !== 'ban' || !a.completed) continue;
      if (Boolean(a.isAllyAction) !== mine) continue;
      const id = idOf(a.championId, dynamicKeyMap);
      if (id && !out.includes(id)) out.push(id);
    }
    return out;
  };
  const myBans = banSet(true);
  const theirBans = banSet(false);

  // --- Fase y turno del usuario
  const flat = (session.actions ?? []).flat();
  const inProgress = flat.filter((a) => a.isInProgress && !a.completed);
  const mine = inProgress.find((a) => a.actorCellId === localCell);
  const myTurn: 'BAN' | 'PICK' | null = mine ? (mine.type === 'ban' ? 'BAN' : 'PICK') : null;
  const rawPhase = (session.timer?.phase || '').toUpperCase();
  const phase: CompanionPhase = rawPhase === 'PLANNING' ? 'PLANNING'
    : rawPhase === 'FINALIZATION' ? 'FINALIZATION'
    : rawPhase === 'BAN_PICK'
      ? (inProgress.some((a) => a.type === 'ban') ? 'BAN' : 'PICK')
      : 'UNKNOWN';

  const completedCount = flat.filter((a) => a.completed && (a.type === 'ban' || a.type === 'pick')).length;
  const draft: DraftState = {
    bluePicks: mySide === 'BLUE' ? allySlots : enemySlots,
    redPicks: mySide === 'BLUE' ? enemySlots : allySlots,
    blueBans: mySide === 'BLUE' ? myBans : theirBans,
    redBans: mySide === 'BLUE' ? theirBans : myBans,
    turnIndex: Math.min(completedCount, DRAFT_ORDER.length - 1),
    playerSide: mySide,
  };

  const me = allies.find((a) => a.isMe);
  return {
    draft,
    mySide,
    myRole: me?.role ?? null,
    myCellId: localCell,
    phase,
    myTurn,
    timeLeftMs: typeof session.timer?.adjustedTimeLeftInPhase === 'number' ? session.timer.adjustedTimeLeftInPhase : null,
    allies,
    enemyPickedIds,
    enemyPickCount: enemyPickedIds.length,
  };
}
