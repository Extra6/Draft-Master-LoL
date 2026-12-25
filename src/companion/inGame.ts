/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Herramientas en partida a partir del Live Client Data API del juego (https://127.0.0.1:2999/liveclientdata/allgamedata).
 * Ese API NO expone el oro de los demás ni el de equipo: por eso aquí se usa diferencia de kills y CS/min propios.
 * Los tiempos de reaparición son constantes aproximadas (LECTURA) y solo cuentan sobre eventos realmente vistos.
 */
import type { Role } from '../types';

export interface LiveClientPlayer {
  summonerName?: string; riotId?: string; riotIdGameName?: string;
  championName?: string; team?: 'ORDER' | 'CHAOS'; level?: number; position?: string; isDead?: boolean; respawnTimer?: number;
  scores?: { kills?: number; deaths?: number; assists?: number; creepScore?: number; wardScore?: number };
  items?: { itemID?: number; displayName?: string; count?: number; price?: number }[];
}
export interface LiveClientEvent { EventName?: string; EventTime?: number; KillerName?: string; DragonType?: string; Stolen?: string }
export interface LiveClientData {
  activePlayer?: { summonerName?: string; riotId?: string; riotIdGameName?: string; currentGold?: number; level?: number };
  allPlayers?: LiveClientPlayer[];
  events?: { Events?: LiveClientEvent[] };
  gameData?: { gameTime?: number; gameMode?: string; mapName?: string };
}

/** Constantes aproximadas (segundos). Ajustables en un solo lugar si cambian con los parches. */
export const TIMERS = { DRAGON_FIRST: 300, DRAGON_RESPAWN: 300, BARON_FIRST_APPROX: 1200, BARON_RESPAWN: 360 } as const;
export const CS_TARGET: Record<Role, number | null> = { TOP: 7, MID: 7.5, ADC: 8, JUNGLE: 5.5, SUPPORT: null };

export type Provenance = 'DATA' | 'READING';
export interface InGameTip { id: string; text: string; provenance: Provenance; textKey?: string; textParams?: Record<string, string | number> }
export interface ObjectiveTimer { kind: 'DRAGON' | 'BARON'; status: 'UP' | 'SPAWNS_IN' | 'UNKNOWN_APPROX'; etaSec: number | null; allyTaken: number; enemyTaken: number }
export interface InGameReport {
  gameTimeSec: number;
  me: { championId: string; role: Role | null; level: number; kills: number; deaths: number; assists: number; cs: number; csPerMin: number | null; csTarget: number | null; currentGold: number; items: string[] } | null;
  killDiff: number; allyKills: number; enemyKills: number;
  objectives: ObjectiveTimer[];
  tips: InGameTip[];
}

const norm = (s?: string) => (s || '').trim().toLowerCase();
const nameKeys = (p: { summonerName?: string; riotId?: string; riotIdGameName?: string }) => [p.summonerName, p.riotId, p.riotIdGameName, p.riotId?.split('#')[0]].map(norm).filter(Boolean);

const POSITION: Record<string, Role> = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MID', MID: 'MID', BOTTOM: 'ADC', UTILITY: 'SUPPORT' };

export function analyzeInGame(raw: LiveClientData | null | undefined, opts: { role?: Role | null; nextItem?: { name: string; goldTotal: number } | null } = {}): InGameReport | null {
  if (!raw?.allPlayers?.length) return null;
  const t = Math.max(0, raw.gameData?.gameTime ?? 0);
  const meKeys = raw.activePlayer ? nameKeys(raw.activePlayer) : [];
  const meP = raw.allPlayers.find((p) => nameKeys(p).some((k) => meKeys.includes(k)));
  const teamOf = (name?: string): 'ORDER' | 'CHAOS' | null => {
    const k = norm(name); if (!k) return null;
    return raw.allPlayers!.find((p) => nameKeys(p).includes(k) || nameKeys(p).includes(k.split('#')[0]))?.team ?? null;
  };
  const myTeam = meP?.team ?? null;
  let allyKills = 0, enemyKills = 0;
  for (const p of raw.allPlayers) {
    const k = p.scores?.kills ?? 0;
    if (myTeam && p.team === myTeam) allyKills += k; else if (myTeam) enemyKills += k;
  }
  const events = raw.events?.Events ?? [];
  const count = (name: string) => {
    let ally = 0, enemy = 0; let last = -1;
    for (const e of events) {
      if (e.EventName !== name) continue;
      const tm = teamOf(e.KillerName);
      if (tm && myTeam) { if (tm === myTeam) ally++; else enemy++; }
      last = Math.max(last, e.EventTime ?? 0);
    }
    return { ally, enemy, last };
  };
  const dr = count('DragonKill'), br = count('BaronKill');
  const objectives: ObjectiveTimer[] = [];
  {
    const nextSpawn = dr.last >= 0 ? dr.last + TIMERS.DRAGON_RESPAWN : TIMERS.DRAGON_FIRST;
    objectives.push({ kind: 'DRAGON', status: t < nextSpawn ? 'SPAWNS_IN' : 'UP', etaSec: t < nextSpawn ? Math.round(nextSpawn - t) : null, allyTaken: dr.ally, enemyTaken: dr.enemy });
  }
  {
    if (br.last >= 0) {
      const nextSpawn = br.last + TIMERS.BARON_RESPAWN;
      objectives.push({ kind: 'BARON', status: t < nextSpawn ? 'SPAWNS_IN' : 'UP', etaSec: t < nextSpawn ? Math.round(nextSpawn - t) : null, allyTaken: br.ally, enemyTaken: br.enemy });
    } else if (t >= TIMERS.BARON_FIRST_APPROX - 120) {
      objectives.push({ kind: 'BARON', status: 'UNKNOWN_APPROX', etaSec: t < TIMERS.BARON_FIRST_APPROX ? Math.round(TIMERS.BARON_FIRST_APPROX - t) : null, allyTaken: 0, enemyTaken: 0 });
    }
  }

  const role = opts.role ?? (meP?.position ? POSITION[meP.position.toUpperCase()] ?? null : null);
  const cs = meP?.scores?.creepScore ?? 0;
  const csTarget = role ? CS_TARGET[role] : null;
  const csPerMin = t >= 240 ? Math.round((cs / (t / 60)) * 10) / 10 : null;
  const me: InGameReport['me'] = meP ? {
    championId: meP.championName ?? '', role, level: meP.level ?? raw.activePlayer?.level ?? 1,
    kills: meP.scores?.kills ?? 0, deaths: meP.scores?.deaths ?? 0, assists: meP.scores?.assists ?? 0,
    cs, csPerMin, csTarget, currentGold: Math.round(raw.activePlayer?.currentGold ?? 0),
    items: (meP.items ?? []).map((i) => i.displayName ?? '').filter(Boolean),
  } : null;

  const tips: InGameTip[] = [];
  if (me && csTarget !== null && csPerMin !== null && t >= 360 && csPerMin < csTarget - 1) {
    tips.push({ id: 'cs', provenance: 'DATA', textKey: 'live.tip.cs', textParams: { cs: csPerMin, target: csTarget, role: role ?? '' }, text: `Vas a ${csPerMin} CS/min (referencia ${csTarget} para ${role}). Prioriza oleadas antes de buscar peleas.` });
  }
  if (me && me.deaths >= 4 && me.kills + me.assists < me.deaths) {
    tips.push({ id: 'deaths', provenance: 'DATA', textKey: 'live.tip.deaths', textParams: { deaths: me.deaths, kp: me.kills + me.assists }, text: `${me.deaths} muertes con ${me.kills + me.assists} participaciones: juega con visión y cerca del equipo hasta equilibrar.` });
  }
  const killDiff = allyKills - enemyKills;
  if (myTeam && t >= 600 && killDiff <= -5) tips.push({ id: 'behind', provenance: 'DATA', textKey: 'live.tip.behind', textParams: { diff: Math.abs(killDiff) }, text: `Equipo ${Math.abs(killDiff)} kills atrás: evita pelear sin visión; defiende oleadas y espera errores.` });
  if (myTeam && t >= 600 && killDiff >= 5) tips.push({ id: 'ahead', provenance: 'DATA', textKey: 'live.tip.ahead', textParams: { diff: killDiff }, text: `Equipo ${killDiff} kills adelante: convierte la ventaja en torres y objetivos, no en persecuciones.` });
  for (const o of objectives) {
    if (o.status === 'SPAWNS_IN' && o.etaSec !== null && o.etaSec <= 60) {
      tips.push({ id: `soon-${o.kind}`, provenance: 'READING', textKey: o.kind === 'DRAGON' ? 'live.tip.soonDragon' : 'live.tip.soonBaron', textParams: { sec: o.etaSec }, text: `${o.kind === 'DRAGON' ? 'Dragón' : 'Barón'} aparece en ${o.etaSec}s: prepara visión y llega con prioridad de línea.` });
    }
  }
  if (objectives[0] && Math.max(objectives[0].allyTaken, objectives[0].enemyTaken) === 3) {
    const enemy = objectives[0].enemyTaken === 3;
    tips.push({ id: 'soul', provenance: 'READING', textKey: enemy ? 'live.tip.soulEnemy' : 'live.tip.soulAlly', text: `${enemy ? 'El rival' : 'Tu equipo'} lleva 3 dragones: el siguiente puede decidir el alma.` });
  }
  if (me && opts.nextItem) {
    const need = opts.nextItem.goldTotal - me.currentGold;
    tips.push({
      id: 'item',
      provenance: 'READING',
      textKey: need <= 0 ? 'live.tip.itemReady' : 'live.tip.itemNeed',
      textParams: need <= 0 ? { item: opts.nextItem.name } : { item: opts.nextItem.name, total: opts.nextItem.goldTotal, need },
      text: need <= 0 ? `Tienes oro para ${opts.nextItem.name}: vuelve a base en cuanto sea seguro.` : `Próximo ítem sugerido: ${opts.nextItem.name} (precio total ${opts.nextItem.goldTotal}; te faltan ${need} de oro, sin descontar componentes).`,
    });
  }
  return { gameTimeSec: t, me, killDiff, allyKills, enemyKills, objectives, tips };
}
