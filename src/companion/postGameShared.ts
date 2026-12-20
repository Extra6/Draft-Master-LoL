/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Utilidades compartidas del análisis post-partida (tiempos, fases, frames).
 */
import type { GamePhaseId, PostGameFrameParticipant, PostGameTimelineFrame, EliteMonsterKind } from './postGameTypes';

export function formatMatchTime(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export function signed(n: number): string {
  const r = Math.round(n);
  return r >= 0 ? `+${r.toLocaleString('en-US')}` : `${r.toLocaleString('en-US')}`;
}

export function phaseForSec(sec: number): GamePhaseId {
  if (sec < 14 * 60) return 'EARLY';
  if (sec < 25 * 60) return 'MID';
  return 'LATE';
}

export function frameAtOrNearMinute(frames: PostGameTimelineFrame[], targetMinute: number): PostGameTimelineFrame | null {
  if (!frames.length) return null;
  let best: PostGameTimelineFrame | null = null;
  let bestDist = Infinity;
  for (const f of frames) {
    const dist = Math.abs(f.timestampMs - targetMinute * 60_000);
    if (dist < bestDist) {
      bestDist = dist;
      best = f;
    }
  }
  return bestDist <= 75_000 ? best : null;
}

export function frameAtSec(frames: PostGameTimelineFrame[], sec: number): PostGameTimelineFrame | null {
  if (!frames.length) return null;
  const targetMs = sec * 1000;
  let best = frames[0];
  let bestDist = Math.abs(best.timestampMs - targetMs);
  for (const f of frames) {
    const d = Math.abs(f.timestampMs - targetMs);
    if (d < bestDist) {
      bestDist = d;
      best = f;
    }
  }
  return best;
}

export function csInFrame(pf: PostGameFrameParticipant | undefined): number {
  if (!pf) return 0;
  return pf.minionsKilled + pf.jungleMinionsKilled;
}

export function teamGoldInFrame(frame: PostGameTimelineFrame, teamIds: number[]): number {
  let sum = 0;
  for (const pid of teamIds) sum += frame.participants[pid]?.totalGold ?? 0;
  return sum;
}

export function monsterLabelEs(kind: EliteMonsterKind): string {
  switch (kind) {
    case 'DRAGON': return 'Dragón';
    case 'BARON_NASHOR': return 'Barón Nashor';
    case 'RIFTHERALD': return 'Heraldo';
    case 'HORDE': return 'Larvas del Vacío';
    case 'ATAKHAN': return 'Atakhan';
    default: return 'objetivo épico';
  }
}

export function estimateRespawnWindowSec(level: number, minute: number): number {
  const base = 10 + Math.max(1, level) * 2.5 + (minute > 15 ? (minute - 15) * 1.35 : 0);
  return Math.max(14, Math.min(68, Math.round(base)));
}

// ---------- Cálculos por dimensión ----------
