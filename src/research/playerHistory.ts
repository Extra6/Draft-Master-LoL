/**
 * Personalización medible: historia propia de cada jugador con cada campeón (puuid|campeón|rol), solo con partidas de ENTRENAMIENTO
 * (anteriores al test). Componente = residuo contraído (victorias − 0,5·partidas)/(partidas + k): 0 si no hay historia; sin conteo bruto
 * (no premia «tiene muchas partidas», solo «le va mejor/peor de lo esperable»). Entre candidatos distintos del MISMO jugador compara sus campeones.
 */
import type { CandidateRanker, EvalDraftEntry } from './recommenderEval';
import type { Role } from '../types';

export interface PlayerChampStats { cell: Map<string, { g: number; w: number }>; entriesWithPlayers: number }
const key = (puuid: string, champ: string, role: string) => `${puuid}|${champ}|${role}`;

export function buildPlayerChampStats(train: readonly EvalDraftEntry[]): PlayerChampStats {
  const cell = new Map<string, { g: number; w: number }>(); let n = 0;
  for (const e of train) {
    if (!e.players) continue; n++;
    for (const [slots, ps, won] of [[e.blue, e.players.blue, e.blueWon], [e.red, e.players.red, !e.blueWon]] as const) {
      slots.forEach((sl, i) => { const k = key(ps[i], sl.championId, sl.role); const c = cell.get(k) ?? { g: 0, w: 0 }; c.g++; if (won) c.w++; cell.set(k, c); });
    }
  }
  return { cell, entriesWithPlayers: n };
}

export function playerResidual(st: PlayerChampStats, puuid: string, champ: string, role: Role, k = 5): number {
  const c = st.cell.get(key(puuid, champ, role)); if (!c) return 0;
  return (c.w - 0.5 * c.g) / (c.g + k);
}

export function playerOfSlot(entry: EvalDraftEntry, side: 'BLUE' | 'RED', role: Role): string | null {
  if (!entry.players) return null;
  const slots = side === 'BLUE' ? entry.blue : entry.red; const ps = side === 'BLUE' ? entry.players.blue : entry.players.red;
  const i = slots.findIndex((s) => s.role === role); return i >= 0 && ps[i] ? ps[i] : null;
}

/** Cobertura: fracción de picks reales de `entries` cuyo jugador tiene ≥ minG partidas de train con ese campeón y rol. */
export function playerCoverage(st: PlayerChampStats, entries: readonly EvalDraftEntry[], minG = 3): { picks: number; covered: number } {
  let picks = 0, covered = 0;
  for (const e of entries) {
    if (!e.players) continue;
    for (const [slots, ps] of [[e.blue, e.players.blue], [e.red, e.players.red]] as const) slots.forEach((sl, i) => { picks++; if ((st.cell.get(key(ps[i], sl.championId, sl.role))?.g ?? 0) >= minG) covered++; });
  }
  return { picks, covered };
}

/** Ranker personalizado: posición normalizada del ranker base − lambda·residuo propio del jugador (lambda declarado de antemano). */
export function makePlayerAwareRanker(base: CandidateRanker, st: PlayerChampStats, lambda: number): CandidateRanker {
  return (input) => {
    const order = base(input); const who = playerOfSlot(input.entry, input.side, input.role);
    if (!who) return order;
    const n = Math.max(1, order.length);
    const sc = order.map((id, pos) => ({ id, s: pos / n - lambda * playerResidual(st, who, id, input.role) }));
    return sc.sort((a, b) => a.s - b.s || a.id.localeCompare(b.id)).map((x) => x.id);
  };
}
