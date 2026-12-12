/** Derivaciones puras del detalle de partida (sin React): rival de línea, series, compras, feed de eventos, duelos. */
import type { MatchDetail, MatchDetailPlayer, MatchDetailPurchase } from '../matchDetailTypes';
import { mapPlace, type MapPlace } from './matchComps';
import type { PostGameAnalysis, PostGameMatchInput, PostGameTimelineEvent } from '../postGame';

export const laneOpponent = (d: MatchDetail, myId: number): MatchDetailPlayer | null => {
  const me = d.players.find((p) => p.participantId === myId);
  if (!me || !me.role) return null;
  return d.players.find((p) => p.teamId !== me.teamId && p.role === me.role) ?? null;
};

const seriesOf = (d: MatchDetail, pid: number) => d.series.find((s) => s.participantId === pid);

/** Diferencia a − b por minuto de una métrica de las series. */
export function seriesDiff(d: MatchDetail, a: number, b: number, key: 'gold' | 'xp' | 'cs'): number[] {
  const sa = seriesOf(d, a)?.[key] ?? []; const sb = seriesOf(d, b)?.[key] ?? [];
  const n = Math.min(sa.length, sb.length);
  return Array.from({ length: n }, (_, i) => (sa[i] ?? 0) - (sb[i] ?? 0));
}

/** Oro del equipo `team` menos el del rival, por minuto. */
export function teamGoldDiff(d: MatchDetail, team: 100 | 200): number[] {
  const sum = (t: number) => {
    const ss = d.series.filter((s) => d.players.find((p) => p.participantId === s.participantId)?.teamId === t);
    const n = Math.max(0, ...ss.map((s) => s.gold.length));
    return Array.from({ length: n }, (_, i) => ss.reduce((a, s) => a + (s.gold[i] ?? 0), 0));
  };
  const a = sum(team); const b = sum(team === 100 ? 200 : 100);
  return a.map((v, i) => v - (b[i] ?? 0));
}

export interface PurchaseGroup { minute: number; items: Array<{ itemId: number; sold: boolean }> }
/** Agrupa las compras de un jugador por minuto de juego (como la barra de build de OP.GG). */
export function groupPurchases(purchases: MatchDetailPurchase[], pid: number): PurchaseGroup[] {
  const groups = new Map<number, PurchaseGroup>();
  for (const p of purchases.filter((x) => x.participantId === pid && x.itemId > 0).sort((a, b) => a.timestampMs - b.timestampMs)) {
    const minute = Math.floor(p.timestampMs / 60_000);
    const g = groups.get(minute) ?? { minute, items: [] }; g.items.push({ itemId: p.itemId, sold: !!p.sold }); groups.set(minute, g);
  }
  return [...groups.values()].sort((a, b) => a.minute - b.minute);
}

/** Oro gastado en ítems visibles al final (para ranking de "valor de build"): no hay precios aquí, así que se usa el oro ganado. */
export type FeedKind = 'KILL' | 'DEATH' | 'ASSIST' | 'OTHER_KILL' | 'TOWER' | 'ELITE';
export type FeedTag = 'DUEL' | 'GANK' | 'TEAMFIGHT' | 'NUMBERS';
export interface FeedItem {
  sec: number; kind: FeedKind; tag?: FeedTag; killerId?: number; victimId?: number; assistingIds?: number[];
  mine: boolean; text: string; towerLost?: boolean; elite?: string; team?: 100 | 200;
  /** Solo en mis muertes: datos del análisis (sin texto libre contradictorio con la etiqueta). */
  /** Zona del mapa donde murió la víctima respecto a MI lado. */
  zone?: MapPlace;
  death?: { attackers: number; traded: boolean; consequences: string[]; ctx: DeathContext };
}

/** Contexto de una muerte mía, derivado SOLO de las kills (quién, cuántos, si tu equipo respondió y dónde). */
export type DeathKind = 'TRADED' | 'FIGHT' | 'GANK' | 'OUTNUMBERED' | 'DUEL';
export interface DeathContext {
  kind: DeathKind; attackers: number; attackerIds: number[]; jungleId?: number;
  /** Kill de mi equipo cerca de la muerte (antes = respondieron tras tu kill; después = te vengaron). */
  tradedFor?: { sec: number; victimId: number; before: boolean; mine: boolean };
}
type KillLike = { timestampMs: number; killerId: number; victimId: number; assistingIds: number[] };
export function deathContext(detail: MatchDetail | null | undefined, kill: KillLike, all: KillLike[], myId: number): DeathContext {
  const pl = (id: number) => detail?.players.find((p) => p.participantId === id);
  const myTeam = pl(myId)?.teamId;
  const attackerIds = [kill.killerId, ...kill.assistingIds];
  const jungleId = attackerIds.find((id) => pl(id)?.role === 'JUNGLE');
  const near = all.filter((k) => Math.abs(k.timestampMs - kill.timestampMs) <= 20_000).length;
  const answers = all.filter((k) => k !== kill && k.victimId !== myId && pl(k.killerId)?.teamId === myTeam && k.timestampMs >= kill.timestampMs - 12_000 && k.timestampMs <= kill.timestampMs + 15_000)
    .sort((a, b) => Math.abs(a.timestampMs - kill.timestampMs) - Math.abs(b.timestampMs - kill.timestampMs))[0];
  const tradedFor = answers ? { sec: Math.round(answers.timestampMs / 1000), victimId: answers.victimId, before: answers.timestampMs < kill.timestampMs, mine: answers.killerId === myId || answers.assistingIds.includes(myId) } : undefined;
  const base = { attackers: attackerIds.length, attackerIds, jungleId, tradedFor };
  if (near >= 3) return { kind: 'FIGHT', ...base };
  if (tradedFor) return { kind: 'TRADED', ...base };
  if (attackerIds.length >= 3) return { kind: 'OUTNUMBERED', ...base };
  if (jungleId !== undefined && attackerIds.length >= 2) return { kind: 'GANK', ...base };
  if (attackerIds.length === 1) return { kind: 'DUEL', ...base };
  return { kind: 'OUTNUMBERED', ...base };
}

/** Pelea agrupada: kills encadenadas (≤20 s entre sí) que se muestran como una sola fila desplegable. */
export interface FightGroup { kind: 'FIGHT'; sec: number; endSec: number; items: FeedItem[]; forMe: number; againstMe: number; mine: boolean }
export type FeedRow = FeedItem | FightGroup;
export function groupFights(feed: FeedItem[], myTeam: number | undefined, teamOfPlayer: (id?: number) => number | undefined): FeedRow[] {
  const out: FeedRow[] = []; let cur: FightGroup | null = null; let last = -1e9;
  const flush = () => { if (cur) { if (cur.items.length >= 3) out.push(cur); else out.push(...cur.items); cur = null; } };
  for (const f of feed) {
    const isKill = f.kind === 'KILL' || f.kind === 'DEATH' || f.kind === 'ASSIST' || f.kind === 'OTHER_KILL';
    if (isKill && f.tag === 'TEAMFIGHT') {
      if (cur && f.sec - last > 20) flush();
      if (!cur) cur = { kind: 'FIGHT', sec: f.sec, endSec: f.sec, items: [], forMe: 0, againstMe: 0, mine: false };
      cur.items.push(f); cur.endSec = f.sec; cur.mine = cur.mine || f.mine; last = f.sec;
      if (teamOfPlayer(f.killerId) === myTeam) cur.forMe++; else cur.againstMe++;
      continue;
    }
    if (cur && f.sec - last > 20) flush();
    if (!isKill && cur) { out.push(f); continue; }
    out.push(f);
  }
  flush();
  return out.sort((a, b) => a.sec - b.sec);
}

/**
 * Clasifica una kill con reglas explícitas (se muestran en la leyenda de la UI):
 * - TEAMFIGHT: 3+ kills dentro de 20 s.
 * - DUEL: nadie más participó en la kill (sin asistencias) y no hubo otras kills cerca.
 * - GANK: el lado que mata incluye a su jungla y la víctima no es jungla (emboscada de jungla).
 * - NUMBERS: 2+ participantes del lado que mata sin ser pelea ni gank (superioridad numérica).
 * No se infiere "pick" ni aislamiento porque la API no da la posición de los aliados.
 */
export function classifyKill(
  ev: { timestampMs: number; killerId?: number; victimId?: number; assistingIds: number[] },
  all: Array<{ timestampMs: number }>,
  roleOf: (id?: number) => string | null | undefined = () => null,
): FeedTag {
  const near = all.filter((k) => Math.abs(k.timestampMs - ev.timestampMs) <= 20_000).length;
  if (near >= 3) return 'TEAMFIGHT';
  if (ev.assistingIds.length === 0) return 'DUEL';
  const side = [ev.killerId, ...ev.assistingIds];
  if (side.some((id) => roleOf(id) === 'JUNGLE') && roleOf(ev.victimId) !== 'JUNGLE') return 'GANK';
  return 'NUMBERS';
}

export function buildFeed(match: PostGameMatchInput, analysis: PostGameAnalysis | null, myId: number): FeedItem[] {
  const out: FeedItem[] = [];
  const kills = match.detail?.kills ?? (match.timeline?.events ?? []).filter((e): e is Extract<PostGameTimelineEvent, { type: 'CHAMPION_KILL' }> => e.type === 'CHAMPION_KILL').map((e) => ({ timestampMs: e.timestampMs, killerId: e.killerId, victimId: e.victimId, assistingIds: e.assistingIds }));
  const myTeam = match.participants.find((p) => p.participantId === myId)?.teamId;
  const teamOf = (id: number) => match.participants.find((p) => p.participantId === id)?.teamId;
  for (const k of kills) {
    const mineKill = k.killerId === myId; const mineDeath = k.victimId === myId; const mineAssist = k.assistingIds.includes(myId);
    const tag = classifyKill(k, kills, (id) => match.detail?.players.find((p) => p.participantId === id)?.role);
    const sec = Math.round(k.timestampMs / 1000);
    const d = mineDeath ? analysis?.deaths.events.find((x) => Math.abs(x.timestampSec - sec) <= 2) : undefined;
    const ctx = mineDeath ? deathContext(match.detail, k, kills, myId) : undefined;
    out.push({
      sec, kind: mineDeath ? 'DEATH' : mineKill ? 'KILL' : mineAssist ? 'ASSIST' : 'OTHER_KILL', tag, killerId: k.killerId, victimId: k.victimId, assistingIds: k.assistingIds,
      mine: mineKill || mineDeath || mineAssist, text: '', team: teamOf(k.killerId),
      zone: (() => { const kk = k as { x?: number; y?: number }; return kk.x !== undefined && kk.y !== undefined && myTeam ? mapPlace(kk.x, kk.y, myTeam) : undefined; })(),
      death: ctx ? { attackers: ctx.attackers, traded: !!ctx.tradedFor, consequences: d ? d.consequences.map((c) => c.label) : [], ctx } : undefined,
    });
  }
  for (const e of match.timeline?.events ?? []) {
    if (e.type === 'BUILDING_KILL' && e.buildingType === 'TOWER_BUILDING') out.push({ sec: Math.round(e.timestampMs / 1000), kind: 'TOWER', mine: e.killerTeamId === myTeam, towerLost: e.lostTeamId === myTeam, team: e.killerTeamId, text: `${e.laneType ?? ''} ${e.towerType ?? ''}`.trim() });
    if (e.type === 'ELITE_MONSTER_KILL') out.push({ sec: Math.round(e.timestampMs / 1000), kind: 'ELITE', mine: e.killerTeamId === myTeam, team: e.killerTeamId ?? undefined, elite: e.monsterType, text: e.monsterType });
  }
  return out.sort((a, b) => a.sec - b.sec);
}

export interface DuelInfo { sec: number; won: boolean; otherId: number; zone?: MapPlace; lvlMe?: number; lvlOther?: number; goldDiff?: number }
/** Duelos 1v1 en los que participé (sin asistencias), con resultado y la ventaja (nivel/oro) que había en ese minuto. */
export function myDuels(feed: FeedItem[], myId: number, detail?: MatchDetail | null): DuelInfo[] {
  return feed.filter((f) => f.tag === 'DUEL' && (f.killerId === myId || f.victimId === myId)).map((f) => {
    const otherId = (f.killerId === myId ? f.victimId : f.killerId) as number;
    const at = (pid: number, key: 'gold' | 'level') => { const a = detail?.series.find((x) => x.participantId === pid)?.[key]; return a ? a[Math.min(a.length - 1, Math.floor(f.sec / 60))] : undefined; };
    const gm = at(myId, 'gold'); const go = at(otherId, 'gold');
    return { sec: f.sec, won: f.killerId === myId, otherId, zone: f.zone, lvlMe: at(myId, 'level'), lvlOther: at(otherId, 'level'), goldDiff: gm !== undefined && go !== undefined ? gm - go : undefined };
  });
}

export const fmtClock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
