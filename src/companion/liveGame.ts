/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Partida en curso (pantalla de carga / juego) según `/lol-gameflow/v1/session` del cliente. Aquí los rivales
 * ya son visibles (PUUID, campeón y rol asignado), a diferencia del champ select de ranked. Función pura.
 */
import type { Role } from '../types';
import { lcuPositionToRole } from './lcuMapper';
import { resolveDraftmasterChampionId } from '../utils/championNumericKeys';
import { asNum, asStr, asRec, asRecs } from '../utils/externalData';

export interface GameflowPlayer { puuid?: string; summonerName?: string; championId?: number; selectedPosition?: string; summonerInternalName?: string }
export interface GameflowSession {
  phase?: string;
  gameData?: { teamOne?: GameflowPlayer[]; teamTwo?: GameflowPlayer[]; queue?: { id?: number; type?: string } };
}

export interface LivePlayer { puuid: string; name: string; championId: string | null; role: Role | null }
export interface LiveGame {
  phase: string;
  queueId: number | null;
  /** Región de Riot (p. ej. LA2) tomada del cliente. */
  region: string | null;
  myPuuid: string;
  allies: LivePlayer[];
  enemies: LivePlayer[];
}

export function normalizeGameflow(
  s: GameflowSession | null | undefined,
  myPuuid: string | null | undefined,
  region: string | null | undefined,
  dynamicKeyMap?: ReadonlyMap<number, string> | null,
): LiveGame | null {
  const phase = asStr(s?.phase) ?? '';
  if (!s || !['GameStart', 'InProgress', 'Reconnect'].includes(phase)) return null;
  const gd = asRec(s.gameData);
  const one = asRecs(gd.teamOne) as unknown as GameflowPlayer[];
  const two = asRecs(gd.teamTwo) as unknown as GameflowPlayer[];
  if (!one.length && !two.length) return null;
  const conv = (p: GameflowPlayer): LivePlayer | null => {
    const puuid = asStr(p.puuid);
    if (!puuid) return null;
    const ck = asNum(p.championId);
    const key = ck !== undefined && ck > 0 ? ck : null;
    return {
      puuid,
      name: asStr(p.summonerName) || asStr(p.summonerInternalName) || '',
      championId: key ? resolveDraftmasterChampionId({ numericKey: key, dynamicKeyMap }) : null,
      role: lcuPositionToRole(p.selectedPosition),
    };
  };
  const oneP = one.map(conv).filter((p): p is LivePlayer => !!p);
  const twoP = two.map(conv).filter((p): p is LivePlayer => !!p);
  // Mi equipo es el que contiene mi PUUID; sin él no se puede saber cuál es el rival.
  const iAmOne = myPuuid ? oneP.some((p) => p.puuid === myPuuid) : false;
  const iAmTwo = myPuuid ? twoP.some((p) => p.puuid === myPuuid) : false;
  if (!iAmOne && !iAmTwo) return null;
  return {
    phase,
    queueId: asNum(asRec(gd.queue).id) ?? null,
    region: region ? region.toUpperCase() : null,
    myPuuid: myPuuid as string,
    allies: iAmOne ? oneP : twoP,
    enemies: iAmOne ? twoP : oneP,
  };
}
