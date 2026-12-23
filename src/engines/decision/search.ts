/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Búsqueda selectiva de decisiones:
 *   - Candidate generation (shortlists dependientes del estado).
 *   - Iterative deepening sobre candidatos raíz con poda de alternativas poco prometedoras.
 *   - Minimax con alpha-beta de profundidad limitada: nuestros turnos maximizan sobre un beam;
 *     los turnos rivales minimizan sobre las respuestas plausibles del modelo rival.
 *   - Tabla de transposición + cachés de evaluación (misma posición ⇒ una sola evaluación).
 *   - Presupuestos deterministas (evaluaciones / nodos) y degradación progresiva:
 *     si el presupuesto se agota, se usa la última profundidad completada y se informa.
 *
 * La búsqueda es selectiva y NUNCA exhaustiva; Search Coverage lo declara explícitamente.
 */

import { Champion, DraftState, Side } from '../../types';
import { applyAction, countLegalActions, draftKey, nextTurn, resolveRoster } from './draftModel';
import { EvalContext, createEvalContext, stateValue } from './evaluator';
import { Candidate, generateCandidates } from './candidates';
import { RivalModelReply, modelRivalReplies } from './rivalModel';
import type {
  ActiveTurn,
  BudgetStop,
  DecisionAction,
  SearchCoverage,
  SearchOptions,
  SearchPresetId,
} from './types';

export const SEARCH_PRESETS: Record<SearchPresetId, SearchOptions> = {
  RAPIDO: {
    maxDepth: 2,
    rootCandidates: 10,
    beamWidth: [4, 3, 3],
    rivalBreadth: [3, 2, 2],
    evalBudget: 250,
    nodeBudget: 8000,
    pruneMargin: 5,
    explainTop: 3,
  },
  EQUILIBRADO: {
    maxDepth: 4,
    rootCandidates: 14,
    beamWidth: [4, 4, 3],
    rivalBreadth: [3, 2, 2],
    evalBudget: 320,
    nodeBudget: 42000,
    timeLimitMs: 4500, // red de seguridad: los presupuestos de evaluaciones/nodos (deterministas) acotan el trabajo normal
    pruneMargin: 5.5,
    explainTop: 3,
    screenExtra: 3,
  },
  PROFUNDO: {
    maxDepth: 6,
    rootCandidates: 18,
    beamWidth: [6, 5, 4, 3],
    rivalBreadth: [4, 3, 3, 2],
    evalBudget: 2800,
    nodeBudget: 150000,
    timeLimitMs: 12000,
    pruneMargin: 6.5,
    explainTop: 4,
    screenExtra: 5,
  },
};

export const COMPETITIVE_SEARCH_OPTIONS: SearchOptions = {
  maxDepth: 6,
  rootCandidates: 24,
  beamWidth: [6, 5, 4, 3],
  rivalBreadth: [4, 3, 3, 2],
  evalBudget: 3600,
  nodeBudget: 180000,
  timeLimitMs: 14000,
  pruneMargin: 7.0,
  explainTop: 5,
  screenExtra: 16,
  competitiveMode: true,
};

export const DEFAULT_SEARCH_OPTIONS: SearchOptions = SEARCH_PRESETS.EQUILIBRADO;

export function mergeOptions(base: SearchOptions, patch?: Partial<SearchOptions>): SearchOptions {
  return { ...base, ...(patch || {}) };
}

class BudgetExceeded extends Error {
  constructor(public reason: BudgetStop) {
    super(reason);
  }
}

const EXACT = 0, LOWER = 1, UPPER = 2;
interface TTEntry {
  depth: number;
  value: number;
  flag: number;
  best?: DecisionAction;
}

export interface SearchedCandidate {
  action: DecisionAction;
  pre: number;
  /** Valor tras solo aplicar la acción (profundidad 1). */
  immediate: number;
  /** Valor a la profundidad más alta completada para este candidato. */
  value: number;
  searchedDepth: number;
  prunedEarly: boolean;
  /** Fijado por el usuario (comparación / contrafactual): nunca se poda. */
  pinned: boolean;
  pv: DecisionAction[];
}

export interface RivalLine {
  reply: RivalModelReply;
  value: number;
}

export interface SearchOutcome {
  turn: ActiveTurn;
  perspective: Side;
  candidates: SearchedCandidate[];
  coverage: SearchCoverage;
  ctx: EvalContext;
  /** Líneas de respuesta rival por candidato (solo los explainTop). */
  rivalLines: Map<string, RivalLine[]>;
  /** Turno de nuestro lado en el nodo donde se evaluaron las respuestas (para etiquetar). */
  searcher: DecisionSearch;
}

const actKey = (a: DecisionAction) => `${a.kind}:${a.championId.toLowerCase()}:${a.role || ''}${a.displacedRole ? `->${a.displacedRole}` : ''}`;
export { actKey };

export class DecisionSearch {
  ctx: EvalContext;
  persp: Side;
  tt = new Map<string, TTEntry>();
  movesCache = new Map<string, Candidate[] | RivalModelReply[]>();
  nodes = 0;
  pruned = 0;
  prunedBeam = 0;
  ttHits = 0;
  private evalLimit: number;
  private startTime = performance.now();
  stop: BudgetStop = 'NINGUNO';

  constructor(
    public draft: DraftState,
    public roster: Champion[],
    public opts: SearchOptions,
    public turn: ActiveTurn
  ) {
    this.ctx = createEvalContext(roster, opts.universalRoles ? { universalRoles: true } : undefined);
    this.persp = turn.side;
    this.evalLimit = opts.evalBudget;
  }

  private searchTimeLimit(): number | undefined {
    if (!this.opts.timeLimitMs) return undefined;
    const reserve = Math.min(450, Math.max(80, Math.round(this.opts.timeLimitMs * 0.12)));
    return Math.max(120, this.opts.timeLimitMs - reserve);
  }

  isTimeLow(extraReserveMs = 0): boolean {
    const limit = this.searchTimeLimit();
    if (!limit) return false;
    return performance.now() - this.startTime >= Math.max(80, limit - extraReserveMs);
  }

  checkBudget() {
    if (this.ctx.stats.evaluations >= this.evalLimit) throw new BudgetExceeded('EVALUACIONES');
    if (this.nodes >= this.opts.nodeBudget) throw new BudgetExceeded('NODOS');
    const limit = this.searchTimeLimit();
    if (limit && (this.nodes & 1) === 0 && performance.now() - this.startTime > limit) {
      throw new BudgetExceeded('TIEMPO');
    }
  }

  private ttKey(node: DraftState) {
    return draftKey(node);
  }

  ownMoves(node: DraftState, side: Side, type: 'PICK' | 'BAN', ply: number): Candidate[] {
    const width = this.opts.beamWidth[Math.min(this.opts.beamWidth.length - 1, Math.max(0, ply - 2))];
    const k = `own|${this.ttKey(node)}|${side}|${type}|${width}`;
    let m = this.movesCache.get(k) as Candidate[] | undefined;
    if (!m) {
      m = generateCandidates(this.ctx, node, side, type, width, {
        onlyRoles: this.opts.onlyRoles,
        teamPrep: this.opts.teamPrep,
        competitiveMode: this.opts.competitiveMode,
        universalRoles: this.opts.universalRoles,
      });
      this.movesCache.set(k, m);
    }
    return m;
  }

  rivalMoves(node: DraftState, side: Side, type: 'PICK' | 'BAN', ply: number): RivalModelReply[] {
    const b = this.opts.rivalBreadth[Math.min(this.opts.rivalBreadth.length - 1, Math.max(0, ply - 2))];
    const k = `riv|${this.ttKey(node)}|${side}|${type}|${b}`;
    let m = this.movesCache.get(k) as RivalModelReply[] | undefined;
    if (!m) {
      m = modelRivalReplies(this.ctx, node, side, this.persp, type, b, this.opts.teamPrep);
      this.movesCache.set(k, m);
    }
    return m;
  }

  /** Alpha-beta. `ply` = número de plies ya jugados desde la raíz + 1 del nodo actual. */
  ab(node: DraftState, depthLeft: number, alpha: number, beta: number, ply: number): number {
    this.nodes++;
    this.checkBudget();
    const t = nextTurn(node);
    if (!t || depthLeft <= 0) return stateValue(this.ctx, node, this.persp);

    const key = this.ttKey(node);
    const e = this.tt.get(key);
    if (e && e.depth >= depthLeft) {
      if (e.flag === EXACT) { this.ttHits++; return e.value; }
      if (e.flag === LOWER && e.value >= beta) { this.ttHits++; return e.value; }
      if (e.flag === UPPER && e.value <= alpha) { this.ttHits++; return e.value; }
    }

    const maximizing = t.side === this.persp;
    const rawMoves: { action: DecisionAction }[] = maximizing
      ? this.ownMoves(node, t.side, t.type, ply)
      : this.rivalMoves(node, t.side, t.type, ply);
    if (!rawMoves.length) return stateValue(this.ctx, node, this.persp);
    let moves = rawMoves;
    if (e?.best) {
      const bi = rawMoves.findIndex(m => actKey(m.action) === actKey(e.best!));
      if (bi > 0) {
        moves = [rawMoves[bi], ...rawMoves.slice(0, bi), ...rawMoves.slice(bi + 1)];
      }
    }

    const a0 = alpha, b0 = beta;
    let best = maximizing ? -Infinity : Infinity;
    let bestMove: DecisionAction | undefined;
    for (let i = 0; i < moves.length; i++) {
      const child = applyAction(node, moves[i].action);
      if (!child) continue;
      const v = this.ab(child, depthLeft - 1, alpha, beta, ply + 1);
      if (maximizing) {
        if (v > best) { best = v; bestMove = moves[i].action; }
        if (best > alpha) alpha = best;
      } else {
        if (v < best) { best = v; bestMove = moves[i].action; }
        if (best < beta) beta = best;
      }
      if (alpha >= beta) {
        this.pruned += moves.length - i - 1;
        break;
      }
    }
    if (best === Infinity || best === -Infinity) return stateValue(this.ctx, node, this.persp);
    const flag = best <= a0 ? UPPER : best >= b0 ? LOWER : EXACT;
    const prev = this.tt.get(key);
    if (!prev || prev.depth <= depthLeft) {
      if (this.tt.size >= 50000) this.tt.clear(); // evitar crecimiento ilimitado en búsquedas largas
      this.tt.set(key, { depth: depthLeft, value: best, flag, best: bestMove });
    }
    return best;
  }

  /** Variante principal reconstruida desde la tabla de transposición. */
  principalVariation(node: DraftState, depthLeft: number): DecisionAction[] {
    const out: DecisionAction[] = [];
    let cur: DraftState | null = node;
    let d = depthLeft;
    while (cur && d > 0) {
      const e = this.tt.get(this.ttKey(cur));
      if (!e || !e.best || e.depth < d) break;
      out.push(e.best);
      cur = applyAction(cur, e.best);
      d--;
    }
    return out;
  }

  /** Amplía temporalmente el presupuesto para la fase explicativa (líneas rivales). */
  extendBudget(extra: number) {
    this.evalLimit += extra;
    this.stop = 'NINGUNO';
  }
}

/**
 * Generador: cede el control tras cada profundidad completada. `runSearch` lo consume
 * de forma síncrona; la UI lo consume con pausas para no bloquear el hilo principal.
 */
export function* searchSteps(
  draft: DraftState,
  roster: Champion[] | undefined,
  turn: ActiveTurn,
  opts: SearchOptions
): Generator<{ depth: number; total: number }, SearchOutcome, void> {
  const champs = resolveRoster(roster);
  const s = new DecisionSearch(draft, champs, opts, turn);
  const t0 = performance.now();
  const side = turn.side;

  const rootCands = generateCandidates(s.ctx, draft, side, turn.type, opts.rootCandidates, {
    onlyRoles: opts.onlyRoles,
    restrictChampions: opts.restrictChampions,
    screenExtra: opts.restrictChampions?.length ? 0 : (opts.screenExtra ?? 0),
    teamPrep: opts.teamPrep,
    competitiveMode: opts.competitiveMode,
    universalRoles: opts.universalRoles,
  });
  const legalActions = countLegalActions(draft, champs, side, turn.type);

  const pinnedFromRestrict = Boolean(opts.restrictChampions?.length);
  const extra: Candidate[] = [];
  for (const a of opts.includeActions || []) {
    if (!rootCands.some(c => actKey(c.action) === actKey(a))) extra.push({ action: a, pre: 0 });
  }
  const results: SearchedCandidate[] = [...rootCands, ...extra].map(c => ({
    action: c.action, pre: c.pre, immediate: NaN, value: NaN, searchedDepth: 0, prunedEarly: false,
    pinned: pinnedFromRestrict || (opts.includeActions || []).some(a => actKey(a) === actKey(c.action)),
    pv: [],
  }));
  const children = new Map<string, DraftState>();
  results.forEach(r => {
    const ch = applyAction(draft, r.action);
    if (ch) children.set(actKey(r.action), ch);
  });
  const live = results.filter(r => children.has(actKey(r.action)));

  // Trabajo planificado: una búsqueda raíz por (profundidad × candidato activo planificado)
  const rootBeams = (d: number) => (d === 1 ? live.length : Math.max(3, Math.ceil(live.length * Math.pow(0.7, d - 1))));
  let planned = 0;
  for (let d = 1; d <= opts.maxDepth; d++) planned += Math.min(live.length, rootBeams(d));
  let done = 0;
  let completedDepth = 0;
  let rivalLinesPartial = false;

  const run = <T>(fn: () => T): T | undefined => {
    try { return fn(); } catch (e) {
      if (e instanceof BudgetExceeded) { s.stop = e.reason; return undefined; }
      throw e;
    }
  };

  // Profundidad 1: valor inmediato (acción raíz aplicada, sin respuesta).
  run(() => {
    for (const r of live) {
      s.nodes++;
      s.checkBudget();
      r.immediate = stateValue(s.ctx, children.get(actKey(r.action))!, side);
      r.value = r.immediate;
      r.searchedDepth = 1;
      done++;
    }
    completedDepth = 1;
  });
  // Si el presupuesto no alcanzó ni para la profundidad 1, ordenar por puntaje previo.
  live.forEach(r => { if (Number.isNaN(r.value)) { r.value = r.pre; r.immediate = r.pre; } });
  yield { depth: completedDepth, total: opts.maxDepth };

  for (let d = 2; d <= opts.maxDepth && s.stop === 'NINGUNO'; d++) {
    if (s.isTimeLow(40)) { s.stop = 'TIEMPO'; break; }
    const ranked = live
      .filter(r => r.searchedDepth === d - 1)
      .sort((a, b) => b.value - a.value || a.pre - b.pre);
    if (!ranked.length) break;
    const bestPrev = ranked[0].value;
    const keepSet = new Set(
      ranked.filter((r, i) => r.pinned || i < 3 || (i < rootBeams(d) && r.value >= bestPrev - opts.pruneMargin)).map(r => actKey(r.action))
    );
    const keep = ranked.filter(r => keepSet.has(actKey(r.action)));
    s.prunedBeam += ranked.length - keep.length;
    ranked.filter(r => !keepSet.has(actKey(r.action))).forEach(r => { r.prunedEarly = true; });

    const staged = new Map<string, { value: number }>();
    const ok = run(() => {
      for (const r of keep) {
        const v = s.ab(children.get(actKey(r.action))!, d - 1, -Infinity, Infinity, 2);
        staged.set(actKey(r.action), { value: v });
        done++;
      }
      return true;
    });
    if (!ok) break; // iteración incompleta: se descarta y se conserva la profundidad previa
    keep.forEach(r => {
      r.value = staged.get(actKey(r.action))!.value;
      r.searchedDepth = d;
    });
    completedDepth = d;
    yield { depth: d, total: opts.maxDepth };
  }

  // Rescate acotado: si la profundidad máxima hizo caer al líder por debajo de algún candidato podado antes,
  // reevaluar hasta 3 candidatos podados competitivos a profundidad máxima para evitar inversiones de ranking.
  const preSortMaxD = Math.max(...live.map(r => r.searchedDepth), 0);
  if (preSortMaxD >= 2 && s.stop === 'NINGUNO' && !s.isTimeLow(80)) {
    const topMax = live
      .filter(r => r.searchedDepth === preSortMaxD)
      .sort((a, b) => b.value - a.value || b.immediate - a.immediate)[0];
    if (topMax) {
      const rescueList = live
        .filter(r => r.prunedEarly && r.searchedDepth < preSortMaxD && r.value >= topMax.value - 1.5)
        .sort((a, b) => b.value - a.value)
        .slice(0, 3);
      if (rescueList.length) {
        run(() => {
          for (const r of rescueList) {
            const v = s.ab(children.get(actKey(r.action))!, preSortMaxD - 1, -Infinity, Infinity, 2);
            r.value = v;
            r.searchedDepth = preSortMaxD;
            r.prunedEarly = false;
            done++;
          }
          return true;
        });
      }
    }
  }

  // Orden final: candidatos buscados a mayor profundidad primero; luego por valor.
  const maxD = Math.max(...live.map(r => r.searchedDepth), 0);
  live.sort((a, b) => {
    const aTop = a.searchedDepth === maxD ? 1 : 0;
    const bTop = b.searchedDepth === maxD ? 1 : 0;
    if (aTop !== bTop) return bTop - aTop;
    return b.value - a.value || b.immediate - a.immediate || b.pre - a.pre;
  });

  // Variantes principales (dentro del alcance realmente buscado)
  const stopReason = s.stop;
  s.extendBudget(Math.ceil(opts.evalBudget * 0.4));
  const rivalLines = new Map<string, RivalLine[]>();
  const topN = live.filter(r => r.searchedDepth === maxD).slice(0, Math.max(opts.explainTop, 1));
  if (maxD >= 2) {
    for (const r of topN) {
      r.pv = [r.action, ...s.principalVariation(children.get(actKey(r.action))!, maxD - 1)];
    }
    if (stopReason === 'TIEMPO' && s.isTimeLow(0)) {
      rivalLinesPartial = true;
    } else {
      const lines = run(() => {
        for (const r of topN) {
          rivalLines.set(actKey(r.action), explainRival(s, children.get(actKey(r.action))!, maxD - 1, r));
        }
        return true;
      });
      if (!lines) rivalLinesPartial = true;
    }
  } else {
    topN.forEach(r => { r.pv = [r.action]; });
  }
  if (s.stop !== 'NINGUNO') s.stop = stopReason !== 'NINGUNO' ? stopReason : s.stop;

  const searchedAtMax = live.filter(r => r.searchedDepth === maxD).length;
  const coveragePct = planned ? Math.min(100, Math.round((done / planned) * 100)) : 0;
  const elapsedMs = Math.round(performance.now() - t0);
  const stopText: Record<BudgetStop, string> = {
    NINGUNO: '',
    EVALUACIONES: ' Se agotó el presupuesto de evaluaciones: se usó la última profundidad completada.',
    NODOS: ' Se agotó el presupuesto de nodos: se usó la última profundidad completada.',
    TIEMPO: ' Se agotó el presupuesto de tiempo: se usó la última profundidad completada.',
  };
  const coverage: SearchCoverage = {
    requestedDepth: opts.maxDepth,
    completedDepth,
    legalActions,
    candidatesGenerated: live.length,
    candidatesSearchedAtMaxDepth: searchedAtMax,
    nodesVisited: s.nodes,
    evaluations: s.ctx.stats.evaluations,
    cacheHits: s.ctx.stats.cacheHits,
    transpositionHits: s.ttHits,
    prunedAlphaBeta: s.pruned,
    prunedByBeam: s.prunedBeam,
    budgetStop: stopReason,
    coveragePct,
    exhaustive: false,
    elapsedMs,
    rivalLinesPartial,
    summary:
      `Búsqueda selectiva (no exhaustiva): profundidad ${completedDepth}/${opts.maxDepth}, ` +
      `${live.length} candidatos de ~${legalActions} acciones legales, ` +
      `${searchedAtMax} analizados a máxima profundidad, ${s.ctx.stats.evaluations} evaluaciones, ` +
      `${s.pruned + s.prunedBeam} ramas podadas.${stopText[stopReason]}` +
      (rivalLinesPartial ? ' Las líneas de respuesta rival quedaron parciales.' : ''),
  };

  return { turn, perspective: side, candidates: live, coverage, ctx: s.ctx, rivalLines, searcher: s };
}

/** Evalúa las respuestas rivales plausibles del primer nodo rival alcanzable desde `node`. */
function explainRival(s: DecisionSearch, start: DraftState, depthLeft: number, r: SearchedCandidate): RivalLine[] {
  let node = start;
  let d = depthLeft;
  let ply = 2;
  // avanzamos por nuestros turnos consecutivos siguiendo la variante principal
  let guard = 0;
  while (guard++ < 4) {
    const t = nextTurn(node);
    if (!t || d <= 0) return [];
    if (t.side !== s.persp) break;
    const next = r.pv[ply - 1] ?? s.ownMoves(node, t.side, t.type, ply)[0]?.action;
    if (!next) return [];
    const nn = applyAction(node, next);
    if (!nn) return [];
    node = nn; d--; ply++;
  }
  const t = nextTurn(node);
  if (!t || t.side === s.persp || d <= 0) return [];
  const replies = s.rivalMoves(node, t.side, t.type, ply);
  const lines: RivalLine[] = [];
  for (const reply of replies) {
    const child = applyAction(node, reply.action);
    if (!child) continue;
    lines.push({ reply, value: s.ab(child, d - 1, -Infinity, Infinity, ply + 1) });
  }
  return lines;
}

export function runSearch(
  draft: DraftState,
  roster: Champion[] | undefined,
  turn: ActiveTurn,
  opts: SearchOptions
): SearchOutcome {
  const gen = searchSteps(draft, roster, turn, opts);
  let r = gen.next();
  while (!r.done) r = gen.next();
  return r.value as SearchOutcome;
}

export async function runSearchAsync(
  draft: DraftState,
  roster: Champion[] | undefined,
  turn: ActiveTurn,
  opts: SearchOptions,
  onProgress?: (p: { depth: number; total: number }) => void
): Promise<SearchOutcome> {
  const gen = searchSteps(draft, roster, turn, opts);
  let r = gen.next();
  while (!r.done) {
    onProgress?.(r.value as { depth: number; total: number });
    await new Promise<void>(res => setTimeout(res, 0));
    r = gen.next();
  }
  return r.value as SearchOutcome;
}
