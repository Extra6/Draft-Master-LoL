import type { Champion, DraftSlot, DraftState, Role } from '../types';
import { DRAFT_ORDER } from '../types';
import { getBuilderRecommendationsDeterministic } from '../engines/autonomousDraftEngine';
import type { HistoryEntry } from './historyStore';

/**
 * Modo práctica: con una partida que ya jugaste (tu equipo y el rival completos), se reconstruye el último pick y se te pregunta qué elegirías.
 * Después se compara con el ranking del motor y con lo que elegiste de verdad. No usa red ni datos de nadie más.
 */
const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export interface PracticeOption { championId: string; engineRank: number | null; score: number | null }
export interface PracticeQuestion {
  matchId: string; ts: number; myRole: Role; actualPick: string; won: boolean;
  allies: { role: Role; championId: string }[]; enemies: { role: Role | null; championId: string }[];
  /** 4 opciones mezcladas de forma estable: las mejores del motor y tu pick real. */
  options: PracticeOption[];
  /** Ranking completo del motor para tu rol (mejor primero). */
  ranking: { championId: string; score: number }[];
}
export interface PracticeResult { chosen: PracticeOption; best: PracticeOption; actual: PracticeOption; matchedEngine: boolean; beatEngineActual: boolean; verdict: 'BEST' | 'TOP3' | 'BELOW' }

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

export function draftFromEntry(e: HistoryEntry): { draft: DraftState; myRole: Role } | null {
  const players = e.card?.players;
  if (!players || players.length < 10 || !e.championId || !e.role) return null;
  const allies = players.filter((p) => p.ally), enemies = players.filter((p) => !p.ally);
  if (allies.length !== 5 || enemies.length !== 5 || allies.some((p) => !p.champ) || enemies.some((p) => !p.champ)) return null;
  const ally: DraftSlot[] = ROLES.map((role) => ({ championId: null, role, isAssigned: false }));
  for (const p of allies) {
    const r = (p.role ?? null) as Role | null;
    if (!r || !ROLES.includes(r) || ally[ROLES.indexOf(r)].championId !== null && ally[ROLES.indexOf(r)].isAssigned) return null;
    ally[ROLES.indexOf(r)] = { championId: p.champ === e.championId && r === e.role ? null : (p.champ as string), role: r, isAssigned: p.champ !== e.championId || r !== e.role, ...(r === e.role ? { actor: 'USER' as const } : {}) };
  }
  if (ally[ROLES.indexOf(e.role)].championId !== null) return null; // tu campeón no aparece en tu rol: datos incoherentes
  const enemy: DraftSlot[] = ROLES.map((role) => ({ championId: null, role, isAssigned: false }));
  const loose: string[] = [];
  for (const p of enemies) {
    const r = (p.role ?? null) as Role | null;
    if (r && ROLES.includes(r) && enemy[ROLES.indexOf(r)].championId === null) enemy[ROLES.indexOf(r)] = { championId: p.champ as string, role: r, isAssigned: true };
    else loose.push(p.champ as string);
  }
  for (const c of loose) { const i = enemy.findIndex((s) => s.championId === null); if (i >= 0) enemy[i] = { championId: c, role: ROLES[i], isAssigned: false }; }
  const draft: DraftState = { bluePicks: ally, redPicks: enemy, blueBans: [], redBans: [], turnIndex: DRAFT_ORDER.length - 1, playerSide: 'BLUE' };
  return { draft, myRole: e.role };
}

export function buildQuestion(e: HistoryEntry, champions: Champion[]): PracticeQuestion | null {
  const built = draftFromEntry(e);
  if (!built || !e.championId) return null;
  let recs;
  try { recs = getBuilderRecommendationsDeterministic(built.draft, built.myRole, champions, undefined, 'BLUE', { maxPickRecs: 60 }).recommendations; } catch { return null; }
  const ranking = recs.filter((r) => typeof r.overallScore === 'number').map((r) => ({ championId: r.championId, score: Math.round(r.overallScore as number) }));
  if (ranking.length < 4) return null;
  const rankOf = (id: string) => { const i = ranking.findIndex((r) => r.championId === id); return i < 0 ? null : i + 1; };
  const scoreOf = (id: string) => ranking.find((r) => r.championId === id)?.score ?? null;
  const ids = ranking.slice(0, 3).map((r) => r.championId).filter((id) => id !== e.championId).slice(0, 3);
  ids.push(e.championId);
  const options = ids.sort((a, b) => hash(`${e.matchId}${a}`) - hash(`${e.matchId}${b}`)).map((championId) => ({ championId, engineRank: rankOf(championId), score: scoreOf(championId) }));
  return {
    matchId: e.matchId, ts: e.ts, myRole: built.myRole, actualPick: e.championId, won: e.win,
    allies: built.draft.bluePicks.filter((s) => s.championId).map((s) => ({ role: s.role as Role, championId: s.championId as string })),
    enemies: built.draft.redPicks.filter((s) => s.championId).map((s) => ({ role: s.isAssigned ? (s.role as Role) : null, championId: s.championId as string })),
    options, ranking,
  };
}

export function gradeAnswer(q: PracticeQuestion, chosenId: string): PracticeResult {
  const chosen = q.options.find((o) => o.championId === chosenId) ?? q.options[0];
  const actual = q.options.find((o) => o.championId === q.actualPick)!;
  const top = q.ranking[0];
  const best = q.options.find((o) => o.championId === top.championId) ?? { championId: top.championId, engineRank: 1, score: top.score };
  const rank = chosen.engineRank ?? 999;
  return { chosen, best, actual, matchedEngine: chosen.championId === top.championId, beatEngineActual: (chosen.engineRank ?? 999) < (actual.engineRank ?? 999), verdict: rank === 1 ? 'BEST' : rank <= 3 ? 'TOP3' : 'BELOW' };
}

/** Partidas que sirven para practicar: con equipos completos, tu campeón y tu rol (las más recientes primero). */
export function practiceCandidates(history: HistoryEntry[]): HistoryEntry[] {
  return history.filter((e) => !!draftFromEntry(e)).sort((a, b) => b.ts - a.ts);
}
