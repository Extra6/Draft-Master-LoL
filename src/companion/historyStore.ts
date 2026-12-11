/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Historial de partidas del jugador (como Blitz): cada partida terminada se guarda en forma compacta
 * con su análisis, y de ahí salen las estadísticas agregadas del jugador. Funciones puras + persistencia
 * inyectable (localStorage en el navegador/Electron). Sin red.
 */
import type { Role } from '../types';
import type { PostGameAnalysis, PostGameMatchInput, GoldTrajectory } from './postGame';
import type { RecentGame } from './playerProfile';

export interface HistoryMoment { sec: number; label: string; kind: 'DEATH' | 'COSTLY_DEATH' | 'MISTAKE' | 'STRENGTH' }
export interface HistoryInsight { id: string; title: string; detail: string; severity: string; timestampLabel?: string }

export interface CompactAnalysis {
  killParticipationPct: number | null;
  damageSharePct: number;
  csPerMin: number;
  csDropOffPerMin: number | null;
  visionPerMin: number;
  laneDiffAt10: number | null;
  laneDiffAt14: number | null;
  teamDiffAt14: number | null;
  teamDiffEnd: number;
  trajectory: GoldTrajectory;
  laneVerdict: string;
  phases: { phase: string; verdict: string }[];
  totalDeaths: number;
  preObjectiveDeaths: number;
  earlyLaneDeaths: number;
  isolatedMidLateDeaths: number;
  eliteParticipationPct: number | null;
  missedObjectiveWindows: number;
  objectivesVerdict: string;
  mistakes: HistoryInsight[];
  strengths: HistoryInsight[];
  priorities: { id: string; title: string; why: string; nextGameAction: string }[];
  moments: HistoryMoment[];
}

/** Datos de tarjeta de partida (estilo OP.GG/Blitz) guardados junto a la entrada; todo opcional (entradas viejas no lo traen). */
export interface HistoryCard {
  level: number; items: number[]; spells: [number, number]; keystone: number | null; subStyle: number | null;
  /** 0..1 */ kp: number | null; soloKills: number; multi: number; /** mayor multikill (2..5) */
  turretTakedowns: number; damageToObjectives: number; gameVersion?: string;
  players: { champ: string | null; name: string; tag?: string; puuid?: string; ally: boolean; role: string | null; win: boolean }[];
}

export interface HistoryEntry {
  matchId: string;
  source: string;
  ts: number;
  queueId: number | null;
  win: boolean;
  championId: string | null;
  role: Role | null;
  opponentChampionId: string | null;
  kills: number; deaths: number; assists: number;
  cs: number; durationSec: number; gold: number; damage: number; vision: number;
  wardsPlaced: number; controlWards: number;
  hasTimeline: boolean;
  /** Dueño de la partida (jugador del roster o jugador local). Una misma partida puede aparecer una vez por jugador. */
  puuid?: string;
  playerName?: string;
  /** Resumen sin CS/oro/daño/visión (viene de un registro compacto): no cuenta en promedios de esos valores. */
  partial?: boolean;
  analysis?: CompactAnalysis;
  card?: HistoryCard;
}

export const entryKey = (e: Pick<HistoryEntry, 'matchId' | 'puuid'>): string => (e.puuid ? `${e.matchId}#${e.puuid}` : e.matchId);

const round1 = (n: number) => Math.round(n * 10) / 10;

export function compactAnalysis(a: Omit<PostGameAnalysis, 'recurringPatterns'> | PostGameAnalysis): CompactAnalysis {
  const insight = (i: { id: string; title: string; detail: string; severity: string; timestampLabel?: string }): HistoryInsight =>
    ({ id: i.id, title: i.title, detail: i.detail, severity: i.severity, ...(i.timestampLabel ? { timestampLabel: i.timestampLabel } : {}) });
  const moments: HistoryMoment[] = [];
  const costly = new Set(a.deaths.topCostlyDeaths.map((d) => d.index));
  for (const d of a.deaths.events) moments.push({ sec: d.timestampSec, label: d.summary, kind: costly.has(d.index) ? 'COSTLY_DEATH' : 'DEATH' });
  moments.sort((x, y) => x.sec - y.sec);
  return {
    killParticipationPct: a.fundamentals.killParticipationPct,
    damageSharePct: round1(a.fundamentals.damageSharePct),
    csPerMin: round1(a.fundamentals.csPerMin),
    csDropOffPerMin: a.fundamentals.csDropOffPerMin === null ? null : round1(a.fundamentals.csDropOffPerMin),
    visionPerMin: round1(a.fundamentals.visionPerMin),
    laneDiffAt10: a.gold.laneDiffAt10, laneDiffAt14: a.gold.laneDiffAt14,
    teamDiffAt14: a.gold.teamDiffAt14, teamDiffEnd: a.gold.teamDiffEnd,
    trajectory: a.gold.trajectory,
    laneVerdict: a.laning.verdict,
    phases: a.phases.map((p) => ({ phase: p.phase, verdict: p.verdict })),
    totalDeaths: a.deaths.totalDeaths,
    preObjectiveDeaths: a.deaths.preObjectiveDeaths,
    earlyLaneDeaths: a.deaths.earlyLaneDeaths,
    isolatedMidLateDeaths: a.deaths.isolatedMidLateDeaths,
    eliteParticipationPct: a.objectives.eliteParticipationPct,
    missedObjectiveWindows: a.objectives.missedObjectiveWindows,
    objectivesVerdict: a.objectives.verdict,
    mistakes: a.keyMistakes.slice(0, 4).map(insight),
    strengths: a.keyStrengths.slice(0, 3).map(insight),
    priorities: a.topActionablePriority.slice(0, 3).map((p) => ({ id: p.id, title: p.title, why: p.why, nextGameAction: p.nextGameAction })),
    moments,
  };
}

export function toHistoryEntry(match: PostGameMatchInput, analysis: Omit<PostGameAnalysis, 'recurringPatterns'> | PostGameAnalysis): HistoryEntry {
  const me = match.participants.find((p) => p.participantId === match.myParticipantId);
  return {
    matchId: match.matchId,
    source: match.source,
    ...(match.myPuuid ? { puuid: match.myPuuid } : {}),
    ts: match.createdAtMs ?? Date.now(),
    queueId: match.queueId,
    win: analysis.win,
    championId: analysis.me.championId,
    role: analysis.me.role,
    opponentChampionId: analysis.opponent?.championId ?? null,
    kills: analysis.me.kills, deaths: analysis.me.deaths, assists: analysis.me.assists,
    cs: me?.cs ?? 0, durationSec: match.durationSec, gold: me?.goldEarned ?? 0, damage: me?.damageToChampions ?? 0,
    vision: me?.visionScore ?? 0, wardsPlaced: me?.wardsPlaced ?? 0, controlWards: me?.controlWardsBought ?? 0,
    hasTimeline: analysis.hasTimeline,
    analysis: compactAnalysis(analysis),
    ...cardOf(match),
  };
}

/** Tarjeta compacta del jugador desde el detalle Match-V5 (si existe). */
export function cardOf(match: PostGameMatchInput): { card?: HistoryCard } {
  const d = match.detail; if (!d) return {};
  const me = d.players.find((p) => p.participantId === match.myParticipantId); if (!me) return {};
  return { card: {
    level: me.level, items: me.items, spells: me.spells, keystone: me.perks?.selections?.[0] ?? null, subStyle: me.perks?.subStyle ?? null,
    kp: Number.isFinite(me.killParticipation) ? me.killParticipation : null, soloKills: me.soloKills,
    multi: me.pentaKills ? 5 : me.quadraKills ? 4 : me.tripleKills ? 3 : me.doubleKills ? 2 : 0,
    turretTakedowns: me.turretTakedowns ?? 0, damageToObjectives: me.damageToObjectives ?? 0, gameVersion: d.gameVersion,
    players: d.players.map((p) => ({ champ: p.championId, name: p.summonerName, ...(p.tagLine ? { tag: p.tagLine } : {}), ...(p.puuid ? { puuid: p.puuid } : {}), ally: p.teamId === me.teamId, role: p.role, win: p.win })),
  } };
}

/** Partida del historial del cliente (sin análisis): suma al registro de estadísticas básicas. */
export function entryFromRecentGame(g: RecentGame): HistoryEntry | null {
  if (!g.createdAt) return null;
  return {
    matchId: `LCU_${g.createdAt}`, source: 'LCU_HISTORY', ts: g.createdAt, queueId: g.queueId, win: g.win,
    championId: g.championId, role: g.role, opponentChampionId: null,
    kills: g.kills, deaths: g.deaths, assists: g.assists, cs: g.cs, durationSec: Math.round(g.durationMin * 60),
    gold: g.gold, damage: g.damage, vision: g.vision, wardsPlaced: 0, controlWards: 0, hasTimeline: false,
  };
}

/** Instante de inicio: el EOG se registra al terminar (ts = fin), el resto trae la creación de la partida. */
const startMs = (e: HistoryEntry) => (e.source === 'LCU_EOG' ? e.ts - e.durationSec * 1000 : e.ts);

const richness = (e: HistoryEntry) => (e.analysis ? 2 : 0) + (e.hasTimeline ? 1 : 0) + (e.partial ? 0 : 1);

/** Fusiona por partida: gana la versión más rica (con análisis/timeline). Orden: más reciente primero. */
export function mergeHistory(existing: HistoryEntry[], incoming: HistoryEntry[], cap = 300): HistoryEntry[] {
  const byId = new Map<string, HistoryEntry>();
  for (const e of [...existing, ...incoming]) {
    const k = entryKey(e);
    const prev = byId.get(k);
    if (!prev || richness(e) >= richness(prev)) byId.set(k, e);
  }
  // Una partida del cliente (LCU_<ts>) y su análisis completo son la misma partida si coincide el instante (±2 min) y el campeón.
  const all = [...byId.values()].sort((a, b) => b.ts - a.ts);
  const out: HistoryEntry[] = [];
  for (const e of all) {
    // Misma partida registrada por dos vías (cliente, EOG, Riot): mismo campeón, mismo inicio (±3 min) y mismo dueño (o dueño aún desconocido).
    const dup = out.find((o) => entryKey(o) !== entryKey(e) && o.championId === e.championId && Math.abs(startMs(o) - startMs(e)) < 3 * 60_000
      && (!o.puuid || !e.puuid || o.puuid === e.puuid) && (o.source !== e.source));
    if (!dup) { out.push(e); continue; }
    if (richness(e) > richness(dup)) out[out.indexOf(dup)] = e;
  }
  return out.slice(0, cap);
}

export interface StatLine {
  games: number; wins: number; winRate: number;
  kda: number; csPerMin: number; visionPerMin: number; damagePerMin: number; avgDeaths: number;
}
export interface ChampionStat extends StatLine { championId: string }
export interface RoleStat extends StatLine { role: Role }
export interface HistoryStats extends StatLine {
  byChampion: ChampionStat[];
  byRole: RoleStat[];
  form: boolean[];            // últimas 10 (más reciente primero)
  streak: { win: boolean; length: number } | null;
  trend: { recentWinRate: number; previousWinRate: number; recentGames: number; previousGames: number } | null;
}

function line(all: HistoryEntry[]): StatLine {
  const games = all.length;
  const wins = all.filter((e) => e.win).length;
  const list = all.filter((e) => !e.partial); // CS/visión/daño solo de partidas con detalle
  const mins = list.reduce((a, e) => a + Math.max(1, e.durationSec) / 60, 0);
  const csMin = mins ? list.reduce((a, e) => a + e.cs, 0) / mins : 0;
  return {
    games, wins, winRate: games ? wins / games : 0,
    kda: round1((all.reduce((a, e) => a + e.kills + e.assists, 0)) / Math.max(1, all.reduce((a, e) => a + e.deaths, 0))),
    csPerMin: round1(csMin),
    visionPerMin: round1(mins ? list.reduce((a, e) => a + e.vision, 0) / mins : 0),
    damagePerMin: Math.round(mins ? list.reduce((a, e) => a + e.damage, 0) / mins : 0),
    avgDeaths: round1(games ? all.reduce((a, e) => a + e.deaths, 0) / games : 0),
  };
}

export function aggregateHistory(entries: HistoryEntry[]): HistoryStats {
  const sorted = [...entries].sort((a, b) => b.ts - a.ts);
  const champs = new Map<string, HistoryEntry[]>();
  const roles = new Map<Role, HistoryEntry[]>();
  for (const e of sorted) {
    if (e.championId) champs.set(e.championId, [...(champs.get(e.championId) ?? []), e]);
    if (e.role) roles.set(e.role, [...(roles.get(e.role) ?? []), e]);
  }
  let streak: HistoryStats['streak'] = null;
  if (sorted.length) {
    const first = sorted[0].win; let n = 0;
    for (const e of sorted) { if (e.win === first) n++; else break; }
    streak = { win: first, length: n };
  }
  const recent = sorted.slice(0, 10), prev = sorted.slice(10, 20);
  const wr = (l: HistoryEntry[]) => (l.length ? l.filter((e) => e.win).length / l.length : 0);
  return {
    ...line(sorted),
    byChampion: [...champs.entries()].map(([championId, l]) => ({ championId, ...line(l) })).sort((a, b) => b.games - a.games || b.winRate - a.winRate),
    byRole: [...roles.entries()].map(([role, l]) => ({ role, ...line(l) })).sort((a, b) => b.games - a.games),
    form: recent.map((e) => e.win),
    streak,
    trend: recent.length >= 5 && prev.length >= 5 ? { recentWinRate: wr(recent), previousWinRate: wr(prev), recentGames: recent.length, previousGames: prev.length } : null,
  };
}

/** Partidas propias registradas por campeón, en el formato que ya usa el perfil (alimenta comodidad/recomendaciones). */
export function historyToRecentGames(entries: HistoryEntry[]): RecentGame[] {
  return entries.map((e) => ({
    championId: e.championId, role: e.role, win: e.win, kills: e.kills, deaths: e.deaths, assists: e.assists,
    cs: e.cs, durationMin: Math.max(1, e.durationSec / 60), gold: e.gold, damage: e.damage, vision: e.vision,
    createdAt: e.ts, queueId: e.queueId,
  }));
}

// ---------- Filtros ----------
export type QueueFilter = 'ALL' | 'SOLO' | 'FLEX' | 'NORMAL' | 'CLASH' | 'OTHER';
export interface HistoryFilter { player: string; queue: QueueFilter; result: 'ALL' | 'WIN' | 'LOSS'; champion: string }
export const NO_FILTER: HistoryFilter = { player: 'ALL', queue: 'ALL', result: 'ALL', champion: 'ALL' };
/** 'LOCAL' = partidas sin dueño conocido (cliente local anterior a conocer su puuid). */
export const LOCAL_PLAYER = 'LOCAL';

export function queueGroupOf(queueId: number | null): Exclude<QueueFilter, 'ALL'> {
  switch (queueId) { case 420: return 'SOLO'; case 440: return 'FLEX'; case 400: case 430: case 490: return 'NORMAL'; case 700: return 'CLASH'; default: return 'OTHER'; }
}

export function filterHistory(entries: HistoryEntry[], f: HistoryFilter): HistoryEntry[] {
  return entries.filter((e) =>
    (f.player === 'ALL' || (f.player === LOCAL_PLAYER ? !e.puuid : e.puuid === f.player))
    && (f.queue === 'ALL' || queueGroupOf(e.queueId) === f.queue)
    && (f.result === 'ALL' || (f.result === 'WIN') === e.win)
    && (f.champion === 'ALL' || e.championId === f.champion));
}

// ---------- Persistencia (inyectable para tests) ----------
export interface KeyValueStore { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const HISTORY_KEY = 'dm_match_history_v1';

export function loadHistory(store: KeyValueStore | null = defaultStore()): HistoryEntry[] {
  if (!store) return [];
  try {
    const raw = store.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((e) => e && typeof e.matchId === 'string' && typeof e.ts === 'number') : [];
  } catch { return []; }
}

export function saveHistory(entries: HistoryEntry[], store: KeyValueStore | null = defaultStore()): boolean {
  if (!store) return false;
  try { store.setItem(HISTORY_KEY, JSON.stringify(entries)); return true; } catch { return false; }
}

/** Guarda (fusionando) y devuelve la lista resultante. */
export function recordEntries(incoming: HistoryEntry[], store: KeyValueStore | null = defaultStore()): HistoryEntry[] {
  const merged = mergeHistory(loadHistory(store), incoming);
  saveHistory(merged, store);
  return merged;
}

function defaultStore(): KeyValueStore | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}
