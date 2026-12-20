import type { Role } from '../types';
import type { PracticeQuestion, PracticeResult } from './practiceDraft';

/** Progreso del modo práctica, guardado solo en este equipo: el mejor resultado obtenido por partida. */
export const PRACTICE_KEY = 'dm_practice_v1';
export type Verdict = PracticeResult['verdict'];
export type PracticeProgress = Record<string, { verdict: Verdict; at: number }>;
export type PracticeMode = 'new' | 'misses' | 'all';
export interface PracticeFilter { role: Role | 'ALL'; mode: PracticeMode }

const VERDICTS: Verdict[] = ['BEST', 'TOP3', 'BELOW'];
const MAX_ENTRIES = 500;

export function normalizeProgress(raw: unknown): PracticeProgress {
  const out: PracticeProgress = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const o = v as { verdict?: unknown; at?: unknown } | null;
    if (!o || typeof o !== 'object' || !VERDICTS.includes(o.verdict as Verdict) || k.length > 80) continue;
    out[k] = { verdict: o.verdict as Verdict, at: typeof o.at === 'number' && Number.isFinite(o.at) ? o.at : 0 };
  }
  const keys = Object.keys(out);
  if (keys.length > MAX_ENTRIES) return Object.fromEntries(keys.sort((a, b) => out[b].at - out[a].at).slice(0, MAX_ENTRIES).map((k) => [k, out[k]]));
  return out;
}

export function recordAnswer(p: PracticeProgress, matchId: string, verdict: Verdict, now = Date.now()): PracticeProgress {
  return { ...p, [matchId]: { verdict, at: now } };
}

/** Preguntas a mostrar: por rol y según el modo (nuevas = sin responder · falladas = última respuesta fuera del top 3 · todas). */
export function filterQuestions(qs: PracticeQuestion[], p: PracticeProgress, f: PracticeFilter): PracticeQuestion[] {
  return qs.filter((q) => (f.role === 'ALL' || q.myRole === f.role) && (f.mode === 'all' || (f.mode === 'new' ? !p[q.matchId] : p[q.matchId]?.verdict === 'BELOW')));
}

export function progressSummary(p: PracticeProgress): { answered: number; best: number; top3: number; below: number } {
  const v = Object.values(p);
  return { answered: v.length, best: v.filter((x) => x.verdict === 'BEST').length, top3: v.filter((x) => x.verdict !== 'BELOW').length, below: v.filter((x) => x.verdict === 'BELOW').length };
}

export function loadProgress(): PracticeProgress { try { return normalizeProgress(JSON.parse(localStorage.getItem(PRACTICE_KEY) || 'null')); } catch { return {}; } }
export function saveProgress(p: PracticeProgress): void { try { localStorage.setItem(PRACTICE_KEY, JSON.stringify(p)); } catch { /* sin almacenamiento */ } }
