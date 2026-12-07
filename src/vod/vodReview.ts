/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Revisión de VOD: no "mira" el video; toma los momentos que el análisis de la partida ya detectó
 * (muertes, errores con marca de tiempo) y deja marcarlos y anotar sobre tu grabación local.
 * Funciones puras + notas persistidas.
 */
import type { HistoryEntry } from '../companion/historyStore';

export type NoteTag = 'DEATH' | 'OBJECTIVE' | 'WAVE' | 'VISION' | 'MACRO' | 'MECHANICS' | 'OTHER';
export const NOTE_TAGS: NoteTag[] = ['DEATH', 'OBJECTIVE', 'WAVE', 'VISION', 'MACRO', 'MECHANICS', 'OTHER'];

export interface VodNote { id: string; sec: number; tag: NoteTag; text: string }
export interface ReviewPoint { sec: number; label: string; kind: 'DEATH' | 'COSTLY_DEATH' | 'MISTAKE' | 'NOTE'; auto: boolean; noteId?: string; tag?: NoteTag }

/** "12:30", "1:02:03" o "750" → segundos. null si no es válido. */
export function parseTimestamp(input: string): number | null {
  const s = (input || '').trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) return Number(s);
  const m = /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/.exec(s);
  if (!m) return null;
  return (m[1] ? Number(m[1]) * 3600 : 0) + Number(m[2]) * 60 + Number(m[3]);
}

export function formatTimestamp(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(r).padStart(2, '0')}`;
}

/** Tiempo de video para un instante de partida: la grabación suele empezar antes (o después) del 0:00 de juego. */
export const videoTimeFor = (gameSec: number, offsetSec: number): number => Math.max(0, gameSec + offsetSec);

export function reviewPoints(entry: HistoryEntry | null | undefined, notes: VodNote[]): ReviewPoint[] {
  const pts: ReviewPoint[] = [];
  const seen = new Set<number>();
  for (const m of entry?.analysis?.moments ?? []) {
    if (m.kind !== 'DEATH' && m.kind !== 'COSTLY_DEATH') continue;
    pts.push({ sec: m.sec, label: m.label, kind: m.kind, auto: true });
    seen.add(Math.round(m.sec));
  }
  for (const mk of entry?.analysis?.mistakes ?? []) {
    const sec = mk.timestampLabel ? parseTimestamp(mk.timestampLabel) : null;
    if (sec === null || seen.has(sec)) continue;
    pts.push({ sec, label: `${mk.title}: ${mk.detail}`, kind: 'MISTAKE', auto: true });
  }
  for (const n of notes) pts.push({ sec: n.sec, label: n.text, kind: 'NOTE', auto: false, noteId: n.id, tag: n.tag });
  return pts.sort((a, b) => a.sec - b.sec || Number(a.auto) - Number(b.auto));
}

export function addNote(notes: VodNote[], sec: number, tag: NoteTag, text: string, id = `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`): VodNote[] {
  const clean = text.trim().slice(0, 400);
  if (!clean || !Number.isFinite(sec) || sec < 0) return notes;
  return [...notes, { id, sec: Math.round(sec), tag, text: clean }].sort((a, b) => a.sec - b.sec);
}
export const removeNote = (notes: VodNote[], id: string): VodNote[] => notes.filter((n) => n.id !== id);

export const NOTES_KEY = 'dm_vod_notes_v1';
type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const ls = (): Store | null => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } };

export function loadNotes(matchId: string, store: Store | null = ls()): VodNote[] {
  try {
    const all = JSON.parse(store?.getItem(NOTES_KEY) ?? '{}') as Record<string, VodNote[]>;
    const list = all?.[matchId];
    return Array.isArray(list) ? list.filter((n) => n && typeof n.id === 'string' && typeof n.sec === 'number' && typeof n.text === 'string') : [];
  } catch { return []; }
}
export function saveNotes(matchId: string, notes: VodNote[], store: Store | null = ls()): void {
  try {
    const all = JSON.parse(store?.getItem(NOTES_KEY) ?? '{}') as Record<string, VodNote[]>;
    store?.setItem(NOTES_KEY, JSON.stringify({ ...all, [matchId]: notes }));
  } catch { /* sin almacenamiento */ }
}
