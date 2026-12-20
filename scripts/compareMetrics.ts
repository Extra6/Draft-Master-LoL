/**
 * Métricas puras de engine-compare (sin E/S): accuracy, Brier Score, log loss, diferencias pareadas con IC95% y calibración.
 * Todas se calculan sobre la MISMA muestra de partidas (ver `buildSample`).
 */
export type DumpRow = { id: string; p: number; lane: number; comp: number; blueWon: boolean; prob?: number; t?: number; patch?: string };
export type PairedRow = { id: string; y: number; po: number; pn: number; o: DumpRow; n: DumpRow };

/** Protección numérica: log loss finito aun con probabilidades 0 o 1. */
export const EPS = 1e-15;
const clampP = (p: number) => Math.min(1 - EPS, Math.max(EPS, p));

export const brierOf = (p: number, y: number) => (p - y) ** 2;
export const logLossOf = (p: number, y: number) => { const q = clampP(p); return -(y * Math.log(q) + (1 - y) * Math.log(1 - q)); };
export const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
export const sd = (xs: number[]) => { const m = mean(xs); return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, xs.length - 1)); };

export interface Sample {
  /** Partidas en común entre baseline y candidato. */
  common: number;
  /** Muestra única de las tres métricas: ambos motores predicen (no empatan en 50) y ambos tienen probabilidad. */
  rows: PairedRow[];
  excludedTies: number;
  excludedNoProb: number;
}

/** Misma muestra y mismos filtros para accuracy, Brier y log loss. */
export function buildSample(a: DumpRow[], b: DumpRow[]): Sample {
  const mb = new Map(b.map((r) => [r.id, r]));
  const pairs = a.filter((r) => mb.has(r.id)).map((o) => ({ o, n: mb.get(o.id)! }));
  const decided = pairs.filter(({ o, n }) => Math.abs(o.p - 50) > 0.01 && Math.abs(n.p - 50) > 0.01);
  const withProb = decided.filter(({ o, n }) => typeof o.prob === 'number' && typeof n.prob === 'number');
  return {
    common: pairs.length,
    excludedTies: pairs.length - decided.length,
    excludedNoProb: decided.length - withProb.length,
    rows: withProb.map(({ o, n }) => ({ id: o.id, y: o.blueWon ? 1 : 0, po: o.prob as number, pn: n.prob as number, o, n })),
  };
}

export interface MetricDiff { old: number; new: number; diff: number; ci95: number; significant: boolean; better: 'nuevo' | 'viejo' | 'ninguno' }

/** Diferencia pareada (nuevo − viejo) de una pérdida por partida. `lowerIsBetter`: Brier y log loss; accuracy es al revés. */
export function pairedDiff(oldV: number[], newV: number[], lowerIsBetter: boolean): MetricDiff {
  const d = newV.map((v, i) => v - oldV[i]);
  const diff = mean(d);
  const ci95 = d.length > 1 ? (1.96 * sd(d)) / Math.sqrt(d.length) : Infinity;
  const significant = Math.abs(diff) > ci95;
  const newBetter = lowerIsBetter ? diff < 0 : diff > 0;
  return { old: mean(oldV), new: mean(newV), diff, ci95, significant, better: !significant ? 'ninguno' : newBetter ? 'nuevo' : 'viejo' };
}

export function compareAll(rows: PairedRow[]) {
  const hit = (p: number, y: number) => ((p > 0.5) === (y === 1) ? 1 : 0);
  return {
    n: rows.length,
    accuracy: pairedDiff(rows.map((r) => hit(r.po, r.y)), rows.map((r) => hit(r.pn, r.y)), false),
    brier: pairedDiff(rows.map((r) => brierOf(r.po, r.y)), rows.map((r) => brierOf(r.pn, r.y)), true),
    logloss: pairedDiff(rows.map((r) => logLossOf(r.po, r.y)), rows.map((r) => logLossOf(r.pn, r.y)), true),
  };
}

export interface Bin { n: number; pred: number; real: number }
/** Fiabilidad: cuantiles de probabilidad predicha → frecuencia real. */
export function reliability(ps: number[], ys: number[], bins = 5): Bin[] {
  const idx = ps.map((_, i) => i).sort((i, j) => ps[i] - ps[j]);
  const out: Bin[] = [];
  for (let b = 0; b < bins; b++) {
    const seg = idx.slice(Math.floor((b * idx.length) / bins), Math.floor(((b + 1) * idx.length) / bins));
    if (seg.length) out.push({ n: seg.length, pred: mean(seg.map((i) => ps[i])), real: mean(seg.map((i) => ys[i])) });
  }
  return out;
}
/** Error de calibración esperado (ECE): promedio ponderado de |predicha − real| por cuantil. */
export function ece(bins: Bin[]): number {
  const n = bins.reduce((s, b) => s + b.n, 0);
  return n ? bins.reduce((s, b) => s + (b.n / n) * Math.abs(b.pred - b.real), 0) : 0;
}

/** Brier de la constante (siempre la tasa observada de victoria azul): referencia para el "skill". */
export function constantBrier(ys: number[]): number { const r = mean(ys); return mean(ys.map((y) => brierOf(r, y))); }

export type Tipo = 'refactor' | 'estrategico';
/**
 * Veredicto según la regla de AGENTS.md.
 * - refactor: no debe empeorar ninguna métrica de forma significativa.
 * - estrategico: debe mejorar Brier o log loss de forma significativa y no empeorar ninguna significativamente.
 */
export function verdict(c: ReturnType<typeof compareAll>, tipo?: Tipo): { ok: boolean; text: string } {
  const ms = [['accuracy', c.accuracy], ['Brier', c.brier], ['log loss', c.logloss]] as const;
  const worse = ms.filter(([, m]) => m.better === 'viejo').map(([k]) => k);
  const better = ms.filter(([, m]) => m.better === 'nuevo').map(([k]) => k);
  if (worse.length) return { ok: false, text: `REGRESIÓN significativa en ${worse.join(', ')}` };
  if (tipo === 'estrategico') {
    return (better.includes('Brier') || better.includes('log loss'))
      ? { ok: true, text: `MEJORA demostrada en ${better.join(', ')} (sobre esta muestra; confirmar en datos reservados)` }
      : { ok: false, text: 'Sin mejora significativa de Brier ni log loss: no es una mejora predictiva demostrada' };
  }
  return { ok: true, text: better.length ? `Sin regresiones; mejora significativa en ${better.join(', ')}` : 'Sin cambios significativos (dentro del IC95%)' };
}
