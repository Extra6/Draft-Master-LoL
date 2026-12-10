/**
 * Modo práctica: toma un draft real de Diamante 4+ (10 campeones), oculta uno y pide elegirlo.
 * Se compara tu elección con la real y con las mejores según el motor (valor global línea + composición).
 */
import type { Champion, DraftState, Role, Side } from '../types';
import { realizedValue } from '../engines/decision/evaluator';
import type { CompactDraft } from '../ladder/aggregate';

export const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export interface Challenge { draft: DraftState; side: Side; role: Role; hiddenId: string; blueWon: boolean }

const slots = (ids: (string | null)[]) => ROLES.map((role, i) => ({ championId: ids[i], role, isAssigned: Boolean(ids[i]) }));

export function buildChallenge(cd: CompactDraft, rnd: () => number = Math.random): Challenge {
  const side: Side = rnd() < 0.5 ? 'BLUE' : 'RED';
  const idx = Math.floor(rnd() * 5);
  const ids = side === 'BLUE' ? cd.b : cd.r;
  const hiddenId = ids[idx];
  const mine = ids.map((x, i) => (i === idx ? null : x));
  const draft = {
    bluePicks: slots(side === 'BLUE' ? mine : cd.b), redPicks: slots(side === 'RED' ? mine : cd.r),
    blueBans: [], redBans: [], turnIndex: 20, playerSide: side,
  } as unknown as DraftState;
  return { draft, side, role: ROLES[idx], hiddenId, blueWon: cd.w === 'B' };
}

export function withPick(c: Challenge, championId: string): DraftState {
  const put = (arr: DraftState['bluePicks']) => arr.map((s) => (s.role === c.role ? { ...s, championId, isAssigned: true } : s));
  return c.side === 'BLUE' ? { ...c.draft, bluePicks: put(c.draft.bluePicks) } : { ...c.draft, redPicks: put(c.draft.redPicks) };
}

export interface ScoredChoice { id: string; value: number }
/** Valor global (para el lado del reto) de cada campeón posible en el hueco; mayor = mejor para el equipo. */
export function scoreChoices(c: Challenge, roster: Champion[]): ScoredChoice[] {
  const taken = new Set([...c.draft.bluePicks, ...c.draft.redPicks].map((s) => (s.championId || '').toLowerCase()).filter(Boolean));
  const out: ScoredChoice[] = [];
  for (const ch of roster) {
    if (taken.has(ch.id.toLowerCase())) continue;
    try { out.push({ id: ch.id, value: realizedValue(withPick(c, ch.id), c.side).overall }); } catch { /* campeón sin datos: se omite */ }
  }
  return out.sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
}

export interface ChallengeResult { yourRank: number; total: number; yourValue: number; realValue: number | null; realRank: number | null; top: ScoredChoice[]; matchedReal: boolean; pickedIsWinner: boolean }
export function gradeChoice(c: Challenge, picked: string, scored: ScoredChoice[]): ChallengeResult {
  const rankOf = (id: string) => { const i = scored.findIndex((s) => s.id.toLowerCase() === id.toLowerCase()); return i < 0 ? null : i + 1; };
  const yr = rankOf(picked);
  return {
    yourRank: yr ?? scored.length, total: scored.length,
    yourValue: scored.find((s) => s.id.toLowerCase() === picked.toLowerCase())?.value ?? 50,
    realValue: scored.find((s) => s.id.toLowerCase() === c.hiddenId.toLowerCase())?.value ?? null,
    realRank: rankOf(c.hiddenId), top: scored.slice(0, 3),
    matchedReal: picked.toLowerCase() === c.hiddenId.toLowerCase(),
    pickedIsWinner: (c.side === 'BLUE') === c.blueWon,
  };
}
