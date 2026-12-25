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

// ---------------------------------------------------------------------------------------------------------------------------------
// Predicción del ganador CON información de jugadores (techo informativo; en partida real solo se conoce parte de esto).
// z = logit(P_BT) + a1·Σ(skill global azul − rojo) + a2·Σ(residuo propio del campeón azul − rojo); a1,a2 ajustados SOLO con train usando
// estadísticas leave-one-out (la propia partida no cuenta en el historial del jugador). En test se usa el historial completo de train.
// ---------------------------------------------------------------------------------------------------------------------------------
export interface PlayerOverall { cell: Map<string, { g: number; w: number }> }
const ROLES5 = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;

export function buildPlayerOverall(train: readonly EvalDraftEntry[]): PlayerOverall {
  const cell = new Map<string, { g: number; w: number }>();
  for (const e of train) {
    if (!e.players) continue;
    for (const [ps, won] of [[e.players.blue, e.blueWon], [e.players.red, !e.blueWon]] as const) for (const p of ps) { if (!p) continue; const c = cell.get(p) ?? { g: 0, w: 0 }; c.g++; if (won) c.w++; cell.set(p, c); }
  }
  return { cell };
}

const resid = (g: number, w: number, k: number) => (w - 0.5 * g) / (g + k);
const K_OVERALL = 20, K_CHAMP = 5;

/** Características [skill global, residuo por campeón] (azul − rojo). `loo`: descuenta esta partida del historial (solo para entrenar a1,a2). */
export function skillFeatures(e: EvalDraftEntry, ov: PlayerOverall, ch: PlayerChampStats, loo: boolean): [number, number] | null {
  if (!e.players) return null;
  let f1 = 0, f2 = 0;
  for (const [slots, ps, sg, won] of [[e.blue, e.players.blue, 1, e.blueWon], [e.red, e.players.red, -1, !e.blueWon]] as const) {
    for (const role of ROLES5) {
      const i = slots.findIndex((s) => s.role === role); if (i < 0 || !ps[i]) return null;
      const o = ov.cell.get(ps[i]) ?? { g: 0, w: 0 }; const og = o.g - (loo ? 1 : 0), ow = o.w - (loo && won ? 1 : 0);
      f1 += sg * resid(Math.max(0, og), Math.max(0, ow), K_OVERALL);
      const c = ch.cell.get(`${ps[i]}|${slots[i].championId}|${role}`) ?? { g: 0, w: 0 }; const cg = c.g - (loo ? 1 : 0), cw = c.w - (loo && won ? 1 : 0);
      f2 += sg * resid(Math.max(0, cg), Math.max(0, cw), K_CHAMP);
    }
  }
  return [f1, f2];
}

const logit = (p: number) => Math.log(p / (1 - p));
/** Ajusta a1,a2 con Newton sobre el train (offset = logit P_BT dado). Ridge mínimo para estabilidad. */
export function fitSkillCoefficients(train: readonly EvalDraftEntry[], ov: PlayerOverall, ch: PlayerChampStats, baseProb: (e: EvalDraftEntry) => number | null): [number, number] {
  const rows: { f: [number, number]; off: number; y: number }[] = [];
  for (const e of train) { const f = skillFeatures(e, ov, ch, true); const p = baseProb(e); if (!f || p === null) continue; rows.push({ f, off: logit(Math.min(1 - 1e-6, Math.max(1e-6, p))), y: e.blueWon ? 1 : 0 }); }
  let a: [number, number] = [0, 0];
  for (let it = 0; it < 25; it++) {
    let g0 = 0, g1 = 0, h00 = 1e-3, h01 = 0, h11 = 1e-3;
    for (const r of rows) {
      const p = 1 / (1 + Math.exp(-(r.off + a[0] * r.f[0] + a[1] * r.f[1]))); const d = p - r.y, w = p * (1 - p);
      g0 += d * r.f[0]; g1 += d * r.f[1]; h00 += w * r.f[0] * r.f[0]; h01 += w * r.f[0] * r.f[1]; h11 += w * r.f[1] * r.f[1];
    }
    g0 += 1e-3 * a[0]; g1 += 1e-3 * a[1];
    const det = h00 * h11 - h01 * h01; if (!(Math.abs(det) > 1e-12)) break;
    const s0 = (h11 * g0 - h01 * g1) / det, s1 = (-h01 * g0 + h00 * g1) / det;
    a = [a[0] - s0, a[1] - s1]; if (Math.abs(s0) + Math.abs(s1) < 1e-9) break;
  }
  return a;
}

export function skillAdjustedBlueProb(e: EvalDraftEntry, ov: PlayerOverall, ch: PlayerChampStats, a: [number, number], baseProb: (e: EvalDraftEntry) => number | null): number | null {
  const f = skillFeatures(e, ov, ch, false); const p = baseProb(e); if (!f || p === null) return null;
  return 1 / (1 + Math.exp(-(logit(Math.min(1 - 1e-6, Math.max(1e-6, p))) + a[0] * f[0] + a[1] * f[1])));
}
