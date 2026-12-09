/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Extracción, ordenación y filtrado puros de momentos clave para la revisión de VOD.
 * Fuentes reales del contrato PostGameMatchInput / MatchDetail:
 *  - match.detail.kills (y fallback a match.timeline.events CHAMPION_KILL)
 *  - match.timeline.events (BUILDING_KILL, ELITE_MONSTER_KILL)
 *  - match.detail.purchases (ítems grandes filtrados contra catálogo oficial)
 *  - analyzePostGame(match).deaths.events y topCostlyDeaths (impacto de cada muerte)
 *  - Notas del usuario (`VodNote[]`) y momentos compactos si no hay detalle completo.
 */
import type { HistoryEntry } from '../companion/historyStore';
import {
  analyzePostGame,
  type AnalyzedDeath,
  type EliteMonsterKind,
  type PostGameAnalysis,
  type PostGameMatchInput,
  type PostGameTimelineEvent,
} from '../companion/postGame';
import { parseTimestamp, type NoteTag, type VodNote } from './vodReview';

export type VodMomentKind =
  | 'KILL'
  | 'DEATH'
  | 'COSTLY_DEATH'
  | 'ASSIST'
  | 'TOWER'
  | 'ELITE'
  | 'PURCHASE'
  | 'MISTAKE'
  | 'NOTE';

export type VodMomentFilter = 'ALL' | 'DEATHS' | 'KILLS' | 'OBJECTIVES' | 'ITEMS' | 'NOTES';

export interface VodItemMeta {
  name: string;
  goldTotal: number;
  into?: string[];
}

export interface VodMoment {
  id: string;
  sec: number;
  kind: VodMomentKind;
  costly?: boolean;
  /** Campeón principal de la tarjeta (para icono). */
  championName?: string;
  /** Quien ejecuta la acción (asesino, comprador, autor objetivo). */
  actorChamp?: string;
  /** Víctima en kills/muertes/asistencias. */
  targetChamp?: string;
  /** Campeones que asistieron. */
  assistingChamps?: string[];
  allyTeam?: boolean;
  eliteKind?: EliteMonsterKind;
  laneType?: string;
  towerType?: string;
  towerLost?: boolean;
  itemId?: number;
  itemName?: string;
  /** Texto de impacto desde analyzePostGame(match).deaths.events. */
  impactText?: string;
  /** Datos estructurados de la muerte para armar el texto en el idioma de la interfaz. */
  death?: { context: string; attackers: number; traded: boolean; consequences: { kind: string; delaySec: number; monster?: string; inhibitor?: boolean; gold?: number }[] };
  /** Etiqueta textual limpia (para notas y accesibilidad). */
  label: string;
  noteId?: string;
  tag?: NoteTag;
}

const KIND_ORDER: Record<VodMomentKind, number> = {
  COSTLY_DEATH: 0,
  DEATH: 1,
  KILL: 2,
  ASSIST: 3,
  ELITE: 4,
  TOWER: 5,
  PURCHASE: 6,
  MISTAKE: 7,
  NOTE: 8,
};

export const MAJOR_ITEM_MIN_GOLD = 2200;

export function isMajorItem(meta: VodItemMeta | undefined): boolean {
  if (!meta) return false;
  if (meta.goldTotal >= MAJOR_ITEM_MIN_GOLD) return true;
  return meta.goldTotal >= 1800 && (meta.into?.length ?? 0) === 0;
}

function matchDeathAnalysis(
  deaths: AnalyzedDeath[],
  sec: number,
  deathOrd: number,
  usedIndexes: Set<number>,
): AnalyzedDeath | undefined {
  const byTime = deaths.find(
    (d) => !usedIndexes.has(d.index) && Math.abs(d.timestampSec - sec) <= 2,
  );
  if (byTime) {
    usedIndexes.add(byTime.index);
    return byTime;
  }
  const byOrd = deaths[deathOrd];
  if (byOrd && !usedIndexes.has(byOrd.index)) {
    usedIndexes.add(byOrd.index);
    return byOrd;
  }
  return undefined;
}

export interface ExtractVodMomentsOptions {
  entry: HistoryEntry | null | undefined;
  match: PostGameMatchInput | null;
  notes: VodNote[];
  items?: ReadonlyMap<number, VodItemMeta> | null;
  analysis?: PostGameAnalysis | null;
}

export function extractVodMoments({
  entry,
  match,
  notes,
  items,
  analysis: providedAnalysis,
}: ExtractVodMomentsOptions): VodMoment[] {
  const out: VodMoment[] = [];

  if (match) {
    const analysis = providedAnalysis ?? analyzePostGame(match);
    const myId = match.myParticipantId;
    const detailPlayers = match.detail?.players ?? [];
    const partById = new Map<number, { championName: string; teamId: 100 | 200 }>();
    for (const p of match.participants) {
      const dp = detailPlayers.find((x) => x.participantId === p.participantId);
      const championName = dp?.championName || p.championId || '';
      partById.set(p.participantId, { championName, teamId: p.teamId });
    }
    for (const dp of detailPlayers) {
      if (!partById.has(dp.participantId)) {
        partById.set(dp.participantId, { championName: dp.championName, teamId: dp.teamId });
      }
    }
    const myTeam = partById.get(myId)?.teamId;
    const champOf = (pid: number) => partById.get(pid)?.championName || undefined;

    const kills =
      match.detail?.kills ??
      (match.timeline?.events ?? [])
        .filter((e): e is Extract<PostGameTimelineEvent, { type: 'CHAMPION_KILL' }> => e.type === 'CHAMPION_KILL')
        .map((e) => ({
          timestampMs: e.timestampMs,
          killerId: e.killerId,
          victimId: e.victimId,
          assistingIds: e.assistingIds,
        }));

    const costlySet = new Set(analysis.deaths.topCostlyDeaths.map((d) => d.index));
    const deathEvents = analysis.deaths.events;
    const usedDeathIdx = new Set<number>();
    let deathOrd = 0;

    kills.forEach((k, idx) => {
      const sec = Math.max(0, Math.round(k.timestampMs / 1000));
      const killerChamp = champOf(k.killerId);
      const victimChamp = champOf(k.victimId);
      const assistingChamps = k.assistingIds.map((id) => champOf(id)).filter((n): n is string => Boolean(n));

      if (k.victimId === myId) {
        const deathEv = matchDeathAnalysis(deathEvents, sec, deathOrd, usedDeathIdx);
        deathOrd += 1;
        const isCostly = Boolean(
          deathEv &&
            (costlySet.has(deathEv.index) ||
              deathEv.impactLevel === 'CRITICAL' ||
              deathEv.impactLevel === 'HIGH' ||
              deathEv.consequences.some((c) => c.kind === 'ELITE_LOST' || c.kind === 'TOWER_LOST')),
        );
        out.push({
          id: `death-${idx}-${sec}`,
          sec,
          kind: isCostly ? 'COSTLY_DEATH' : 'DEATH',
          costly: isCostly,
          championName: victimChamp ?? entry?.championId ?? undefined,
          actorChamp: killerChamp,
          targetChamp: victimChamp,
          assistingChamps,
          allyTeam: false,
          impactText: deathEv?.summary,
          death: deathEv ? { context: deathEv.context, attackers: deathEv.attackersCount, traded: deathEv.traded, consequences: deathEv.consequences.map((c) => ({ kind: c.kind, delaySec: c.delaySec, monster: c.monster, inhibitor: c.inhibitor })) } : undefined,
          label: deathEv?.summary ?? `${killerChamp ?? '?'} -> ${victimChamp ?? '?'}`,
        });
      } else if (k.killerId === myId) {
        out.push({
          id: `kill-${idx}-${sec}`,
          sec,
          kind: 'KILL',
          championName: killerChamp ?? entry?.championId ?? undefined,
          actorChamp: killerChamp,
          targetChamp: victimChamp,
          assistingChamps,
          allyTeam: true,
          label: `${killerChamp ?? '?'} -> ${victimChamp ?? '?'}`,
        });
      } else if (k.assistingIds.includes(myId)) {
        out.push({
          id: `assist-${idx}-${sec}`,
          sec,
          kind: 'ASSIST',
          championName: killerChamp ?? entry?.championId ?? undefined,
          actorChamp: killerChamp,
          targetChamp: victimChamp,
          assistingChamps,
          allyTeam: true,
          label: `${killerChamp ?? '?'} -> ${victimChamp ?? '?'}`,
        });
      }
    });

    (match.timeline?.events ?? []).forEach((ev, idx) => {
      const sec = Math.max(0, Math.round(ev.timestampMs / 1000));
      if (ev.type === 'BUILDING_KILL' && ev.buildingType === 'TOWER_BUILDING') {
        const actorChamp = ev.killerId > 0 ? champOf(ev.killerId) : undefined;
        const assistingChamps = ev.assistingIds.map((id) => champOf(id)).filter((n): n is string => Boolean(n));
        out.push({
          id: `tower-${idx}-${sec}`,
          sec,
          kind: 'TOWER',
          championName: actorChamp ?? entry?.championId ?? undefined,
          actorChamp,
          assistingChamps,
          allyTeam: myTeam !== undefined ? ev.killerTeamId === myTeam : undefined,
          towerLost: myTeam !== undefined ? ev.lostTeamId === myTeam : undefined,
          laneType: ev.laneType,
          towerType: ev.towerType,
          label: `${ev.laneType ?? ''} ${ev.towerType ?? ''}`.trim() || 'TOWER',
        });
      } else if (ev.type === 'ELITE_MONSTER_KILL') {
        const actorChamp = ev.killerId > 0 ? champOf(ev.killerId) : undefined;
        const assistingChamps = ev.assistingIds.map((id) => champOf(id)).filter((n): n is string => Boolean(n));
        out.push({
          id: `elite-${idx}-${sec}`,
          sec,
          kind: 'ELITE',
          championName: actorChamp ?? entry?.championId ?? undefined,
          actorChamp,
          assistingChamps,
          allyTeam: myTeam !== undefined && ev.killerTeamId !== null ? ev.killerTeamId === myTeam : undefined,
          eliteKind: ev.monsterType,
          label: ev.monsterType,
        });
      }
    });

    if (items && match.detail?.purchases) {
      const meChamp = champOf(myId) ?? entry?.championId ?? undefined;
      match.detail.purchases.forEach((p, idx) => {
        if (p.participantId !== myId || p.sold || p.itemId <= 0) return;
        const meta = items.get(p.itemId);
        if (!isMajorItem(meta)) return;
        const sec = Math.max(0, Math.round(p.timestampMs / 1000));
        out.push({
          id: `item-${idx}-${p.itemId}-${sec}`,
          sec,
          kind: 'PURCHASE',
          championName: meChamp,
          actorChamp: meChamp,
          allyTeam: true,
          itemId: p.itemId,
          itemName: meta!.name,
          label: meta!.name,
        });
      });
    }
  } else if (entry?.analysis) {
    // Fallback sin detalle completo (partidas LCU sin Match-V5): muertes y errores del análisis compacto.
    const seen = new Set<number>();
    entry.analysis.moments.forEach((m, idx) => {
      if (m.kind !== 'DEATH' && m.kind !== 'COSTLY_DEATH') return;
      const sec = Math.max(0, Math.round(m.sec));
      seen.add(sec);
      out.push({
        id: `compact-death-${idx}-${sec}`,
        sec,
        kind: m.kind,
        costly: m.kind === 'COSTLY_DEATH',
        championName: entry.championId ?? undefined,
        targetChamp: entry.championId ?? undefined,
        allyTeam: false,
        impactText: m.label,
        label: m.label,
      });
    });
    entry.analysis.mistakes.forEach((mk, idx) => {
      const sec = mk.timestampLabel ? parseTimestamp(mk.timestampLabel) : null;
      if (sec === null || seen.has(sec)) return;
      out.push({
        id: `compact-mistake-${idx}-${sec}`,
        sec,
        kind: 'MISTAKE',
        championName: entry.championId ?? undefined,
        allyTeam: false,
        label: `${mk.title}: ${mk.detail}`,
      });
    });
  }

  for (const n of notes) {
    out.push({
      id: `note-${n.id}`,
      sec: Math.max(0, Math.round(n.sec)),
      kind: 'NOTE',
      championName: entry?.championId ?? undefined,
      label: n.text,
      noteId: n.id,
      tag: n.tag,
    });
  }

  return sortVodMoments(out);
}

export function sortVodMoments(moments: VodMoment[]): VodMoment[] {
  return [...moments].sort(
    (a, b) => a.sec - b.sec || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.id.localeCompare(b.id),
  );
}

export function matchesVodFilter(m: VodMoment, filter: VodMomentFilter): boolean {
  switch (filter) {
    case 'ALL':
      return true;
    case 'DEATHS':
      return m.kind === 'DEATH' || m.kind === 'COSTLY_DEATH' || m.kind === 'MISTAKE';
    case 'KILLS':
      return m.kind === 'KILL' || m.kind === 'ASSIST';
    case 'OBJECTIVES':
      return m.kind === 'TOWER' || m.kind === 'ELITE';
    case 'ITEMS':
      return m.kind === 'PURCHASE';
    case 'NOTES':
      return m.kind === 'NOTE';
  }
}

export function filterVodMoments(moments: VodMoment[], filter: VodMomentFilter): VodMoment[] {
  return moments.filter((m) => matchesVodFilter(m, filter));
}

export function countVodFilters(moments: VodMoment[]): Record<VodMomentFilter, number> {
  const counts: Record<VodMomentFilter, number> = {
    ALL: moments.length,
    DEATHS: 0,
    KILLS: 0,
    OBJECTIVES: 0,
    ITEMS: 0,
    NOTES: 0,
  };
  for (const m of moments) {
    if (matchesVodFilter(m, 'DEATHS')) counts.DEATHS += 1;
    if (matchesVodFilter(m, 'KILLS')) counts.KILLS += 1;
    if (matchesVodFilter(m, 'OBJECTIVES')) counts.OBJECTIVES += 1;
    if (matchesVodFilter(m, 'ITEMS')) counts.ITEMS += 1;
    if (matchesVodFilter(m, 'NOTES')) counts.NOTES += 1;
  }
  return counts;
}

/** Devuelve el momento anterior/siguiente respecto al momento activo o tiempo actual (para atajos `,` y `.`). */
export function adjacentVodMoment(
  moments: VodMoment[],
  currentSec: number,
  direction: -1 | 1,
  activeId?: string | null,
): VodMoment | null {
  if (moments.length === 0) return null;
  if (activeId) {
    const idx = moments.findIndex((m) => m.id === activeId);
    if (idx !== -1) {
      const next = idx + direction;
      if (next >= 0 && next < moments.length) return moments[next];
      return moments[idx];
    }
  }
  if (direction === 1) {
    return moments.find((m) => m.sec > currentSec) ?? moments[0];
  }
  const prev = [...moments].reverse().find((m) => m.sec < currentSec);
  return prev ?? moments[moments.length - 1];
}
