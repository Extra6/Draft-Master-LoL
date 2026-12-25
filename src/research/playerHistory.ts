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

/**
 * Compara la tasa de victoria de picks recomendados (mitad superior vs inferior) con y sin historia del jugador
 * sobre un conjunto de evaluación con `entry.players`. Puro y determinista.
 */
export function compareWithAndWithoutPlayerHistory(
  base: CandidateRanker,
  st: PlayerChampStats,
  entries: readonly EvalDraftEntry[],
  lambda = 0.2,
  minGames = 3,
): { n: number; covered: number; coverageRate: number; baseRankHit: number; awareRankHit: number } {
  const aware = makePlayerAwareRanker(base, st, lambda);
  const cov = playerCoverage(st, entries, minGames);
  let n = 0;
  let baseHit = 0;
  let awareHit = 0;
  const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
  for (const e of entries) {
    if (!e.players) continue;
    for (const [slots, side, won] of [[e.blue, 'BLUE', e.blueWon], [e.red, 'RED', !e.blueWon]] as const) {
      for (const role of ROLES) {
        const picked = slots.find((s) => s.role === role)?.championId;
        if (!picked) continue;
        const pool = [...new Set([picked, ...e.blue.map((s) => s.championId), ...e.red.map((s) => s.championId)])];
        if (pool.length < 2) continue;
        const draft = {
          bluePicks: e.blue.map((s) => ({ championId: s.championId, role: s.role, isAssigned: true })),
          redPicks: e.red.map((s) => ({ championId: s.championId, role: s.role, isAssigned: true })),
          blueBans: e.blueBans,
          redBans: e.redBans,
        } as never;
        const bOrder = base({ draft, role, side, availableCandidates: pool, entry: e });
        const aOrder = aware({ draft, role, side, availableCandidates: pool, entry: e });
        const half = Math.ceil(pool.length / 2);
        n++;
        if ((bOrder.indexOf(picked) < half) === won) baseHit++;
        if ((aOrder.indexOf(picked) < half) === won) awareHit++;
      }
    }
  }
  return {
    n,
    covered: cov.covered,
    coverageRate: cov.picks > 0 ? Math.round((cov.covered / cov.picks) * 10000) / 10000 : 0,
    baseRankHit: n > 0 ? Math.round((baseHit / n) * 10000) / 10000 : 0,
    awareRankHit: n > 0 ? Math.round((awareHit / n) * 10000) / 10000 : 0,
  };
}
