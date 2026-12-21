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

export function mapLcuSession(
  session: LcuSession | null | undefined,
  dynamicKeyMap?: ReadonlyMap<number, string> | null
): CompanionState {
  if (!session || typeof session !== 'object') {
    const empty = emptySlots();
    return {
      draft: {
        bluePicks: empty,
        redPicks: emptySlots(),
        blueBans: [],
        redBans: [],
        turnIndex: 0,
        playerSide: 'BLUE',
      },
      mySide: 'BLUE',
      myRole: null,
      myCellId: -1,
      phase: 'UNKNOWN',
      myTurn: null,
      timeLeftMs: null,
      allies: [],
      enemyPickedIds: [],
      enemyPickCount: 0,
    };
  }

  const my = Array.isArray(session.myTeam) ? session.myTeam.filter((p) => p && typeof p === 'object') : [];
  const their = Array.isArray(session.theirTeam) ? session.theirTeam.filter((p) => p && typeof p === 'object') : [];
  const localCell = typeof session.localPlayerCellId === 'number' && Number.isFinite(session.localPlayerCellId)
    ? session.localPlayerCellId
    : -1;
  const myTeamNum = my.find((p) => p.team === 1 || p.team === 2)?.team;
  const theirTeamNum = their.find((p) => p.team === 1 || p.team === 2)?.team;
  const mySide: Side = myTeamNum === 2 ? 'RED' : myTeamNum === 1 ? 'BLUE' : theirTeamNum === 1 ? 'RED' : 'BLUE';
  const myCellIds = new Set<number>(my.map((p) => p.cellId).filter((c) => typeof c === 'number' && Number.isFinite(c)));

  // --- Aliados: cada uno en la ranura de su rol; sin rol asignado o ante rol duplicado en un swap, en la primera libre.
  const allySlots = emptySlots();
  const occupiedSlotIdx = new Set<number>();
  const allies: CompanionPlayerView[] = [];
  const unplaced: { champ: string | null; isMe: boolean; role: Role | null }[] = [];
  for (const p of my) {
    const role = lcuPositionToRole(p.assignedPosition);
    const champ = idOf(p.championId, dynamicKeyMap);
    const intent = idOf(p.championPickIntent, dynamicKeyMap);
    const isMe = p.cellId === localCell;
    allies.push({ cellId: p.cellId, championId: champ, intentChampionId: intent, role, isMe });
    if (role) {
      const idx = ROLES.indexOf(role);
      if (!occupiedSlotIdx.has(idx)) {
        occupiedSlotIdx.add(idx);
        allySlots[idx] = { championId: champ, role, isAssigned: true, ...(isMe ? { actor: 'USER' as const } : {}) };
      } else if (champ) {
        // Swap temporal o payload duplicado: nunca sobrescribir silenciosamente al otro aliado.
        unplaced.push({ champ, isMe, role });
      }
    } else if (champ) {
      unplaced.push({ champ, isMe, role: null });
    }
  }
  for (const u of unplaced) {
    let free = allySlots.findIndex((s, idx) => !occupiedSlotIdx.has(idx) && !s.championId && !allies.some((a) => a.role === s.role));
    if (free < 0) free = allySlots.findIndex((s) => !s.championId);
    if (free >= 0) {
      occupiedSlotIdx.add(free);
      allySlots[free] = {
        championId: u.champ,
        role: ROLES[free],
        isAssigned: false,
        ...(u.isMe ? { actor: 'USER' as const } : {}),
      };
    }
  }

  // --- Rival: solo se conocen los campeones; el rol nunca se muestra ni se asume (se deduce por jugabilidad).
  const enemySlots = emptySlots();
  const enemyPickedIds: string[] = [];
  for (const p of their) {
    const champ = idOf(p.championId, dynamicKeyMap);
    if (champ) enemyPickedIds.push(champ);
  }
  enemyPickedIds.slice(0, ROLES.length).forEach((id, i) => {
    enemySlots[i] = {
      championId: id,
      role: ROLES[i],
      isAssigned: false,
      typicalRoles: [...getChampionRoleProfile(id).plausibleRoles],
      actor: 'OPPONENT',
    } as DraftSlot;
  });

  // --- Acciones normalizadas de forma defensiva.
  const flat: LcuAction[] = Array.isArray(session.actions)
    ? session.actions.flatMap((group) => (Array.isArray(group) ? group : [])).filter((a): a is LcuAction => Boolean(a && typeof a === 'object'))
    : [];

  // --- Bans: del objeto `bans` y de las acciones completadas (la unión es la más robusta).
  const banSet = (mine: boolean): string[] => {
    const out: string[] = [];
    const bansObj = session.bans && typeof session.bans === 'object' ? session.bans : undefined;
    const fromObj = mine ? bansObj?.myTeamBans : bansObj?.theirTeamBans;
    if (Array.isArray(fromObj)) {
      for (const k of fromObj) {
        const id = idOf(k, dynamicKeyMap);
        if (id && !out.includes(id)) out.push(id);
      }
    }
    for (const a of flat) {
      if (a.type !== 'ban' || !a.completed) continue;
      const isAlly = typeof a.isAllyAction === 'boolean' ? a.isAllyAction : myCellIds.has(a.actorCellId);
      if (isAlly !== mine) continue;
      const id = idOf(a.championId, dynamicKeyMap);
      if (id && !out.includes(id)) out.push(id);
    }
    return out;
  };
  const myBans = banSet(true);
  const theirBans = banSet(false);

  // --- Fase y turno del usuario
  const inProgress = flat.filter((a) => a.isInProgress && !a.completed);
  const rawPhase = typeof session.timer?.phase === 'string' ? session.timer.phase.toUpperCase() : '';
  const phase: CompanionPhase = rawPhase === 'PLANNING' ? 'PLANNING'
    : rawPhase === 'FINALIZATION' ? 'FINALIZATION'
    : rawPhase === 'BAN_PICK'
      ? (inProgress.some((a) => a.type === 'ban' || a.type === 'ten_bans_reveal')
          ? 'BAN'
          : inProgress.some((a) => a.type === 'pick')
          ? 'PICK'
          : flat.some((a) => a.completed && a.type === 'pick')
          ? 'PICK'
          : 'PLANNING')
      : 'UNKNOWN';
  const mine = phase === 'FINALIZATION'
    ? undefined
    : inProgress.find((a) => a.actorCellId === localCell && (a.type === 'ban' || a.type === 'pick'));
  const myTurn: 'BAN' | 'PICK' | null = mine ? (mine.type === 'ban' ? 'BAN' : 'PICK') : null;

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
  const rawTime = session.timer?.adjustedTimeLeftInPhase;
  return {
    draft,
    mySide,
    myRole: me?.role ?? null,
    myCellId: localCell,
    phase,
    myTurn,
    timeLeftMs: typeof rawTime === 'number' && Number.isFinite(rawTime) ? rawTime : null,
    allies,
    enemyPickedIds,
    enemyPickCount: enemyPickedIds.length,
  };
}

/**
 * Clave semántica del draft para evitar recalcular recomendaciones cuando solo cambia
 * el reloj (`timeLeftMs`), un hover aliado o llega un nuevo objeto idéntico del poll LCU.
 */
export function companionDraftCacheKey(state: CompanionState | null | undefined): string {
  if (!state) return 'empty';
  const fmtSlot = (s: DraftSlot) => `${s.championId ?? ''}:${s.role ?? ''}:${s.isAssigned ? 1 : 0}`;
  return [
    state.mySide,
    state.myRole ?? '',
    state.draft.turnIndex,
    state.draft.bluePicks.map(fmtSlot).join(','),
    state.draft.redPicks.map(fmtSlot).join(','),
    state.draft.blueBans.join(','),
    state.draft.redBans.join(','),
    (state.draft.fearlessLockedIds ?? []).join(','),
  ].join('|');
}
