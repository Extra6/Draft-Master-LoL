/** Derivaciones puras del detalle de partida (sin React): rival de línea, series, compras, feed de eventos, duelos. */
import type { MatchDetail, MatchDetailPlayer, MatchDetailPurchase } from '../matchDetailTypes';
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
export type FeedTag = 'DUEL' | 'GANK' | 'TEAMFIGHT' | 'PICK';
export interface FeedItem {
  sec: number; kind: FeedKind; tag?: FeedTag; killerId?: number; victimId?: number; assistingIds?: number[];
  mine: boolean; text: string; /** Resumen del análisis de muerte, si existe. */ analysis?: string; towerLost?: boolean; elite?: string; team?: 100 | 200;
}

/** Clasifica una kill: duelo (sin asistencias), pelea de equipos (≥3 kills en 20 s) o gank/pick (resto). */
export function classifyKill(ev: { timestampMs: number; assistingIds: number[] }, all: Array<{ timestampMs: number }>): FeedTag {
  if (ev.assistingIds.length === 0) return 'DUEL';
  const near = all.filter((k) => Math.abs(k.timestampMs - ev.timestampMs) <= 20_000).length;
  if (near >= 3) return 'TEAMFIGHT';
  return ev.assistingIds.length >= 2 ? 'GANK' : 'PICK';
}

export function buildFeed(match: PostGameMatchInput, analysis: PostGameAnalysis | null, myId: number): FeedItem[] {
  const out: FeedItem[] = [];
  const kills = match.detail?.kills ?? (match.timeline?.events ?? []).filter((e): e is Extract<PostGameTimelineEvent, { type: 'CHAMPION_KILL' }> => e.type === 'CHAMPION_KILL').map((e) => ({ timestampMs: e.timestampMs, killerId: e.killerId, victimId: e.victimId, assistingIds: e.assistingIds }));
  const myTeam = match.participants.find((p) => p.participantId === myId)?.teamId;
  const teamOf = (id: number) => match.participants.find((p) => p.participantId === id)?.teamId;
  for (const k of kills) {
    const mineKill = k.killerId === myId; const mineDeath = k.victimId === myId; const mineAssist = k.assistingIds.includes(myId);
    const tag = classifyKill(k, kills);
    const sec = Math.round(k.timestampMs / 1000);
    const death = mineDeath ? analysis?.deaths.events.find((d) => Math.abs(d.timestampSec - sec) <= 2) : undefined;
    out.push({
      sec, kind: mineDeath ? 'DEATH' : mineKill ? 'KILL' : mineAssist ? 'ASSIST' : 'OTHER_KILL', tag, killerId: k.killerId, victimId: k.victimId, assistingIds: k.assistingIds,
      mine: mineKill || mineDeath || mineAssist, text: '', analysis: death?.summary, team: teamOf(k.killerId),
    });
  }
  for (const e of match.timeline?.events ?? []) {
    if (e.type === 'BUILDING_KILL' && e.buildingType === 'TOWER_BUILDING') out.push({ sec: Math.round(e.timestampMs / 1000), kind: 'TOWER', mine: e.killerTeamId === myTeam, towerLost: e.lostTeamId === myTeam, team: e.killerTeamId, text: `${e.laneType ?? ''} ${e.towerType ?? ''}`.trim() });
    if (e.type === 'ELITE_MONSTER_KILL') out.push({ sec: Math.round(e.timestampMs / 1000), kind: 'ELITE', mine: e.killerTeamId === myTeam, team: e.killerTeamId ?? undefined, elite: e.monsterType, text: e.monsterType });
  }
  return out.sort((a, b) => a.sec - b.sec);
}

/** Duelos 1v1 en los que participé (sin asistencias), con resultado. */
export function myDuels(feed: FeedItem[], myId: number): Array<{ sec: number; won: boolean; otherId: number }> {
  return feed.filter((f) => f.tag === 'DUEL' && (f.killerId === myId || f.victimId === myId))
    .map((f) => ({ sec: f.sec, won: f.killerId === myId, otherId: (f.killerId === myId ? f.victimId : f.killerId) as number }));
}

export const fmtClock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
