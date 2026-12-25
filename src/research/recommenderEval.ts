/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Etapa 0 — Evaluación del recomendador basada en RESULTADOS reales.
 *
 * Para cada partida completa y cada uno de los 10 picks (5 azul, 5 rojo):
 *   - Oculta ese pick y deja visibles los otros 9 picks y todos los bans.
 *   - Pide al recomendador su ranking de candidatos para ese rol.
 *   - Calcula rango, percentil [0, 1] (1 = rank #1, 0 = último), top-1/3/5.
 *
 * Métrica clave (pareada por partida):
 *   Δpct = mean_pct(5 picks del equipo GANADOR) − mean_pct(5 picks del equipo PERDEDOR)
 * con IC95%. Si el recomendador tiene señal real, Δpct > 0 con ciLow > 0.
 *
 * Funciones puras y deterministas (sin red, sin I/O).
 */

import crypto from 'node:crypto';
import type { Champion, DraftSlot, DraftState, Role, Side } from '../types';
import { getBuilderRecommendationsDeterministic } from '../engines/autonomousDraftEngine';
import { getRoleViabilityAssessment } from '../utils/championRoles';
import { pairedDiffCI95, type PairedDiffCI } from './hierarchicalEstimates';

export const EVAL_ROLES: readonly Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;

export interface EvalDraftSlot {
  championId: string;
  role: Role;
}

export interface EvalDraftEntry {
  id: string;
  blue: EvalDraftSlot[];
  red: EvalDraftSlot[];
  blueBans: string[];
  redBans: string[];
  blueWon: boolean;
  timestampMs: number;
  patch: string;
  support: number;
  /** puuid de cada jugador, alineado por índice con `blue`/`red` (solo memoria; nunca se imprime). Opcional. */
  players?: { blue: string[]; red: string[] };
}

export type CandidateRanker = (input: {
  draft: DraftState;
  role: Role;
  side: Side;
  availableCandidates: string[];
  entry: EvalDraftEntry;
}) => string[];

export interface SliceMetrics {
  label: string;
  picks: number;
  meanPercentile: number;
  top1Rate: number;
  top3Rate: number;
  top5Rate: number;
  top10Rate: number;
  inRankedRate: number;
  winnerMeanPct: number;
  loserMeanPct: number;
  winnerPicks?: number;
  loserPicks?: number;
  winnerMinusLoser: PairedDiffCI;
}

/** Win rate del equipo cuyo pick REAL quedó en el top K del ranker (misma definición que el benchmark público de winrate.gg). */
export interface TopKWinRate { k: number; n: number; wins: number; winRate: number; ciLow: number; ciHigh: number }

export interface RecommenderEvalReport {
  name: string;
  matches: number;
  picks: number;
  offMetaPicks: number;
  meanPercentile: number;
  meanRank: number;
  meanPoolSize: number;
  top1Rate: number;
  top3Rate: number;
  top5Rate: number;
  top10Rate: number;
  inRankedRate: number;
  winnerMeanPct: number;
  loserMeanPct: number;
  winnerPicks?: number;
  loserPicks?: number;
  winnerMinusLoser: PairedDiffCI;
  byRole: SliceMetrics[];
  byPatch: SliceMetrics[];
  bySupport: SliceMetrics[];
  avgLatencyMs: number;
  /** Win rate del equipo según el rango del pick real (K = 1, 3, 5, 10) con IC95% de Wilson. Correlación, no causalidad. */
  topKWinRate: TopKWinRate[];
}

export interface PairedEvalReport {
  nameA: string;
  nameB: string;
  matches: number;
  meanDeltaA: number;
  meanDeltaB: number;
  diffAminusB: PairedDiffCI;
  revealK: number;
}

export interface RoleTrainingStats {
  /** key = `${championId}|${role}` */
  entries: Map<string, { games: number; wins: number }>;
  priorGames: number;
  priorWinRate: number;
}

interface PickObservation {
  matchIdx: number;
  role: Role;
  patch: string;
  support: number;
  won: boolean;
  rank: number;
  poolSize: number;
  percentile: number;
  top1: boolean;
  top3: boolean;
  top5: boolean;
  top10: boolean;
  inRanked: boolean;
}

const MAX_NORM_CACHE = 4096;
const _normCache = new Map<string, string>();
const _seenRankNorm = new Set<string>();

function norm(s: string): string {
  const hit = _normCache.get(s);
  if (hit !== undefined) return hit;
  const v = s.trim().toLowerCase();
  if (_normCache.size < MAX_NORM_CACHE) _normCache.set(s, v);
  return v;
}

/** Calcula rango y percentil exactos; para el tail fuera del top-K usa el punto medio (no sesgado). */
export function computeRankAndPercentile(
  actualChampionId: string,
  rankedIds: readonly string[],
  poolSize: number
): { rank: number; percentile: number; inRanked: boolean } {
  const safePool = Math.max(1, poolSize);
  const target = norm(actualChampionId);

  // Deduplicar conservando primer puesto sin allocar Set/array por llamada; sale apenas encuentra target.
  _seenRankNorm.clear();
  for (let i = 0; i < rankedIds.length; i++) {
    const k = norm(rankedIds[i]);
    if (_seenRankNorm.has(k)) continue;
    if (k === target) {
      const rank = _seenRankNorm.size + 1;
      const percentile = safePool === 1 ? 1 : (safePool - rank) / (safePool - 1);
      return { rank, percentile, inRanked: true };
    }
    _seenRankNorm.add(k);
  }

  // No apareció en la lista devuelta (p. ej. fuera del top-26 del pre-screen):
  // posición media del tramo no rankeado [clean.length + 1, safePool].
  const tailStart = Math.min(safePool, _seenRankNorm.size + 1);
  const rank = (tailStart + safePool) / 2;
  const percentile = safePool === 1 ? 0.5 : Math.max(0, Math.min(1, (safePool - rank) / (safePool - 1)));
  return { rank, percentile, inRanked: false };
}

/** Construye estadísticas por (campeón, rol) SOLO con el conjunto de entrenamiento (sin fuga). */
export function computeTrainingRoleStats(
  trainEntries: readonly EvalDraftEntry[],
  priorGames = 40
): RoleTrainingStats {
  const entries = new Map<string, { games: number; wins: number }>();
  let totalGames = 0;
  let totalWins = 0;
  for (const e of trainEntries) {
    for (const s of e.blue) {
      const k = `${norm(s.championId)}|${s.role}`;
      const cur = entries.get(k) ?? { games: 0, wins: 0 };
      cur.games += 1;
      if (e.blueWon) cur.wins += 1;
      entries.set(k, cur);
      totalGames += 1;
      if (e.blueWon) totalWins += 1;
    }
    for (const s of e.red) {
      const k = `${norm(s.championId)}|${s.role}`;
      const cur = entries.get(k) ?? { games: 0, wins: 0 };
      cur.games += 1;
      if (!e.blueWon) cur.wins += 1;
      entries.set(k, cur);
      totalGames += 1;
      if (!e.blueWon) totalWins += 1;
    }
  }
  return {
    entries,
    priorGames: Math.max(1, priorGames),
    priorWinRate: totalGames > 0 ? totalWins / totalGames : 0.5,
  };
}

/**
 * Construye el DraftState con un pick oculto.
 * - Sin `revealK` (o `revealK >= 9`): deja visibles los otros 9 picks (evaluación clásica de draft completo).
 * - Con `revealK` ∈ [0, 9]: revela de forma DETERMINISTA (semilla fija por `entry.id|side|role`) exactamente `k`
 *   de los otros 9 picks; el pick enmascarado NUNCA se revela.
 *
 * Motivo de usar `revealK` sintético: `src/data/ladderDrafts.json` solo guarda `{b:[5], r:[5], w, t}` sin orden real de picks.
 */
export function buildMaskedDraft(
  entry: EvalDraftEntry,
  side: Side,
  maskedRole: Role,
  revealK?: number,
  seed = 20261222
): DraftState {
  let visibleKeys: Set<string> | null = null;
  if (typeof revealK === 'number' && Number.isFinite(revealK) && revealK < 9) {
    const k = Math.max(0, Math.min(9, Math.floor(revealK)));
    const others: Array<{ key: string; h: number }> = [];
    const base = hashSeed(`${entry.id}|${side}|${maskedRole}`, seed);
    for (const s of ['BLUE', 'RED'] as const) {
      for (const role of EVAL_ROLES) {
        if (s === side && role === maskedRole) continue;
        const key = `${s}|${role}`;
        others.push({ key, h: hashSeed(key, base) });
      }
    }
    others.sort((a, b) => (a.h !== b.h ? a.h - b.h : a.key.localeCompare(b.key)));
    visibleKeys = new Set(others.slice(0, k).map((o) => o.key));
  }

  const makeSide = (slots: EvalDraftSlot[], sideTag: Side): DraftSlot[] =>
    EVAL_ROLES.map((role) => {
      const found = slots.find((s) => s.role === role);
      const isMaskedTarget = sideTag === side && role === maskedRole;
      const isHidden = isMaskedTarget || (visibleKeys !== null && !visibleKeys.has(`${sideTag}|${role}`));
      return {
        championId: isHidden ? null : found?.championId ?? null,
        role,
        isAssigned: !isHidden && Boolean(found?.championId),
      };
    });

  const bluePicks = makeSide(entry.blue, 'BLUE');
  const redPicks = makeSide(entry.red, 'RED');
  const shownPicks = visibleKeys ? visibleKeys.size : 9;
  const turnIndex = Math.min(19, entry.blueBans.length + entry.redBans.length + shownPicks);
  return {
    bluePicks,
    redPicks,
    blueBans: [...entry.blueBans],
    redBans: [...entry.redBans],
    turnIndex,
    playerSide: side,
  };
}

function summarizeSlice(label: string, obs: readonly PickObservation[]): SliceMetrics {
  if (obs.length === 0) {
    return {
      label,
      picks: 0,
      meanPercentile: NaN,
      top1Rate: NaN,
      top3Rate: NaN,
      top5Rate: NaN,
      top10Rate: NaN,
      inRankedRate: NaN,
      winnerMeanPct: NaN,
      loserMeanPct: NaN,
      winnerPicks: 0,
      loserPicks: 0,
      winnerMinusLoser: { meanDiff: NaN, se: NaN, ciLow: NaN, ciHigh: NaN, n: 0 },
    };
  }

  let sumPct = 0;
  let top1 = 0;
  let top3 = 0;
  let top5 = 0;
  let top10 = 0;
  let inR = 0;

  const winByMatch = new Map<number, number[]>();
  const loseByMatch = new Map<number, number[]>();

  for (const o of obs) {
    sumPct += o.percentile;
    if (o.top1) top1++;
    if (o.top3) top3++;
    if (o.top5) top5++;
    if (o.top10) top10++;
    if (o.inRanked) inR++;
    const map = o.won ? winByMatch : loseByMatch;
    let arr = map.get(o.matchIdx);
    if (!arr) {
      arr = [];
      map.set(o.matchIdx, arr);
    }
    arr.push(o.percentile);
  }

  const winMeans: number[] = [];
  const loseMeans: number[] = [];
  let sumWin = 0;
  let sumLose = 0;
  let nWin = 0;
  let nLose = 0;

  for (const o of obs) {
    if (o.won) {
      sumWin += o.percentile;
      nWin++;
    } else {
      sumLose += o.percentile;
      nLose++;
    }
  }

  for (const [mIdx, ws] of winByMatch.entries()) {
    const ls = loseByMatch.get(mIdx);
    if (!ls || ls.length === 0 || ws.length === 0) continue;
    winMeans.push(ws.reduce((a, b) => a + b, 0) / ws.length);
    loseMeans.push(ls.reduce((a, b) => a + b, 0) / ls.length);
  }

  // pairedDiffCI95(lossA, lossB) calcula mean(A - B) → pasar (winMeans, loseMeans) da ganador - perdedor.
  return {
    label,
    picks: obs.length,
    meanPercentile: sumPct / obs.length,
    top1Rate: top1 / obs.length,
    top3Rate: top3 / obs.length,
    top5Rate: top5 / obs.length,
    top10Rate: top10 / obs.length,
    inRankedRate: inR / obs.length,
    winnerMeanPct: nWin > 0 ? sumWin / nWin : NaN,
    loserMeanPct: nLose > 0 ? sumLose / nLose : NaN,
    winnerPicks: nWin,
    loserPicks: nLose,
    winnerMinusLoser: pairedDiffCI95(winMeans, loseMeans),
  };
}

/** Registro por pick evaluado (para auditoría/exportación). No afecta ninguna métrica. */
export interface PickExportRecord {
  ranker: string;
  matchId: string;
  patch: string;
  timestampMs: number;
  side: Side;
  role: Role;
  /** Campeón realmente elegido (el que se ocultó). */
  actualChampionId: string;
  /** Picks de los otros 9 visibles en el momento evaluado. */
  visiblePicks: number;
  bans: number;
  /** Estado visible exacto por rol (el pick oculto siempre es null) para reconstruir el tablero sin fuga. */
  visibleBlue: Array<{ role: Role; championId: string | null }>;
  visibleRed: Array<{ role: Role; championId: string | null }>;
  /** Lista exacta de bans conocidos al momento de evaluar. */
  blueBans: string[];
  redBans: string[];
  /** true si el pick real apareció en la lista devuelta por el ranker (no en la cola no rankeada). */
  inRanked: boolean;
  /** Cantidad de otros picks solicitados como visibles (0..9). */
  revealK: number;
  /** Indica si la visibilidad parcial fue simulada (Match-V5 no provee orden real) o real. */
  pickOrderMode: 'simulated' | 'real';
  /** Etiqueta de alcance para no mezclar corrida completa, barrido revealK y ventanas temporales. */
  scope: string;
  rank: number;
  poolSize: number;
  percentile: number;
  /** Primeros 5 del ranking del sistema evaluado. */
  top5: string[];
  /** El equipo del pick evaluado ganó la partida. */
  won: boolean;
}
let pickExporter: ((r: PickExportRecord) => void) | null = null;
/** Registra (o quita con null) un exportador global; sin él el costo es nulo. */
export function setPickExporter(fn: ((r: PickExportRecord) => void) | null): void { pickExporter = fn; }

/**
 * Ejecuta el benchmark completo de un recomendador sobre las partidas dadas.
 */
export function evaluateRecommender(
  name: string,
  entries: readonly EvalDraftEntry[],
  roster: readonly Champion[],
  ranker: CandidateRanker,
  options: {
    /** Si se pasa, limita el cálculo de disponibilidad a viables en el rol (además del pick real si es off-meta). */
    filterViablePool?: boolean;
    /** Cantidad de otros picks visibles (0..9). Default: 9 (draft completo menos el pick evaluado). */
    revealK?: number;
    /** Alcance registrado en el exportador JSONL (default: 'full'). */
    scope?: string;
    /** Origen del orden de visibilidad (default: 'simulated'). */
    pickOrderMode?: 'simulated' | 'real';
    /** Si true, no inyecta el pick oculto en availableCandidates cuando está fuera de pool (evita fuga implícita). */
    strictNoHiddenPoolInjection?: boolean;
  } = {}
): RecommenderEvalReport {
  const filterViable = options.filterViablePool ?? true;
  const strictNoInject = options.strictNoHiddenPoolInjection ?? false;
  const revealK = options.revealK;
  const effectiveRevealK = typeof revealK === 'number' && Number.isFinite(revealK) ? Math.max(0, Math.min(9, Math.floor(revealK))) : 9;
  const exportScope = options.scope ?? 'full';
  const pickOrderMode = options.pickOrderMode ?? 'simulated';
  const obs: PickObservation[] = [];
  let offMetaPicks = 0;
  let totalLatencyMs = 0;

  // Precomputar pool viable por rol para no repetir getRoleViabilityAssessment en cada partida.
  const viableByRole = new Map<Role, string[]>();
  for (const role of EVAL_ROLES) {
    viableByRole.set(
      role,
      filterViable
        ? roster.filter((c) => getRoleViabilityAssessment(c.id, role, c.tags).tier !== 'NON_VIABLE').map((c) => c.id)
        : roster.map((c) => c.id)
    );
  }

  for (let mIdx = 0; mIdx < entries.length; mIdx++) {
    const entry = entries[mIdx];
    const allBanNorm = new Set([...entry.blueBans, ...entry.redBans].map(norm));

    for (const side of ['BLUE', 'RED'] as const) {
      const sideSlots = side === 'BLUE' ? entry.blue : entry.red;
      const sideWon = side === 'BLUE' ? entry.blueWon : !entry.blueWon;

      for (const role of EVAL_ROLES) {
        const targetSlot = sideSlots.find((s) => s.role === role);
        if (!targetSlot?.championId) continue;

        const taken = new Set<string>(allBanNorm);
        const draft = buildMaskedDraft(entry, side, role, revealK);
        // Solo descontar los campeones realmente visibles en el tablero (sin filtrar picks ocultos).
        for (const s of [...draft.bluePicks, ...draft.redPicks]) {
          if (s.championId) taken.add(norm(s.championId));
        }

        const basePool = viableByRole.get(role) ?? [];
        const available = basePool.filter((id) => !taken.has(norm(id)));
        const actualNorm = norm(targetSlot.championId);
        if (!available.some((id) => norm(id) === actualNorm)) {
          offMetaPicks += 1;
          if (!strictNoInject) available.push(targetSlot.championId);
        }
        const t0 = performance.now();
        const ranked = ranker({
          draft,
          role,
          side,
          availableCandidates: available,
          entry,
        });
        totalLatencyMs += performance.now() - t0;

        const { rank, percentile, inRanked } = computeRankAndPercentile(
          targetSlot.championId,
          ranked,
          available.length
        );

        if (pickExporter) {
          pickExporter({
            ranker: name, matchId: entry.id, patch: entry.patch || 'unknown', timestampMs: entry.timestampMs, side, role,
            actualChampionId: targetSlot.championId,
            visiblePicks: [...draft.bluePicks, ...draft.redPicks].filter((x) => x.championId).length,
            bans: entry.blueBans.length + entry.redBans.length,
            visibleBlue: draft.bluePicks.map((s) => ({ role: s.role, championId: s.championId })),
            visibleRed: draft.redPicks.map((s) => ({ role: s.role, championId: s.championId })),
            blueBans: [...draft.blueBans],
            redBans: [...draft.redBans],
            inRanked,
            revealK: effectiveRevealK,
            pickOrderMode,
            scope: exportScope,
            rank, poolSize: available.length, percentile, top5: ranked.slice(0, 5).map(String), won: sideWon,
          });
        }
        obs.push({
          matchIdx: mIdx,
          role,
          patch: entry.patch || 'unknown',
          support: entry.support,
          won: sideWon,
          rank,
          poolSize: available.length,
          percentile,
          top1: rank <= 1,
          top3: rank <= 3,
          top5: rank <= 5,
          top10: rank <= 10,
          inRanked,
        });
      }
    }
  }

  const global = summarizeSlice('ALL', obs);
  const meanRank = obs.length > 0 ? obs.reduce((s, o) => s + o.rank, 0) / obs.length : NaN;
  const meanPoolSize = obs.length > 0 ? obs.reduce((s, o) => s + o.poolSize, 0) / obs.length : NaN;

  const byRole = EVAL_ROLES.map((role) =>
    summarizeSlice(role, obs.filter((o) => o.role === role))
  );

  const patchSet = [...new Set(obs.map((o) => o.patch))].sort();
  const byPatch = patchSet.map((p) =>
    summarizeSlice(p, obs.filter((o) => o.patch === p))
  );

  // Terciles de respaldo (solo si hay variación)
  const supports = [...new Set(entries.map((e) => e.support))].sort((a, b) => a - b);
  let bySupport: SliceMetrics[] = [];
  if (supports.length >= 3) {
    const allMatchSup = entries.map((e) => e.support).sort((a, b) => a - b);
    const t1 = allMatchSup[Math.floor(allMatchSup.length / 3)];
    const t2 = allMatchSup[Math.floor((2 * allMatchSup.length) / 3)];
    bySupport = [
      summarizeSlice(`LOW (≤${t1.toFixed(0)})`, obs.filter((o) => o.support <= t1)),
      summarizeSlice(`MED (${t1.toFixed(0)}–${t2.toFixed(0)})`, obs.filter((o) => o.support > t1 && o.support < t2)),
      summarizeSlice(`HIGH (≥${t2.toFixed(0)})`, obs.filter((o) => o.support >= t2)),
    ];
  } else {
    bySupport = [summarizeSlice('ALL (uniforme)', obs)];
  }

  return {
    name,
    matches: entries.length,
    picks: obs.length,
    offMetaPicks,
    meanPercentile: global.meanPercentile,
    meanRank,
    meanPoolSize,
    top1Rate: global.top1Rate,
    top3Rate: global.top3Rate,
    top5Rate: global.top5Rate,
    top10Rate: global.top10Rate,
    inRankedRate: global.inRankedRate,
    winnerMeanPct: global.winnerMeanPct,
    loserMeanPct: global.loserMeanPct,
    winnerPicks: global.winnerPicks,
    loserPicks: global.loserPicks,
    winnerMinusLoser: global.winnerMinusLoser,
    byRole,
    byPatch,
    bySupport,
    avgLatencyMs: obs.length > 0 ? totalLatencyMs / obs.length : 0,
    topKWinRate: [1, 3, 5, 10].map((k) => wilsonTopK(k, obs.filter((o) => o.rank <= k))),
  };
}

function wilsonTopK(k: number, sel: ReadonlyArray<{ won: boolean }>): TopKWinRate {
  const n = sel.length, wins = sel.filter((o) => o.won).length;
  if (n === 0) return { k, n: 0, wins: 0, winRate: NaN, ciLow: NaN, ciHigh: NaN };
  const p = wins / n, z = 1.959963984540054, z2 = z * z;
  const den = 1 + z2 / n, c = (p + z2 / (2 * n)) / den, h = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / den;
  return { k, n, wins, winRate: p, ciLow: c - h, ciHigh: c + h };
}

/**
 * Comparación pareada por partida entre dos rankers (A − B) sobre Δpct = (media percentil ganadores − media percentil perdedores).
 * Reutiliza `pairedDiffCI95` para calcular el intervalo de confianza al 95% de la diferencia pareada por partida.
 */
export function evaluatePaired(
  nameA: string,
  nameB: string,
  entries: readonly EvalDraftEntry[],
  roster: readonly Champion[],
  rankerA: CandidateRanker,
  rankerB: CandidateRanker,
  options: { filterViablePool?: boolean; revealK?: number } = {}
): PairedEvalReport {
  const filterViable = options.filterViablePool ?? true;
  const revealK = options.revealK ?? 9;
  const viableByRole = new Map<Role, string[]>();
  for (const role of EVAL_ROLES) {
    viableByRole.set(
      role,
      filterViable
        ? roster.filter((c) => getRoleViabilityAssessment(c.id, role, c.tags).tier !== 'NON_VIABLE').map((c) => c.id)
        : roster.map((c) => c.id)
    );
  }

  const deltasA: number[] = [];
  const deltasB: number[] = [];

  for (const entry of entries) {
    const allBanNorm = new Set([...entry.blueBans, ...entry.redBans].map(norm));
    const winA: number[] = [];
    const loseA: number[] = [];
    const winB: number[] = [];
    const loseB: number[] = [];

    for (const side of ['BLUE', 'RED'] as const) {
      const sideSlots = side === 'BLUE' ? entry.blue : entry.red;
      const sideWon = side === 'BLUE' ? entry.blueWon : !entry.blueWon;
      for (const role of EVAL_ROLES) {
        const targetSlot = sideSlots.find((s) => s.role === role);
        if (!targetSlot?.championId) continue;
        const draft = buildMaskedDraft(entry, side, role, revealK);
        const taken = new Set<string>(allBanNorm);
        for (const s of [...draft.bluePicks, ...draft.redPicks]) {
          if (s.championId) taken.add(norm(s.championId));
        }
        const available = (viableByRole.get(role) ?? []).filter((id) => !taken.has(norm(id)));
        const actualNorm = norm(targetSlot.championId);
        if (!available.some((id) => norm(id) === actualNorm)) available.push(targetSlot.championId);
        const input = { draft, role, side, availableCandidates: available, entry };
        const pA = computeRankAndPercentile(targetSlot.championId, rankerA(input), available.length).percentile;
        const pB = computeRankAndPercentile(targetSlot.championId, rankerB(input), available.length).percentile;
        if (sideWon) { winA.push(pA); winB.push(pB); } else { loseA.push(pA); loseB.push(pB); }
      }
    }

    if (winA.length > 0 && loseA.length > 0) {
      const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
      deltasA.push(avg(winA) - avg(loseA));
      deltasB.push(avg(winB) - avg(loseB));
    }
  }

  const diffAminusB = pairedDiffCI95(deltasA, deltasB);
  const meanOf = (xs: number[]) => (xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
  return {
    nameA,
    nameB,
    matches: deltasA.length,
    meanDeltaA: meanOf(deltasA),
    meanDeltaB: meanOf(deltasB),
    diffAminusB,
    revealK,
  };
}

// -----------------------------------------------------------------------------
// Rankers: motor real + baselines (a) winrate de rol, (b) azar, (c) popularidad
// -----------------------------------------------------------------------------

export function makeEngineRanker(roster: Champion[], maxPickRecs = 26, winrateBlend = 0, prescreenSize = 26, flags: { noDoubleCount?: boolean; smoothComposition?: boolean; smoothRescueProvider?: boolean; strictAoeInitiation?: boolean; flexRolesFromLadder?: boolean; flexRolesIncludeSecondary?: boolean; compWeight?: number | Partial<Record<string, number>> } = {}): CandidateRanker {
  return ({ draft, role, side }) => {
    const out = getBuilderRecommendationsDeterministic(draft, role, roster, undefined, side, {
      maxPickRecs,
      ...(winrateBlend > 0 ? { winrateBlend } : {}),
      ...(prescreenSize !== 26 ? { prescreenSize } : {}),
      ...(flags.noDoubleCount ? { noDoubleCount: true } : {}),
      ...(flags.smoothComposition ? { smoothComposition: true } : {}),
      ...(flags.smoothRescueProvider ? { smoothRescueProvider: true } : {}),
      ...(flags.strictAoeInitiation ? { strictAoeInitiation: true } : {}),
      ...(flags.flexRolesFromLadder ? { flexRolesFromLadder: true } : {}),
      ...(flags.flexRolesIncludeSecondary ? { flexRolesIncludeSecondary: true } : {}),
      ...(flags.compWeight !== undefined ? { compWeight: flags.compWeight } : {}),
    });
    return out.recommendations.map((r) => r.championId);
  };
}

export function makeRoleWinrateRanker(
  stats: RoleTrainingStats,
  opts: { extraShrinkK?: number } = {},
): CandidateRanker {
  const extraK = Number.isFinite(opts.extraShrinkK) && (opts.extraShrinkK as number) > 0 ? (opts.extraShrinkK as number) : 0;
  const effectivePrior = stats.priorGames + extraK;
  return ({ role, availableCandidates }) => {
    const scored = availableCandidates.map((id) => {
      const e = stats.entries.get(`${norm(id)}|${role}`);
      const games = e?.games ?? 0;
      const wins = e?.wins ?? 0;
      const wr = (wins + effectivePrior * stats.priorWinRate) / (games + effectivePrior);
      return { id, wr, games };
    });
    scored.sort((a, b) => (b.wr !== a.wr ? b.wr - a.wr : b.games !== a.games ? b.games - a.games : a.id.localeCompare(b.id)));
    return scored.map((s) => s.id);
  };
}

export function makePopularityRanker(stats: RoleTrainingStats): CandidateRanker {
  return ({ role, availableCandidates }) => {
    const scored = availableCandidates.map((id) => ({
      id,
      games: stats.entries.get(`${norm(id)}|${role}`)?.games ?? 0,
    }));
    scored.sort((a, b) => (b.games !== a.games ? b.games - a.games : a.id.localeCompare(b.id)));
    return scored.map((s) => s.id);
  };
}

function hashSeed(str: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 0x01000193) >>> 0;
  }
  return h;
}

export function makeRandomRanker(seed = 20261220): CandidateRanker {
  return ({ role, side, entry, availableCandidates }) => {
    const base = hashSeed(`${entry.id}|${side}|${role}`, seed);
    return [...availableCandidates]
      .map((id) => ({ id, h: hashSeed(id, base) }))
      .sort((a, b) => (a.h !== b.h ? a.h - b.h : a.id.localeCompare(b.id)))
      .map((x) => x.id);
  };
}

/**
 * Deduplica por `id`, descarta timestamps inválidos (<= 0 o no finitos) si `requirePositiveTimestamp=true`,
 * y ordena estrictamente de forma cronológica determinista (`timestampMs`, desempate por `id`).
 */
export function dedupeAndSortChronologically<T extends { id: string; timestampMs: number }>(
  entries: readonly T[],
  opts: { requirePositiveTimestamp?: boolean } = {}
): { entries: T[]; duplicateCount: number; invalidTimestampCount: number } {
  const requirePos = opts.requirePositiveTimestamp ?? false;
  const seen = new Set<string>();
  const kept: T[] = [];
  let duplicateCount = 0;
  let invalidTimestampCount = 0;
  for (const e of entries) {
    if (!Number.isFinite(e.timestampMs) || (requirePos && e.timestampMs <= 0)) {
      invalidTimestampCount += 1;
      continue;
    }
    if (seen.has(e.id)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(e.id);
    kept.push(e);
  }
  kept.sort((a, b) => (a.timestampMs !== b.timestampMs ? a.timestampMs - b.timestampMs : a.id.localeCompare(b.id)));
  return { entries: kept, duplicateCount, invalidTimestampCount };
}

/**
 * Separa entrenamiento (para los baselines) y prueba SIN solaparse.
 * Con `cutMs` (holdout): entrena lo anterior al corte y evalúa lo posterior. Sin él: corte por fracción sobre el orden temporal.
 * Regla de fuga: ninguna partida evaluada puede haber entrenado a un baseline; desempate determinista por `id` si existe.
 */
export function splitTrainTest<T extends { timestampMs: number; id?: string }>(
  entries: readonly T[],
  opts: { cutMs?: number; trainFrac: number; maxTest: number }
): { trainEntries: T[]; testEntries: T[] } {
  const sorted = [...entries].sort((a, b) =>
    a.timestampMs !== b.timestampMs
      ? a.timestampMs - b.timestampMs
      : String(a.id ?? '').localeCompare(String(b.id ?? ''))
  );
  if (opts.cutMs) {
    return {
      trainEntries: sorted.filter((e) => e.timestampMs < (opts.cutMs as number)),
      testEntries: sorted.filter((e) => e.timestampMs >= (opts.cutMs as number)).slice(0, opts.maxTest),
    };
  }
  const cutIdx = Math.max(1, Math.floor(sorted.length * opts.trainFrac));
  return { trainEntries: sorted.slice(0, cutIdx), testEntries: sorted.slice(cutIdx).slice(0, opts.maxTest) };
}

/** Submuestra uniforme y determinista de n elementos (conserva el orden). n >= largo devuelve todo. */
export function sampleEvenly<T>(items: readonly T[], n: number): T[] {
  if (n >= items.length) return [...items];
  if (n <= 0) return [];
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(items[Math.floor((i * items.length) / n)]);
  return out;
}

/** Shard i de n (0-based) por intercalado: partes disjuntas, balanceadas y que cubren todo el período. */
export function shardEntries<T>(items: readonly T[], shard: number, shards: number): T[] {
  if (shards <= 1) return [...items];
  return items.filter((_, idx) => idx % shards === shard);
}

/**
 * Fusiona IC95% de diferencias pareadas calculados sobre partes DISJUNTAS de partidas. Es exacto:
 * combina medias y varianzas (intra + entre partes) y reconstruye se/IC con el mismo z que pairedDiffCI95.
 */
export function poolPairedDiffCI(parts: readonly PairedDiffCI[]): PairedDiffCI {
  const ok = parts.filter((p) => p.n > 0 && Number.isFinite(p.meanDiff));
  const N = ok.reduce((a, p) => a + p.n, 0);
  if (N === 0) return { meanDiff: NaN, se: NaN, ciLow: NaN, ciHigh: NaN, n: 0 };
  const mean = ok.reduce((a, p) => a + p.n * p.meanDiff, 0) / N;
  if (N < 2) return { meanDiff: mean, se: 0, ciLow: mean, ciHigh: mean, n: N };
  // suma de cuadrados intra-parte: (n_i − 1)·s_i², con s_i² = se_i²·n_i
  let ss = 0;
  for (const p of ok) ss += (p.n > 1 ? (p.n - 1) * p.se * p.se * p.n : 0) + p.n * (p.meanDiff - mean) ** 2;
  const se = Math.sqrt(ss / (N - 1) / N);
  const z = 1.959963984540054;
  return { meanDiff: mean, se, ciLow: mean - z * se, ciHigh: mean + z * se, n: N };
}

/**
 * Memoiza un ranker por `(partida, lado, rol, estado visible exacto)` para reutilizar resultados entre mezclas y
 * entre corridas con idéntica visibilidad (ej. `revealK=9` vs corrida completa) sin colisiones entre distintos `revealK`.
 */
export function makeCachedRanker(inner: CandidateRanker): CandidateRanker {
  const cache = new Map<string, string[]>();
  return (input) => {
    const blueKey = input.draft.bluePicks.map((s) => s.championId ?? '').join(',');
    const redKey = input.draft.redPicks.map((s) => s.championId ?? '').join(',');
    const k = `${input.entry.id}|${input.side}|${input.role}|B:${blueKey}|R:${redKey}`;
    let v = cache.get(k);
    if (!v) { v = inner(input); cache.set(k, v); }
    return v;
  };
}

/**
 * Híbrido de rangos: alpha·rango(winrate de rol) + (1−alpha)·rango(motor). Los candidatos que el motor no devuelve
 * (fuera de su pre-screen) reciben la posición media del tramo no rankeado. Experimento de investigación: no toca el motor.
 */
export function makeHybridRanker(engine: CandidateRanker, winrate: CandidateRanker, alpha: number): CandidateRanker {
  return (input) => {
    const pool = input.availableCandidates;
    const eng = engine(input).map(norm);
    const wr = winrate(input).map(norm);
    const posE = new Map(eng.map((id, i) => [id, i + 1]));
    const posW = new Map(wr.map((id, i) => [id, i + 1]));
    const tail = (eng.length + 1 + pool.length) / 2;
    return pool
      .map((id) => ({ id, score: alpha * (posW.get(norm(id)) ?? pool.length) + (1 - alpha) * (posE.get(norm(id)) ?? tail) }))
      .sort((a, b) => (a.score !== b.score ? a.score - b.score : a.id.localeCompare(b.id)))
      .map((x) => x.id);
  };
}

// ─── Rankers candidatos (solo investigación; nunca conectados al producto sin medición) ──────────────────────────

export interface PairTrainingStats {
  /** `${champ}|${role}|${oppChamp}` (rival directo de la misma línea) */
  lane: Map<string, { games: number; wins: number }>;
  /** `${champ}|${role}|${allyChamp}|${allyRole}` (duos: ADC–SUPPORT, JUNGLE–MID, JUNGLE–TOP, JUNGLE–SUPPORT) */
  synergy: Map<string, { games: number; wins: number }>;
}

const SYNERGY_ROLE_PAIRS: ReadonlyArray<readonly [Role, Role]> = [['ADC', 'SUPPORT'], ['JUNGLE', 'MID'], ['JUNGLE', 'TOP'], ['JUNGLE', 'SUPPORT']];

/** Estadísticas de cruces y duos calculadas SOLO con partidas de entrenamiento (sin fuga hacia las evaluadas). */
export function computePairTrainingStats(trainEntries: readonly EvalDraftEntry[]): PairTrainingStats {
  const lane = new Map<string, { games: number; wins: number }>();
  const synergy = new Map<string, { games: number; wins: number }>();
  const bump = (m: Map<string, { games: number; wins: number }>, k: string, won: boolean) => {
    const c = m.get(k) ?? { games: 0, wins: 0 };
    c.games += 1; if (won) c.wins += 1; m.set(k, c);
  };
  for (const e of trainEntries) {
    for (const role of EVAL_ROLES) {
      const b = e.blue.find((s) => s.role === role)?.championId;
      const r = e.red.find((s) => s.role === role)?.championId;
      if (b && r) { bump(lane, `${norm(b)}|${role}|${norm(r)}`, e.blueWon); bump(lane, `${norm(r)}|${role}|${norm(b)}`, !e.blueWon); }
    }
    for (const [teamSlots, won] of [[e.blue, e.blueWon], [e.red, !e.blueWon]] as const) {
      for (const [ra, rb] of SYNERGY_ROLE_PAIRS) {
        const a = teamSlots.find((s) => s.role === ra)?.championId;
        const b = teamSlots.find((s) => s.role === rb)?.championId;
        if (a && b) { bump(synergy, `${norm(a)}|${ra}|${norm(b)}|${rb}`, won); bump(synergy, `${norm(b)}|${rb}|${norm(a)}|${ra}`, won); }
      }
    }
  }
  return { lane, synergy };
}

/**
 * Winrate de rol contraído + ajuste por cruce directo (si el rival de línea ya está elegido) y/o por sinergia con aliados ya elegidos.
 * Cada ajuste se contrae hacia el winrate de rol del propio candidato con K explícito; sin datos suma 0 (no inventa).
 * Limitación de la métrica: la evaluación enmascara 1 pick de un draft completo, así que el rival de línea casi siempre está visible,
 * algo que en un draft real solo ocurre en las últimas elecciones.
 */
export function makeRelationRanker(
  roleStats: RoleTrainingStats,
  pairStats: PairTrainingStats,
  opts: { lane?: boolean; synergy?: boolean; kLane?: number; kSyn?: number } = {},
): CandidateRanker {
  const kLane = opts.kLane ?? 30;
  const kSyn = opts.kSyn ?? 30;
  const shrunk = (id: string, role: Role) => {
    const e = roleStats.entries.get(`${norm(id)}|${role}`);
    return ((e?.wins ?? 0) + roleStats.priorGames * roleStats.priorWinRate) / ((e?.games ?? 0) + roleStats.priorGames);
  };
  return ({ draft, role, side, availableCandidates }) => {
    const mine = side === 'BLUE' ? draft.bluePicks : draft.redPicks;
    const theirs = side === 'BLUE' ? draft.redPicks : draft.bluePicks;
    const opp = theirs.find((s) => s.role === role)?.championId ?? null;
    const allies = mine.filter((s) => s.role !== role && s.championId).map((s) => ({ id: s.championId as string, role: s.role as Role }));
    const scored = availableCandidates.map((id) => {
      const base = shrunk(id, role);
      let adj = 0;
      if (opts.lane && opp) {
        const c = pairStats.lane.get(`${norm(id)}|${role}|${norm(opp)}`);
        if (c && c.games > 0) adj += (c.wins + kLane * base) / (c.games + kLane) - base;
      }
      if (opts.synergy) {
        const parts: number[] = [];
        for (const a of allies) {
          const c = pairStats.synergy.get(`${norm(id)}|${role}|${norm(a.id)}|${a.role}`);
          if (c && c.games > 0) parts.push((c.wins + kSyn * base) / (c.games + kSyn) - base);
        }
        if (parts.length > 0) adj += parts.reduce((x, y) => x + y, 0) / parts.length;
      }
      return { id, score: base + adj };
    });
    scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.id.localeCompare(b.id)));
    return scored.map((s) => s.id);
  };
}

export interface TemporalWindow<T> {
  label: string;
  kind: 'patch' | 'chronological';
  entries: T[];
}

/**
 * Agrupa partidas de evaluación en ventanas por parche (si hay ≥2 parches con al menos `minPerPatch` partidas)
 * o, en su defecto, en hasta `targetWindows` terciles/ventanas cronológicas sin solapamiento.
 */
export function buildTemporalWindows<T extends { timestampMs: number; patch: string }>(
  entries: readonly T[],
  opts: { targetWindows?: number; minPerWindow?: number } = {},
): TemporalWindow<T>[] {
  const targetWindows = Math.max(1, opts.targetWindows ?? 3);
  const minPerWindow = Math.max(1, opts.minPerWindow ?? 10);
  if (entries.length === 0) return [];

  const byPatch = new Map<string, T[]>();
  for (const e of entries) {
    const key = e.patch || 'unknown';
    const arr = byPatch.get(key) ?? [];
    arr.push(e);
    byPatch.set(key, arr);
  }
  const viablePatches = [...byPatch.entries()]
    .filter(([, arr]) => arr.length >= minPerWindow)
    .sort(([a], [b]) => a.localeCompare(b));
  if (viablePatches.length >= 2) {
    return viablePatches.map(([label, arr]) => ({ label, kind: 'patch', entries: arr }));
  }

  const sorted = [...entries].sort((a, b) => a.timestampMs - b.timestampMs);
  const windowCount = Math.min(targetWindows, Math.max(1, Math.floor(sorted.length / minPerWindow)));
  if (windowCount <= 1) {
    return [{ label: 'W1 (única ventana)', kind: 'chronological', entries: sorted }];
  }
  const windows: TemporalWindow<T>[] = [];
  for (let i = 0; i < windowCount; i++) {
    const start = Math.floor((i * sorted.length) / windowCount);
    const end = i === windowCount - 1 ? sorted.length : Math.floor(((i + 1) * sorted.length) / windowCount);
    windows.push({ label: `W${i + 1}/${windowCount}`, kind: 'chronological', entries: sorted.slice(start, end) });
  }
  return windows;
}

// -----------------------------------------------------------------------------
// Manifiesto común de evaluación e intersección estricta entre sistemas
// -----------------------------------------------------------------------------

export interface EvaluationConditions {
  filterViablePool: boolean;
  revealK: number;
  pickOrderMode: 'simulated' | 'real';
  strictNoHiddenPoolInjection: boolean;
}

export interface CommonObservation {
  key: string;
  matchIdx: number;
  entry: EvalDraftEntry;
  side: Side;
  role: Role;
  actualChampionId: string;
  won: boolean;
  draft: DraftState;
  availableCandidates: readonly string[];
  visibleStateHash: string;
  candidatesHash: string;
  observationHash: string;
}

export interface EvaluationManifest {
  version: 1;
  conditions: EvaluationConditions;
  matchIds: string[];
  matchIdsSha256: string;
  observationCount: number;
  droppedObservationCount: number;
  observationsSha256: string;
  sampleObservationKeys: string[];
}

export interface DroppedObservationRecord {
  key: string;
  matchId: string;
  side: Side;
  role: Role;
  failedSystem: string;
  reason: string;
}

export interface NamedRanker {
  name: string;
  ranker: CandidateRanker;
}

export interface CommonCohortReport {
  manifest: EvaluationManifest;
  systemNames: string[];
  dropped: DroppedObservationRecord[];
  reports: RecommenderEvalReport[];
  paired: PairedEvalReport[];
}

function sha256Hex(payload: string): string {
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export function buildCommonObservations(
  entries: readonly EvalDraftEntry[],
  roster: readonly Champion[],
  conditions: EvaluationConditions
): CommonObservation[] {
  const viableByRole = new Map<Role, string[]>();
  for (const role of EVAL_ROLES) {
    viableByRole.set(
      role,
      conditions.filterViablePool
        ? roster.filter((c) => getRoleViabilityAssessment(c.id, role, c.tags).tier !== 'NON_VIABLE').map((c) => c.id)
        : roster.map((c) => c.id)
    );
  }

  const out: CommonObservation[] = [];
  for (let mIdx = 0; mIdx < entries.length; mIdx++) {
    const entry = entries[mIdx];
    const allBanNorm = new Set([...entry.blueBans, ...entry.redBans].map(norm));
    const sortedBlueBans = [...entry.blueBans].map(norm).sort((a, b) => a.localeCompare(b));
    const sortedRedBans = [...entry.redBans].map(norm).sort((a, b) => a.localeCompare(b));

    for (const side of ['BLUE', 'RED'] as const) {
      const sideSlots = side === 'BLUE' ? entry.blue : entry.red;
      const sideWon = side === 'BLUE' ? entry.blueWon : !entry.blueWon;
      for (const role of EVAL_ROLES) {
        const targetSlot = sideSlots.find((s) => s.role === role);
        if (!targetSlot?.championId) continue;

        const draft = buildMaskedDraft(entry, side, role, conditions.revealK);
        const taken = new Set<string>(allBanNorm);
        for (const s of [...draft.bluePicks, ...draft.redPicks]) {
          if (s.championId) taken.add(norm(s.championId));
        }

        const basePool = viableByRole.get(role) ?? [];
        const available = basePool.filter((id) => !taken.has(norm(id)));
        const actualNorm = norm(targetSlot.championId);
        if (!available.some((id) => norm(id) === actualNorm) && !conditions.strictNoHiddenPoolInjection) {
          available.push(targetSlot.championId);
        }
        const sortedCandNorm = available.map(norm).sort((a, b) => a.localeCompare(b));
        const visibleStateJson = JSON.stringify({
          b: draft.bluePicks.map((s) => [s.role, s.championId ?? null]),
          r: draft.redPicks.map((s) => [s.role, s.championId ?? null]),
          bb: sortedBlueBans,
          rb: sortedRedBans,
          k: conditions.revealK,
        });
        const visibleStateHash = sha256Hex(visibleStateJson);
        const candidatesHash = sha256Hex(sortedCandNorm.join('\n'));
        const key = `${entry.id}|${side}|${role}`;
        const observationHash = sha256Hex(
          JSON.stringify({
            key,
            actual: actualNorm,
            side,
            role,
            vis: visibleStateHash,
            cand: candidatesHash,
            cond: conditions,
          })
        );

        out.push({
          key,
          matchIdx: mIdx,
          entry,
          side,
          role,
          actualChampionId: targetSlot.championId,
          won: sideWon,
          draft,
          availableCandidates: Object.freeze([...available]),
          visibleStateHash,
          candidatesHash,
          observationHash,
        });
      }
    }
  }
  return out;
}

export function buildEvaluationManifest(
  observations: readonly CommonObservation[],
  conditions: EvaluationConditions,
  droppedObservationCount = 0
): EvaluationManifest {
  const matchIds = [...new Set(observations.map((o) => o.entry.id))].sort((a, b) => a.localeCompare(b));
  const sortedObsHashes = [...observations]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((o) => `${o.key}:${o.observationHash}`);
  return {
    version: 1,
    conditions: { ...conditions },
    matchIds,
    matchIdsSha256: sha256Hex(matchIds.join('\n')),
    observationCount: observations.length,
    droppedObservationCount,
    observationsSha256: sha256Hex(sortedObsHashes.join('\n')),
    sampleObservationKeys: observations.slice(0, 5).map((o) => o.key),
  };
}

/**
 * Rechaza de forma explícita cualquier comparación entre dos manifiestos cuyas partidas,
 * estados visibles, pools de candidatos, roles, lados o condiciones de evaluación no coincidan.
 */
export function assertComparableManifests(a: EvaluationManifest, b: EvaluationManifest): void {
  const ca = a.conditions;
  const cb = b.conditions;
  if (
    ca.filterViablePool !== cb.filterViablePool ||
    ca.revealK !== cb.revealK ||
    ca.pickOrderMode !== cb.pickOrderMode ||
    ca.strictNoHiddenPoolInjection !== cb.strictNoHiddenPoolInjection
  ) {
    throw new Error(
      `Manifiestos no comparables (condiciones distintas): ${JSON.stringify(ca)} vs ${JSON.stringify(cb)}`
    );
  }
  if (a.matchIdsSha256 !== b.matchIdsSha256) {
    throw new Error(
      `Manifiestos no comparables (Match IDs distintos): ${a.matchIds.length} (${a.matchIdsSha256.slice(0, 12)}) vs ${b.matchIds.length} (${b.matchIdsSha256.slice(0, 12)})`
    );
  }
  if (a.observationCount !== b.observationCount) {
    throw new Error(
      `Manifiestos no comparables (cantidad de observaciones distinta): ${a.observationCount} vs ${b.observationCount}`
    );
  }
  if (a.observationsSha256 !== b.observationsSha256) {
    throw new Error(
      `Manifiestos no comparables (estados visibles, candidatos, roles o lados distintos): ${a.observationsSha256.slice(0, 12)} vs ${b.observationsSha256.slice(0, 12)}`
    );
  }
}

/**
 * Evalúa N sistemas sobre EXACTAMENTE las mismas observaciones (estado visible, rol, lado y candidatos congelados).
 * Política de intersección explícita: si un sistema falla al evaluar una observación, se registra en `dropped`
 * y esa observación se excluye de TODOS los sistemas (nunca se descarta silenciosamente para uno solo).
 */
export function evaluateCommonCohort(
  entries: readonly EvalDraftEntry[],
  roster: readonly Champion[],
  systems: readonly NamedRanker[],
  opts: Partial<EvaluationConditions> & { scope?: string; /** Si se da, solo se calculan los pares (A,B) para los que devuelve true (con cientos de sistemas, todos-contra-todos no es viable). */ pairFilter?: (nameA: string, nameB: string) => boolean } = {}
): CommonCohortReport {
  const conditions: EvaluationConditions = {
    filterViablePool: opts.filterViablePool ?? false,
    revealK: typeof opts.revealK === 'number' && Number.isFinite(opts.revealK) ? Math.max(0, Math.min(9, Math.floor(opts.revealK))) : 9,
    pickOrderMode: opts.pickOrderMode ?? 'simulated',
    strictNoHiddenPoolInjection: opts.strictNoHiddenPoolInjection ?? true,
  };
  const exportScope = opts.scope ?? 'commonCohort';

  const observations = buildCommonObservations(entries, roster, conditions);
  const dropped: DroppedObservationRecord[] = [];
  const kept: CommonObservation[] = [];

  // Guardar resultados crudos por sistema solo para las observaciones que TODOS los sistemas completan.
  const perSysObs = new Map<string, PickObservation[]>();
  const perSysLatency = new Map<string, number>();
  for (const sys of systems) {
    perSysObs.set(sys.name, []);
    perSysLatency.set(sys.name, 0);
  }

  for (const obs of observations) {
    const tempResults = new Map<string, { obs: PickObservation; ranked: string[]; dt: number }>();
    let failed: { system: string; reason: string } | null = null;
    const baseInput = !pickExporter
      ? {
          draft: obs.draft,
          role: obs.role,
          side: obs.side,
          availableCandidates: [...obs.availableCandidates],
          entry: obs.entry,
        }
      : null;

    for (const sys of systems) {
      const t0 = performance.now();
      let ranked: string[] = [];
      let rankInfo: { rank: number; percentile: number; inRanked: boolean };
      const fastRankFn = !pickExporter
        ? (sys.ranker as { rankActual?: (input: { draft: DraftState; role: Role; side: Side; availableCandidates: string[]; entry: EvalDraftEntry }, actualChampionId: string) => { rank: number; percentile: number; inRanked: boolean } }).rankActual
        : undefined;
      let dt: number;
      try {
        if (fastRankFn && baseInput) {
          rankInfo = fastRankFn(baseInput, obs.actualChampionId);
          dt = performance.now() - t0;
        } else {
          // Copia defensiva del pool para impedir que un sistema mute availableCandidates de otro.
          ranked = sys.ranker({
            draft: obs.draft,
            role: obs.role,
            side: obs.side,
            availableCandidates: [...obs.availableCandidates],
            entry: obs.entry,
          });
          if (!Array.isArray(ranked)) {
            throw new Error('ranker no devolvió un arreglo');
          }
          dt = performance.now() - t0;
          rankInfo = computeRankAndPercentile(
            obs.actualChampionId,
            ranked,
            obs.availableCandidates.length
          );
        }
      } catch (err) {
        failed = { system: sys.name, reason: err instanceof Error ? err.message : String(err) };
        break;
      }
      const { rank, percentile, inRanked } = rankInfo;
      tempResults.set(sys.name, {
        dt,
        ranked,
        obs: {
          matchIdx: obs.matchIdx,
          role: obs.role,
          patch: obs.entry.patch || 'unknown',
          support: obs.entry.support,
          won: obs.won,
          rank,
          poolSize: obs.availableCandidates.length,
          percentile,
          top1: rank <= 1,
          top3: rank <= 3,
          top5: rank <= 5,
          top10: rank <= 10,
          inRanked,
        },
      });
    }

    if (failed) {
      dropped.push({
        key: obs.key,
        matchId: obs.entry.id,
        side: obs.side,
        role: obs.role,
        failedSystem: failed.system,
        reason: failed.reason,
      });
      continue;
    }

    kept.push(obs);
    for (const sys of systems) {
      const res = tempResults.get(sys.name)!;
      perSysObs.get(sys.name)!.push(res.obs);
      perSysLatency.set(sys.name, (perSysLatency.get(sys.name) ?? 0) + res.dt);
      if (pickExporter) {
        pickExporter({
          ranker: sys.name,
          matchId: obs.entry.id,
          patch: obs.entry.patch || 'unknown',
          timestampMs: obs.entry.timestampMs,
          side: obs.side,
          role: obs.role,
          actualChampionId: obs.actualChampionId,
          visiblePicks: [...obs.draft.bluePicks, ...obs.draft.redPicks].filter((x) => x.championId).length,
          bans: obs.entry.blueBans.length + obs.entry.redBans.length,
          visibleBlue: obs.draft.bluePicks.map((s) => ({ role: s.role, championId: s.championId })),
          visibleRed: obs.draft.redPicks.map((s) => ({ role: s.role, championId: s.championId })),
          blueBans: [...obs.entry.blueBans],
          redBans: [...obs.entry.redBans],
          inRanked: res.obs.inRanked,
          revealK: conditions.revealK,
          pickOrderMode: conditions.pickOrderMode,
          scope: exportScope,
          rank: res.obs.rank,
          poolSize: obs.availableCandidates.length,
          percentile: res.obs.percentile,
          top5: res.ranked.slice(0, 5).map(String),
          won: obs.won,
        });
      }
    }
  }

  const manifest = buildEvaluationManifest(kept, conditions, dropped.length);
  const uniqueKeptMatchCount = manifest.matchIds.length;
  const keptMatchIds = new Set(manifest.matchIds);
  const keptEntries = entries.filter((e) => keptMatchIds.has(e.id));

  // Construir reportes individuales exactamente sobre la intersección común.
  const reports: RecommenderEvalReport[] = systems.map((sys) => {
    const sysObs = perSysObs.get(sys.name) ?? [];
    const global = summarizeSlice('ALL', sysObs);
    const meanRank = sysObs.length > 0 ? sysObs.reduce((s, o) => s + o.rank, 0) / sysObs.length : NaN;
    const meanPoolSize = sysObs.length > 0 ? sysObs.reduce((s, o) => s + o.poolSize, 0) / sysObs.length : NaN;
    const byRole = EVAL_ROLES.map((role) => summarizeSlice(role, sysObs.filter((o) => o.role === role)));
    const patchSet = [...new Set(sysObs.map((o) => o.patch))].sort();
    const byPatch = patchSet.map((p) => summarizeSlice(p, sysObs.filter((o) => o.patch === p)));
    const supports = [...new Set(keptEntries.map((e) => e.support))].sort((a, b) => a - b);
    let bySupport: SliceMetrics[];
    if (supports.length >= 3) {
      const allSup = keptEntries.map((e) => e.support).sort((a, b) => a - b);
      const t1 = allSup[Math.floor(allSup.length / 3)];
      const t2 = allSup[Math.floor((2 * allSup.length) / 3)];
      bySupport = [
        summarizeSlice(`LOW (≤${t1.toFixed(0)})`, sysObs.filter((o) => o.support <= t1)),
        summarizeSlice(`MED (${t1.toFixed(0)}–${t2.toFixed(0)})`, sysObs.filter((o) => o.support > t1 && o.support < t2)),
        summarizeSlice(`HIGH (≥${t2.toFixed(0)})`, sysObs.filter((o) => o.support >= t2)),
      ];
    } else {
      bySupport = [summarizeSlice('ALL (uniforme)', sysObs)];
    }

    return {
      name: sys.name,
      matches: uniqueKeptMatchCount,
      picks: sysObs.length,
      offMetaPicks: 0,
      meanPercentile: global.meanPercentile,
      meanRank,
      meanPoolSize,
      top1Rate: global.top1Rate,
      top3Rate: global.top3Rate,
      top5Rate: global.top5Rate,
      top10Rate: global.top10Rate,
      inRankedRate: global.inRankedRate,
      winnerMeanPct: global.winnerMeanPct,
      loserMeanPct: global.loserMeanPct,
      winnerPicks: global.winnerPicks,
      loserPicks: global.loserPicks,
      winnerMinusLoser: global.winnerMinusLoser,
      byRole,
      byPatch,
      bySupport,
      avgLatencyMs: sysObs.length > 0 ? (perSysLatency.get(sys.name) ?? 0) / sysObs.length : 0,
      topKWinRate: [1, 3, 5, 10].map((k) => wilsonTopK(k, sysObs.filter((o) => o.rank <= k))),
    };
  });

  // Diferencias pareadas por partida para TODOS los pares (A − B) sobre la misma intersección.
  const deltasBySys = new Map<string, number[]>();
  const matchOrder: number[] = [];
  const matchSeen = new Set<number>();
  for (const o of kept) {
    if (!matchSeen.has(o.matchIdx)) {
      matchSeen.add(o.matchIdx);
      matchOrder.push(o.matchIdx);
    }
  }
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  for (const sys of systems) {
    const sysObs = perSysObs.get(sys.name) ?? [];
    const byMatch = new Map<number, { win: number[]; lose: number[] }>();
    for (const o of sysObs) {
      let bucket = byMatch.get(o.matchIdx);
      if (!bucket) { bucket = { win: [], lose: [] }; byMatch.set(o.matchIdx, bucket); }
      if (o.won) bucket.win.push(o.percentile); else bucket.lose.push(o.percentile);
    }
    const ds: number[] = [];
    for (const mIdx of matchOrder) {
      const b = byMatch.get(mIdx);
      if (b && b.win.length > 0 && b.lose.length > 0) ds.push(avg(b.win) - avg(b.lose));
    }
    deltasBySys.set(sys.name, ds);
  }

  const paired: PairedEvalReport[] = [];
  const meanOf = (xs: number[]) => (xs.length > 0 ? avg(xs) : NaN);
  for (let i = 0; i < systems.length; i++) {
    for (let j = i + 1; j < systems.length; j++) {
      const nameA = systems[i].name;
      const nameB = systems[j].name;
      if (opts.pairFilter && !opts.pairFilter(nameA, nameB)) continue;
      const dA = deltasBySys.get(nameA) ?? [];
      const dB = deltasBySys.get(nameB) ?? [];
      paired.push({
        nameA,
        nameB,
        matches: dA.length,
        meanDeltaA: meanOf(dA),
        meanDeltaB: meanOf(dB),
        diffAminusB: pairedDiffCI95(dA, dB),
        revealK: conditions.revealK,
      });
    }
  }

  return {
    manifest,
    systemNames: systems.map((s) => s.name),
    dropped,
    reports,
    paired,
  };
}

